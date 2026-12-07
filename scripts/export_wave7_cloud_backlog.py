#!/usr/bin/env python3
"""Export consolidated remaining Wave 7 cloud-escalate backlog after all local GPU retries."""
from __future__ import annotations

import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CUSTOM_APPROVED = ROOT / ".local/image-audit/completion-queue-20261201/custom-approved.json"
OUT_PATH = ROOT / ".local/image-audit/wave7-cloud-backlog.json"

SPRINTS = [
    ("rollout-req-s1", "必考词-S1"),
    ("rollout-req-s2", "必考词-S2"),
    ("rollout-req-s3", "必考词-S3"),
    ("rollout-req-s4", "必考词-S4"),
    ("rollout-upgrade-40", "Upgrade-40"),
]


def main() -> int:
    approved = json.loads(CUSTOM_APPROVED.read_text(encoding="utf-8"))
    approved_ids = {x["id"] for x in approved.get("items", [])}
    sample_cat = json.loads((ROOT / "public/redbook/catalog.json").read_text(encoding="utf-8"))
    sample_by_id = {w["id"]: w["seq"] for w in sample_cat.get("words", [])}

    # Include any updated qaCritique from clip77-gen-qa if present
    clip77_qa: dict[str, str] = {}
    clip77_v = ROOT / ".local/image-audit/rollout-clip77-retry/jury/clip77-gen-qa-verdicts.json"
    if clip77_v.is_file():
        vd = json.loads(clip77_v.read_text(encoding="utf-8"))
        for row in vd.get("items", []):
            if row.get("selected") == "CLOUD_ESCALATE":
                clip77_qa[row["id"]] = str(row.get("rationale") or "")

    backlog = []
    seen = set()
    for sp_dir, label in SPRINTS:
        esc_p = ROOT / ".local/image-audit" / sp_dir / "jury/cloud-escalate.json"
        if not esc_p.is_file():
            continue
        esc = json.loads(esc_p.read_text(encoding="utf-8"))
        for it in esc.get("items", []):
            wid = it["id"]
            if wid in approved_ids or wid in seen:
                continue
            seen.add(wid)
            backlog.append({
                "id": wid,
                "sprint": sp_dir,
                "sprintLabel": label,
                "bookOrder": it["bookOrder"],
                "sampleSeq": sample_by_id.get(wid),
                "word": it["word"],
                "primarySense": it["primarySense"],
                "recommendedStyle": it["recommendedStyle"],
                "qaCritique": clip77_qa.get(wid) or it.get("qaCritique", ""),
                "prompt": it["prompt"],
            })

    backlog.sort(key=lambda x: (0 if x["sprint"] != "rollout-upgrade-40" else 1, x["bookOrder"]))
    payload = {
        "schemaVersion": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "totalRemaining": len(backlog),
        "bySprint": dict(Counter(x["sprint"] for x in backlog)),
        "byStyle": dict(Counter(x["recommendedStyle"] for x in backlog)),
        "items": backlog,
    }
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in payload.items() if k != "items"}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
