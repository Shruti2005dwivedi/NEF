from typing import Literal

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
