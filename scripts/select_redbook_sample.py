from __future__ import annotations

import argparse
import json
import random
from pathlib import Path
from typing import Any

if __package__:
    from .validate_redbook import load_entries, validate_entries
else:
    from validate_redbook import load_entries, validate_entries

SAMPLE_GROUP_ORDER = (
    "concrete_noun",
    "action_verb",
    "attribute",
    "abstract",
    "confusable_or_polysemy",
)


def select_sample(
    entries: list[dict[str, Any]],
    *,
    per_group: int = 20,
    seed: int = 2027,
) -> list[dict[str, Any]]:
    """Select a deterministic, verified-only sample while preserving book order."""
    if type(per_group) is not int or per_group < 1:
        raise ValueError("per_group must be a positive integer")
    if type(seed) is not int:
        raise ValueError("seed must be an integer")

    errors = validate_entries(entries)
    if errors:
        details = "\n".join(f"- {error}" for error in errors[:10])
        raise ValueError(f"source wordlist is invalid:\n{details}")

    selected: list[dict[str, Any]] = []
    for group_index, group in enumerate(SAMPLE_GROUP_ORDER):
        candidates = [
            entry
            for entry in entries
            if entry["verification_status"] == "verified"
            and entry["sample_group"] == group
        ]
        if len(candidates) < per_group:
            raise ValueError(
                f"{group}: need {per_group} verified entries, "
                f"got {len(candidates)} verified"
            )

        if len(candidates) > per_group:
            chosen = random.Random(seed + group_index).sample(candidates, per_group)
        else:
            chosen = list(candidates)

        chosen.sort(key=lambda entry: entry["book_order"])
        selected.extend(chosen)

    return selected


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Select the verified 2027 Redbook sample.")
    parser.add_argument("--input", required=True, help="Path to the private master JSON array.")
    parser.add_argument("--output", required=True, help="Path for the selected sample JSON.")
    parser.add_argument("--per-group", type=int, default=20)
    parser.add_argument("--seed", type=int, default=2027)
    args = parser.parse_args(argv)

    try:
        entries = load_entries(args.input)
        sample = select_sample(entries, per_group=args.per_group, seed=args.seed)
    except (OSError, json.JSONDecodeError, ValueError) as exc:
        print(f"ERROR: {exc}")
        return 1

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(
        json.dumps(sample, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        f"OK: wrote {len(sample)} verified entries "
        f"({args.per_group} x {len(SAMPLE_GROUP_ORDER)} groups) to {output}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
