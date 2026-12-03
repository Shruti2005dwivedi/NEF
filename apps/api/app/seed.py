import json

from sqlalchemy.orm import Session

from app.config import DATA_DIR
from app.deps import engine
from app.models import Skill


def seed() -> None:
    taxonomy = json.loads((DATA_DIR / "taxonomy.json").read_text(encoding="utf-8"))
    with Session(engine) as session:
        for entry in taxonomy:
            session.merge(Skill(**entry))
        session.commit()


if __name__ == "__main__":
    seed()
