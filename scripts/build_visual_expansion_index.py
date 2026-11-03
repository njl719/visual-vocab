from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / ".local" / "visual-expansion"
LEXICON = PRIVATE / "lexicon.json"
BATCHES = PRIVATE / "batches"
OUT = PRIVATE / "index.json"
REVIEW_OUT = PRIVATE / "meaning-review-queue.json"

def build_index() -> dict:
    lexicon = json.loads(LEXICON.read_text(encoding="utf-8"))
    by_id = {row["id"]: row for row in lexicon}
    if len(by_id) != len(lexicon):
        raise ValueError("duplicate stable IDs in lexicon")
    illustrated = {}
    prepared = set()
    designed = set()
    batch_rows = []
    for batch_dir in sorted(p for p in BATCHES.glob("b*") if p.is_dir()):
        words_path = batch_dir / "words.json"
        design_path = batch_dir / "scene-design.json"
        manifest_path = batch_dir / "scene-manifest.json"
        batch_words = json.loads(words_path.read_text(encoding="utf-8")) if words_path.is_file() else []
        for row in batch_words:
            if row["id"] not in by_id or by_id[row["id"]]["book_order"] != row["book_order"]:
                raise ValueError(f"{batch_dir.name}: prepared word does not match master lexicon")
            if row["id"] in prepared:
                raise ValueError(f"duplicate prepared word {row['id']}")
            prepared.add(row["id"])
        if design_path.is_file():
            design = json.loads(design_path.read_text(encoding="utf-8"))
            for word in design.get("scenes", {}):
                match = next((r for r in batch_words if r["headword"].casefold() == word), None)
                if not match:
                    raise ValueError(f"{batch_dir.name}: scene design word is not in prepared batch: {word}")
                designed.add(match["id"])
        manifest_items = []
        if manifest_path.is_file():
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest_items = manifest.get("items", [])
            if manifest.get("count") != len(manifest_items):
                raise ValueError(f"{batch_dir.name}: manifest count mismatch")
            for item in manifest_items:
                stable_id = item["id"]
                if stable_id not in by_id:
                    raise ValueError(f"{batch_dir.name}: image references unknown stable ID {stable_id}")
                if stable_id in illustrated:
                    raise ValueError(f"duplicate illustration for stable ID {stable_id}")
                master = by_id[stable_id]
                if master["book_order"] != item["book_order"] or master["headword"].casefold() != item["headword"].casefold():
                    raise ValueError(f"{batch_dir.name}: manifest word does not match master lexicon")
                image_path = batch_dir / item["image"]
                if not image_path.is_file():
                    raise FileNotFoundError(image_path)
                illustrated[stable_id] = {
                    "image": image_path.relative_to(ROOT).as_posix(),
                    "memory_cue": item["memory_cue"],
                    "target_sense": item["target_sense"],
                    "sha256": item["sha256"],
                    "batch": batch_dir.name,
                }
        start = min((r["book_order"] for r in batch_words), default=0)
        end = max((r["book_order"] for r in batch_words), default=0)
        batch_rows.append({
            "batch": batch_dir.name,
            "start": start,
            "end": end,
            "prepared": len(batch_words),
            "designed": sum(1 for r in batch_words if r["id"] in designed),
            "illustrated": len(manifest_items),
            "status": "rendered_pending_human_qa" if manifest_items else "design_ready" if design_path.is_file() else "prepared",
        })
    rows = []
    for entry in lexicon:
        art = illustrated.get(entry["id"])
        rows.append({
            "id": entry["id"],
            "book_order": entry["book_order"],
            "headword": entry["headword"],
            "pos": entry["pos"],
            "section": entry["section"],
            "unit": entry["unit"],
            "senses_zh": entry["senses_zh"],
            "meaning_status": entry["meaning_status"],
            "meaning_evidence": entry.get("meaning_evidence"),
            "visual_status": "rendered_pending_human_qa" if art else "design_ready" if entry["id"] in designed else "prepared" if entry["id"] in prepared else "queued",
            "image": art["image"] if art else None,
            "memory_cue": art["memory_cue"] if art else None,
            "target_sense": art["target_sense"] if art else (entry["senses_zh"][0] if entry["senses_zh"] else None),
            "batch": art["batch"] if art else None,
        })
    summary = {
        "version": 1,
        "source": "private 2027 redbook lexicon and approved scene manifests",
        "total_words": len(rows),
        "illustrated": len(illustrated),
        "pending_illustration": len(rows) - len(illustrated),
        "prepared": len(prepared),
        "designed": len(designed),
        "meaning_needs_review": sum(1 for row in rows if row["meaning_status"] == "needs_review"),
        "meaning_reviewed_from_examples": sum(1 for row in rows if row["meaning_status"] == "reviewed_from_source_examples"),
        "meaning_reviewed_from_dictionary": sum(1 for row in rows if row["meaning_status"] == "reviewed_from_dictionary"),
        "batches": batch_rows,
        "words": rows,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    review_queue = [
        {"id": row["id"], "book_order": row["book_order"], "headword": row["headword"],
         "pos": row["pos"], "section": row["section"], "unit": row["unit"],
         "meaning_status": row["meaning_status"]}
        for row in rows if row["meaning_status"] == "needs_review"
    ]
    REVIEW_OUT.write_text(json.dumps(review_queue, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return {k: summary[k] for k in ("total_words", "illustrated", "pending_illustration", "prepared", "designed", "meaning_needs_review", "meaning_reviewed_from_examples", "meaning_reviewed_from_dictionary", "batches")}

if __name__ == "__main__":
    print(json.dumps(build_index(), ensure_ascii=False, indent=2))
