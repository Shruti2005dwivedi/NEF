import argparse
import json

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import DATA_DIR
from app.deps import engine
from app.models import Centre, Child, Skill, Teacher, utc_now
from app.security import password_hash


def seed(demo: bool = False) -> None:
    taxonomy = json.loads((DATA_DIR / "taxonomy.json").read_text(encoding="utf-8"))
    with Session(engine) as session:
        for entry in taxonomy:
            session.merge(Skill(**entry))
        if demo and not session.scalar(
            select(Teacher).where(Teacher.email == "demo@shikshasetu.test")
        ):
            centre = Centre(name="Udaan Learning Centre", area="Hadapsar", city="Pune")
            receiving = Centre(name="Nayi Disha Learning Centre", area="Wakad", city="Pune")
            session.add_all((centre, receiving))
            session.flush()
            session.add(
                Teacher(
                    name="Asha",
                    email="demo@shikshasetu.test",
                    centre_id=centre.id,
                    language_pref="en",
                    password_hash=password_hash("learning-demo"),
                )
            )
            session.add(
                Teacher(
                    name="Kiran",
                    email="receiver@shikshasetu.test",
                    centre_id=receiving.id,
                    language_pref="hi",
                    password_hash=password_hash("learning-demo"),
                )
            )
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
                        centre_id=centre.id,
                        consent_status="granted",
                        consent_at=utc_now(),
                    )
                )
        session.commit()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--demo", action="store_true")
    seed(parser.parse_args().demo)
