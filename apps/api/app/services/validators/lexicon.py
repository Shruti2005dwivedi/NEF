import re
import unicodedata

from app.services.extract.base import Status
from app.services.taxonomy import LEXICON


def contains(text: str, term: str) -> bool:
    text = unicodedata.normalize("NFC", text.casefold())
    term = unicodedata.normalize("NFC", term.casefold())
    for match in re.finditer(re.escape(term), text):
        left = text[match.start() - 1] if match.start() else ""
        right = text[match.end() : match.end() + 1]
        if not (word_character(left) or word_character(right)):
            return True
    return False


def word_character(character: str) -> bool:
    return bool(character) and (
        character.isalnum() or character == "_" or unicodedata.category(character).startswith("M")
    )


def negated(text: str) -> bool:
    return any(contains(text, cue) for cue in LEXICON["unassessed"])


def cue_status(text: str) -> Status:
    for status in ("with_help", "independent"):
        if any(contains(text, cue) for cue in LEXICON[status]):
            return status
    return "not_assessed"
