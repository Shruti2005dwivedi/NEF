import re
from typing import Any

from pydantic import BaseModel, Field, ValidationError

from app.services.asr.base import Transcript
from app.services.extract.base import Candidate, Extraction, Extractor
from app.services.taxonomy import TAXONOMY
from app.services.validators.backtranslate import STATUS_LABELS, MockBacktranslation
from app.services.validators.banned_terms import has_banned_terms
from app.services.validators.evidence import evidence_span
from app.services.validators.lexicon import negated
from app.services.validators.three_state import require_positive_cue


class Observation(Candidate):
    source: str = "ai"
    start_ms: int | None = None
    end_ms: int | None = None
    validator_notes: list[str] = Field(default_factory=list)


class Result(BaseModel):
    transcript: Transcript
    observations: list[Observation]
    trace: list[dict[str, Any]]
    needs_rerecord: bool
    approval_blocked: bool


def extract_with_retry(extractor: Extractor, transcript: str) -> Extraction:
    for attempt in range(2):
        try:
            result = extractor.extract(transcript)
            checked = Extraction.model_validate(result)
            if any(row.skill_id not in TAXONOMY for row in checked.observations):
                raise ValueError("Extraction contains an unknown skill.")
            return checked
        except (ValidationError, ValueError):
            if attempt:
                raise
    raise AssertionError("Extraction retry did not complete.")


def validate_translation(observations, languages, translator) -> list[dict]:
    flags = []
    for row in observations:
        for language in set(languages) - {"en"}:
            label = TAXONOMY[row.skill_id]["labels"][language]
            line = f"{STATUS_LABELS[row.status][language]} · {label}"
            if translator.status(line, language) != row.status or has_banned_terms(line):
                flags.append({"skill_id": row.skill_id, "language": language})
    return flags


def process(
    transcript: Transcript, extractor: Extractor, languages=("en", "mr"), translator=None
) -> Result:
    rerecord = transcript.confidence is not None and transcript.confidence < 0.65
    trace = [{"step": "asr", "result": transcript.model_dump(), "passed": not rerecord}]
    extraction = extract_with_retry(extractor, transcript.text)
    trace.append({"step": "extraction", "result": extraction.model_dump(), "passed": True})
    observations: dict[str, Observation] = {}
    word_spans = list(re.finditer(r"\S+", transcript.text))
    for candidate in extraction.observations:
        skill_id = candidate.skill_id
        span = evidence_span(transcript.text, candidate.evidence_quote)
        trace.append({"step": "evidence", "skill_id": skill_id, "passed": span is not None})
        if span is None:
            continue
        start, end = span
        quote = transcript.text[start:end]
        surrounding = re.split(r"(?<=[.?!।])\s*", transcript.text[:start])[-1] + quote
        if quote[-1] not in ".?!।":
            surrounding += re.split(r"[.?!।]", transcript.text[end:], maxsplit=1)[0]
        status = require_positive_cue(candidate.status, quote)
        notes = []
        trace.append({"step": "positive_cue", "skill_id": skill_id, "passed": status == candidate.status})
        if status != candidate.status:
            notes.append("Positive evidence cue missing or inconsistent.")
        blocked = negated(surrounding)
        trace.append({"step": "negation", "skill_id": skill_id, "passed": not blocked})
        if blocked:
            status = "not_assessed"
            notes.append("Negation or an untried activity was reported.")
        labels = TAXONOMY[skill_id]["labels"]
        clean = not any(has_banned_terms(label) for label in labels.values())
        trace.append({"step": "banned_terms", "skill_id": skill_id, "passed": clean})
        if not clean:
            continue
        aligned = [word for match, word in zip(word_spans, transcript.words)
                   if match.start() < end and match.end() > start and match.group() == word.text]
        row = Observation(
            skill_id=skill_id, status=status, evidence_quote=quote, confidence=candidate.confidence,
            start_ms=aligned[0].start_ms if aligned else None,
            end_ms=aligned[-1].end_ms if aligned else None, validator_notes=notes,
        )
        earlier = observations.get(skill_id)
        if earlier is None or status == "not_assessed":
            observations[skill_id] = row
    flags = validate_translation(list(observations.values()), languages, translator or MockBacktranslation())
    trace.append({"step": "backtranslation", "passed": not flags, "flags": flags})
    return Result(
        transcript=transcript, observations=list(observations.values()), trace=trace,
        needs_rerecord=rerecord, approval_blocked=rerecord or bool(flags),
    )
