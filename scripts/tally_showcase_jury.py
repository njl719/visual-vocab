#!/usr/bin/env python3
"""Aggregate 3-Judge Blind Jury ballots (jury-semantic, jury-impact, jury-craft) for Visual Vocab Showcase-24."""
from __future__ import annotations

import argparse
import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_WORK_DIR = ROOT / ".local" / "image-audit" / "showcase-24"


def load_ballot(jury_dir: Path, name: str, expected_ids: list[str]) -> dict[str, dict[str, Any]]:
    path = jury_dir / f"ballot-{name}.json"
    if not path.is_file():
        raise FileNotFoundError(f"Missing ballot: {path}")
    data = json.loads(path.read_text(encoding="utf-8"))
    by_id: dict[str, dict[str, Any]] = {}
    for row in data.get("items", []):
        wid = row["id"]
        if wid in by_id:
            raise ValueError(f"Duplicate id {wid} in {path.name}")
        vote = row["vote"]
        if vote != "GENERATE" and vote not in (1, 2, 3, 4, 5):
            raise ValueError(f"Invalid vote {vote!r} on {wid} in {path.name}")
        by_id[wid] = row
    missing = [wid for wid in expected_ids if wid not in by_id]
    if missing:
        raise ValueError(f"Missing {len(missing)} ids in {path.name}: {missing[:5]}")
    return by_id


def render_accepted_sheet(accepted: list[dict[str, Any]], out_png: Path) -> str | None:
    if not accepted:
        return None
    font_path = Path(r"C:\Windows\Fonts\msyh.ttc")
    f_w = ImageFont.truetype(str(font_path), 16) if font_path.is_file() else ImageFont.load_default()
    f_s = ImageFont.truetype(str(font_path), 12) if font_path.is_file() else ImageFont.load_default()
    cols = min(4, len(accepted))
    rows = (len(accepted) + cols - 1) // cols
    tile, pad = 260, 16
    cw, ch = tile + pad, tile + 66
    canvas = Image.new("RGB", (cols * cw + pad, rows * ch + pad), (247, 244, 238))
    draw = ImageDraw.Draw(canvas)
    for idx, item in enumerate(accepted):
        r, c = divmod(idx, cols)
        x, y = pad + c * cw, pad + r * ch
        img_path = ROOT / item["winnerCandidate"]["localPath"]
        with Image.open(img_path) as im:
            canvas.paste(im.convert("RGB").resize((tile, tile), Image.Resampling.LANCZOS), (x, y))
        draw.text((x + 2, y + tile + 5), f"#{item['bookOrder']:04d} {item['word']} [c{item['selected']}]", fill=(24, 32, 54), font=f_w)
        sense = item["primarySense"]
        if len(sense) > 18:
            sense = sense[:17] + "…"
        draw.text((x + 2, y + tile + 27), sense, fill=(80, 86, 102), font=f_s)
        wc = item["winnerCandidate"]
        src_str = f"{wc['provider']}:{wc['subSource']} · {wc['license']} · avg {item['avgSupportScore']}"
        draw.text((x + 2, y + tile + 45), src_str[:38], fill=(108, 112, 126), font=f_s)
    out_png.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_png, "PNG", optimize=True)
    return str(out_png)


