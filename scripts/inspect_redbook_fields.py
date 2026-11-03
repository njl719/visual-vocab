from __future__ import annotations

import argparse
import html
import json
import re
import sqlite3
from collections import Counter
from pathlib import Path


def clean(value: str, limit: int = 1200) -> str:
    value = html.unescape(value or "")
    value = re.sub(r"<br\s*/?>", "\n", value, flags=re.I)
    value = re.sub(r"</(?:p|div|li|tr|h[1-6])\s*>", "\n", value, flags=re.I)
    value = re.sub(r"<[^>]+>", " ", value)
    value = re.sub(r"[ \t\r\f\v]+", " ", value)
    value = re.sub(r"\n\s*\n+", "\n", value)
    return value.strip()[:limit]


def inspect(db_path: Path) -> dict:
    connection = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
    try:
        integrity = connection.execute("PRAGMA quick_check").fetchone()[0]
        models_raw, decks_raw = connection.execute("SELECT models, decks FROM col").fetchone()
        models = json.loads(models_raw)
        decks = json.loads(decks_raw)
        model_counts = {
            str(mid): connection.execute("SELECT count(*) FROM notes WHERE mid=?", (int(mid),)).fetchone()[0]
            for mid in models
        }
        model_summaries = []
        samples = []
        for mid, model in models.items():
            names = [field["name"] for field in model.get("flds", [])]
            model_summaries.append({
                "model_id": str(mid),
                "name": model.get("name"),
                "note_count": model_counts[str(mid)],
                "fields": names,
                "template_count": len(model.get("tmpls", [])),
            })
            if "Word" not in names:
                continue
            rows = connection.execute(
                "SELECT id, tags, flds FROM notes WHERE mid=? ORDER BY id LIMIT 5",
                (int(mid),),
            )
            for note_id, tags, packed in rows:
                values = dict(zip(names, packed.split("\x1f")))
                samples.append({
                    "model": model.get("name"),
                    "note_id": str(note_id),
                    "tags": tags,
                    "word": clean(values.get("Word", ""), 120),
                    "phonetic": clean(values.get("Phonetic", ""), 240),
                    "definition_length": len(values.get("Definition", "")),
                    "definition_preview": clean(values.get("Definition", ""), 1200),
                    "simple_definition_length": len(values.get("SimpleDefinition", "")),
                    "audio_length": len(values.get("Audio", "")),
                    "audio_preview": clean(values.get("Audio", ""), 500),
                    "examples_length": len(values.get("Examples", "")),
                    "examples_preview": clean(values.get("Examples", ""), 1200),
                    "meta": clean(values.get("Meta", ""), 240),
                    "note": clean(values.get("Note", ""), 240),
                })
        deck_counts = Counter()
        for did, deck in decks.items():
            count = connection.execute("SELECT count(*) FROM cards WHERE did=?", (int(did),)).fetchone()[0]
            if count:
                deck_counts[deck.get("name", str(did))] = count
        page_hint_count = 0
        for (packed,) in connection.execute("SELECT flds FROM notes"):
            fields = packed.split("\x1f")
            joined = " ".join(fields)
            if re.search(r"(?:page|p\.\s*\d+|页码|第\s*\d+\s*页)", joined, re.I):
                page_hint_count += 1
        return {
            "integrity_check": integrity,
            "note_count": connection.execute("SELECT count(*) FROM notes").fetchone()[0],
            "card_count": connection.execute("SELECT count(*) FROM cards").fetchone()[0],
            "model_summaries": model_summaries,
            "nonempty_decks": dict(deck_counts),
            "notes_with_explicit_page_hints": page_hint_count,
            "sample_notes": samples,
        }
    finally:
        connection.close()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--db", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    report = inspect(Path(args.db))
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "integrity_check": report["integrity_check"],
        "note_count": report["note_count"],
        "card_count": report["card_count"],
        "models": report["model_summaries"],
        "notes_with_explicit_page_hints": report["notes_with_explicit_page_hints"],
        "report": str(output),
    }, ensure_ascii=False, indent=2))
    return 0 if report["integrity_check"] == "ok" else 1


if __name__ == "__main__":
    raise SystemExit(main())
