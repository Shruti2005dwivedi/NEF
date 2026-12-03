import logging
import re
import secrets
from collections import deque
from datetime import timedelta
from threading import Lock
from time import monotonic
from typing import Annotated

from fastapi import APIRouter, File, HTTPException, Request, Response, UploadFile
from sqlalchemy import select, update

from app.config import settings
from app.models import Card, CardView, Centre, Child, FollowUp, Handover, utc_now
from app.routers.common import Actor, Db, audit, handover_for, rows_for
from app.routers.handovers import note_input
from app.schemas import CardOut, FollowUpInput, IssuedShareOut, Share, SharedOut
from app.security import signed_token, token_digest, token_subject
from app.services.cards.pdf import render_pdf
from app.services.cards.qr import qr_png
from app.services.cards.renderer import render_card

router = APIRouter()
LIMIT = 30
WINDOW = 60
buckets: dict[str, deque[float]] = {}
bucket_lock = Lock()
logging.getLogger("uvicorn.access").disabled = True


def rate_limit(request):
    address = request.client.host if request.client else "unknown"
    now = monotonic()
    with bucket_lock:
        if len(buckets) >= 4096:
            for key in [key for key, events in buckets.items() if now - events[-1] >= WINDOW]:
                del buckets[key]
        if len(buckets) >= 4096 and address not in buckets:
            raise HTTPException(429, "Try again in a minute.")
        events = buckets.setdefault(address, deque())
        while events and now - events[0] >= WINDOW:
            events.popleft()
        if len(events) >= LIMIT:
            raise HTTPException(429, "Try again in a minute.", headers={"Retry-After": "60"})
        events.append(now)


def approved_card(db, actor, card_id):
    row = db.get(Card, card_id)
    if row is None:
        raise HTTPException(404, "Card not found.")
    handover = handover_for(db, actor, row.handover_id)
    if not handover.approved_at:
        raise HTTPException(409, "The teacher must approve the handover first.")
    return row, handover


def card_data(db, row, handover):
    child = db.get(Child, handover.child_id)
    if child.consent_status != "granted":
        raise HTTPException(404, "Card unavailable.")
    return render_card(
        child,
        db.get(Centre, handover.from_centre_id),
        handover,
        rows_for(db, handover.id),
        row.lang_pair,
    )


def link(code):
    return f"{settings.web_origin.rstrip('/')}/card/{code}"


def active(row):
    return row and not row.revoked and row.expires_at and row.expires_at > utc_now()


def resolve(db, credential):
    if len(credential) == 6:
        row = db.scalar(select(Card).where(Card.short_code == credential.upper()))
    else:
        row = db.get(Card, token_subject(credential, "card"))
        if row and not secrets.compare_digest(row.share_token or "", token_digest(credential)):
            row = None
    if not active(row):
        raise HTTPException(404, "This card link is unavailable or expired.")
    return row


@router.get("/cards/{card_id}/pdf")
def card_pdf(card_id: int, actor: Actor, db: Db):
    row, handover = approved_card(db, actor, card_id)
    card = card_data(db, row, handover)
    image = qr_png(link(row.short_code)) if active(row) and row.short_code else None
    return Response(
        render_pdf(card, image),
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="learning-card.pdf"',
            "Cache-Control": "private, no-store",
        },
    )


@router.post("/cards/{card_id}/share", response_model=IssuedShareOut)
def share_card(card_id: int, body: Share, actor: Actor, db: Db):
    row, handover = approved_card(db, actor, card_id)
    card_data(db, row, handover)
    alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
    code = "".join(secrets.choice(alphabet) for _ in range(6))
    while db.scalar(select(Card.id).where(Card.short_code == code)) is not None:
        code = "".join(secrets.choice(alphabet) for _ in range(6))
    duration = timedelta(days=body.days)
    token = signed_token(row.id, "card", duration)
    row.short_code, row.share_token = code, token_digest(token)
    row.expires_at, row.revoked, handover.status = utc_now() + duration, False, "shared"
    audit(db, actor.id, "card_shared", f"card:{row.id}")
    db.commit()
    return {
        "code": code,
        "token": token,
        "url": link(token),
        "qr_png": qr_png(link(token)),
        "expires_at": row.expires_at,
    }


@router.get("/cards/{card_id}/share", response_model=SharedOut | None)
def active_share(card_id: int, actor: Actor, db: Db):
    row, handover = approved_card(db, actor, card_id)
    card_data(db, row, handover)
    if not active(row) or not row.short_code:
        return None
    url = link(row.short_code)
    return {"code": row.short_code, "url": url, "qr_png": qr_png(url), "expires_at": row.expires_at}