def main() -> int:
    parser = argparse.ArgumentParser(description="Aggregate 3-Judge Blind Jury ballots for a Showcase/Rollout sprint.")
    parser.add_argument("--work-dir", default=str(DEFAULT_WORK_DIR), help="Sprint working directory (contains roster.json, jury/, sheets/).")
    args = parser.parse_args()

    work_dir = Path(args.work_dir)
    jury_dir = work_dir / "jury"
    sheets_dir = work_dir / "sheets"

    roster = json.loads((work_dir / "roster.json").read_text(encoding="utf-8"))["items"]
    manifest = json.loads((work_dir / "candidates-manifest.json").read_text(encoding="utf-8"))
    cands_by_word = {
        rec["id"]: {c["candidate"]: c for c in rec.get("candidates", [])}
        for rec in manifest.get("items", [])
    }
    expected_ids = [w["id"] for w in roster]

    sem_map = load_ballot(jury_dir, "semantic", expected_ids)
    imp_map = load_ballot(jury_dir, "impact", expected_ids)
    crf_map = load_ballot(jury_dir, "craft", expected_ids)

    accepted: list[dict[str, Any]] = []
    to_generate: list[dict[str, Any]] = []
    all_rows: list[dict[str, Any]] = []

    for w in roster:
        wid = w["id"]
        sem = sem_map[wid]
        imp = imp_map[wid]
        crf = crf_map[wid]
        votes = {"semantic": sem, "impact": imp, "craft": crf}

        hard_veto = bool(sem.get("hardVeto")) or bool(crf.get("hardVeto"))
        real_votes = [(k, v["vote"], float(v["score"])) for k, v in votes.items() if isinstance(v["vote"], int)]
        all_avg = round((float(sem["score"]) + float(imp["score"]) + float(crf["score"])) / 3.0, 2)

        decision = "GENERATE"
        chosen_slot: int | None = None
        agreement = "generate"
        support_avg = 0.0

        if not hard_veto and len(real_votes) >= 2:
            # Group by candidate slot
            by_slot: dict[int, list[tuple[str, float]]] = {}
            for jname, slot, sc in real_votes:
                by_slot.setdefault(slot, []).append((jname, sc))

            # Prefer consensus candidate (>=2 judges agreeing on same slot)
            consensus = [(slot, entries) for slot, entries in by_slot.items() if len(entries) >= 2]
            if consensus:
                slot, entries = consensus[0]
                sup_avg = round(sum(sc for _, sc in entries) / len(entries), 2)
                if sup_avg >= 7.5:
                    decision = "ACCEPT_SEARCHED"
                    chosen_slot = slot
                    support_avg = sup_avg
                    agreement = "unanimous-3/3" if len(entries) == 3 else "majority-2/3"
            else:
                # Split 2+ votes on different slots: require both >= 7.5 and break tie by score then semantic > impact > craft
                eligible = [
                    (slot, entries[0][0], entries[0][1])
                    for slot, entries in by_slot.items()
                    if entries[0][1] >= 7.5
                ]
                if len(eligible) >= 2:
                    prio = {"semantic": 3, "impact": 2, "craft": 1}
                    eligible.sort(key=lambda x: (-x[2], -prio[x[1]]))
                    chosen_slot = eligible[0][0]
                    support_avg = round(sum(x[2] for x in eligible) / len(eligible), 2)
                    decision = "ACCEPT_SEARCHED"
                    agreement = "split-2/3"

        # Consensus recommendedStyle (favoring impact + semantic on ties)
        styles = [
            str(imp.get("recommendedStyle") or "anime").strip().lower(),
            str(sem.get("recommendedStyle") or "anime").strip().lower(),
            str(crf.get("recommendedStyle") or "anime").strip().lower(),
        ]
        style_counts = Counter(styles)
        top_style, top_cnt = style_counts.most_common(1)[0]
        rec_style = top_style if top_cnt >= 2 else styles[0]

        row = {
            "id": wid,
            "bookOrder": w["bookOrder"],
            "word": w["word"],
            "pos": w["pos"],
            "primarySense": w["primarySense"],
            "archetype": w["archetype"],
            "decision": decision,
            "selected": chosen_slot,
            "agreement": agreement,
            "hardVeto": hard_veto,
            "avgSupportScore": support_avg,
            "avgAll3Score": all_avg,
            "recommendedStyle": rec_style,
            "votes": {
                "semantic": {"vote": sem["vote"], "score": sem["score"], "hardVeto": bool(sem.get("hardVeto")), "style": sem.get("recommendedStyle"), "critique": sem["critique"]},
                "impact": {"vote": imp["vote"], "score": imp["score"], "hardVeto": bool(imp.get("hardVeto")), "style": imp.get("recommendedStyle"), "critique": imp["critique"]},
                "craft": {"vote": crf["vote"], "score": crf["score"], "hardVeto": bool(crf.get("hardVeto")), "style": crf.get("recommendedStyle"), "critique": crf["critique"]},
            },
        }
        if decision == "ACCEPT_SEARCHED" and chosen_slot is not None:
            row["winnerCandidate"] = cands_by_word[wid][chosen_slot]
            accepted.append(row)
        else:
            to_generate.append(row)
        all_rows.append(row)

    accepted_sheet = render_accepted_sheet(accepted, sheets_dir / "jury-accepted-searched.png")
    tally = {
        "schemaVersion": 1,
        "workDir": str(work_dir),
        "talliedAt": datetime.now(timezone.utc).isoformat(),
        "totalWords": len(roster),
        "acceptedSearchedCount": len(accepted),
        "generateCount": len(to_generate),
        "agreementBreakdown": dict(Counter(r["agreement"] for r in all_rows)),
        "generateStyleBreakdown": dict(Counter(r["recommendedStyle"] for r in to_generate)),
        "acceptedSheet": accepted_sheet,
        "acceptedWords": [
            {
                "id": r["id"],
                "bookOrder": r["bookOrder"],
                "word": r["word"],
                "selected": r["selected"],
                "agreement": r["agreement"],
                "avgSupportScore": r["avgSupportScore"],
                "avgAll3Score": r["avgAll3Score"],
                "provider": f"{r['winnerCandidate']['provider']}:{r['winnerCandidate']['subSource']}",
                "license": r["winnerCandidate"]["license"],
                "localPath": r["winnerCandidate"]["localPath"],
            }
            for r in accepted
        ],
        "generateWords": [
            {
                "id": r["id"],
                "bookOrder": r["bookOrder"],
                "word": r["word"],
                "primarySense": r["primarySense"],
                "archetype": r["archetype"],
                "recommendedStyle": r["recommendedStyle"],
                "hardVeto": r["hardVeto"],
                "votes": {k: f"{v['vote']}({v['score']})" for k, v in r["votes"].items()},
            }
            for r in to_generate
        ],
        "items": all_rows,
    }
    out_path = jury_dir / "tally.json"
    out_path.write_text(json.dumps(tally, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in tally.items() if k != "items"}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
