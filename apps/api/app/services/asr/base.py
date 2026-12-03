from typing import Protocol

from pydantic import BaseModel, Field


class Word(BaseModel):
    text: str
    start_ms: int = Field(ge=0)
    end_ms: int = Field(ge=0)


class Transcript(BaseModel):
    text: str
    language: str
    confidence: float | None = Field(default=None, ge=0, le=1)
    words: list[Word] = Field(default_factory=list)
    segments: list[Word] = Field(default_factory=list)


class ASR(Protocol):
    def transcribe(
        self, *, filename: str | None, audio: bytes | None, text: str | None, hint: str
    ) -> Transcript: ...
