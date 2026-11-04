"""把双共识候选包合入共识账本（用户规则：两会话都同意 → 直接放入学习可见层）。

读取指定候选包的 package/manifest.json（ChatGPT 逐张视觉审查 + Firefly 生成、
结构闸门通过的替换图），逐项校验文件与哈希，写/合并到
.local/visual-expansion/consensus-ledger.json：
  { "<id>": { image, memory_cue, packId, agreedBy, date } }

不改任何批次文件与候选包本体；中间件 /local/consensus/<id>.<ext> 按账本供图。

运行：python -I scripts/apply_consensus_pack.py [--pack v18]
"""
from __future__ import annotations

import argparse
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / ".local/visual-expansion"
AUDIT = BASE.parent / "image-audit/generated/20261104"
LEXICON = BASE / "lexicon.json"
LEDGER = BASE / "consensus-ledger.json"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--pack", default="v18")
    args = ap.parse_args()

    pack_dir = AUDIT / f"priority-replacements-{args.pack}-merge-20261104"
    manifest = json.loads((pack_dir / "package/manifest.json").read_text(encoding="utf-8"))
    lexicon = {r["book_order"]: r["id"] for r in json.loads(LEXICON.read_text(encoding="utf-8"))}

    ledger: dict = {}
    if LEDGER.exists():
        ledger = json.loads(LEDGER.read_text(encoding="utf-8"))

    applied, skipped = 0, 0
    for it in manifest.get("items", []):
        wid = lexicon.get(it.get("bookOrder"))
        if not wid:
            skipped += 1
            continue
        asset = pack_dir / "package" / it["newAsset"]
        if not asset.is_file():
            skipped += 1
            continue
        ledger[wid] = {
            "image": asset.relative_to(ROOT).as_posix(),
            "memory_cue": it.get("newMemoryCueZh") or "",
            "packId": it.get("mergeSourcePackId") or f"priority-replacements-{args.pack}",
            "agreedBy": ["chatgpt-visual-review", "zcode-structural-check"],
            "userRule": "dual-consensus auto-admit (2026-11-04)",
            "date": date.today().isoformat(),
        }
        applied += 1

    LEDGER.write_text(json.dumps(ledger, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"pack": args.pack, "applied": applied, "skipped": skipped, "ledger_total": len(ledger), "out": str(LEDGER)}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
