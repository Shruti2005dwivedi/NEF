import math
import subprocess
import wave
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO

import httpx

from app.services.asr.base import Transcript, Word
from app.services.provider_http import ProviderError, provider_json, require_key

SAMPLE_RATE = 16000
CHUNK_SECONDS = 28
CHUNK_BYTES = SAMPLE_RATE * 2 * CHUNK_SECONDS


def decode_chunks(audio: bytes) -> list[bytes]:
    try:
        decoded = subprocess.run(
            [
                "ffmpeg",
                "-nostdin",
                "-v",
                "error",
                "-protocol_whitelist",
                "pipe",
                "-i",
                "pipe:0",
                "-map",
                "0:a:0",
                "-ac",
                "1",
                "-ar",
                str(SAMPLE_RATE),
                "-t",
                "91",
                "-f",
                "s16le",
                "pipe:1",
            ],
            input=audio,
            capture_output=True,
            timeout=12,
            check=True,
        ).stdout
    except FileNotFoundError as error:
        raise ProviderError("FFmpeg is required for Sarvam audio processing.") from error
    except (subprocess.SubprocessError, OSError) as error:
        raise ValueError("The recording could not be decoded. Try recording again.") from error
    if not decoded or len(decoded) > SAMPLE_RATE * 2 * 90:
        raise ValueError("The recording must be 90 seconds or shorter.")
    files = []
    for offset in range(0, len(decoded), CHUNK_BYTES):
        wav = BytesIO()
        with wave.open(wav, "wb") as handle:
            handle.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
            handle.writeframes(decoded[offset : offset + CHUNK_BYTES])
        files.append(wav.getvalue())
    return files


class Sarvam:
    def __init__(self, key: str, model: str):
        self.key = require_key(key, "SARVAM_API_KEY")
        self.model = model

    def transcribe(
        self, *, filename: str | None, audio: bytes | None, text: str | None, hint: str
    ) -> Transcript:
        if not audio:
            raise ValueError("An audio file is required.")
        language = f"{hint}-IN" if hint in {"en", "hi", "mr"} else "unknown"
        chunks = decode_chunks(audio)

        def request(chunk: bytes):
            data = {"model": self.model, "language_code": language}
            if self.model.startswith("saaras:v4"):
                data |= {
                    "timestamp_granularity": "word",
                    "mode": "codemix" if hint == "mixed" else "transcribe",
                }
            else:
                data["with_timestamps"] = "true"
            return provider_json(
                httpx.post(
                    "https://api.sarvam.ai/speech-to-text",
                    headers={"api-subscription-key": self.key},
                    data=data,
                    files={"file": ("recording.wav", chunk, "audio/wav")},
                    timeout=20,
                )
            )

        with ThreadPoolExecutor(max_workers=min(4, len(chunks))) as pool:
            responses = list(pool.map(request, chunks))
        words, segments, texts, confidences = [], [], [], []
        detected = set()
        for index, payload in enumerate(responses):
            offset = index * CHUNK_SECONDS
            texts.append(payload["transcript"].strip())
            code = payload.get("language_code")
            if code:
                detected.add(code.split("-")[0])
            for span in payload.get("words") or []:
                start = span.get("start") if "start" in span else span.get("start_time")
                end = span.get("end") if "end" in span else span.get("end_time")
                label = span.get("word") or span.get("text")
                if label and isinstance(start, (float, int)) and isinstance(end, (float, int)):
                    words.append(
                        Word(
                            text=label,
                            start_ms=round((offset + start) * 1000),
                            end_ms=round((offset + end) * 1000),
                        )
                    )
            timing = payload.get("timestamps") or {}
            for label, start, end in zip(
                timing.get("words", []),
                timing.get("start_time_seconds", []),
                timing.get("end_time_seconds", []),
                strict=True,
            ):
                segments.append(
                    Word(
                        text=label,
                        start_ms=round((offset + start) * 1000),
                        end_ms=round((offset + end) * 1000),
                    )
                )
            confidence = payload.get("confidence")
            if (
                isinstance(confidence, (float, int))
                and math.isfinite(confidence)
                and 0 <= confidence <= 1
            ):
                confidences.append(confidence)
        return Transcript(
            text=" ".join(filter(None, texts)),
            language=("mixed" if len(detected) > 1 else next(iter(detected), hint)),
            confidence=min(confidences) if confidences else None,
            words=words,
            segments=segments,
        )
