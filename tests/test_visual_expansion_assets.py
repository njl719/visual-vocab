import sys
import unittest
from xml.etree import ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from render_visual_expansion_batch import validate_asset
from scene_illustrations import draw_asset

class ExpansionAssetTests(unittest.TestCase):
    def test_toaster_prop_is_supported_and_renders_appliance_features(self):
        validate_asset("prop:toaster", "appliance")
        svg = draw_asset("prop:toaster", 0, 0, 100, 100, "#b77a4b")
        root = ET.fromstring(f'<svg xmlns="http://www.w3.org/2000/svg">{svg}</svg>')
        self.assertGreaterEqual(len(root.findall(".//{http://www.w3.org/2000/svg}rect")), 2)
        self.assertGreaterEqual(len(root.findall(".//{http://www.w3.org/2000/svg}path")), 2)

    def test_semantic_props_and_train_asset_are_supported(self):
        for name in ("mirror", "lever", "parallel", "rail", "patch", "eye", "percent", "hourglass", "memorial", "speech", "zigzag", "camera", "knitting", "alien", "bell"):
            with self.subTest(asset=name):
                validate_asset("prop:" + name, "asset-test")
        validate_asset("vehicle:train", "asset-test")

if __name__ == "__main__":
    unittest.main()
