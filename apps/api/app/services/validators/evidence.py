import re

from rapidfuzz.fuzz import ratio


def evidence_span(transcript: str, quote: str) -> tuple[int, int] | None:
    index = transcript.find(quote)
    if index >= 0:
        return index, index + len(quote)
    words = list(re.finditer(r"\S+", transcript))
    size = len(quote.split())
    if not size:
        return None
    best: tuple[int, int] | None = None
    score = 85.0
    for start, word in enumerate(words):
        for width in range(max(1, size - 1), size + 2):
            if start + width > len(words):
                break
            end = words[start + width - 1].end()
            span = transcript[word.start() : end]
            similarity = ratio(span.casefold(), quote.casefold())
            if similarity >= score:
                best, score = (word.start(), end), similarity
    return best
