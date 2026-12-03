from app.services.extract.base import Status

STATUS_LABELS: dict[Status, dict[str, str]] = {
    "independent": {"en": "Can do alone", "hi": "अपने आप कर लेते हैं", "mr": "स्वतः करता येते"},
    "with_help": {"en": "Needs help", "hi": "मदद से कर लेते हैं", "mr": "मदतीने करता येते"},
    "not_assessed": {"en": "Not tried yet", "hi": "अभी तक नहीं आज़माया", "mr": "अजून करून पाहिले नाही"},
}


class MockBacktranslation:
    def statuses(self, lines: list[tuple[str, str]]) -> list[Status | None]:
        return [self.status(line, language) for line, language in lines]

    def status(self, line: str, language: str) -> Status | None:
        heading, _, _ = line.partition(" · ")
        return next(
            (status for status, labels in STATUS_LABELS.items() if labels.get(language) == heading),
            None,
        )
