import pytest

from app.services.asr.base import Transcript, Word
from app.services.asr.mock import MockASR
from app.services.extract.base import Candidate, Extraction
from app.services.extract.rule_based import RuleBased
from app.services.validators.backtranslate import MockBacktranslation
from app.services.validators.banned_terms import has_banned_terms
from app.services.validators.evidence import evidence_span
from app.services.validators.pipeline import process


@pytest.mark.parametrize(
    "text",
    [
        "We haven't tried subtraction yet.",
        "घटाव अभी नहीं सिखाया।",
        "वजाबाकी अजून शिकवली नाही.",
        "Subtraction tried nahi.",
    ],
)
def test_untried_subtraction(text):
    result = process(MockASR().transcribe(text=text), RuleBased())
    assert [(row.skill_id, row.status) for row in result.observations] == [
        ("MATH_SUB_1D", "not_assessed")
    ]
    assert not result.approval_blocked


@pytest.mark.parametrize("filename", ["marathi.webm", "hindi.webm", "mixed.webm"])
def test_mock_provider_fixtures(filename):
    result = process(MockASR().transcribe(filename=filename), RuleBased(), ("hi", "mr"))
    assert {row.status for row in result.observations} == {
        "independent",
        "with_help",
        "not_assessed",
    }


def test_rerecord_and_audio_alignment():
    transcript = Transcript(
        text="Subtraction alone.",
        language="en",
        confidence=0.4,
        words=[
            Word(text="Subtraction", start_ms=10, end_ms=100),
            Word(text="alone.", start_ms=101, end_ms=200),
        ],
    )
    result = process(transcript, RuleBased())
    assert result.approval_blocked and result.needs_rerecord
    assert (result.observations[0].start_ms, result.observations[0].end_ms) == (10, 200)


def test_banned_terms_and_evidence():
    assert has_banned_terms("This pupil is slow.")
    assert not has_banned_terms("Work at your pace.")
    assert not has_banned_terms("दोनचा पाढा")
    assert has_banned_terms("तो ढ आहे.")
    assert evidence_span("She reads sentences.", "She read sentences.") == (0, 20)
    assert evidence_span("She reads sentences.", "Uses an abacus") is None


class FixedExtraction:
    def __init__(self, quote):
        self.quote = quote

    def extract(self, transcript):
        return Extraction(
            observations=[
                Candidate(
                    skill_id="MATH_SUB_1D",
                    status="independent",
                    evidence_quote=self.quote,
                    confidence=1,
                )
            ]
        )


def test_malformed_claims_are_dropped_or_downgraded():
    note = Transcript(text="We mentioned subtraction.", language="en")
    assert not process(note, FixedExtraction("She can subtract alone.")).observations
    assert (
        process(note, FixedExtraction("We mentioned subtraction.")).observations[0].status
        == "not_assessed"
    )


def test_truncated_evidence_does_not_bypass_negation():
    note = Transcript(text="We haven't tried subtraction alone.", language="en")
    result = process(note, FixedExtraction("subtraction alone."))
    assert result.observations[0].status == "not_assessed"


class WrongBacktranslation(MockBacktranslation):
    def status(self, line, language):
        return "independent"


def test_translation_mismatch_blocks_approval():
    note = Transcript(text="We haven't tried subtraction.", language="en")
    assert process(note, RuleBased(), translator=WrongBacktranslation()).approval_blocked


def test_self_correction_overrides_positive_claim():
    note = Transcript(text="She does subtraction alone. No wait, she cannot.", language="en")
    assert process(note, RuleBased()).observations[0].status == "not_assessed"


def test_multiplication_table_is_not_filtered_as_a_banned_term():
    note = Transcript(text="दोनचा पाढा ती स्वतः म्हणते.", language="mr")
    result = process(note, RuleBased())
    assert [(row.skill_id, row.status) for row in result.observations] == [
        ("MATH_TABLE_2", "independent")
    ]
