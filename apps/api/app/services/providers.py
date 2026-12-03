from app.config import settings
from app.services.asr.base import ASR
from app.services.asr.groq_whisper import GroqWhisper
from app.services.asr.mock import MockASR
from app.services.asr.sarvam import Sarvam
from app.services.extract.base import Extractor
from app.services.extract.llm_anthropic import AnthropicJSON
from app.services.extract.llm_groq import GroqJSON
from app.services.extract.rule_based import RuleBased
from app.services.extract.structured import JSONProvider, LLMBacktranslation, LLMExtractor
from app.services.provider_http import ProviderError
from app.services.validators.backtranslate import MockBacktranslation


def asr_provider(name: str) -> ASR:
    if name == "mock":
        return MockASR()
    if name == "sarvam":
        return Sarvam(settings.sarvam_api_key, settings.sarvam_model)
    if name == "groq_whisper":
        return GroqWhisper(settings.groq_api_key)
    raise ProviderError("Unknown ASR provider.")


def json_provider(name: str) -> JSONProvider:
    if name == "groq":
        return GroqJSON(settings.groq_api_key, settings.groq_model)
    if name == "anthropic":
        return AnthropicJSON(settings.anthropic_api_key, settings.anthropic_model)
    raise ProviderError("Unknown JSON provider.")


def extractor(name: str) -> Extractor:
    return RuleBased() if name == "rule_based" else LLMExtractor(json_provider(name))


def backtranslator(name: str):
    if name in {"mock", "rule_based"}:
        return MockBacktranslation()
    return LLMBacktranslation(json_provider(name))
