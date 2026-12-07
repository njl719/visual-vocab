#!/usr/bin/env python3
"""Normalize and ingest cloud image-generator outputs for CLOUD_ESCALATE words into custom-approved.json (Spec v2.2)."""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont, ImageOps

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


def save_512_webp(src: Path, dst: Path, max_bytes: int = 150_000) -> int:
    dst.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        im = ImageOps.fit(im, (512, 512), method=Image.Resampling.LANCZOS)
        for q in (88, 84, 80, 76, 72, 66):
            im.save(dst, "WEBP", quality=q, method=6)
            sz = dst.stat().st_size
            if sz <= max_bytes:
                return sz
        return dst.stat().st_size


def render_sheet(cards: list[dict[str, Any]], title: str, out_png: Path) -> str | None:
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
        draw.text((x + 2, y + tile + 4), f"#{c['bookOrder']:04d} {c['word']}", fill=(24, 32, 54), font=f_w)
        sense = c["sense"] if len(c["sense"]) <= 15 else c["sense"][:14] + "…"
        draw.text((x + 2, y + tile + 25), f"{sense} ({c['kb']:.0f}KB)", fill=(88, 94, 110), font=f_s)

    out_png.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_png, "PNG", optimize=True)
    return str(out_png)


def resolve_inputs(manifest_path: Path | None, source_dir: Path | None, briefs: dict[str, dict[str, Any]]) -> list[tuple[str, Path, str, str | None]]:
    """Return list of (id, src_path, note, style_override)."""
    pairs: list[tuple[str, Path, str, str | None]] = []
    if manifest_path:
        data = json.loads(manifest_path.read_text(encoding="utf-8"))
        rows = data.get("items", data if isinstance(data, list) else [])
        for row in rows:
            wid = row["id"]
            src = Path(row.get("sourcePath") or row.get("path"))
            if not src.is_absolute():
                src = (ROOT / src).resolve()
            st_ov = row.get("styleOverride") or row.get("style")
            pairs.append((wid, src, str(row.get("note") or "Cloud image-generator critique hero"), str(st_ov) if st_ov else None))
        return pairs

    if not source_dir:
        raise ValueError("Provide either --manifest or --source-dir")

    files = sorted(
        [p for p in source_dir.iterdir() if p.is_file() and p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp")],
        key=lambda p: p.stat().st_mtime,
    )
    by_word: dict[str, list[str]] = {}
    for wid, b in briefs.items():
        by_word.setdefault(b["word"].lower(), []).append(wid)

    matched: dict[str, Path] = {}
    for f in files:
        stem = f.stem.lower()
        # Exact id match first
        for wid in briefs:
            if wid.lower() in stem:
                matched[wid] = f
                break
        else:
            # Match by word token boundary (e.g. s1_absorb_1764...png or absorb.png)
            tokens = [t for t in stem.replace("-", "_").split("_") if t]
            for tok in tokens:
                if tok in by_word and len(by_word[tok]) == 1:
                    matched[by_word[tok][0]] = f
                    break

    for wid, src in matched.items():
        pairs.append((wid, src, "Cloud image-generator critique hero", None))
    return pairs


def main() -> int:
    parser = argparse.ArgumentParser(description="Normalize & ingest cloud image-generator outputs (Spec v2.2).")
    parser.add_argument("--work-dir", required=True, help="Sprint work dir containing jury/generation-briefs.json.")
    parser.add_argument("--manifest", default="", help="Optional JSON manifest [{id, path, note?}].")
    parser.add_argument("--source-dir", default="", help="Optional folder containing named cloud output images.")
    parser.add_argument("--source-tag", default="project-rollout-cloud-jury-gen", help="Provenance source label.")
    parser.add_argument("--sheet-out", default="", help="Optional PNG contact sheet output path.")
    parser.add_argument("--dry-run", action="store_true", help="Report matches without writing custom-approved.json.")
    args = parser.parse_args()

    work_dir = Path(args.work_dir).resolve()
    briefs_data = json.loads((work_dir / "jury/generation-briefs.json").read_text(encoding="utf-8"))
    brief_by_id = {b["id"]: b for b in briefs_data["generateBriefs"]}

    pairs = resolve_inputs(
        Path(args.manifest).resolve() if args.manifest else None,
        Path(args.source_dir).resolve() if args.source_dir else None,
        brief_by_id,
    )
    if not pairs:
        raise SystemExit("No matching cloud images found.")

    approved = json.loads(CUSTOM_APPROVED.read_text(encoding="utf-8"))
    existing = {it["id"]: it for it in approved.get("items", [])}
    now_iso = datetime.now(timezone.utc).isoformat()

    cards: list[dict[str, Any]] = []
    for wid, src, note, style_override in pairs:
        if wid not in brief_by_id:
            raise KeyError(f"Word ID {wid} not found in {work_dir}/jury/generation-briefs.json")
        if not src.is_file():
            raise FileNotFoundError(f"Missing image file: {src}")
        b = brief_by_id[wid]
        eff_style = style_override or b.get("recommendedStyle") or "cinematic"
        badge = STYLE_TO_BADGE.get(str(eff_style).lower(), "GEN CINEMATIC")
        gen_dst = GEN_DIR / f"{wid}.webp"
        norm_dst = NORM_DIR / f"{wid}.webp"
        kb = 0.0
        if not args.dry_run:
            sz = save_512_webp(src, gen_dst)
            norm_dst.parent.mkdir(parents=True, exist_ok=True)
            norm_dst.write_bytes(gen_dst.read_bytes())
            kb = sz / 1024.0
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
                "selectionRationale": f"3-judge Jury critique-driven {badge} cloud generation: {note}",
                "note": f"{work_dir.name} {badge} (cloud): {note}",
                "approvedAt": now_iso,
            }
        cards.append({
            "id": wid,
            "bookOrder": b["bookOrder"],
            "word": b["word"],
            "sense": b["primarySense"],
            "badge": badge,
            "kb": kb,
            "path": norm_dst if not args.dry_run else src,
        })

    if not args.dry_run:
        approved["items"] = sorted(existing.values(), key=lambda x: x["bookOrder"])
        approved["updatedAt"] = now_iso
        CUSTOM_APPROVED.write_text(json.dumps(approved, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    cards.sort(key=lambda c: c["bookOrder"])
    sheet_path = Path(args.sheet_out) if args.sheet_out else (work_dir / "sheets/cloud-gen-winners.png")
    sheet_written = render_sheet(
        cards,
        f"{work_dir.name} · Cloud Critique-Gen Multi-Style Heroes ({len(cards)} promoted)",
        sheet_path,
    ) if not args.dry_run else None

    print(
        json.dumps(
            {
                "workDir": str(work_dir),
                "dryRun": args.dry_run,
                "ingested": len(cards),
                "words": [c["word"] for c in cards],
                "avgKB": round(sum(c["kb"] for c in cards) / max(1, len(cards)), 1),
                "maxKB": round(max((c["kb"] for c in cards), default=0.0), 1),
                "sheet": sheet_written,
                "totalCustomApproved": len(approved["items"]),
            },
            ensure_ascii=False,
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
