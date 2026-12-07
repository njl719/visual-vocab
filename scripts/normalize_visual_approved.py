from __future__ import annotations

import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
LEDGER = ROOT / ".local" / "image-audit" / "semantic-promo-20261201" / "approved-matches.json"
OUT_DIR = ROOT / ".local" / "image-audit" / "semantic-promo-20261201" / "normalized"


def normalize_to_square_512(src: Path, dst: Path) -> dict:
    """Convert a verified generated illustration into a crisp 512x512 q84 WebP without clipping edges.

    If the source is already ~square (ratio 0.94..1.06), resize directly to 512x512.
    Otherwise fit cleanly inside 512x512 over the image's own border-sampled backdrop color
    so zero subject detail is cropped while matching Word Atlas's uniform 512x512 square canvas.
    """
    with Image.open(src) as im:
        im = im.convert("RGB")
        w, h = im.size
        ratio = w / h if h else 1.0
        if 0.94 <= ratio <= 1.06:
            out = im.resize((512, 512), Image.Resampling.LANCZOS)
        else:
            # Sample top-row & bottom-row corners to match the illustration's native warm paper backdrop
            samples = [
                im.getpixel((4, 4)),
                im.getpixel((w - 5, 4)),
                im.getpixel((4, h - 5)),
                im.getpixel((w - 5, h - 5)),
                im.getpixel((w // 2, 4)),
            ]
            bg = tuple(round(sum(px[c] for px in samples) / len(samples)) for c in range(3))
            fitted = im.copy()
            fitted.thumbnail((512, 512), Image.Resampling.LANCZOS)
            out = Image.new("RGB", (512, 512), bg)
            ox = (512 - fitted.width) // 2
            oy = (512 - fitted.height) // 2
            out.paste(fitted, (ox, oy))
        dst.parent.mkdir(parents=True, exist_ok=True)
        out.save(dst, "WEBP", quality=84, method=6)
        return {
            "srcWidth": w,
            "srcHeight": h,
            "srcBytes": src.stat().st_size,
            "outWidth": 512,
            "outHeight": 512,
            "outBytes": dst.stat().st_size,
        }


def main() -> None:
    ledger = json.loads(LEDGER.read_text(encoding="utf-8"))
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    results = []
    total_in = 0
    total_out = 0
    for item in ledger["approved"]:
        if item.get("source") == "designfuchen/word-atlas":
            continue
        src = ROOT / item["localPath"]
        if not src.is_file():
            raise FileNotFoundError(f"Missing generated source asset: {src}")
        dst = OUT_DIR / f"{item['id']}.webp"
        if dst.is_file() and dst.stat().st_size > 0 and dst.stat().st_mtime >= src.stat().st_mtime:
            with Image.open(dst) as existing_im:
                ew, eh = existing_im.size
            meta = {
                "srcWidth": ew,
                "srcHeight": eh,
                "srcBytes": src.stat().st_size,
                "outWidth": ew,
                "outHeight": eh,
                "outBytes": dst.stat().st_size,
                "cached": True,
            }
        else:
            meta = normalize_to_square_512(src, dst)
        total_in += meta["srcBytes"]
        total_out += meta["outBytes"]
        results.append({"id": item["id"], "word": item["word"], **meta})

    index_path = OUT_DIR / "index.json"
    summary = {
        "count": len(results),
        "totalInputMB": round(total_in / (1024 * 1024), 2),
        "totalOutputMB": round(total_out / (1024 * 1024), 2),
        "avgOutputKB": round((total_out / max(1, len(results))) / 1024, 1),
        "items": results,
    }
    index_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in summary.items() if k != "items"}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
