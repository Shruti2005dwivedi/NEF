import re

from app.services.extract.base import Status
from app.services.taxonomy import LEXICON


def contains(text: str, term: str) -> bool:
    return (
        re.search(r"(?<!\w)" + re.escape(term.casefold()) + r"(?!\w)", text.casefold()) is not None
    )


def negated(text: str) -> bool:
    return any(contains(text, cue) for cue in LEXICON["unassessed"])


def cue_status(text: str) -> Status:
    for status in ("with_help", "independent"):
        if any(contains(text, cue) for cue in LEXICON[status]):
            return status
    return "not_assessed"
