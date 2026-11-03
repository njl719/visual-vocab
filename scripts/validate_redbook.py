from __future__ import annotations

import argparse
import json
import re
import unicodedata
from pathlib import Path
from typing import Any

SECTIONS = {"必考词", "基础词", "超纲词"}
SAMPLE_GROUPS = {
    "concrete_noun",
    "action_verb",
    "attribute",
    "abstract",
    "confusable_or_polysemy",
}
STATUSES = {"unverified", "verified", "review_needed", "rejected"}
SOURCE_TYPES = {
    "user_owned_book",
    "publisher_official",
    "publisher_retail_listing",
    "open_license",
    "manual_research",
    "other",
}
REQUIRED_FIELDS = (
    "id",
    "headword",
    "lemma",
    "pos",
    "section",
    "unit",
    "book_order",
    "core_meaning_zh",
    "source",
    "verification_status",
    "sample_group",
)
OPTIONAL_FIELDS = {
    "book_page",
    "ipa_uk",
    "ipa_us",
    "example_en",
    "example_zh",
    "example_origin",
    "visual_concept",
    "notes",
}
SOURCE_REQUIRED_FIELDS = ("source_id", "source_type", "title", "locator")
SOURCE_ALLOWED_FIELDS = set(SOURCE_REQUIRED_FIELDS) | {
    "url",
    "isbn",
    "license",
    "attribution",
    "sha256",
}
ALLOWED_FIELDS = set(REQUIRED_FIELDS) | OPTIONAL_FIELDS
EXAMPLE_ORIGINS = {"original", "user_supplied", "open_license", "unknown"}
ID_PATTERN = re.compile(r"^rb27-[a-z0-9]+(?:-[a-z0-9]+)*$")
SHA256_PATTERN = re.compile(r"^[A-Fa-f0-9]{64}$")


def normalize_headword(value: str) -> str:
    """Normalize Unicode compatibility forms, case and internal whitespace."""
    return " ".join(unicodedata.normalize("NFKC", value).casefold().split())


