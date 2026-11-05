import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from scene_illustrations import render_scene_svg


class SceneManifestSyncTests(unittest.TestCase):
    def test_all_rendered_assets_match_the_current_scene_design_and_manifest(self):
        batch_root = ROOT / ".local" / "visual-expansion" / "batches"
        batches = sorted(path for path in batch_root.glob("b*") if path.is_dir())
        self.assertEqual(len(batches), 66)

        all_hashes = []
        total_words = 0
        for batch_dir in batches:
            words = json.loads((batch_dir / "words.json").read_text(encoding="utf-8"))
            design = json.loads((batch_dir / "scene-design.json").read_text(encoding="utf-8"))
            manifest = json.loads((batch_dir / "scene-manifest.json").read_text(encoding="utf-8"))
            scenes = design["scenes"]
            items = {item["id"]: item for item in manifest["items"]}

            self.assertEqual(manifest["count"], len(words))
            self.assertEqual(len(items), len(words))

            for row in words:
                with self.subTest(batch=batch_dir.name, word=row["headword"]):
                    scene = scenes[row["headword"].casefold()]
                    item = items[row["id"]]
                    image_path = batch_dir / item["image"]
                    data = image_path.read_bytes()
                    actual_hash = hashlib.sha256(data).hexdigest()
                    expected = render_scene_svg(row["headword"], scene["group"], scene).encode("utf-8")
                    expected_hash = hashlib.sha256(expected).hexdigest()

                    self.assertEqual(actual_hash, item["sha256"], "SVG and manifest hash drift")
                    self.assertEqual(actual_hash, expected_hash, "SVG does not render from current scene-design.json")
                    self.assertEqual(item["target_sense"], row["senses_zh"][0] if row["senses_zh"] else None)
                    self.assertEqual(item["memory_cue"], scene["memory_cue"])
                    self.assertEqual(item["group"], scene["group"])
                    self.assertEqual(item["background"], scene["background"])
                    self.assertEqual(item["assets"], [layer[0] for layer in scene["layers"]])
                    all_hashes.append(actual_hash)
                    total_words += 1

        self.assertEqual(total_words, 6529)
        self.assertEqual(len(set(all_hashes)), total_words, "identical SVG artwork is assigned to multiple words")


if __name__ == "__main__":
    unittest.main()
