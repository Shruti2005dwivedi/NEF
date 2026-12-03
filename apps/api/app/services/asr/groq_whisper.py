import math

import httpx

from app.services.asr.base import Transcript, Word
from app.services.provider_http import provider_json, require_key


class GroqWhisper:
    def __init__(self, key: str):
        self.key = require_key(key, "GROQ_API_KEY")

    def transcribe(
        self, *, filename: str | None, audio: bytes | None, text: str | None, hint: str
    ) -> Transcript:
        if not filename or not audio:
            raise ValueError("An audio file is required.")
        data = {
            "model": "whisper-large-v3",
            "response_format": "verbose_json",
            "timestamp_granularities[]": ["word", "segment"],
        }
        if hint in {"en", "hi", "mr"}:
            data["language"] = hint
        response = provider_json(
            httpx.post(
                "https://api.groq.com/openai/v1/audio/transcriptions",
                headers={"Authorization": f"Bearer {self.key}"},
                data=data,
                files={"file": (filename, audio)},
                timeout=20,
            )
        )
        words = [
            Word(
                text=item["word"].strip(),
                start_ms=round(item["start"] * 1000),
                end_ms=round(item["end"] * 1000),
            )
            for item in response.get("words", [])
            if item.get("word", "").strip()
        ]
        segments = [item for item in response.get("segments", []) if "avg_logprob" in item]
        weights = [max(0.01, item["end"] - item["start"]) for item in segments]
        confidence = (
            sum(
                math.exp(min(0, item["avg_logprob"])) * (1 - item.get("no_speech_prob", 0)) * weight
                for item, weight in zip(segments, weights, strict=True)
            )
            / sum(weights)
            if weights
            else None
        )
        language = response.get("language") or hint
        return Transcript(
            text=response["text"].strip(), language=language, confidence=confidence, words=words
        )
