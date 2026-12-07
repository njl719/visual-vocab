#!/usr/bin/env python3
"""Ingest newly generated illustrations or Best-of-5 selection verdicts into the completion pipeline.

Supports two modes:
1. Direct mapping (`--mapping <json>`): converts PNG/JPG/WebP assets to crisp 512x512 q84 WebP under
   `.local/image-audit/completion-queue-20261201/generated/<id>.webp` and renders a 6x4 contact sheet.
2. Best-of-5 verdict promotion (`--verdicts <json>`): reads a visual-judge verdict JSON
   `{ "batchId": "batch-001", "items": [{ "id": "rb27-...", "selected": 1..5|"REGEN", "rationale": "...", "candidateCount": 5 }] }`,
   promotes ONLY the winning `candidates/<batchId>/<id>/c{selected}.webp` into both
   `generated/<id>.webp` and `semantic-promo-20261201/normalized/<id>.webp`, records full
   Semantic Engineering Spec v2.1 Best-of-5 provenance (`selectionMode: "best-of-5"`,
   `candidateCount`, `selectedCandidate`, `selectionRationale`) in `custom-approved.json`,
   and renders a winning-only contact sheet.
"""
from __future__ import annotations

import argparse
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
COMPLETION_ROOT = ROOT / ".local" / "image-audit" / "completion-queue-20261201"
GENERATED_DIR = COMPLETION_ROOT / "generated"
CANDIDATES_DIR = COMPLETION_ROOT / "candidates"
NORMALIZED_DIR = ROOT / ".local" / "image-audit" / "semantic-promo-20261201" / "normalized"
SHEETS_DIR = COMPLETION_ROOT / "qa-sheets"
CUSTOM_APPROVED = COMPLETION_ROOT / "custom-approved.json"
CATALOG_PATH = ROOT / ".local" / "redbook-2027" / "app-catalog-6529.json"


def convert_to_512_webp(src: Path, dst: Path) -> int:
    with Image.open(src) as im:
        im = im.convert("RGB")
        w, h = im.size
        if w != h:
            side = min(w, h)
            left = (w - side) // 2
            top = (h - side) // 2
            im = im.crop((left, top, left + side, top + side))
        out = im.resize((512, 512), Image.Resampling.LANCZOS)
        dst.parent.mkdir(parents=True, exist_ok=True)
        out.save(dst, "WEBP", quality=84, method=6)
    return dst.stat().st_size


def render_contact_sheet(entries: list[dict], out_png: Path) -> None:
    cols = 6
    rows = max(1, (len(entries) + cols - 1) // cols)
    thumb, pad = 210, 14
    cw, ch = thumb + pad, thumb + 54
    canvas = Image.new("RGB", (cols * cw + pad, rows * ch + pad), (246, 241, 231))
    draw = ImageDraw.Draw(canvas)
    font_path = Path(r"C:\Windows\Fonts\msyh.ttc")
    fw = ImageFont.truetype(str(font_path), 15) if font_path.is_file() else ImageFont.load_default()
    fz = ImageFont.truetype(str(font_path), 12) if font_path.is_file() else ImageFont.load_default()

    for idx, item in enumerate(entries):
        r, c = divmod(idx, cols)
        x, y = pad + c * cw, pad + r * ch
        with Image.open(item["webpPath"]) as im:
            tile = im.convert("RGB").resize((thumb, thumb), Image.Resampling.LANCZOS)
            canvas.paste(tile, (x, y))
        tag = f" [c{item['selectedCandidate']}]" if item.get("selectedCandidate") else ""
        draw.text((x + 2, y + thumb + 5), f"#{item['bookOrder']:04d} {item['word']}{tag}", fill=(30, 38, 64), font=fw)
        zh = item["primarySense"]
        if len(zh) > 15:
            zh = zh[:14] + "…"
        draw.text((x + 2, y + thumb + 27), zh, fill=(95, 100, 118), font=fz)

    out_png.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_png, "PNG", optimize=True)


def load_approved() -> dict:
    if CUSTOM_APPROVED.is_file():
        return json.loads(CUSTOM_APPROVED.read_text(encoding="utf-8"))
    return {"schemaVersion": 1, "updatedAt": None, "items": []}


