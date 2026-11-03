import unittest
from scripts.extract_visual_lexicon import extract_senses

class VisualLexiconTests(unittest.TestCase):
    def test_extracts_multiple_pos_senses_and_deduplicates(self):
        raw = "<p>v. \u8f90\u5c04\uff0c\u653e\u5c04 2 \u6b21</p><p>n. \u7269\u4f53\uff1b\u7269\u54c1 3 \u6b21</p><p>n. \u7269\u4f53\uff1b\u7269\u54c1 3 \u6b21</p>"
        self.assertEqual(extract_senses(raw), ["\u8f90\u5c04\uff0c\u653e\u5c04", "\u7269\u4f53\uff1b\u7269\u54c1"])

    def test_ignores_frequency_header_and_empty_content(self):
        self.assertEqual(extract_senses("<p>\u771f\u9898\u8bcd\u9891 3 \u6b21</p>"), [])
        self.assertEqual(extract_senses(""), [])

if __name__ == "__main__":
    unittest.main()
