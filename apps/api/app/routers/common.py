from typing import Annotated

from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import get_db
from app.models import AuditLog, Child, Handover, Observation, Teacher
from app.security import current_teacher

Db = Annotated[Session, Depends(get_db)]
Actor = Annotated[Teacher, Depends(current_teacher)]


def child_for(db, teacher, child_id):
    child = db.get(Child, child_id)
    if child is None or child.centre_id != teacher.centre_id:
        raise HTTPException(404, "Child not found.")
    return child


def handover_for(db, teacher, handover_id):
    handover = db.get(Handover, handover_id)
    if handover is None or handover.from_centre_id != teacher.centre_id:
        raise HTTPException(404, "Handover not found.")
    return handover


def rows_for(db, handover_id):
    return list(
        db.scalars(
            select(Observation)
            .where(Observation.handover_id == handover_id)
            .order_by(Observation.id)
        )
    )


def audit(db, actor, action, entity):
    db.add(AuditLog(actor=actor, action=action, entity=entity))


def serialize(model, *fields):
    return {field: getattr(model, field) for field in fields}
