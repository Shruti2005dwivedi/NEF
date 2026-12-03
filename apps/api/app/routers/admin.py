import json
from collections import Counter
from pathlib import Path
from statistics import median

from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.config import settings
from app.models import Handover
from app.routers.common import Actor, Db
from app.services.synthetic_baseline import summarize_synthetic
from app.services.taxonomy import load_data

router = APIRouter(prefix="/admin")


def is_admin(actor):
    allowed = {email.strip().casefold() for email in settings.admin_emails.split(",")}
    return actor.email.casefold() in allowed


def require_admin(actor):
    if not is_admin(actor):
        raise HTTPException(403, "Admin access is required.")


@router.get("/stats")
def stats(actor: Actor, db: Db):
    require_admin(actor)
    handovers = list(db.scalars(select(Handover).where(Handover.from_centre_id == actor.centre_id)))
    approved = [row for row in handovers if row.approved_at]
    minutes = [
        max(0, (row.approved_at - (row.recording_started_at or row.created_at)).total_seconds())
        / 60
        for row in approved
    ]
    catches = Counter()
    for row in handovers:
        for entry in row.trace:
            if not entry["passed"]:
                catches[entry["step"]] += 1
    return {
        "handovers": len(handovers),
        "approval_rate": len(approved) / len(handovers) if handovers else 0,
        "median_approval_minutes": median(minutes) if minutes else None,
        "languages": dict(
            Counter(row.language_detected for row in handovers if row.language_detected)
        ),
        "validator_catches": dict(catches),
    }


@router.get("/eval")
def evaluation(actor: Actor):
    require_admin(actor)
    path = Path(settings.eval_results)
    if not path.is_file():
        raise HTTPException(404, "Run the synthetic evaluation to generate a report.")
    return json.loads(path.read_text(encoding="utf-8"))


@router.get("/synthetic-baseline/{sample}")
def synthetic_baseline(sample: str, actor: Actor):
    note = load_data("samples.json").get(sample)
    if not note:
        raise HTTPException(404, "Choose a built-in synthetic sample.")
    return summarize_synthetic(note["text"])
