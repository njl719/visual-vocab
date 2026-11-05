from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / ".local" / "visual-expansion"
BATCHES = BASE / "batches"
BACKUP = ROOT / ".local" / "image-audit" / "review" / "20261105" / "manifest-backup"
sys.path.insert(0, str(ROOT / "scripts"))
from scene_illustrations import render_scene_svg


def sync(apply: bool) -> dict:
    batch_dirs = sorted(p for p in BATCHES.glob("b*") if p.is_dir())
    total = 0
    manifest_changed = 0
    svg_mismatches: list[dict] = []
    metadata_changed = 0
    results = []

    for batch_dir in batch_dirs:
        words_path = batch_dir / "words.json"
        design_path = batch_dir / "scene-design.json"
        manifest_path = batch_dir / "scene-manifest.json"
        if not all(p.is_file() for p in (words_path, design_path, manifest_path)):
            raise FileNotFoundError(f"{batch_dir.name}: words/design/manifest required")

        words = json.loads(words_path.read_text(encoding="utf-8"))
        design = json.loads(design_path.read_text(encoding="utf-8"))
        old_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        scenes = design.get("scenes", {})
        old_items = {x["id"]: x for x in old_manifest.get("items", [])}

        expected = {row["headword"].casefold() for row in words}
        if expected != set(scenes):
            raise ValueError(f"{batch_dir.name}: scene coverage mismatch")
        if len(words) != len(expected) or len(old_items) != len(words):
            raise ValueError(f"{batch_dir.name}: duplicate/missing word or manifest ID")

        fresh_items = []
        batch_mismatch = 0
        for row in words:
            word = row["headword"]
            scene = scenes[word.casefold()]
            group = scene.get("group")
            layers = scene.get("layers", [])
            if len(layers) != 3:
                raise ValueError(f"{batch_dir.name}/{word}: expected exactly 3 layers")
            old_item = old_items.get(row["id"])
            if not old_item:
                raise ValueError(f"{batch_dir.name}/{word}: missing stable ID in old manifest")

            relative_image = old_item.get("image") or f"images/{row['book_order']:04d}-{word.replace('/', '-')}.svg"
            image_path = batch_dir / relative_image
            if not image_path.is_file():
                raise FileNotFoundError(image_path)

            expected_svg = render_scene_svg(word, group, scene).encode("utf-8")
            actual_svg = image_path.read_bytes()
            if actual_svg != expected_svg:
                batch_mismatch += 1
                svg_mismatches.append({
                    "batch": batch_dir.name,
                    "word": word,
                    "image": relative_image,
                    "actual_sha256": hashlib.sha256(actual_svg).hexdigest(),
                    "expected_sha256": hashlib.sha256(expected_svg).hexdigest(),
                })
                continue

            fresh = dict(old_item)
            fresh.update({
                "id": row["id"],
                "book_order": row["book_order"],
                "headword": word,
                "pos": row["pos"],
                "target_sense": row["senses_zh"][0] if row.get("senses_zh") else None,
                "memory_cue": scene.get("memory_cue", ""),
                "group": group,
                "background": scene.get("background"),
                "assets": [layer[0] for layer in layers],
                "image": relative_image.replace("\\", "/"),
                "sha256": hashlib.sha256(actual_svg).hexdigest(),
                "bytes": len(actual_svg),
            })
            if any(old_item.get(k) != fresh.get(k) for k in (
                "target_sense", "memory_cue", "group", "background", "assets", "sha256", "bytes"
            )):
                metadata_changed += 1
            fresh_items.append(fresh)
            total += 1

        if batch_mismatch:
            continue
        updated = dict(old_manifest)
        updated["count"] = len(fresh_items)
        updated["items"] = fresh_items
        if updated != old_manifest:
            manifest_changed += 1
        results.append({
            "batch": batch_dir.name,
            "words": len(words),
            "metadata_changed": sum(
                1 for row in fresh_items
                if old_items[row["id"]].get("memory_cue") != row.get("memory_cue")
                or old_items[row["id"]].get("background") != row.get("background")
                or old_items[row["id"]].get("assets") != row.get("assets")
            ),
        })

        if apply and updated != old_manifest:
            backup_path = BACKUP / batch_dir.name / "scene-manifest.json"
            backup_path.parent.mkdir(parents=True, exist_ok=True)
            if not backup_path.exists():
                shutil.copy2(manifest_path, backup_path)
            temp = manifest_path.with_suffix(".json.tmp")
            temp.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            temp.replace(manifest_path)

    if svg_mismatches:
        return {
            "status": "blocked_svg_design_drift",
            "batches": len(batch_dirs),
            "words_verified": total,
            "manifest_changes": manifest_changed,
            "metadata_fields_changed": metadata_changed,
            "svg_mismatch_count": len(svg_mismatches),
            "svg_mismatches": svg_mismatches[:30],
            "applied": False,
        }

    return {
        "status": "applied" if apply else "dry_run_pass",
        "batches": len(batch_dirs),
        "words_verified": total,
        "manifest_changes": manifest_changed,
        "metadata_fields_changed": metadata_changed,
        "svg_mismatch_count": 0,
        "backup_dir": str(BACKUP) if apply else None,
        "applied": apply,
        "batch_results": results,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true", help="atomically update manifests after full validation")
    args = parser.parse_args()
    result = sync(args.apply)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    raise SystemExit(0 if result["svg_mismatch_count"] == 0 else 2)
