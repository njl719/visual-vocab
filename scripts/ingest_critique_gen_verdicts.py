#!/usr/bin/env python3
"""Ingest local RTX 4060 multi-style Critique-Gen QA verdicts into custom-approved.json (Spec v2.2)."""
from __future__ import annotations

import argparse
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
GEN_DIR = ROOT / ".local/image-audit/completion-queue-20261201/generated"
NORM_DIR = ROOT / ".local/image-audit/semantic-promo-20261201/normalized"
CUSTOM_APPROVED = ROOT / ".local/image-audit/completion-queue-20261201/custom-approved.json"

STYLE_TO_BADGE = {
    "photo": "GEN PHOTO",
    "anime": "GEN ANIME",
    "cinematic-illustration": "GEN CINEMATIC",
    "cinematic": "GEN CINEMATIC",
    "gouache": "WARM GOUACHE",
}
BADGE_COLORS = {
    "GEN PHOTO": (26, 82, 132),
    "GEN ANIME": (182, 54, 72),
    "GEN CINEMATIC": (170, 98, 22),
    "WARM GOUACHE": (96, 84, 56),
}


def render_winners_sheet(cards: list[dict], title: str, out_png: Path) -> str | None:
    if not cards:
        return None
    font_path = Path(r"C:\Windows\Fonts\msyh.ttc")
    f_t = ImageFont.truetype(str(font_path), 20) if font_path.is_file() else ImageFont.load_default()
    f_w = ImageFont.truetype(str(font_path), 15) if font_path.is_file() else ImageFont.load_default()
    f_s = ImageFont.truetype(str(font_path), 12) if font_path.is_file() else ImageFont.load_default()
    f_b = ImageFont.truetype(str(font_path), 11) if font_path.is_file() else ImageFont.load_default()

    cols = min(6, len(cards))
    rows = (len(cards) + cols - 1) // cols
    tile, pad, top_h = 220, 14, 48
    cw, ch = tile + pad, tile + 54
    canvas = Image.new("RGB", (cols * cw + pad, top_h + rows * ch + pad), (247, 244, 238))
    draw = ImageDraw.Draw(canvas)
    draw.text((pad, 12), title, fill=(24, 32, 54), font=f_t)

    for idx, c in enumerate(cards):
        r, col = divmod(idx, cols)
        x, y = pad + col * cw, top_h + r * ch
        with Image.open(c["path"]) as im:
            canvas.paste(im.convert("RGB").resize((tile, tile), Image.Resampling.LANCZOS), (x, y))
        bcol = BADGE_COLORS.get(c["badge"], (40, 50, 72))
        bw = max(84, len(c["badge"]) * 8 + 14)
        draw.rounded_rectangle([x + 6, y + 6, x + 6 + bw, y + 26], radius=4, fill=bcol)
        draw.text((x + 12, y + 8), c["badge"], fill=(252, 250, 246), font=f_b)
        draw.text((x + 2, y + tile + 4), f"#{c['bookOrder']:04d} {c['word']} [g{c['pick']}]", fill=(24, 32, 54), font=f_w)
        sense = c["sense"] if len(c["sense"]) <= 15 else c["sense"][:14] + "…"
        draw.text((x + 2, y + tile + 25), sense, fill=(88, 94, 110), font=f_s)

    out_png.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_png, "PNG", optimize=True)
    return str(out_png)