@router.post("/cards/{card_id}/revoke")
def revoke_card(card_id: int, actor: Actor, db: Db):
    row, handover = approved_card(db, actor, card_id)
    row.revoked, handover.status = True, "approved"
    audit(db, actor.id, "card_revoked", f"card:{row.id}")
    db.commit()
    return {"revoked": True}


@router.get("/public/card/{credential}", response_model=CardOut)
def public_card(credential: str, request: Request, response: Response, db: Db):
    rate_limit(request)
    row = resolve(db, credential)
    card = card_data(db, row, db.get(Handover, row.handover_id))
    db.add(CardView(card_id=row.id))
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return card


@router.post("/public/card/{credential}/acknowledge")
def acknowledge(credential: str, request: Request, db: Db):
    rate_limit(request)
    row = resolve(db, credential)
    card_data(db, row, db.get(Handover, row.handover_id))
    db.add(CardView(card_id=row.id, acknowledged=True))
    db.commit()
    return {"acknowledged": True}


@router.post("/public/card/{credential}/followups", status_code=201)
def public_followup(credential: str, body: FollowUpInput, request: Request, db: Db):
    rate_limit(request)
    row = resolve(db, credential)
    handover = db.get(Handover, row.handover_id)
    card_data(db, row, handover)
    db.add(FollowUp(child_id=handover.child_id, text=body.text))
    db.commit()
    return {"saved": True}


@router.post("/public/card/{credential}/followups/audio", status_code=201)
def public_followup_audio(
    credential: str, request: Request, db: Db, audio: Annotated[UploadFile, File()]
):
    rate_limit(request)
    row = resolve(db, credential)
    handover = db.get(Handover, row.handover_id)
    card_data(db, row, handover)
    path, _, _ = note_input(audio, None, None, "auto")
    db.add(FollowUp(child_id=handover.child_id, audio_path=path))
    db.commit()
    return {"saved": True}


@router.post("/public/card/{credential}/receive")
def receive_card(credential: str, request: Request, actor: Actor, db: Db):
    rate_limit(request)
    row = resolve(db, credential)
    handover = db.get(Handover, row.handover_id)
    card_data(db, row, handover)
    child = db.get(Child, handover.child_id)
    if handover.to_centre_id == actor.centre_id and child.centre_id == actor.centre_id:
        return {"child_id": child.id}
    if child.centre_id != handover.from_centre_id or handover.to_centre_id:
        raise HTTPException(409, "This handover already has a receiving centre.")
    if actor.centre_id == handover.from_centre_id:
        raise HTTPException(409, "Sign in as a teacher at the receiving centre.")
    code = request.headers.get("X-Child-Code", "").strip().upper()
    if not re.fullmatch(r"[A-Z0-9]{6,16}", code) or not secrets.compare_digest(
        code, child.pseudonym_code
    ):
        raise HTTPException(403, "Confirm the child code with the sending teacher.")
    moved = db.execute(
        update(Child)
        .where(
            Child.id == child.id,
            Child.centre_id == handover.from_centre_id,
            Child.consent_status == "granted",
        )
        .values(centre_id=actor.centre_id)
    )
    if moved.rowcount != 1:
        raise HTTPException(409, "The child’s centre or consent changed. Reload this card.")
    handover.to_centre_id = actor.centre_id
    db.add(CardView(card_id=row.id, viewer_teacher_id=actor.id, acknowledged=True))
    audit(db, actor.id, "handover_received", f"handover:{handover.id}")
    db.commit()
    return {"child_id": child.id}


@router.get("/lookup")
def lookup(pseudonym: str, centre: int, request: Request, db: Db):
    rate_limit(request)
    if not re.fullmatch(r"[A-Za-z0-9]{6,16}", pseudonym):
        raise HTTPException(404, "Active card not found.")
    row = db.scalar(
        select(Card)
        .join(Handover)
        .join(Child)
        .where(
            Child.pseudonym_code == pseudonym.upper(),
            Handover.from_centre_id == centre,
            Child.consent_status == "granted",
            Card.revoked.is_(False),
            Card.expires_at > utc_now(),
        )
        .order_by(Card.id.desc())
        .limit(1)
    )
    if not row or not row.short_code:
        raise HTTPException(404, "Active card not found.")
    return {"code": row.short_code}
