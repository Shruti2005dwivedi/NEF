import json
import logging
import mimetypes
import secrets
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Annotated

import httpx
from fastapi import APIRouter, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError

from app.config import settings
from app.models import Card, Centre, Child, Handover, Observation, utc_now
from app.routers.common import Actor, Db, audit, child_for, handover_for, rows_for, serialize
from app.schemas import Approval, Edits, HandoverOut, HandoverSummary
from app.services.cards.renderer import render_card
from app.services.provider_http import ProviderError
from app.services.providers import asr_provider, backtranslator, extractor
from app.services.taxonomy import TAXONOMY, load_data
from app.services.validators.evidence import evidence_span
from app.services.validators.pipeline import process, validate_translation

router = APIRouter(prefix="/handovers")
logger = logging.getLogger("uvicorn.error")
AUDIO_TYPES = {"audio/webm", "audio/wav", "audio/x-wav", "audio/mpeg", "audio/mp4", "audio/ogg"}
AUDIO_LIMIT = 5 * 1024 * 1024
OBS_FIELDS = (
    "skill_id",
    "status",
    "evidence_quote",
    "confidence",
    "start_ms",
    "end_ms",
    "source",
    "validator_notes",
)


def audio_signature(content: bytes, audio_type: str) -> bool:
    if audio_type == "audio/webm":
        return content.startswith(bytes.fromhex("1A45DFA3"))
    if audio_type in {"audio/wav", "audio/x-wav"}:
        return content.startswith(b"RIFF") and content[8:12] == b"WAVE"
    if audio_type == "audio/mp4":
        return content[4:8] == b"ftyp"
    if audio_type == "audio/ogg":
        return content.startswith(b"OggS")
    return content.startswith(b"ID3") or (
        len(content) > 1 and content[0] == 255 and content[1] & 224 == 224
    )


def response_for(db, row, languages=("en", "mr")):
    observations = rows_for(db, row.id)
    card = db.scalar(select(Card).where(Card.handover_id == row.id))
    trace = []
    for entry in row.trace:
        if entry["step"] == "extraction":
            transcript = row.transcript or next(
                (item["result"]["text"] for item in row.trace if item["step"] == "asr"), ""
            )
            grounded = []
            for item in entry["result"]["observations"]:
                span = evidence_span(transcript, item["evidence_quote"])
                quote = transcript[span[0] : span[1]] if span is not None else None
                grounded.append(item | {"evidence_quote": quote})
            entry = entry | {"result": {"observations": grounded}}
        trace.append(entry)
    return serialize(
        row,
        "id",
        "child_id",
        "status",
        "transcript",
        "created_at",
        "approved_at",
        "needs_rerecord",
        "teacher_edited",
    ) | {
        "trace": trace,
        "has_audio": bool(row.audio_path),
        "sample": row.audio_filename
        if not row.audio_path and row.audio_filename in load_data("samples.json")
        else None,
        "card_id": card.id if card else None,
        "observations": [serialize(obs, *OBS_FIELDS) for obs in observations],
        "preview": render_card(
            db.get(Child, row.child_id),
            db.get(Centre, row.from_centre_id),
            row,
            observations,
            card.lang_pair if card else languages,
        ),
    }


def note_input(audio, text, sample, hint):
    if hint not in {"en", "hi", "mr", "mixed", "auto"}:
        raise HTTPException(422, "Unknown language hint.")
    value = text.strip() if text else ""
    if len(value) > 6000 or sum(map(bool, (audio, value, sample))) != 1:
        raise HTTPException(422, "Submit one audio recording, sample or typed note.")
    if sample:
        if sample not in load_data("samples.json"):
            raise HTTPException(422, "Unknown sample.")
        return None, sample, None
    if not audio:
        return None, None, value
    audio_type = (audio.content_type or "").split(";")[0]
    if audio_type not in AUDIO_TYPES:
        raise HTTPException(415, "Unsupported audio format.")
    content = audio.file.read(AUDIO_LIMIT + 1)
    if not content or len(content) > AUDIO_LIMIT:
        raise HTTPException(413, "Audio must be between one byte and 5 MB.")
    if not audio_signature(content, audio_type):
        raise HTTPException(415, "Audio content does not match the declared format.")
    extension = mimetypes.guess_extension(audio_type) or ".webm"
    directory = Path("storage/audio")
    directory.mkdir(parents=True, exist_ok=True)
    path = directory / (secrets.token_hex(20) + extension)
    path.write_bytes(content)
    return str(path), Path(audio.filename or path.name).name[:250], None


def require_consent(db, handover):
    if db.get(Child, handover.child_id).consent_status != "granted":
        raise HTTPException(409, "Guardian consent is required.")


def valid_start(value: datetime | None):
    if value is None:
        return None
    start = value.astimezone(UTC).replace(tzinfo=None) if value.tzinfo else value
    now = utc_now()
    return (
        min(start, now) if now - timedelta(days=7) <= start <= now + timedelta(minutes=5) else None
    )


