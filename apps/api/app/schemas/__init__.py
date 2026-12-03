from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.services.extract.base import Status

Language = Literal["en", "hi", "mr"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Login(Input):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class ChildInput(Input):
    first_name: str = Field(min_length=1, max_length=80, pattern=r"^[^\s\d@]+$")
    age_band: Literal["5–7", "8–10", "11–12", "unknown"]
    home_language: Language


class Consent(Input):
    granted: bool


class Edit(Input):
    skill_id: str = Field(max_length=48)
    status: Status


class Edits(Input):
    observations: list[Edit] = Field(max_length=50)


class Approval(Input):
    languages: tuple[Language, Language]


class Share(Input):
    days: int = Field(default=1, ge=1, le=7)


class FollowUpInput(Input):
    text: str = Field(min_length=1, max_length=500)


class TeacherOut(BaseModel):
    id: int
    name: str
    email: str
    centre: str
    centre_id: int
    language_pref: Language
    is_admin: bool


class ChildOut(BaseModel):
    id: int
    first_name: str
    pseudonym_code: str
    age_band: str
    home_language: Language
    consent_status: str
    consent_at: datetime | None
    centre_id: int


class CentreOut(BaseModel):
    id: int
    name: str
    area: str
    city: str


class SkillOut(BaseModel):
    id: str
    labels: dict[Language, str]
    probe_activity: dict[Language, str]
    level: int
    prerequisites: list[str]


class HandoverSummary(BaseModel):
    id: int
    child_id: int
    status: str
    created_at: datetime


class ObservationOut(BaseModel):
    skill_id: str
    status: Status
    evidence_quote: str
    confidence: float | None
    start_ms: int | None
    end_ms: int | None
    source: str
    validator_notes: list[str]


class SkillLabel(BaseModel):
    skill_id: str
    label: dict[Language, str]


class CardGroup(BaseModel):
    status: Status
    label: dict[Language, str]
    skills: list[SkillLabel]


class ProbeOut(BaseModel):
    skill_id: str
    activity: dict[Language, str]


class CardOut(BaseModel):
    first_name: str
    from_centre: str
    date: datetime | None
    languages: list[Language]
    groups: list[CardGroup]
    probes: list[ProbeOut]
    footer: dict[Language, str]


class TraceOut(BaseModel):
    step: str
    passed: bool
    skill_id: str | None = None
    result: Any = None
    flags: list[dict[str, str]] | None = None


class HandoverOut(HandoverSummary):
    transcript: str | None
    trace: list[TraceOut]
    needs_rerecord: bool
    teacher_edited: bool
    has_audio: bool
    sample: str | None
    card_id: int | None
    observations: list[ObservationOut]
    preview: CardOut


class SessionOut(BaseModel):
    access_token: str
    token_type: Literal["bearer"]


class SharedOut(BaseModel):
    code: str
    url: str
    qr_png: str
    expires_at: datetime


class IssuedShareOut(SharedOut):
    token: str
