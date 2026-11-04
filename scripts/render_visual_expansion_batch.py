from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from scene_illustrations import render_scene_svg  # noqa: E402

BATCH_ROOT = ROOT / ".local" / "visual-expansion" / "batches"
ALLOWED_GROUPS = {"concrete_noun", "action_verb", "attribute", "abstract", "confusable_or_polysemy"}
ALLOWED_BACKGROUNDS = {
    "museum", "theater", "lab", "park", "garden", "campus", "office", "factory",
    "harbor", "ceremony", "storm", "market", "hotel", "road", "mountain", "archery",
    "kitchen", "clinic", "workshop", "studio", "stadium", "gallery", "classroom",
    "home", "courtroom", "library", "conference", "street", "sunrise", "shelter",
    "bank", "bridge", "crossroads", "shore", "forest", "cafe", "warehouse",
}
ALLOWED_POSES = {
    "stand", "walk", "sit", "talk", "think", "carry", "climb", "work", "give",
    "worry", "nurse", "refuse", "sign", "run", "judge", "read", "present", "shoot",
}
ALLOWED_FAMILIES = {"person", "crowd", "building", "plant", "paper", "box", "animal", "vehicle", "instrument", "prop"}
ALLOWED_PROPS = {
    "arch", "arrow", "atom", "balloon", "basket", "baton", "bed", "bee", "blackboard",
    "book", "bookcase", "bridge", "briefcase", "bulb", "case", "chair", "check", "cloud",
    "coins", "crown", "cup", "curtain", "desk", "domino", "door", "fabric", "fence", "flag",
    "folder", "footprints", "frame", "fruit", "gavel", "gear", "globe", "graph", "hammer",
    "hand", "handshake", "heart", "house", "jar", "key", "ladder", "laptop", "leash",
    "lightning", "log", "mailbox", "medal", "megaphone", "microbes", "microphone", "mountain",
    "pen", "petri", "plastic-flower", "podium", "puddle", "puzzle", "real-flower", "receipt",
    "road", "rope", "ruler", "scale", "scissors", "seat", "shelves", "shield", "signpost",
    "sponge", "spotlight", "spring", "stage", "stairs", "star", "suit", "sun", "sunrise",
    "supply", "target", "toolbox", "trophy", "umbrella", "vase", "warning", "water", "waterfall",
    "wind", "window", "wrench", "coffee", "flower", "tree", "fruit-tree",
    "skeleton", "embrace", "embed", "embryo", "calendar", "face", "diamond", "dice", "dna", "question",
    "patch", "eye", "percent", "hourglass", "memorial", "speech",
    "zigzag", "camera", "knitting", "alien", "bell",
    "mirror", "lever", "parallel", "rail", "rake", "toast", "chips", "toaster",
}

def validate_asset(asset: str, word: str) -> None:
    family, _, variant = asset.partition(":")
    if family not in ALLOWED_FAMILIES:
        raise ValueError(f"{word}: unsupported asset family {family!r}")
    if family == "prop" and variant not in ALLOWED_PROPS:
        raise ValueError(f"{word}: unsupported prop {variant!r}")
    if family == "person" and variant not in ALLOWED_POSES:
        raise ValueError(f"{word}: unsupported person pose {variant!r}")
    if family == "crowd" and variant not in {"stand"}:
        raise ValueError(f"{word}: unsupported crowd pose {variant!r}")
    if family == "animal" and variant not in {"bear", "cat", "chameleon", "fox"}:
        raise ValueError(f"{word}: unsupported animal {variant!r}")
    if family == "vehicle" and variant not in {"ship", "bicycle", "crane", "car", "train"}:
        raise ValueError(f"{word}: unsupported vehicle {variant!r}")
    if family == "instrument" and variant not in {"battery", "beaker", "clock", "microscope", "phone", "piano", "projector", "speaker", "syringe", "thermometer"}:
        raise ValueError(f"{word}: unsupported instrument {variant!r}")
    if family == "plant" and variant not in {"flower", "real-flower", "plastic-flower", "sprout", "fruit", "fruit-tree", "tree"}:
        raise ValueError(f"{word}: unsupported plant {variant!r}")
    if family == "paper" and variant not in {"book", "envelope", "newspaper", "receipt", "ticket", "stamp", "document", "folder"}:
        raise ValueError(f"{word}: unsupported paper {variant!r}")
    if family == "box" and variant not in {"gift", "suitcase", "container", "crate"}:
        raise ValueError(f"{word}: unsupported box {variant!r}")
    if family == "building" and variant not in {"factory", "bank", "institution", "school", "house", "hotel", "office"}:
        raise ValueError(f"{word}: unsupported building {variant!r}")

