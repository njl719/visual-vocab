#!/usr/bin/env python3
"""Merge a+b Jury half-ballots (if split), run tally, ingest accepted open winners, and build generation-briefs.json."""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GEN_DIR = ROOT / ".local/image-audit/completion-queue-20261201/generated"
NORM_DIR = ROOT / ".local/image-audit/semantic-promo-20261201/normalized"
CUSTOM_APPROVED = ROOT / ".local/image-audit/completion-queue-20261201/custom-approved.json"


def main() -> int:
    parser = argparse.ArgumentParser(description="Finalize a sprint's 3-Judge Blind Jury tally & open-winner ingestion.")
    parser.add_argument("--work-dir", required=True, help="Sprint working directory (e.g. .local/image-audit/rollout-req-s2).")
    parser.add_argument("--label", default="", help="Human label for provenance notes (defaults to work-dir name).")
    args = parser.parse_args()

    work_dir = Path(args.work_dir).resolve()
    jury_dir = work_dir / "jury"
    label = args.label or work_dir.name

    # 1. Merge a+b half-ballots if split (or keep full ballot-{role}.json if already single)
    for role in ("semantic", "impact", "craft"):
        full_p = jury_dir / f"ballot-{role}.json"
        pa = jury_dir / f"ballot-{role}-a.json"
        pb = jury_dir / f"ballot-{role}-b.json"
        if pa.is_file() and pb.is_file():
            da = json.loads(pa.read_text(encoding="utf-8"))
            db = json.loads(pb.read_text(encoding="utf-8"))
            merged = {
                "judge": f"jury-{role}",
                "count": len(da["items"]) + len(db["items"]),
                "items": da["items"] + db["items"],
            }
            full_p.write_text(json.dumps(merged, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        elif not full_p.is_file():
            raise FileNotFoundError(f"Missing ballot for {role} in {jury_dir}")

    # 2. Run tally_showcase_jury.py + build_jury_generation_briefs.py
    subprocess.run([sys.executable, str(ROOT / "scripts/tally_showcase_jury.py"), "--work-dir", str(work_dir)], check=True)
    subprocess.run([sys.executable, str(ROOT / "scripts/build_jury_generation_briefs.py"), "--work-dir", str(work_dir)], check=True)

    # 3. Ingest accepted searched open winners into custom-approved.json + generated/ + normalized/
    tally = json.loads((jury_dir / "tally.json").read_text(encoding="utf-8"))
    manifest = json.loads((work_dir / "candidates-manifest.json").read_text(encoding="utf-8"))
    cands_by_id = {x["id"]: x["candidates"] for x in manifest["items"]}

    approved = json.loads(CUSTOM_APPROVED.read_text(encoding="utf-8"))
    existing = {it["id"]: it for it in approved.get("items", [])}
    now_iso = datetime.now(timezone.utc).isoformat()
    GEN_DIR.mkdir(parents=True, exist_ok=True)
    NORM_DIR.mkdir(parents=True, exist_ok=True)

    promoted = []
    for row in tally["items"]:
        if row["decision"] != "ACCEPT_SEARCHED":
            continue
        wid = row["id"]
        wc = row["winnerCandidate"]
        src = ROOT / wc["localPath"]
        gen_dst = GEN_DIR / f"{wid}.webp"
        norm_dst = NORM_DIR / f"{wid}.webp"
        shutil.copy2(src, gen_dst)
        shutil.copy2(src, norm_dst)
        src_label = f"{wc['provider']}:{wc['subSource']}" if wc["provider"] != "wikimedia" else "wikimedia"
        creator = (wc.get("creator") or "").strip() or (
            "Wikimedia contributor" if src_label == "wikimedia" else "Openverse contributor"
        )
        source_url = (wc.get("landingUrl") or wc.get("originalUrl") or "").strip()
        is_art = wc.get("subSource") in ("rawpixel", "smithsonian", "clevelandmuseum", "rijksmuseum") or any(
            k in (wc.get("title") or "").lower()
            for k in ("painting", "drawing", "sculpture", "engraving", "statue", "print")
        )
        badge = "SEARCH ART" if is_art else "SEARCH PHOTO"
        sup_notes = [
            f"{j}: {v['critique'][:160]}"
            for j, v in row["votes"].items()
            if isinstance(v["vote"], int)
        ]
        rationale = f"{label} Jury ({row['agreement']}, avg {row['avgSupportScore']}): " + " | ".join(sup_notes[:2])
        votes_compact = {k: f"{v['vote']}({v['score']})" for k, v in row["votes"].items()}
        cand_paths = [c["localPath"] for c in cands_by_id[wid]]
        existing[wid] = {
            "id": wid,
            "bookOrder": row["bookOrder"],
            "word": row["word"],
            "localPath": gen_dst.relative_to(ROOT).as_posix(),
            "source": src_label,
            "license": wc["license"],
            "creator": creator,
            "sourceUrl": source_url,
            "selectionMode": "best-of-5",
            "candidateCount": 5,
            "selectedCandidate": int(row["selected"]),
            "selectionRationale": rationale,
            "candidatePaths": cand_paths,
            "styleTag": badge,
            "juryVotes": votes_compact,
            "note": rationale,
            "approvedAt": now_iso,
        }
        promoted.append({
            "id": wid,
            "bookOrder": row["bookOrder"],
            "word": row["word"],
            "selected": row["selected"],
            "agreement": row["agreement"],
            "avgSupportScore": row["avgSupportScore"],
            "provider": src_label,
            "license": wc["license"],
            "badge": badge,
        })

    approved["items"] = sorted(existing.values(), key=lambda x: x["bookOrder"])
    approved["updatedAt"] = now_iso
    CUSTOM_APPROVED.write_text(json.dumps(approved, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        json.dumps(
            {
                "sprint": label,
                "acceptedSearchedPromoted": len(promoted),
                "generateCount": tally["generateCount"],
                "generateStyleBreakdown": tally["generateStyleBreakdown"],
                "totalCustomApproved": len(approved["items"]),
                "promotedWords": promoted,
            },
            ensure_ascii=False,
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
