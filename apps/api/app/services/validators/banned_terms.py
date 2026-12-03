from app.services.taxonomy import BANNED_TERMS
from app.services.validators.lexicon import contains


def has_banned_terms(text: str) -> bool:
    return any(contains(text, term) for term in BANNED_TERMS)
