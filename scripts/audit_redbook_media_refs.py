from __future__ import annotations

import json
import re
import sqlite3
from collections import Counter
from pathlib import Path


def media_refs(value: str) -> list[str]:
    refs = re.findall(r"\[sound:([^\]]+)\]", value, re.I)
    refs += re.findall(r"""src=["']([^"']+)["']""", value, re.I)
    return [name for name in refs if not name.startswith(("http://", "https://", "data:"))]


def main() -> int:
    root = Path(__file__).resolve().parents[1]
    db_path = root / ".local/redbook-2027/unpacked-native/collection.anki21b"
    media_path = root / ".local/redbook-2027/media-index.json"
    report_path = root / ".local/redbook-2027/media-reference-audit.json"
    media = json.loads(media_path.read_text(encoding="utf-8"))["media"]
    name_to_id = {name: file_id for file_id, name in media.items()}

    con = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
    try:
        models = json.loads(con.execute("SELECT models FROM col").fetchone()[0])
        model_id, model = next(
            (key, model)
            for key, model in models.items()
            if "Word" in [f["name"] for f in model.get("flds", [])]
            and "词汇" in model.get("name", "")
        )
        names = [f["name"] for f in model["flds"]]
        field_index = {name: i for i, name in enumerate(names)}
        refs = Counter()
        samples = []
        for note_id, packed in con.execute(
            "SELECT id, flds FROM notes WHERE mid=? ORDER BY id",
            (int(model_id),),
        ):
            values = packed.split("\x1f")
            for field in ("Audio", "Definition", "Examples"):
                text = values[field_index[field]] if field in field_index else ""
                refs.update(media_refs(text))
            if len(samples) < 4:
                audio = values[field_index["Audio"]]
                definition = values[field_index["Definition"]]
                examples = values[field_index["Examples"]]
                samples.append({
                    "note_id": str(note_id),
                    "word": values[field_index["Word"]],
                    "audio_raw": audio[:2000],
                    "audio_refs": media_refs(audio),
                    "definition_start": definition[:1600],
                    "examples_start": examples[:1200],
                })
        unresolved = sorted(name for name in refs if name not in name_to_id)
        report = {
            "unique_referenced_media": len(refs),
            "reference_occurrences": sum(refs.values()),
            "unresolved_media_names": unresolved[:200],
            "unresolved_media_count": len(unresolved),
            "samples": samples,
        }
        report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(json.dumps({
            "unique_referenced_media": report["unique_referenced_media"],
            "reference_occurrences": report["reference_occurrences"],
            "unresolved_media_count": report["unresolved_media_count"],
            "sample_audio": samples[0]["audio_raw"][:600] if samples else "",
            "report": str(report_path),
        }, ensure_ascii=False, indent=2))
    finally:
        con.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