def main() -> int:
    parser = argparse.ArgumentParser(description="Ingest Critique-Gen QA verdicts into custom-approved.json (Spec v2.2).")
    parser.add_argument("--work-dir", required=True, help="Sprint work dir (e.g. .local/image-audit/rollout-req-s1).")
    parser.add_argument("--verdicts", required=True, help="Path to QA verdicts JSON.")
    parser.add_argument("--source-tag", default="project-local-rtx4060-jury-gen", help="Provenance source label.")
    parser.add_argument("--sheet-out", default="", help="Optional path for winners contact sheet PNG.")
    args = parser.parse_args()

    work_dir = Path(args.work_dir).resolve()
    briefs_data = json.loads((work_dir / "jury/generation-briefs.json").read_text(encoding="utf-8"))
    brief_by_id = {b["id"]: b for b in briefs_data["generateBriefs"]}
    verdicts_data = json.loads(Path(args.verdicts).read_text(encoding="utf-8"))
    v_items = verdicts_data.get("items", verdicts_data if isinstance(verdicts_data, list) else [])

    approved = json.loads(CUSTOM_APPROVED.read_text(encoding="utf-8"))
    existing = {it["id"]: it for it in approved.get("items", [])}
    now_iso = datetime.now(timezone.utc).isoformat()
    GEN_DIR.mkdir(parents=True, exist_ok=True)
    NORM_DIR.mkdir(parents=True, exist_ok=True)

    promoted_cards = []
    escalated = []

    for row in v_items:
        wid = row["id"]
        b = brief_by_id[wid]
        pick = row.get("selected")
        rationale = str(row.get("rationale") or "").strip()
        if pick == "CLOUD_ESCALATE" or pick == "REGEN" or pick is None:
            escalated.append({
                "id": wid,
                "bookOrder": b["bookOrder"],
                "word": b["word"],
                "primarySense": b["primarySense"],
                "recommendedStyle": b["recommendedStyle"],
                "qaCritique": rationale,
                "prompt": b["prompt"],
            })
            continue

        pick_num = int(pick)
        src = work_dir / "critique-gen" / wid / f"g{pick_num}.webp"
        if not src.is_file():
            raise FileNotFoundError(f"Missing generated file: {src}")
        gen_dst = GEN_DIR / f"{wid}.webp"
        norm_dst = NORM_DIR / f"{wid}.webp"
        shutil.copy2(src, gen_dst)
        shutil.copy2(src, norm_dst)

        badge = STYLE_TO_BADGE.get(str(b.get("recommendedStyle") or "cinematic").lower(), "GEN CINEMATIC")
        existing[wid] = {
            "id": wid,
            "bookOrder": b["bookOrder"],
            "word": b["word"],
            "localPath": gen_dst.relative_to(ROOT).as_posix(),
            "source": args.source_tag,
            "license": "project-original",
            "selectionMode": "jury-5-to-critique-gen",
            "searchedCandidateCount": 5,
            "styleTag": badge,
            "juryVotes": b["votes"],
            "selectionRationale": f"RTX4060 g{pick_num} QA PASS: {rationale}",
            "note": f"{work_dir.name} {badge} (g{pick_num}): {rationale}",
            "approvedAt": now_iso,
        }
        promoted_cards.append({
            "id": wid,
            "bookOrder": b["bookOrder"],
            "word": b["word"],
            "sense": b["primarySense"],
            "badge": badge,
            "pick": pick_num,
            "path": norm_dst,
        })

    approved["items"] = sorted(existing.values(), key=lambda x: x["bookOrder"])
    approved["updatedAt"] = now_iso
    CUSTOM_APPROVED.write_text(json.dumps(approved, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    esc_path = work_dir / "jury/cloud-escalate.json"
    esc_path.write_text(
        json.dumps(
            {
                "workDir": str(work_dir),
                "generatedAt": now_iso,
                "count": len(escalated),
                "items": escalated,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

    sheet_path = Path(args.sheet_out) if args.sheet_out else (work_dir / "sheets/critique-gen-winners.png")
    sheet_written = render_winners_sheet(
        promoted_cards,
        f"{work_dir.name} · RTX 4060 Multi-Style QA Winners ({len(promoted_cards)}/{len(v_items)} promoted, {len(escalated)} cloud-escalated)",
        sheet_path,
    )
    print(
        json.dumps(
            {
                "workDir": str(work_dir),
                "promoted": len(promoted_cards),
                "cloudEscalated": len(escalated),
                "cloudEscalatedWords": [e["word"] for e in escalated],
                "cloudEscalatePath": str(esc_path),
                "winnersSheet": sheet_written,
                "totalCustomApproved": len(approved["items"]),
            },
            ensure_ascii=False,
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
