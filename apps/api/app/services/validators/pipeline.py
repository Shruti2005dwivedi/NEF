import re
from collections.abc import Callable
from typing import Any

from pydantic import BaseModel, Field, ValidationError

from app.services.asr.base import Transcript
from app.services.extract.base import Candidate, Extraction, Extractor
from app.services.taxonomy import TAXONOMY
from app.services.validators.backtranslate import STATUS_LABELS, MockBacktranslation
from app.services.validators.banned_terms import has_banned_terms
from app.services.validators.evidence import evidence_span
from app.services.validators.lexicon import negated
from app.services.validators.three_state import require_positive_cue


class Observation(Candidate):
    source: str = "ai"
    start_ms: int | None = None
    end_ms: int | None = None
    validator_notes: list[str] = Field(default_factory=list)


class Result(BaseModel):
    transcript: Transcript
    observations: list[Observation]
    trace: list[dict[str, Any]]
    needs_rerecord: bool
    approval_blocked: bool


def extract_with_retry(extractor: Extractor, transcript: str) -> Extraction:
    for attempt in range(2):
        try:
            result = extractor.extract(transcript)
            checked = Extraction.model_validate(result)
            if any(row.skill_id not in TAXONOMY for row in checked.observations):
                raise ValueError("Extraction contains an unknown skill.")
            return checked
        except (ValidationError, ValueError):
            if attempt:
                raise
    raise AssertionError("Extraction retry did not complete.")


def validate_translation(observations, languages, translator) -> list[dict]:
    inputs = []
    for row in observations:
        for language in sorted(set(languages) - {"en"}):
            label = TAXONOMY[row.skill_id]["labels"][language]
            line = f"{STATUS_LABELS[row.status][language]} · {label}"
            inputs.append((row, line, language))
    translated = translator.statuses([(line, language) for _, line, language in inputs])
    return [
        {"skill_id": row.skill_id, "language": language}
        for (row, line, language), status in zip(inputs, translated, strict=True)
        if status != row.status or has_banned_terms(line)
    ]


def audio_alignment(transcript: Transcript):
    for timestamps, punctuation in (
        (transcript.words, ".,!?।"),
        (transcript.segments, ""),
    ):
        cursor = 0
        for word in timestamps:
            content = word.text.strip()
            if punctuation:
                content = content.strip(punctuation)
            if not content:
                continue
            match = re.search(
                r"(?<!\w)" + re.escape(content) + r"(?!\w)",
                transcript.text[cursor:],
                flags=re.IGNORECASE,
            )
            if match:
                start, end = cursor + match.start(), cursor + match.end()
                yield start, end, word
                cursor = end


def process(
    transcript: Transcript,
    extractor: Extractor,
    languages=("en", "mr"),
    translator=None,
    progress: Callable[[list[dict]], None] | None = None,
) -> Result:
    rerecord = not transcript.text.strip() or (
        transcript.confidence is not None and transcript.confidence < 0.65
    )
    trace = [{"step": "asr", "result": transcript.model_dump(), "passed": not rerecord}]
    if progress:
        progress(trace)
    extraction = extract_with_retry(extractor, transcript.text)
    trace.append({"step": "extraction", "result": extraction.model_dump(), "passed": True})
    if progress:
        progress(trace)
    observations: dict[str, Observation] = {}
    timings = list(audio_alignment(transcript))
    for candidate in extraction.observations:
        skill_id = candidate.skill_id
        span = evidence_span(transcript.text, candidate.evidence_quote)
        trace.append({"step": "evidence", "skill_id": skill_id, "passed": span is not None})
        if span is None:
            continue
        start, end = span
        quote = transcript.text[start:end]
        surrounding = re.split(r"(?<=[.?!।])\s*", transcript.text[:start])[-1] + quote
        if quote[-1] not in ".?!।":
            surrounding += re.split(r"[.?!।]", transcript.text[end:], maxsplit=1)[0]
        status = require_positive_cue(candidate.status, quote)
        notes = []
        trace.append(
            {"step": "positive_cue", "skill_id": skill_id, "passed": status == candidate.status}
        )
        if status != candidate.status:
            notes.append("Positive evidence cue missing or inconsistent.")
        blocked = negated(surrounding)
        trace.append({"step": "negation", "skill_id": skill_id, "passed": not blocked})
        if blocked:
            status = "not_assessed"
            notes.append("Negation or an untried activity was reported.")
        labels = TAXONOMY[skill_id]["labels"]
        clean = not any(has_banned_terms(label) for label in labels.values())
        trace.append({"step": "banned_terms", "skill_id": skill_id, "passed": clean})
        if not clean:
            continue
        aligned = [word for left, right, word in timings if left < end and right > start]
        row = Observation(
            skill_id=skill_id,
            status=status,
            evidence_quote=quote,
            confidence=candidate.confidence,
            start_ms=min(word.start_ms for word in aligned) if aligned else None,
            end_ms=max(word.end_ms for word in aligned) if aligned else None,
            validator_notes=notes,
        )
        earlier = observations.get(skill_id)
        if earlier is None or status == "not_assessed":
            observations[skill_id] = row
    if progress:
        progress(trace)
    flags = validate_translation(
        list(observations.values()), languages, translator or MockBacktranslation()
    )
    trace.append({"step": "backtranslation", "passed": not flags, "flags": flags})
    return Result(
        transcript=transcript,
        observations=list(observations.values()),
        trace=trace,
        needs_rerecord=rerecord,
        approval_blocked=rerecord or bool(flags),
    )
