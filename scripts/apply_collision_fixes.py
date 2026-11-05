"""把构图碰撞区分提案落到受影响批次的 scene-design.json（用户仲裁策略：按提案执行）。

读取 .local/visual-expansion/qa-triage/collision-fixes-proposal.json（23 簇 81 词，
每词的 assets/background 已按渲染器词汇表校验），按批次分组更新 scene-design.json
的 background / layers / memory_cue（区分理由即新线索）。

不改原始 SVG 文件本身；重渲染由 render_visual_expansion_batch.py --overwrite 完成。

运行：python -I scripts/apply_collision_fixes.py
"""
from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / ".local/visual-expansion"
PROPOSAL = BASE / "qa-triage/collision-fixes-proposal.json"


def main() -> int:
    proposal = json.loads(PROPOSAL.read_text(encoding="utf-8"))
    by_batch: dict[str, list[dict]] = defaultdict(list)
    for cluster in proposal.get("clusters", []):
        for w in cluster.get("words", []):
            by_batch[w["batch"]].append(w)

    changed_batches = []
    for bname, words in sorted(by_batch.items()):
        design_path = BASE / "batches" / bname / "scene-design.json"
        if not design_path.is_file():
            print(f"skip {bname}: no scene-design.json")
            continue
        design = json.loads(design_path.read_text(encoding="utf-8"))
        changed = 0
        for w in words:
            sc = design["scenes"].get(w["headword"].casefold())
            if not sc:
                print(f"warn {bname}: {w['headword']} not in scenes")
                continue
            assets = w["assets"]
            sc["background"] = w["background"]
            sc["layers"] = [
                [assets[0], 200, 80, 240, 240],
                [assets[1], 55, 290, 130, 135],
                [assets[2], 455, 290, 130, 135],
            ]
            sc["memory_cue"] = w["rationale"]
            sc["design_source"] = "collision_fix:" + proposal.get("correction", "").split("，")[0][:10]
            changed += 1
        if changed:
            design_path.write_text(json.dumps(design, ensure_ascii=False, indent=2), encoding="utf-8")
            changed_batches.append((bname, changed))

    total = sum(n for _, n in changed_batches)
    print(json.dumps({"batches_changed": len(changed_batches), "words_updated": total}, ensure_ascii=False))
    for b, n in changed_batches:
        print(f"  {b}: {n}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