@router.get("", response_model=list[HandoverSummary])
def list_handovers(actor: Actor, db: Db):
    query = select(Handover).where(Handover.from_centre_id == actor.centre_id)
    return [
        serialize(row, "id", "child_id", "created_at", "status")
        for row in db.scalars(query.order_by(Handover.created_at.desc()))
    ]


@router.post("", status_code=201, response_model=HandoverOut)
def create_handover(
    actor: Actor,
    db: Db,
    child_id: int = Form(),
    audio: UploadFile | None = None,
    text: str | None = Form(None),
    sample: str | None = Form(None),
    hint: str = Form("en"),
    submission_key: str | None = Form(None, max_length=64),
    recording_started_at: Annotated[datetime | None, Form()] = None,
):
    child = child_for(db, actor, child_id)
    if child.consent_status != "granted":
        raise HTTPException(409, "Guardian consent is required.")
    key = submission_key and f"{actor.id}:{submission_key}"
    if key and len(key) > 64:
        raise HTTPException(422, "Submission key is too long.")
    if key:
        existing = db.scalar(select(Handover).where(Handover.submission_key == key))
        if existing:
            if existing.child_id != child_id:
                raise HTTPException(409, "Submission key already belongs to another child.")
            return response_for(db, existing)
    path, filename, transcript = note_input(audio, text, sample, hint)
    row = Handover(
        child_id=child.id,
        from_teacher_id=actor.id,
        from_centre_id=actor.centre_id,
        audio_path=path,
        audio_filename=filename,
        transcript=transcript,
        language_hint=hint,
        submission_key=key,
        recording_started_at=valid_start(recording_started_at),
    )
    db.add(row)
    try:
        db.flush()
        audit(db, actor.id, "handover_created", f"handover:{row.id}")
        db.commit()
    except IntegrityError as error:
        db.rollback()
        if path:
            Path(path).unlink(missing_ok=True)
        existing = (
            db.scalar(select(Handover).where(Handover.submission_key == key)) if key else None
        )
        if existing and existing.child_id == child_id:
            return response_for(db, existing)
        raise HTTPException(409, "Could not save the note.") from error
    return response_for(db, row)


@router.get("/{handover_id}", response_model=HandoverOut)
def get_handover(handover_id: int, actor: Actor, db: Db):
    return response_for(db, handover_for(db, actor, handover_id))


@router.get("/{handover_id}/audio")
def get_audio(handover_id: int, actor: Actor, db: Db):
    row = handover_for(db, actor, handover_id)
    require_consent(db, row)
    if not row.audio_path or not Path(row.audio_path).exists():
        raise HTTPException(404, "Recording unavailable.")
    return FileResponse(row.audio_path, headers={"Cache-Control": "no-store"})


@router.post("/{handover_id}/process", response_model=HandoverOut)
def process_handover(handover_id: int, actor: Actor, db: Db):
    row = handover_for(db, actor, handover_id)
    require_consent(db, row)
    if row.status != "draft":
        return response_for(db, row)
    claim = db.execute(
        update(Handover)
        .where(Handover.id == row.id, Handover.status == "draft")
        .values(status="processing")
    )
    if claim.rowcount != 1:
        db.rollback()
        return response_for(db, row)
    db.commit()
    asr_name = "mock" if row.transcript or not row.audio_path else settings.asr

    def progress(entries):
        row.trace = list(entries)
        db.commit()

    try:
        transcript = asr_provider(asr_name).transcribe(
            text=row.transcript,
            filename=Path(row.audio_path).name if row.audio_path else row.audio_filename,
            audio=Path(row.audio_path).read_bytes() if row.audio_path else None,
            hint=row.language_hint or "auto",
        )
        result = process(
            transcript,
            extractor(settings.llm),
            translator=backtranslator(settings.backtranslation),
            progress=progress,
        )
    except (ProviderError, httpx.HTTPError, KeyError, TypeError) as error:
        row.status = "draft"
        db.commit()
        raise HTTPException(
            502, "Could not process the note with the configured provider."
        ) from error
    except ValueError as error:
        row.status = "draft"
        db.commit()
        message = (
            str(error)
            if type(error) is ValueError
            else "The provider returned an invalid structured response."
        )
        raise HTTPException(422, message) from error
    except Exception:
        row.status = "draft"
        db.commit()
        raise
    row.transcript = transcript.text
    row.language_detected = transcript.language
    row.asr_provider = asr_name
    row.llm_provider = settings.llm
    row.trace = result.trace
    row.needs_rerecord = result.needs_rerecord
    row.status = "needs_review"
    db.execute(delete(Observation).where(Observation.handover_id == row.id))
    for item in result.observations:
        db.add(Observation(handover_id=row.id, **item.model_dump()))
    audit(db, actor.id, "handover_processed", f"handover:{row.id}")
    db.commit()
    logger.info(
        "%s",
        json.dumps(
            {
                "event": "handover_processed",
                "asr": asr_name,
                "extractor": settings.llm,
                "observation_count": len(result.observations),
                "needs_rerecord": result.needs_rerecord,
            }
        ),
    )
    return response_for(db, row)


