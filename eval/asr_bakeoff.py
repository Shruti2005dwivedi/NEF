"""Compare ASR providers on consented synthetic audio with adjacent .txt references."""
import argparse
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "api"))

from app.config import settings  # noqa: E402
from app.services.providers import asr_provider  # noqa: E402


def tokens(text: str) -> list[str]:
    return re.sub(r"[^\w\s\u0900-\u097F]", " ", unicodedata.normalize("NFC", text).casefold()).split()


def edits(reference: list[str], hypothesis: list[str]) -> int:
    previous = list(range(len(hypothesis) + 1))
    for index, word in enumerate(reference, start=1):
        current = [index]
        for column, other in enumerate(hypothesis, start=1):
            current.append(min(current[-1] + 1, previous[column] + 1,
                               previous[column - 1] + (word != other)))
        previous = current
    return previous[-1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("audio", type=Path, nargs="+")
    parser.add_argument("--language", choices=["en", "hi", "mr", "mixed", "auto"], default="auto")
    args = parser.parse_args()
    providers = [name for name, key in (("sarvam", settings.sarvam_api_key),
                                       ("groq_whisper", settings.groq_api_key)) if key]
    if not providers:
        parser.error("Set SARVAM_API_KEY or GROQ_API_KEY to run a provider bake-off.")
    results = {}
    for name in providers:
        provider = asr_provider(name)
        per_clip = []
        for path in args.audio:
            reference = tokens(path.with_suffix(".txt").read_text(encoding="utf-8"))
            if not reference:
                parser.error(f"Empty reference for {path.name}.")
            transcript = provider.transcribe(filename=path.name, audio=path.read_bytes(),
                                             hint=args.language, text=None)
            distance = edits(reference, tokens(transcript.text))
            per_clip.append({"clip": path.name, "words": len(reference), "edits": distance,
                             "wer": distance / len(reference)})
        results[name] = {"clips": per_clip,
                         "wer": sum(item["edits"] for item in per_clip) / sum(item["words"] for item in per_clip)}
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
