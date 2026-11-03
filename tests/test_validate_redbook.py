import json
import tempfile
import unittest
from pathlib import Path

from scripts.validate_redbook import load_entries, validate_entries


def valid_entry(**overrides):
    entry = {
        "id": "rb27-abandon",
        "headword": "abandon",
        "lemma": "abandon",
        "pos": "v.",
        "section": "必考词",
        "unit": "必考词 Unit 01",
        "book_order": 1,
        "book_page": 12,
        "core_meaning_zh": "放弃；抛弃",
        "source": {
            "source_id": "RB27-BOOK-001",
            "source_type": "user_owned_book",
            "title": "考研英语红宝书 2027",
            "locator": "必考词 Unit 01, p.12, entry 1",
        },
        "verification_status": "verified",
        "sample_group": "action_verb",
    }
    entry.update(overrides)
    return entry


class ValidateEntriesTests(unittest.TestCase):
    def test_accepts_a_complete_verified_entry(self):
        self.assertEqual(validate_entries([valid_entry()], require_verified=True), [])

    def test_rejects_duplicate_ids_normalized_headwords_and_book_orders(self):
        first = valid_entry()
        second = valid_entry(
            id="rb27-abandon",
            headword="ＡＢＡＮＤＯＮ",
            lemma="abandon",
            book_order=1,
        )
        errors = validate_entries([first, second])
        joined = "\n".join(errors)
        self.assertIn("duplicate id", joined)
        self.assertIn("duplicate headword", joined)
        self.assertIn("duplicate book_order", joined)

    def test_rejects_missing_fields_invalid_enums_and_bad_source_locator(self):
        entry = valid_entry(
            headword=" ",
            section="核心词",
            sample_group="random",
            source={"source_id": "RB27-BOOK-001", "source_type": "user_owned_book", "title": "Redbook"},
        )
        errors = validate_entries([entry])
        joined = "\n".join(errors)
        self.assertIn("headword", joined)
        self.assertIn("section", joined)
        self.assertIn("sample_group", joined)
        self.assertIn("source.locator", joined)

    def test_require_verified_rejects_unverified_entries(self):
        entry = valid_entry(verification_status="unverified")
        errors = validate_entries([entry], require_verified=True)
        self.assertTrue(any("not verified" in error for error in errors))

    def test_expected_count_is_exact(self):
        errors = validate_entries([valid_entry()], expected_count=100)
        self.assertTrue(any("expected 100" in error for error in errors))

    def test_rejects_non_positive_or_boolean_book_positions(self):
        entry = valid_entry(book_order=True, book_page=0)
        errors = validate_entries([entry])
        self.assertTrue(any("book_order" in error for error in errors))
        self.assertTrue(any("book_page" in error for error in errors))

    def test_accepts_unknown_printed_page_when_source_does_not_supply_one(self):
        entry = valid_entry(book_page=None)
        self.assertEqual(validate_entries([entry], require_verified=True), [])

    def test_accepts_missing_printed_page_without_inventing_a_locator(self):
        entry = valid_entry()
        entry.pop("book_page")
        self.assertEqual(validate_entries([entry], require_verified=True), [])

    def test_load_entries_requires_a_json_array(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "words.json"
            path.write_text(json.dumps({"words": [valid_entry()]}), encoding="utf-8")
            with self.assertRaises(ValueError):
                load_entries(path)

    def test_load_entries_reads_utf8_json_arrays(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "words.json"
            path.write_text(json.dumps([valid_entry()], ensure_ascii=False), encoding="utf-8")
            self.assertEqual(load_entries(path)[0]["headword"], "abandon")


if __name__ == "__main__":
    unittest.main()


class ValidateRobustnessTests(unittest.TestCase):
    def test_unhashable_enum_values_are_reported_instead_of_crashing(self):
        entry = valid_entry(
            section=[],
            sample_group={},
            verification_status=[],
            source={
                "source_id": "RB27-BOOK-001",
                "source_type": [],
                "title": "考研英语红宝书 2027",
                "locator": "p.12",
            },
            example_origin={},
        )
        errors = validate_entries([entry])
        self.assertTrue(any("section" in error for error in errors))
        self.assertTrue(any("sample_group" in error for error in errors))
        self.assertTrue(any("verification_status" in error for error in errors))
        self.assertTrue(any("source.source_type" in error for error in errors))
        self.assertTrue(any("example_origin" in error for error in errors))

    def test_rejects_unknown_fields_to_match_the_strict_schema(self):
        entry = valid_entry(unreviewed_payload="must not silently enter the dataset")
        errors = validate_entries([entry])
        self.assertTrue(any("unexpected field" in error for error in errors))
