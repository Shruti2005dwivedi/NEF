import json

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import deps, seed
from app.config import DATA_DIR
from app.main import app
from app.models import Skill


def test_default_health():
    response = TestClient(app).get("/health")
    assert response.status_code == 200
    assert response.json()["asr"] == "mock"
    assert response.json()["llm"] == "rule_based"


def test_initial_migration_and_idempotent_seed(tmp_path, monkeypatch):
    engine = deps.build_engine(f"sqlite:///{(tmp_path / 'test.db').as_posix()}")
    monkeypatch.setattr(deps, "engine", engine)
    monkeypatch.setattr(seed, "engine", engine)
    config = Config("alembic.ini")
    command.upgrade(config, "head")
    seed.seed()
    seed.seed()
    with Session(engine) as session:
        assert session.scalar(select(func.count()).select_from(Skill)) == 50
    command.check(config)
    command.downgrade(config, "base")
    engine.dispose()


def test_taxonomy():
    entries = json.loads((DATA_DIR / "taxonomy.json").read_text(encoding="utf-8"))
    ids = {entry["id"] for entry in entries}
    assert len(ids) == len(entries) == 50
    for entry in entries:
        assert set(entry["prerequisites"]) <= ids - {entry["id"]}
        assert entry["level"] in {1, 2, 3, 4}
        for field in ("labels", "probe_activity", "keywords"):
            assert set(entry[field]) == {"en", "hi", "mr"}
            assert all(entry[field].values())
        assert entry["reviewed"] is False
