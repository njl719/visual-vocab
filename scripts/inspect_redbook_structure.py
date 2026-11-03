from __future__ import annotations

import json
import re
import sqlite3
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB = ROOT / ".local/redbook-2027/unpacked-native/collection.anki21b"
OUT = ROOT / ".local/redbook-2027/structure-audit.json"

con = sqlite3.connect(f"file:{DB.as_posix()}?mode=ro", uri=True)
try:
    models_raw, decks_raw = con.execute("SELECT models, decks FROM col").fetchone()
    models, decks = json.loads(models_raw), json.loads(decks_raw)
    for mid, model in models.items():
        fields = [field["name"] for field in model.get("flds", [])]
        if "Word" not in fields or "词汇" not in model.get("name", ""):
            continue
        ix = {name: index for index, name in enumerate(fields)}
        rows = con.execute(
            "SELECT n.id, n.flds, GROUP_CONCAT(DISTINCT c.did) "
            "FROM notes n LEFT JOIN cards c ON c.nid=n.id WHERE n.mid=? "
            "GROUP BY n.id ORDER BY n.id",
            (int(mid),),
        ).fetchall()
        section_counts = Counter()
        unit_counts = Counter()
        duplicates = Counter()
        page_hints = 0
        missing_meta = []
        samples = []
        for note_id, packed, deck_ids in rows:
            values = packed.split("\x1f")
            word = values[ix["Word"]].strip()
            meta = values[ix["Meta"]].strip()
            duplicates[word.casefold()] += 1
            match = re.search(r"(必考词|基础词|超纲词)\s*Unit\s*([^➫]+)", meta)
            if match:
                section, unit = match.group(1), "Unit " + match.group(2).strip()
                section_counts[section] += 1
                unit_counts[(section, unit)] += 1
            else:
                missing_meta.append({"note_id": str(note_id), "word": word, "meta": meta})
            if re.search(r"(?:p\.?\s*\d+|第\s*\d+\s*页|页码\s*\d+)", " ".join(values), re.I):
                page_hints += 1
            if len(samples) < 12:
                dids = (deck_ids or "").split(",")
                deck_names = [decks.get(did, {}).get("name", did) for did in dids]
                samples.append({
                    "note_id": str(note_id), "word": word, "meta": meta,
                    "deck": deck_names, "phonetic": values[ix["Phonetic"]][:200],
                    "level": values[ix["Level"]][:200],
                    "definition_chars": len(values[ix["Definition"]]),
                    "audio_chars": len(values[ix["Audio"]]),
                    "examples_chars": len(values[ix["Examples"]]),
                })
        result = {
            "integrity": con.execute("PRAGMA quick_check").fetchone()[0],
            "model_id": str(mid), "model_name": model.get("name"),
            "field_names": fields, "word_notes": len(rows),
            "section_counts": dict(section_counts),
            "unit_counts": {f"{a} / {b}": n for (a, b), n in unit_counts.items()},
            "unique_normalized_headwords": len(duplicates),
            "duplicate_headwords": {w: n for w, n in duplicates.items() if n > 1},
            "page_hint_count": page_hints,
            "unparsed_meta_count": len(missing_meta),
            "unparsed_meta_sample": missing_meta[:20], "samples": samples,
        }
        OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(json.dumps({k: v for k, v in result.items() if k not in ("samples", "unit_counts", "unparsed_meta_sample")}, ensure_ascii=False, indent=2))
finally:
    con.close()
