import secrets
from datetime import timedelta

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy import delete, select

from app.models import AuditLog, Card, Centre, Child, FollowUp, Handover, Teacher, utc_now
from app.routers.admin import is_admin
from app.routers.common import Actor, Db, audit, child_for, rows_for, serialize
from app.schemas import (
    CentreOut,
    ChildInput,
    ChildOut,
    Consent,
    FollowUpInput,
    Login,
    SessionOut,
    SkillOut,
    TeacherOut,
)
from app.security import password_hash, signed_token, verify_password
from app.services.taxonomy import TAXONOMY

router = APIRouter()
DUMMY_HASH = password_hash("invalid-account")
CHILD_FIELDS = (
    "id",
    "first_name",
    "pseudonym_code",
    "age_band",
    "home_language",
    "consent_status",
    "consent_at",
    "centre_id",
)


@router.post("/auth/login", response_model=SessionOut)
def login(body: Login, db: Db):
    teacher = db.scalar(select(Teacher).where(Teacher.email == body.email.lower()))
    valid = verify_password(body.password, teacher.password_hash if teacher else DUMMY_HASH)
    if not teacher or not valid:
        raise HTTPException(401, "Email or password is incorrect.")
    return {
        "access_token": signed_token(teacher.id, "teacher", timedelta(hours=8)),
        "token_type": "bearer",
    }


@router.get("/me", response_model=TeacherOut)
def me(actor: Actor, db: Db):
    return serialize(actor, "id", "name", "email", "centre_id", "language_pref") | {
        "centre": db.get(Centre, actor.centre_id).name,
        "is_admin": is_admin(actor),
    }


@router.get("/centres", response_model=list[CentreOut])
def centres(db: Db):
    return [serialize(row, "id", "name", "area", "city") for row in db.scalars(select(Centre))]


@router.get("/children", response_model=list[ChildOut])
def children(actor: Actor, db: Db, centre: int | None = None):
    if centre is not None and centre != actor.centre_id:
        return []
    query = select(Child).where(Child.centre_id == actor.centre_id).order_by(Child.first_name)
    return [serialize(row, *CHILD_FIELDS) for row in db.scalars(query)]


@router.post("/children", status_code=201, response_model=ChildOut)
def create_child(body: ChildInput, actor: Actor, db: Db):
    row = Child(
        **body.model_dump(), centre_id=actor.centre_id, pseudonym_code=secrets.token_hex(5).upper()
    )
    db.add(row)
    db.flush()
    audit(db, actor.id, "child_created", f"child:{row.id}")
    db.commit()
    return serialize(row, *CHILD_FIELDS)


@router.get("/children/{child_id}", response_model=ChildOut)
def child(child_id: int, actor: Actor, db: Db):
    return serialize(child_for(db, actor, child_id), *CHILD_FIELDS)


@router.patch("/children/{child_id}", response_model=ChildOut)
def update_child(child_id: int, body: ChildInput, actor: Actor, db: Db):
    row = child_for(db, actor, child_id)
    for key, value in body.model_dump().items():
        setattr(row, key, value)
    audit(db, actor.id, "child_updated", f"child:{row.id}")
    db.commit()
    return serialize(row, *CHILD_FIELDS)


@router.post("/children/{child_id}/consent", response_model=ChildOut)
def consent(child_id: int, body: Consent, actor: Actor, db: Db):
    row = child_for(db, actor, child_id)
    row.consent_status = "granted" if body.granted else "withdrawn"
    row.consent_at = utc_now()
    if not body.granted:
        ids = select(Handover.id).where(Handover.child_id == row.id)
        for card in db.scalars(select(Card).where(Card.handover_id.in_(ids))):
            card.revoked = True
    audit(db, actor.id, "consent_updated", f"child:{row.id}")
    db.commit()
    return serialize(row, *CHILD_FIELDS)


