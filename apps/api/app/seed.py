import argparse
import json

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import DATA_DIR
from app.deps import engine
from app.models import Card, Centre, Child, Handover, Observation, Skill, Teacher, utc_now
from app.security import password_hash
from app.services.asr.mock import MockASR
from app.services.extract.rule_based import RuleBased
from app.services.validators.pipeline import process

SENDER = "demo@shikshasetu.test"
RECEIVER = "receiver@shikshasetu.test"


def demo_account(session, email, teacher_name, centre_name, area, language):
    teacher = session.scalar(select(Teacher).where(Teacher.email == email))
    if teacher:
        return teacher, False
    centre = session.scalar(select(Centre).where(Centre.name == centre_name))
    if centre is None:
        centre = Centre(name=centre_name, area=area, city="Pune")
        session.add(centre)
        session.flush()
    teacher = Teacher(
        name=teacher_name,
        email=email,
        centre_id=centre.id,
        language_pref=language,
        password_hash=password_hash("learning-demo"),
    )
    session.add(teacher)
    session.flush()
    return teacher, True


def seed_demo(session):
    sender, created = demo_account(
        session, SENDER, "Asha", "Udaan Learning Centre", "Hadapsar", "en"
    )
    demo_account(session, RECEIVER, "Kiran", "Nayi Disha Learning Centre", "Wakad", "hi")
    if created:
        for name, code, language in (
            ("Meera", "MEERA001", "mr"),
            ("Aman", "AMAN0001", "hi"),
            ("Tara", "TARA0001", "en"),
        ):
            session.add(
                Child(
                    first_name=name,
                    pseudonym_code=code,
                    age_band="5–7",
                    home_language=language,
                    centre_id=sender.centre_id,
                    consent_status="granted",
                    consent_at=utc_now(),
                )
            )
        session.flush()

    for code, sample, is_approved in (
        ("MEERA001", "marathi.webm", True),
        ("TARA0001", "mixed.webm", False),
    ):
        child = session.scalar(select(Child).where(Child.pseudonym_code == code))
        key = f"demo:seed:{code}"
        if (
            not child
            or child.centre_id != sender.centre_id
            or child.consent_status != "granted"
            or session.scalar(select(Handover.id).where(Handover.submission_key == key))
        ):
            continue
        result = process(MockASR().transcribe(filename=sample), RuleBased())
        handover = Handover(
            child_id=child.id,
            from_teacher_id=sender.id,
            from_centre_id=sender.centre_id,
            submission_key=key,
            audio_filename=sample,
            transcript=result.transcript.text,
            asr_provider="mock",
            llm_provider="rule_based",
            language_detected=result.transcript.language,
            trace=result.trace,
            status="approved" if is_approved else "needs_review",
            approved_at=utc_now() if is_approved else None,
        )
        session.add(handover)
        session.flush()
        session.add_all(
            Observation(handover_id=handover.id, **row.model_dump()) for row in result.observations
        )
        if is_approved:
            session.add(Card(handover_id=handover.id, lang_pair=["en", "mr"]))


def seed(demo: bool = False) -> None:
    taxonomy = json.loads((DATA_DIR / "taxonomy.json").read_text(encoding="utf-8"))
    with Session(engine) as session:
        for entry in taxonomy:
            session.merge(Skill(**entry))
        session.flush()
        if demo:
            seed_demo(session)
        session.commit()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--demo", action="store_true")
    seed(parser.parse_args().demo)
