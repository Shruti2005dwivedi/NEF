import wave
from datetime import timedelta
from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import deps, seed
from app.main import app
from app.models import Base, Card, utc_now


@pytest.fixture
def api(tmp_path, monkeypatch):
    engine = deps.build_engine(f"sqlite:///{(tmp_path / 'api.db').as_posix()}")
    monkeypatch.setattr(deps, "engine", engine)
    monkeypatch.setattr(seed, "engine", engine)
    Base.metadata.create_all(engine)
    seed.seed(demo=True)
    with TestClient(app) as client:
        yield client, engine
    engine.dispose()


@pytest.mark.parametrize("languages", [("en", "mr"), ("hi", "en"), ("mr", "hi")])
def test_handover_flow(api, languages):
    client, engine = api
    assert client.get("/children").status_code == 401
    email = "demo@shikshasetu.test"
    assert (
        client.post("/auth/login", json={"email": email, "password": "incorrect"}).status_code
        == 401
    )
    login = client.post("/auth/login", json={"email": email, "password": "learning-demo"})
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    child = client.get("/children", headers=headers).json()[0]
    form = {"child_id": child["id"], "sample": "marathi.webm", "submission_key": "retry-test"}
    created = client.post("/handovers", data=form, headers=headers)
    assert created.status_code == 201
    path = f"/handovers/{created.json()['id']}"
    assert (
        client.post("/handovers", data=form, headers=headers).json()["id"] == created.json()["id"]
    )
    approval = {"languages": languages}
    assert client.post(path + "/approve", json=approval, headers=headers).status_code == 409
    reviewed = client.post(path + "/process", headers=headers).json()
    assert reviewed["status"] == "needs_review"
    assert len(reviewed["observations"]) == 3
    card = client.post(path + "/approve", json=approval, headers=headers).json()
    card_path = f"/cards/{card['card_id']}"
    share = client.post(card_path + "/share", json={"days": 1}, headers=headers).json()
    public_path = "/public/card/" + share["token"]
    public = client.get(public_path).json()
    assert public["languages"] == list(languages)
    assert len(public["groups"]) == 3
    assert "transcript" not in public
    assert client.get("/public/card/" + share["code"]).status_code == 200
    assert client.post(public_path + "/acknowledge").status_code == 200
    assert (
        client.post(public_path + "/followups", json={"text": "Tried the activity."}).status_code
        == 201
    )
    pdf = client.get(card_path + "/pdf", headers=headers)
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF")
    assert client.post(card_path + "/revoke", headers=headers).status_code == 200
    assert client.get(public_path).status_code == 404
    fresh = client.post(card_path + "/share", json={}, headers=headers).json()
    with Session(engine) as session:
        session.scalar(select(Card)).expires_at = utc_now() - timedelta(seconds=1)
        session.commit()
    assert client.get("/public/card/" + fresh["token"]).status_code == 404


def test_receiving_centre_and_audio_followup(api, tmp_path, monkeypatch):
    client, _ = api
    monkeypatch.chdir(tmp_path)

    def headers_for(account):
        token = client.post(
            "/auth/login",
            json={
                "email": f"{account}@shikshasetu.test",
                "password": "learning-demo",
            },
        ).json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    sending = headers_for("demo")
    receiving = headers_for("receiver")
    child = client.get("/children", headers=sending).json()[0]
    draft = client.post(
        "/handovers",
        headers=sending,
        data={
            "child_id": child["id"],
            "sample": "hindi.webm",
        },
    ).json()
    path = f"/handovers/{draft['id']}"
    assert client.post(path + "/process", headers=sending).status_code == 200
    card = client.post(path + "/approve", headers=sending, json={"languages": ["en", "hi"]}).json()
    share = client.post(f"/cards/{card['card_id']}/share", headers=sending, json={}).json()
    public = f"/public/card/{share['token']}"
    assert client.post(public + "/receive", headers=receiving).status_code == 403
    assert (
        client.post(
            public + "/receive",
            headers=receiving
            | {
                "X-Child-Code": child["pseudonym_code"],
            },
        ).status_code
        == 200
    )
    profile = f"/children/{child['id']}"
    assert client.get(profile, headers=sending).status_code == 404
    assert client.get(profile, headers=receiving).status_code == 200
    recording = BytesIO()
    with wave.open(recording, "wb") as audio:
        audio.setparams((1, 2, 8000, 0, "NONE", "not compressed"))
        audio.writeframes(b"\x00\x00" * 800)
    note = client.post(
        public + "/followups/audio",
        files={
            "audio": ("reply.wav", recording.getvalue(), "audio/wav"),
        },
    )
    assert note.status_code == 201
    timeline = client.get(profile + "/timeline", headers=receiving).json()
    assert (
        timeline["handovers"][0]["from_centre_id"]
        != client.get(profile, headers=receiving).json()["centre_id"]
    )
    followup = timeline["followups"][0]
    assert followup["has_audio"]
    result = client.get(f"{profile}/followups/{followup['id']}/audio", headers=receiving)
    assert result.content == recording.getvalue()
