import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BATCHES = ROOT / '.local' / 'visual-expansion' / 'batches'


class VisualCueIntegrityTests(unittest.TestCase):
    def test_all_scene_cues_are_intact_and_match_their_manifests(self):
        checked = 0
        for design_path in sorted(BATCHES.glob('b*/scene-design.json')):
            design = json.loads(design_path.read_text(encoding='utf-8'))
            manifest_path = design_path.parent / 'scene-manifest.json'
            manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
            manifest_cues = {item['headword'].casefold(): item['memory_cue'] for item in manifest['items']}
            self.assertEqual(set(design['scenes']), set(manifest_cues), design_path.parent.name)
            for word, scene in design['scenes'].items():
                cue = scene.get('memory_cue', '')
                with self.subTest(batch=design_path.parent.name, word=word):
                    self.assertTrue(cue.strip(), 'memory cue must not be empty')
                    self.assertNotIn('?', cue, 'question-mark replacement indicates lost Unicode text')
                    self.assertFalse(any(ord(ch) == 0xFFFD for ch in cue), 'Unicode replacement character indicates decoding loss')
                    self.assertGreaterEqual(len(cue), 10, 'memory cue is too short to encode a useful bridge')
                    self.assertEqual(manifest_cues[word.casefold()], cue, 'scene-design must mirror the canonical manifest cue')
                checked += 1
        expected = len(json.loads((ROOT / '.local' / 'visual-expansion' / 'lexicon.json').read_text(encoding='utf-8')))
        self.assertEqual(checked, expected)


if __name__ == '__main__':
    unittest.main()