def save_approved(data: dict) -> None:
    data["updatedAt"] = datetime.now(timezone.utc).isoformat()
    CUSTOM_APPROVED.parent.mkdir(parents=True, exist_ok=True)
    CUSTOM_APPROVED.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def ingest_verdicts(verdicts_path: Path, source_tag: str, sheet_name: str | None) -> dict:
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    by_id = {w["id"]: w for w in catalog["words"]}
    payload = json.loads(verdicts_path.read_text(encoding="utf-8"))
    default_batch = payload.get("batchId", "")
    items = payload.get("items", payload if isinstance(payload, list) else [])

    approved = load_approved()
    existing = {it["id"]: it for it in approved.get("items", [])}
    promoted = []
    regen = []

    GENERATED_DIR.mkdir(parents=True, exist_ok=True)
    NORMALIZED_DIR.mkdir(parents=True, exist_ok=True)

    for row in items:
        wid = row["id"]
        if wid not in by_id:
            raise KeyError(f"Unknown Redbook word ID: {wid}")
        w = by_id[wid]
        selected = row.get("selected")
        rationale = str(row.get("rationale") or row.get("selectionRationale") or "").strip()
        cand_count = int(row.get("candidateCount", 5))
        batch_id = row.get("batchId") or default_batch

        if selected == "REGEN" or selected is None:
            regen.append({"id": wid, "bookOrder": w["bookOrder"], "word": w["word"], "rationale": rationale})
            continue

        sel_num = int(selected)
        if sel_num < 1 or sel_num > cand_count:
            raise ValueError(f"{wid}: selected candidate {sel_num} out of range 1..{cand_count}")
        if not rationale:
            raise ValueError(f"{wid}: Best-of-{cand_count} selection requires a non-empty rationale")

        src = CANDIDATES_DIR / batch_id / wid / f"c{sel_num}.webp"
        if not src.is_file():
            raise FileNotFoundError(f"Missing selected candidate image: {src}")

        gen_dst = GENERATED_DIR / f"{wid}.webp"
        norm_dst = NORMALIZED_DIR / f"{wid}.webp"
        shutil.copy2(src, gen_dst)
        shutil.copy2(src, norm_dst)
        cand_paths = [
            (CANDIDATES_DIR / batch_id / wid / f"c{k}.webp").relative_to(ROOT).as_posix()
            for k in range(1, cand_count + 1)
            if (CANDIDATES_DIR / batch_id / wid / f"c{k}.webp").is_file()
        ]

        existing[wid] = {
            "id": wid,
            "bookOrder": w["bookOrder"],
            "word": w["word"],
            "localPath": gen_dst.relative_to(ROOT).as_posix(),
            "source": source_tag,
            "license": "project-original",
            "selectionMode": "best-of-5",
            "candidateCount": cand_count,
            "selectedCandidate": sel_num,
            "selectionRationale": rationale,
            "candidatePaths": cand_paths,
            "note": f"Best-of-{cand_count} selected c{sel_num}: {rationale}",
            "approvedAt": datetime.now(timezone.utc).isoformat(),
        }
        promoted.append({
            "id": wid,
            "bookOrder": w["bookOrder"],
            "word": w["word"],
            "primarySense": (w.get("senses") or [""])[0],
            "selectedCandidate": sel_num,
            "webpPath": str(gen_dst),
            "bytes": gen_dst.stat().st_size,
        })

    approved["items"] = sorted(existing.values(), key=lambda x: x["bookOrder"])
    save_approved(approved)

    out_sheet = None
    if promoted:
        name = sheet_name or f"{default_batch or 'selection'}-winners.png"
        sheet_path = SHEETS_DIR / name
        render_contact_sheet(promoted, sheet_path)
        out_sheet = str(sheet_path)

    return {
        "mode": "best-of-5-verdicts",
        "batchId": default_batch,
        "promoted": len(promoted),
        "regen": len(regen),
        "regenWords": [r["word"] for r in regen],
        "avgKB": round(sum(x["bytes"] for x in promoted) / max(1, len(promoted)) / 1024, 1) if promoted else 0.0,
        "winnersSheet": out_sheet,
        "totalCustomApproved": len(approved["items"]),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mapping", help="JSON mapping [{id, src, note?}] to convert and stage.")
    parser.add_argument("--verdicts", help="Best-of-5 verdict JSON to promote winning candidates into custom-approved.json.")
    parser.add_argument("--sheet-name", default="", help="Contact sheet filename under qa-sheets/.")
    parser.add_argument("--approve", action="store_true", help="With --mapping: mark ingested entries as visually approved.")
    parser.add_argument("--source-tag", default="project-local-rtx4060-bestof5", help="Provenance source label.")
    args = parser.parse_args()

    if args.verdicts:
        summary = ingest_verdicts(Path(args.verdicts), args.source_tag, args.sheet_name or None)
        print(json.dumps(summary, ensure_ascii=False, indent=2))
        return

    if not args.mapping:
        raise SystemExit("Either --mapping or --verdicts is required.")

    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    by_id = {w["id"]: w for w in catalog["words"]}
    mapping = json.loads(Path(args.mapping).read_text(encoding="utf-8"))

    ingested = []
    for row in mapping:
        wid = row["id"]
        src = Path(row["src"])
        if wid not in by_id:
            raise KeyError(f"Unknown Redbook word ID: {wid}")
        if not src.is_file():
            raise FileNotFoundError(f"Missing image file: {src}")
        w = by_id[wid]
        dst = GENERATED_DIR / f"{wid}.webp"
        size_bytes = convert_to_512_webp(src, dst)
        ingested.append({
            "id": wid,
            "bookOrder": w["bookOrder"],
            "word": w["word"],
            "primarySense": (w.get("senses") or [""])[0],
            "localPath": dst.relative_to(ROOT).as_posix(),
            "webpPath": str(dst),
            "bytes": size_bytes,
            "note": row.get("note", "Visual QA checked: warm-gouache 512x512 WebP, zero text."),
        })

    sheet_path = SHEETS_DIR / (args.sheet_name or "batch-qa.png")
    render_contact_sheet(ingested, sheet_path)

    if args.approve:
        approved = load_approved()
        existing = {it["id"]: it for it in approved.get("items", [])}
        for it in ingested:
            existing[it["id"]] = {
                "id": it["id"],
                "bookOrder": it["bookOrder"],
                "word": it["word"],
                "localPath": it["localPath"],
                "source": args.source_tag,
                "license": "project-original",
                "note": it["note"],
                "approvedAt": datetime.now(timezone.utc).isoformat(),
            }
        approved["items"] = sorted(existing.values(), key=lambda x: x["bookOrder"])
        save_approved(approved)

    print(json.dumps({
        "ingested": len(ingested),
        "avgKB": round(sum(x["bytes"] for x in ingested) / max(1, len(ingested)) / 1024, 1),
        "sheet": str(sheet_path),
        "approvedCount": len(load_approved().get("items", [])),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
