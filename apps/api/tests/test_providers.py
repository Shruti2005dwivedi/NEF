import json

import httpx
import pytest

from app.services.asr.groq_whisper import GroqWhisper
from app.services.asr.sarvam import Sarvam
from app.services.extract.llm_anthropic import AnthropicJSON
from app.services.extract.llm_groq import GroqJSON
from app.services.extract.structured import LLMBacktranslation, LLMExtractor
from app.services.validators.pipeline import extract_with_retry


def response(data):
    return httpx.Response(200, json=data, request=httpx.Request("POST", "https://example.test"))


def test_groq_audio_metadata(monkeypatch):
    def request(url, **options):
        assert options["data"]["model"] == "whisper-large-v3"
        return response(
            {
                "text": "test",
                "language": "en",
                "words": [
                    {"word": " test", "start": 0.2, "end": 0.9},
                ],
                "segments": [{"start": 0, "end": 1, "avg_logprob": -0.1, "no_speech_prob": 0}],
            }
        )

    monkeypatch.setattr(httpx, "post", request)
    result = GroqWhisper("demo").transcribe(
        filename="demo.webm", audio=b"sample", text=None, hint="en"
    )
    assert result.words[0].start_ms == 200
    assert result.confidence > 0.9


def test_sarvam_chunk_offsets(monkeypatch):
    monkeypatch.setattr("app.services.asr.sarvam.decode_chunks", lambda _: [b"a", b"b"])

    def request(url, **options):
        assert options["data"]["with_timestamps"] == "true"
        return response(
            {
                "transcript": "उदाहरण",
                "language_code": "mr-IN",
                "timestamps": {
                    "words": ["उदाहरण"],
                    "start_time_seconds": [0.2],
                    "end_time_seconds": [0.9],
                },
            }
        )

    monkeypatch.setattr(httpx, "post", request)
    result = Sarvam("demo", "saarika:v2.5").transcribe(
        filename="demo.webm", audio=b"audio", text=None, hint="mr"
    )
    assert result.language == "mr"
    assert result.segments[1].start_ms == 28200
    assert result.confidence is None


@pytest.mark.parametrize("client", [GroqJSON, AnthropicJSON])
def test_json_adapters_and_retry(client, monkeypatch):
    replies = iter(
        [
            "not JSON",
            json.dumps(
                {
                    "observations": [
                        {
                            "skill_id": "MATH_COUNT",
                            "status": "independent",
                            "evidence_quote": "Counting objects alone.",
                            "confidence": 1.0,
                        }
                    ]
                }
            ),
            json.dumps({"statuses": ["not_assessed"]}),
        ]
    )

    def request(url, **options):
        content = next(replies)
        if client is GroqJSON:
            assert options["json"]["response_format"]["type"] == "json_object"
            return response({"choices": [{"message": {"content": content}}]})
        assert options["json"]["output_config"]["format"]["type"] == "json_schema"
        return response({"content": [{"type": "text", "text": content}]})

    monkeypatch.setattr(httpx, "post", request)
    provider = client("demo", "model")
    output = extract_with_retry(LLMExtractor(provider), "Counting objects alone.")
    assert output.observations[0].skill_id == "MATH_COUNT"
    assert LLMBacktranslation(provider).statuses([("अजून करून पाहिले नाही", "mr")]) == ["not_assessed"]