@router.post("/{handover_id}/validate", response_model=HandoverOut)
def validate_handover(handover_id: int, body: Approval, actor: Actor, db: Db):
    row = handover_for(db, actor, handover_id)
    require_consent(db, row)
    if row.status != "needs_review" or len(set(body.languages)) != 2:
        raise HTTPException(409, "Choose two different languages for a handover in review.")
    flags = check_translation(rows_for(db, row.id), body.languages)
    row.trace = [entry for entry in row.trace if entry["step"] != "backtranslation"] + [
        {"step": "backtranslation", "passed": not flags, "flags": flags},
    ]
    db.commit()
    return response_for(db, row, body.languages)


def check_translation(observations, languages):
    try:
        return validate_translation(
            observations, languages, backtranslator(settings.backtranslation)
        )
    except (ProviderError, httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise HTTPException(502, "Translation verification could not finish. Try again.") from error


@router.patch("/{handover_id}/observations", response_model=HandoverOut)
def edit_observations(handover_id: int, body: Edits, actor: Actor, db: Db):
    row = handover_for(db, actor, handover_id)
    require_consent(db, row)
    if row.status != "needs_review":
        raise HTTPException(409, "Only notes in review can be edited.")
    desired = {item.skill_id: item.status for item in body.observations}
    if len(desired) != len(body.observations) or not desired.keys() <= TAXONOMY.keys():
        raise HTTPException(422, "Choose distinct skills from the catalogue.")
    existing = {obs.skill_id: obs for obs in rows_for(db, row.id)}
    for skill_id, obs in existing.items():
        if skill_id not in desired:
            db.delete(obs)
        elif desired[skill_id] != obs.status:
            obs.status = desired[skill_id]
            obs.source = "teacher"
            obs.validator_notes = [*obs.validator_notes, "Status confirmed by the teacher."]
    for skill_id in desired.keys() - existing.keys():
        db.add(
            Observation(
                handover_id=row.id,
                skill_id=skill_id,
                status=desired[skill_id],
                source="teacher",
                validator_notes=["Added by the teacher."],
            )
        )
    row.teacher_edited = (
        row.teacher_edited
        or desired != {key: obs.status for key, obs in existing.items()}
        or any(obs.source == "teacher" for obs in existing.values())
    )
    audit(db, actor.id, "observations_edited", f"handover:{row.id}")
    db.commit()
    return response_for(db, row)


@router.post("/{handover_id}/approve", response_model=HandoverOut)
def approve(handover_id: int, body: Approval, actor: Actor, db: Db):
    row = handover_for(db, actor, handover_id)
    require_consent(db, row)
    if row.status in {"approved", "shared"}:
        return response_for(db, row)
    if row.status != "needs_review" or row.needs_rerecord:
        raise HTTPException(409, "Finish processing and resolve the recording warning first.")
    if len(set(body.languages)) != 2:
        raise HTTPException(422, "Choose two different languages.")
    observations = rows_for(db, row.id)
    if not observations:
        raise HTTPException(409, "Add at least one skill before approving.")
    flags = check_translation(observations, body.languages)
    if flags:
        row.trace = [entry for entry in row.trace if entry["step"] != "backtranslation"] + [
            {"step": "backtranslation", "passed": False, "flags": flags},
        ]
        db.commit()
        raise HTTPException(409, {"message": "Translation mismatch", "flags": flags})
    accepted = db.execute(
        update(Handover)
        .where(
            Handover.id == row.id,
            Handover.status == "needs_review",
        )
        .values(status="approved", approved_at=utc_now())
    )
    if accepted.rowcount != 1:
        db.rollback()
        return response_for(db, row)
    db.add(Card(handover_id=row.id, lang_pair=list(body.languages)))
    audit(db, actor.id, "handover_approved", f"handover:{row.id}")
    db.commit()
    return response_for(db, row)


@router.post("/{handover_id}/rerecord", response_model=HandoverOut)
def rerecord(
    handover_id: int,
    actor: Actor,
    db: Db,
    audio: UploadFile | None = None,
    text: str | None = Form(None),
    sample: str | None = Form(None),
    hint: str = Form("en"),
):
    row = handover_for(db, actor, handover_id)
    require_consent(db, row)
    if row.status not in {"draft", "needs_review"}:
        raise HTTPException(409, "This handover can no longer be replaced.")
    path, filename, transcript = note_input(audio, text, sample, hint)
    old_path = row.audio_path
    row.audio_path, row.audio_filename, row.transcript = path, filename, transcript
    row.status, row.language_hint, row.trace = "draft", hint, []
    row.asr_provider = row.llm_provider = row.language_detected = None
    row.needs_rerecord = row.teacher_edited = False
    db.execute(delete(Observation).where(Observation.handover_id == row.id))
    db.commit()
    if old_path:
        Path(old_path).unlink(missing_ok=True)
    return response_for(db, row)