def render_batch(batch_name: str, overwrite: bool = False) -> dict:
    batch_dir = BATCH_ROOT / batch_name
    words_path = batch_dir / "words.json"
    design_path = batch_dir / "scene-design.json"
    if not words_path.is_file() or not design_path.is_file():
        raise FileNotFoundError(f"{batch_name}: words.json and scene-design.json are required")
    words = json.loads(words_path.read_text(encoding="utf-8"))
    design = json.loads(design_path.read_text(encoding="utf-8"))
    scenes = design.get("scenes", {})
    expected = {row["headword"].casefold() for row in words}
    actual = set(scenes)
    if expected != actual:
        raise ValueError(f"scene coverage mismatch; missing={sorted(expected-actual)}, extra={sorted(actual-expected)}")
    if len(words) != len(expected):
        raise ValueError("duplicate headwords in batch")
    if len({row["id"] for row in words}) != len(words):
        raise ValueError("duplicate stable IDs in batch")

    out = batch_dir / "images"
    out.mkdir(parents=True, exist_ok=True)
    ns = "{http://www.w3.org/2000/svg}"
    manifest_rows = []
    digests = set()
    for row in words:
        word = row["headword"]
        scene = scenes[word.casefold()]
        group = scene.get("group")
        background = scene.get("background")
        layers = scene.get("layers", [])
        cue = scene.get("memory_cue", "").strip()
        if group not in ALLOWED_GROUPS:
            raise ValueError(f"{word}: invalid group {group!r}")
        if background not in ALLOWED_BACKGROUNDS:
            raise ValueError(f"{word}: invalid background {background!r}")
        if len(layers) != 3:
            raise ValueError(f"{word}: exactly three semantic layers are required")
        if not cue:
            raise ValueError(f"{word}: memory cue is required")
        for layer in layers:
            if len(layer) != 5:
                raise ValueError(f"{word}: malformed layer {layer!r}")
            validate_asset(layer[0], word)
            if not all(isinstance(x, (int, float)) for x in layer[1:]):
                raise ValueError(f"{word}: layer coordinates must be numeric")
        svg = render_scene_svg(word, group, scene)
        root = ET.fromstring(svg)
        if root.tag != ns + "svg" or root.attrib.get("viewBox") != "0 0 640 480":
            raise ValueError(f"{word}: invalid 4:3 SVG root")
        if root.findall(".//" + ns + "text"):
            raise ValueError(f"{word}: text inside picture leaks the answer")
        data = svg.encode("utf-8")
        digest = hashlib.sha256(data).hexdigest()
        if digest in digests:
            raise ValueError(f"{word}: duplicate image design in this batch")
        digests.add(digest)
        filename = f"{row['book_order']:04d}-{word.replace('/', '-')}.svg"
        image_path = out / filename
        if image_path.exists() and image_path.read_bytes() != data and not overwrite:
            raise FileExistsError(f"{image_path} already exists with different content; pass --overwrite explicitly")
        if not image_path.exists() or overwrite:
            image_path.write_bytes(data)
        manifest_rows.append({
            "id": row["id"],
            "book_order": row["book_order"],
            "headword": word,
            "pos": row["pos"],
            "target_sense": row["senses_zh"][0] if row["senses_zh"] else None,
            "memory_cue": cue,
            "group": group,
            "background": background,
            "assets": [layer[0] for layer in layers],
            "image": f"images/{filename}",
            "sha256": digest,
            "bytes": len(data),
        })
    manifest = {
        "version": 1,
        "batch": batch_name,
        "count": len(manifest_rows),
        "canvas": {"width": 640, "height": 480},
        "answer_text_embedded": False,
        "semantic_review_status": "pending_human_qa",
        "default_learning_enabled": False,
        "items": manifest_rows,
    }
    (batch_dir / "scene-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    report = {
        "batch": batch_name,
        "words": len(words),
        "images": len(manifest_rows),
        "distinct_images": len(digests),
        "all_words_have_sense": all(x["target_sense"] for x in manifest_rows),
        "semantic_review_status": "pending_human_qa",
        "default_learning_enabled": False,
        "output": str(out),
        "manifest": str(batch_dir / "scene-manifest.json"),
    }
    (batch_dir / "QA_REPORT.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--batch", default="b001-0001-0100")
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()
    print(json.dumps(render_batch(args.batch, args.overwrite), ensure_ascii=False, indent=2))
