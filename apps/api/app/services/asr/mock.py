import json
from pathlib import Path

from app.config import DATA_DIR
from app.services.asr.base import Transcript


class MockASR:
    def transcribe(
        self,
        *,
        filename: str | None = None,
        audio: bytes | None = None,
        text: str | None = None,
        hint: str = "en",
    ) -> Transcript:
        if text and text.strip():
            return Transcript(text=text.strip(), language=hint, confidence=1)
        samples = json.loads((DATA_DIR / "samples.json").read_text(encoding="utf-8"))
        sample = samples.get(Path(filename or "").name)
        if sample is None:
            raise ValueError("Mock transcription requires a sample or typed note.")
        return Transcript.model_validate(sample)
