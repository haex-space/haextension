import unittest

from review_state import LedgerError, parse_findings


def finding(key: str) -> dict[str, object]:
    return {
        "file": "README.md",
        "key": key,
        "anchor": "# haextension",
        "title": "Example finding",
        "details": "A reproducible issue.",
        "tag": "bug",
        "severity": 3,
        "confidence": 9,
        "start_line": 1,
    }


class ParseFindingsTests(unittest.TestCase):
    def test_rejects_duplicate_keys(self) -> None:
        with self.assertRaisesRegex(LedgerError, "unique within a review"):
            parse_findings([finding("same-problem"), finding("same-problem")])

    def test_rejects_non_kebab_case_keys(self) -> None:
        with self.assertRaisesRegex(LedgerError, "short kebab-case"):
            parse_findings([finding("Same_Problem")])

    def test_accepts_distinct_kebab_case_keys(self) -> None:
        parsed = parse_findings([finding("first-problem"), finding("second-problem")])

        self.assertEqual(
            [item["problem_key"] for item in parsed],
            ["first-problem", "second-problem"],
        )


if __name__ == "__main__":
    unittest.main()