def timeline_for(db, row):
    previous: set[str] | None = None
    handovers = []
    for handover in db.scalars(
        select(Handover)
        .where(Handover.child_id == row.id)
        .order_by(Handover.created_at, Handover.id)
    ):
        skills = {
            observation.skill_id
            for observation in rows_for(db, handover.id)
            if observation.status == "independent"
        }
        approved = handover.approved_at is not None
        handovers.append(
            serialize(
                handover, "id", "child_id", "status", "created_at", "approved_at", "from_centre_id"
            )
            | {
                "from_centre": db.get(Centre, handover.from_centre_id).name,
                "skills_gained": sorted(skills - previous)
                if approved and previous is not None
                else [],
            }
        )
        if approved:
            previous = skills
    followups = db.scalars(
        select(FollowUp).where(FollowUp.child_id == row.id).order_by(FollowUp.created_at)
    )
    return {
        "handovers": handovers,
        "followups": [
            serialize(item, "id", "text", "created_at")
            | {
                "has_audio": bool(item.audio_path),
            }
            for item in followups
        ],
    }


@router.get("/children/{child_id}/timeline")
def timeline(child_id: int, actor: Actor, db: Db):
    return timeline_for(db, child_for(db, actor, child_id))


@router.get("/children/{child_id}/export")
def export_child(child_id: int, actor: Actor, db: Db):
    row = child_for(db, actor, child_id)
    handovers = db.scalars(select(Handover).where(Handover.child_id == row.id))
    return {
        "child": serialize(row, *CHILD_FIELDS),
        **timeline_for(db, row),
        "notes": [
            serialize(item, "id", "transcript", "created_at")
            | {
                "observations": [
                    serialize(obs, "skill_id", "status", "evidence_quote", "confidence", "source")
                    for obs in rows_for(db, item.id)
                ]
            }
            for item in handovers
        ],
    }


@router.delete("/children/{child_id}", status_code=204)
def remove_child(child_id: int, actor: Actor, db: Db):
    from pathlib import Path

    row = child_for(db, actor, child_id)
    handovers = list(db.scalars(select(Handover).where(Handover.child_id == row.id)))
    cards = list(
        db.scalars(
            select(Card).where(Card.handover_id.in_([handover.id for handover in handovers]))
        )
    )
    followups = list(db.scalars(select(FollowUp).where(FollowUp.child_id == row.id)))
    entities = [f"child:{row.id}"] + [f"handover:{item.id}" for item in handovers]
    entities += [f"card:{item.id}" for item in cards]
    for path in [item.audio_path for item in handovers + followups] + [
        item.pdf_path for item in cards
    ]:
        if path:
            Path(path).unlink(missing_ok=True)
    db.execute(delete(AuditLog).where(AuditLog.entity.in_(entities)))
    db.delete(row)
    db.commit()


@router.post("/children/{child_id}/followups", status_code=201)
def follow_up(child_id: int, body: FollowUpInput, actor: Actor, db: Db):
    row = child_for(db, actor, child_id)
    if row.consent_status != "granted":
        raise HTTPException(409, "Guardian consent is required.")
    item = FollowUp(child_id=row.id, teacher_id=actor.id, text=body.text)
    db.add(item)
    db.commit()
    return serialize(item, "id", "text", "created_at")


@router.get("/children/{child_id}/followups/{followup_id}/audio")
def followup_audio(child_id: int, followup_id: int, actor: Actor, db: Db):
    child = child_for(db, actor, child_id)
    item = db.get(FollowUp, followup_id)
    if (
        child.consent_status != "granted"
        or not item
        or item.child_id != child.id
        or not item.audio_path
    ):
        raise HTTPException(404, "Recording unavailable.")
    return FileResponse(item.audio_path, headers={"Cache-Control": "no-store"})


@router.get("/skills", response_model=list[SkillOut])
def skills(actor: Actor, q: str = ""):
    term = q.strip().casefold()
    return [
        item
        for item in TAXONOMY.values()
        if not term
        or term in item["id"].casefold()
        or any(term in label.casefold() for label in item["labels"].values())
    ]
