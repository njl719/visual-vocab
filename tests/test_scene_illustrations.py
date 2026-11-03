import hashlib
import json
import unittest
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / ".local" / "redbook-2027"
SAMPLE = PRIVATE / "words.sample-100.json"
MANIFEST = PRIVATE / "scene-manifest.json"
SCENE_DESIGN = PRIVATE / "scene-design.json"
IMAGES = PRIVATE / "images"
MEDIA_MAP = ROOT / ".local" / "media-map.json"


class SceneIllustrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sample = json.loads(SAMPLE.read_text(encoding="utf-8"))
        cls.manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
        cls.media_map = json.loads(MEDIA_MAP.read_text(encoding="utf-8"))

    def test_manifest_covers_exact_sample(self):
        words = {row["headword"].casefold() for row in self.sample}
        scenes = set(self.manifest["scenes"])
        self.assertEqual(len(self.sample), 100)
        self.assertEqual(words, scenes)

    def test_every_scene_has_three_semantic_layers(self):
        for word, scene in self.manifest["scenes"].items():
            with self.subTest(word=word):
                self.assertTrue(scene.get("background"))
                self.assertEqual(len(scene.get("layers", [])), 3)
                for layer in scene["layers"]:
                    self.assertEqual(len(layer), 5)
                    self.assertIsInstance(layer[0], str)
                    self.assertTrue(all(isinstance(v, (int, float)) for v in layer[1:]))

    def test_all_svg_files_are_valid_and_answer_free(self):
        expected = {f"{i:03d}.svg" for i in range(1, 101)}
        actual = {p.name for p in IMAGES.glob("*.svg")}
        self.assertEqual(actual, expected)
        ns = "{http://www.w3.org/2000/svg}"
        for i, row in enumerate(self.sample, start=1):
            path = IMAGES / f"{i:03d}.svg"
            with self.subTest(word=row["headword"]):
                root = ET.parse(path).getroot()
                self.assertEqual(root.tag, ns + "svg")
                self.assertEqual(root.attrib.get("viewBox"), "0 0 640 480")
                self.assertEqual(root.attrib.get("width"), "640")
                self.assertEqual(root.attrib.get("height"), "480")
                self.assertEqual(root.findall(".//" + ns + "text"), [])
                self.assertGreater(path.stat().st_size, 1200)

    def test_all_scene_files_are_distinct(self):
        paths = [IMAGES / f"{i:03d}.svg" for i in range(1, 101)]
        digests = {hashlib.sha256(path.read_bytes()).digest() for path in paths}
        self.assertEqual(len(digests), 100)

    def test_media_map_points_to_the_generated_scene_files(self):
        for i in range(1, 101):
            with self.subTest(index=i):
                rel = self.media_map[str(i)]["image"]
                self.assertEqual(rel, f"redbook-2027/images/{i:03d}.svg")
                self.assertTrue((ROOT / ".local" / rel).is_file())

    def test_builder_does_not_overwrite_scene_art(self):
        source = (ROOT / "scripts" / "build_private_catalog.py").read_text(encoding="utf-8")
        self.assertIn("if not image_path.exists():", source)
        self.assertIn("Preserve the richer scene illustration", source)

    def test_word_specific_scene_design_stays_in_private_local_data(self):
        design = json.loads(SCENE_DESIGN.read_text(encoding="utf-8"))
        self.assertEqual(set(design), set(self.manifest["scenes"]))
        for relative in ("scripts/create_scene_manifest.py", "scripts/build_private_catalog.py", "scripts/check_sample_candidates.py"):
            source = (ROOT / relative).read_text(encoding="utf-8")
            self.assertNotIn('"artifact":', source)
            self.assertNotIn("EMOJI = {", source)
        self.assertIn('scene-design.json', (ROOT / "scripts" / "create_scene_manifest.py").read_text(encoding="utf-8"))
        self.assertTrue((PRIVATE / "original-examples.json").is_file())


if __name__ == "__main__":
    unittest.main()
