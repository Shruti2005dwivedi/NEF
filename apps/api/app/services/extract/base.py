from typing import Literal, Protocol

from pydantic import BaseModel, ConfigDict, Field


Status = Literal["independent", "with_help", "not_assessed"]


class Candidate(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    skill_id: str
    status: Status
    evidence_quote: str = Field(min_length=1, max_length=1000)
    confidence: float = Field(ge=0, le=1)


class Extraction(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    observations: list[Candidate] = Field(max_length=100)


class Extractor(Protocol):
    def extract(self, transcript: str) -> Extraction: ...
