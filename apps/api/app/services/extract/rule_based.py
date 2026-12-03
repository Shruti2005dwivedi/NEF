import re

from app.services.extract.base import Candidate, Extraction
from app.services.taxonomy import TAXONOMY
from app.services.validators.lexicon import contains, cue_status, negated

OTHER_PERSON = re.compile(r"\b(?:brother|sister|sibling|भाई|बहन|भाऊ|बहीण)\b", re.I)


def matching_skills(clause: str) -> set[str]:
    matches = {
        skill_id: max(map(len, cues))
        for skill_id, skill in TAXONOMY.items()
        if (
            cues := [
                cue
                for group in skill["keywords"].values()
                for cue in group
                if contains(clause, cue)
            ]
        )
    }
    return {
        skill_id
        for skill_id, length in matches.items()
        if not any(
            other != skill_id
            and other.startswith(skill_id.rsplit("_", 1)[0] + "_")
            and matches[other] > length
            for other in matches
        )
    }


class RuleBased:
    def extract(self, transcript: str) -> Extraction:
        observations: dict[str, Candidate] = {}
        previous: set[str] = set()
        for sentence in re.split(r"(?<=[.?!।])\s*|\n+", transcript):
            clause = sentence.strip()
            if not clause or OTHER_PERSON.search(clause):
                continue
            matches = matching_skills(clause)
            unassessed = negated(clause)
            if (
                not matches
                and unassessed
                and re.match(r"^(?:no wait|actually|correction)", clause, re.I)
            ):
                matches = previous
            for skill_id in sorted(matches):
                observations[skill_id] = Candidate(
                    skill_id=skill_id,
                    status="not_assessed" if unassessed else cue_status(clause),
                    evidence_quote=clause,
                    confidence=1,
                )
            if matches:
                previous = matches
        return Extraction(observations=list(observations.values()))
