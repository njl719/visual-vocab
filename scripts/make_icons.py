"""Generate PWA icons (navy rounded square + gold star) from the brand spec.

Outputs to public/: icon-192.png, icon-512.png, icon-512-maskable.png, icon-180.png.
Run: python -I scripts/make_icons.py
"""
from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public"

NAVY = (13, 17, 32, 255)
GOLD = (246, 196, 83, 255)
RADIUS_RATIO = 14 / 64  # matches favicon.svg rx


def star_points(cx: float, cy: float, outer: float) -> list[tuple[float, float]]:
    """5-point star, one point up, inner radius = outer * 0.42."""
    pts: list[tuple[float, float]] = []
    for i in range(10):
        r = outer if i % 2 == 0 else outer * 0.42
        a = -math.pi / 2 + i * math.pi / 5
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def make_icon(size: int, star_ratio: float) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * RADIUS_RATIO), fill=NAVY)
    cx = cy = size / 2
    outer = size * star_ratio / 2
    d.polygon(star_points(cx, cy, outer), fill=GOLD)
    return img


def main() -> int:
    OUT.mkdir(exist_ok=True)
    make_icon(192, 0.62).save(OUT / "icon-192.png")
    make_icon(512, 0.62).save(OUT / "icon-512.png")
    # maskable：内容收缩到 80% 安全区，背景铺满以便系统裁切。
    img = Image.new("RGBA", (512, 512), NAVY)
    d = ImageDraw.Draw(img)
    d.polygon(star_points(256, 256, 512 * 0.80 / 2), fill=GOLD)
    img.save(OUT / "icon-512-maskable.png")
    make_icon(180, 0.66).save(OUT / "icon-180.png")
    print("icons written to", OUT)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