def _nonempty_string(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def validate_entries(
    entries: list[dict[str, Any]],
    *,
    require_verified: bool = False,
    expected_count: int | None = None,
) -> list[str]:
    """Return all detectable data-integrity errors without mutating entries."""
    errors: list[str] = []
    if not isinstance(entries, list):
        return ["root must be a JSON array"]

    if expected_count is not None and len(entries) != expected_count:
        errors.append(f"expected {expected_count} entries, got {len(entries)}")

    seen_ids: dict[str, int] = {}
    seen_headwords: dict[str, int] = {}
    seen_orders: dict[int, int] = {}

    for index, entry in enumerate(entries, start=1):
        if not isinstance(entry, dict):
            errors.append(f"entry[{index}] must be an object")
            continue

        entry_id = entry.get("id")
        label = entry_id if _nonempty_string(entry_id) else f"entry[{index}]"

        for field in REQUIRED_FIELDS:
            if field not in entry:
                errors.append(f"{label}: missing required field {field}")

        for field in entry:
            if field not in ALLOWED_FIELDS:
                errors.append(f"{label}: unexpected field {field}")

        for field in ("id", "headword", "lemma", "pos", "unit", "core_meaning_zh"):
            if field in entry and not _nonempty_string(entry[field]):
                errors.append(f"{label}: {field} must be a non-empty string")

        if _nonempty_string(entry.get("id")):
            if not ID_PATTERN.fullmatch(entry["id"]):
                errors.append(f"{label}: id must match rb27-<lowercase-slug>")
            if entry["id"] in seen_ids:
                errors.append(
                    f"{label}: duplicate id (first seen at entry[{seen_ids[entry['id']]}])"
                )
            else:
                seen_ids[entry["id"]] = index

        if _nonempty_string(entry.get("headword")):
            normalized = normalize_headword(entry["headword"])
            if not normalized:
                errors.append(f"{label}: headword is empty after normalization")
            elif normalized in seen_headwords:
                errors.append(
                    f"{label}: duplicate headword after Unicode normalization "
                    f"(first seen at entry[{seen_headwords[normalized]}])"
                )
            else:
                seen_headwords[normalized] = index

        section = entry.get("section")
        if not isinstance(section, str) or section not in SECTIONS:
            errors.append(f"{label}: section must be one of {sorted(SECTIONS)}")

        sample_group = entry.get("sample_group")
        if not isinstance(sample_group, str) or sample_group not in SAMPLE_GROUPS:
            errors.append(f"{label}: sample_group must be one of {sorted(SAMPLE_GROUPS)}")

        status = entry.get("verification_status")
        if not isinstance(status, str) or status not in STATUSES:
            errors.append(f"{label}: invalid verification_status {status!r}")
        elif require_verified and status != "verified":
            errors.append(f"{label}: not verified (status={status})")

        value = entry.get("book_order")
        if type(value) is not int or value < 1:
            errors.append(f"{label}: book_order must be a positive integer")

        page = entry.get("book_page")
        if page is not None and (type(page) is not int or page < 1):
            errors.append(f"{label}: book_page must be null or a positive integer")

        order = entry.get("book_order")
        if type(order) is int and order > 0:
            if order in seen_orders:
                errors.append(
                    f"{label}: duplicate book_order "
                    f"(first seen at entry[{seen_orders[order]}])"
                )
            else:
                seen_orders[order] = index

        source = entry.get("source")
        if not isinstance(source, dict):
            errors.append(f"{label}: source must be an object")
        else:
            for field in source:
                if field not in SOURCE_ALLOWED_FIELDS:
                    errors.append(f"{label}: unexpected source field {field}")
            for field in SOURCE_REQUIRED_FIELDS:
                if not _nonempty_string(source.get(field)):
                    errors.append(f"{label}: source.{field} must be a non-empty string")

            source_type = source.get("source_type")
            if not isinstance(source_type, str) or source_type not in SOURCE_TYPES:
                errors.append(f"{label}: invalid source.source_type")

            if source.get("sha256") is not None and (
                not isinstance(source["sha256"], str)
                or not SHA256_PATTERN.fullmatch(source["sha256"])
            ):
                errors.append(f"{label}: source.sha256 must be 64 hexadecimal characters")

            if source.get("url") is not None and (
                not isinstance(source["url"], str)
                or not source["url"].startswith(("https://", "http://"))
            ):
                errors.append(f"{label}: source.url must be an HTTP(S) URL")

        has_example_en = _nonempty_string(entry.get("example_en"))
        has_example_zh = _nonempty_string(entry.get("example_zh"))
        if has_example_en != has_example_zh:
            errors.append(f"{label}: example_en and example_zh must be supplied together")

        example_origin = entry.get("example_origin")
        if example_origin is not None and (
            not isinstance(example_origin, str) or example_origin not in EXAMPLE_ORIGINS
        ):
            errors.append(f"{label}: invalid example_origin")

    return errors


def load_entries(path: str | Path) -> list[dict[str, Any]]:
    """Load a UTF-8 JSON array of word entries."""
    payload = json.loads(Path(path).read_text(encoding="utf-8-sig"))
    if not isinstance(payload, list):
        raise ValueError("wordlist root must be a JSON array")
    return payload


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate the private Redbook 2027 wordlist.")
    parser.add_argument("--input", required=True, help="Path to a UTF-8 JSON array.")
    parser.add_argument("--require-verified", action="store_true")
    parser.add_argument("--expected-count", type=int)
    args = parser.parse_args(argv)

    try:
        entries = load_entries(args.input)
    except (OSError, json.JSONDecodeError, ValueError) as exc:
        print(f"ERROR: {exc}")
        return 2

    errors = validate_entries(
        entries,
        require_verified=args.require_verified,
        expected_count=args.expected_count,
    )
    if errors:
        for error in errors:
            print(f"ERROR: {error}")
        print(f"FAILED: {len(errors)} issue(s) in {len(entries)} entrie(s)")
        return 1

    print(f"OK: {len(entries)} entrie(s) validated")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
