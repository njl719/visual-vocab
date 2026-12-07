#!/usr/bin/env python3
"""Synthesize structured 3-Judge Critique-Driven Multi-Style Generation Briefs from a sprint's jury/tally.json."""
from __future__ import annotations

import argparse
import json
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]

STYLE_OPENERS = {
    "photo": "Award-winning National Geographic editorial photograph, razor-sharp natural lighting, rich color depth, clean 1:1 square composition:",
    "anime": "High-craft theatrical anime key-visual (Makoto Shinkai / Studio Ghibli / Kyoto Animation cinema quality), luminous expressive lighting, crisp 1:1 square composition:",
    "cinematic-illustration": "Museum-poster dramatic cinematic conceptual editorial illustration, sculpted chiaroscuro lighting, bold unmistakable 200px thumbnail silhouette, crisp 1:1 square composition:",
}


def extract_directive(critique: str) -> str:
    """Pull the judge's concrete scene fix / generation directive out of a full critique paragraph."""
    c = (critique or "").strip()
    for pat in (
        r"(?:Scene fix|Fix|Visual fix|Prompt|Suggest(?:ion)?)(?:\s*\([^)]*\))?\s*:\s*(.+)$",
        r"(?:Generate\s+[^:]{1,48}\s*:\s*)(.+)$",
        r"(?:Generate\s+(?:a|an)\s+)(.+)$",
    ):
        m = re.search(pat, c, re.IGNORECASE | re.DOTALL)
        if m:
            txt = m.group(1)
            txt = re.sub(r"^(?:Generate\s+[^:]{1,48}:\s*|Generate\s+(?:a|an)\s+|Create\s+(?:a|an)\s+)", "", txt.strip(), flags=re.IGNORECASE)
            txt = re.sub(r"\s+", " ", txt).strip().rstrip(".")
            return txt
    parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+", c) if p.strip()]
    return (parts[-1] if parts else c).rstrip(".")


def build_briefs(work_dir: Path) -> dict[str, Any]:
    jury_dir = work_dir / "jury"
    tally = json.loads((jury_dir / "tally.json").read_text(encoding="utf-8"))
    roster = json.loads((work_dir / "roster.json").read_text(encoding="utf-8"))
    roster_by_id = {x["id"]: x for x in roster.get("items", [])}

    accepted_list: list[dict[str, Any]] = []
    gen_briefs: list[dict[str, Any]] = []

    for row in tally["items"]:
        wid = row["id"]
        if row["decision"] == "ACCEPT_SEARCHED":
            wc = row["winnerCandidate"]
            accepted_list.append({
                "id": wid,
                "bookOrder": row["bookOrder"],
                "word": row["word"],
                "primarySense": row["primarySense"],
                "selected": row["selected"],
                "agreement": row["agreement"],
                "avgSupportScore": row["avgSupportScore"],
                "provider": f"{wc['provider']}:{wc['subSource']}" if wc["provider"] != "wikimedia" else "wikimedia",
                "license": wc["license"],
                "localPath": wc["localPath"],
            })
            continue

        style = row["recommendedStyle"]
        if style not in STYLE_OPENERS:
            style = "cinematic-illustration"
        sem_c = row["votes"]["semantic"]["critique"]
        imp_c = row["votes"]["impact"]["critique"]
        crf_c = row["votes"]["craft"]["critique"]

        sem_dir = extract_directive(sem_c)
        imp_dir = extract_directive(imp_c)
        crf_dir = extract_directive(crf_c)

        # Only blend impact's directive when impact actually voted GENERATE (never a review of candidate [1]..[5]!)
        imp_voted_gen = row["votes"]["impact"]["vote"] == "GENERATE"
        core_scene = sem_dir
        if imp_voted_gen and len(imp_dir) > 40 and imp_dir[:45].lower() != sem_dir[:45].lower():
            if row["votes"]["impact"].get("style") == style and style in ("anime", "cinematic-illustration"):
                core_scene = f"{imp_dir}. Primary-sense anchor: {sem_dir}"
            else:
                core_scene = f"{sem_dir}. Visual punch & atmosphere: {imp_dir}"

        # Strip any meta-wording like "Generate a" at start of core_scene
        core_scene = re.sub(r"^(?:Generate\s+(?:a|an)\s+)", "", core_scene, flags=re.IGNORECASE).strip()
        # Keep concise (~<=90 words) and enforce strict zero-text invariant
        prompt = f"{STYLE_OPENERS[style]} {core_scene}. Strictly zero text, zero letters, zero numbers, zero logos, zero watermarks, zero borders."
        prompt = re.sub(r"\.\.+", ".", re.sub(r"\s+", " ", prompt)).strip()

        r_item = roster_by_id.get(wid, {})
        gen_briefs.append({
            "id": wid,
            "bookOrder": row["bookOrder"],
            "word": row["word"],
            "pos": row.get("pos", ""),
            "primarySense": row["primarySense"],
            "archetype": row["archetype"],
            "recommendedStyle": style,
            "hardVeto": row["hardVeto"],
            "votes": {k: f"{v['vote']}({v['score']})" for k, v in row["votes"].items()},
            "juryCritiqueSummary": f"sem: {sem_dir[:140]} | imp: {imp_dir[:140]} | crf: {crf_dir[:100]}",
            "fallbackScenePrompt": r_item.get("scenePrompt", ""),
            "prompt": prompt,
        })

    payload = {
        "schemaVersion": 1,
        "workDir": str(work_dir),
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "totalWords": tally["totalWords"],
        "totalAcceptedSearched": len(accepted_list),
        "totalToGenerate": len(gen_briefs),
        "styleBreakdown": dict(Counter(x["recommendedStyle"] for x in gen_briefs)),
        "acceptedSearched": accepted_list,
        "generateBriefs": gen_briefs,
    }
    out_path = jury_dir / "generation-briefs.json"
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return payload


def main() -> int:
    parser = argparse.ArgumentParser(description="Synthesize 3-judge generation-briefs.json from jury/tally.json.")
    parser.add_argument("--work-dir", required=True, help="Sprint working directory (contains jury/tally.json).")
    args = parser.parse_args()
    res = build_briefs(Path(args.work_dir).resolve())
    print(json.dumps({k: v for k, v in res.items() if k not in ("acceptedSearched", "generateBriefs")}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
