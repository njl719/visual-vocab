from __future__ import annotations

import json
import sqlite3
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RED = ROOT / ".local" / "redbook-2027"
SAMPLE = RED / "words.sample-100.json"
DB = RED / "unpacked-native" / "collection.anki21b"


def main() -> int:
    sample = json.loads(SAMPLE.read_text(encoding="utf-8"))
    words = {row["headword"].casefold() for row in sample}
    groups = Counter(row["sample_group"] for row in sample)

    con = sqlite3.connect(f"file:{DB.as_posix()}?mode=ro", uri=True)
    try:
        models = json.loads(con.execute("SELECT models FROM col").fetchone()[0])
        model_id = next(
            mid for mid, model in models.items()
            if "词汇" in model.get("name", "")
            and "Word" in [field["name"] for field in model.get("flds", [])]
            and "合并" not in model.get("name", "")
        )
        fields = [field["name"] for field in models[model_id]["flds"]]
        word_index = fields.index("Word")
        rows = con.execute("SELECT flds FROM notes WHERE mid=?", (int(model_id),)).fetchall()
        available = {
            row[0].split("\x1f")[word_index].strip().casefold()
            for row in rows
        }
    finally:
        con.close()

    missing = sorted(words - available)
    print(json.dumps({
        "sample_count": len(sample),
        "available_in_source": len(words & available),
        "missing_from_source": missing,
        "groups": dict(sorted(groups.items())),
    }, ensure_ascii=False, indent=2))
    return 1 if missing else 0


if __name__ == "__main__":
    raise SystemExit(main())
