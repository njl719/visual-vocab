from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / ".local" / "redbook-2027"
SAMPLE = PRIVATE / "words.sample-100.json"
OUT = PRIVATE / "scene-manifest.json"

# Each tuple is (background, hero, left context, right context).
# All artwork is rendered from original SVG primitives in scene_illustrations.py.
SCENE_DESIGN = PRIVATE / "scene-design.json"
SCENES = json.loads(SCENE_DESIGN.read_text(encoding="utf-8"))

POSITIONS = [
    (220, 135, 200, 220),  # semantic anchor, enlarged for fast visual recognition
    (65, 280, 120, 135),   # contextual clue, left
    (455, 280, 120, 135),  # contextual clue, right
]

def main() -> None:
    rows = json.loads(SAMPLE.read_text(encoding="utf-8"))
    words = [row["headword"].casefold() for row in rows]
    missing = sorted(set(words) - set(SCENES))
    extra = sorted(set(SCENES) - set(words))
    if missing or extra:
        raise SystemExit(f"Scene coverage mismatch. Missing={missing}; extra={extra}")

    manifest = {
        "version": 2,
        "style": "original-editorial-scene-svg-v2",
        "canvas": {"width": 640, "height": 480},
        "principles": [
            "One semantic anchor per word, supported by two contextual clues.",
            "Use a recognizable everyday environment rather than an isolated emoji.",
            "No English headword is printed inside the illustration.",
            "Abstract meanings use a concrete action, relationship, or visual metaphor.",
            "Polysemous words use contextual objects that suggest more than one sense.",
        ],
        "scenes": {},
    }
    for row in rows:
        word = row["headword"].casefold()
        background, hero, left, right = SCENES[word]
        assets = [hero, left, right]
        layers = [list(POSITIONS[i]) for i in range(3)]
        for i, asset in enumerate(assets):
            layers[i].insert(0, asset)
        manifest["scenes"][word] = {
            "background": background,
            "layers": layers,
            "memory_cue": f"{word}: {background} scene with {hero}, {left}, and {right}",
        }
    OUT.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "words": len(words),
        "scenes": len(manifest["scenes"]),
        "groups": len({row["sample_group"] for row in rows}),
        "output": str(OUT),
        "style": manifest["style"],
    }, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
