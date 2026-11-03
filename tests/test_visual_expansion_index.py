import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from build_visual_expansion_index import build_index

class VisualExpansionIndexTests(unittest.TestCase):
    def test_full_index_tracks_6529_words_and_next_prepared_batch(self):
        summary = build_index()
        index = json.loads((ROOT / ".local" / "visual-expansion" / "index.json").read_text(encoding="utf-8"))
        self.assertEqual(index["total_words"], 6529)
        self.assertEqual(index["illustrated"], 1500)
        self.assertEqual(index["pending_illustration"], 5029)
        self.assertEqual(index["prepared"], 1600)
        self.assertEqual(index["designed"], 1500)
        self.assertEqual(index["meaning_needs_review"], 45)
        self.assertEqual(index["meaning_reviewed_from_examples"], 3)
        self.assertEqual(index["meaning_reviewed_from_dictionary"], 1)
        self.assertEqual(summary["illustrated"], 1500)
        batch_014 = next(row for row in index["batches"] if row["batch"] == "b014-1301-1400")
        self.assertEqual(batch_014["illustrated"], 100)
        self.assertEqual(batch_014["status"], "rendered_pending_human_qa")
        batch_015 = next(row for row in index["batches"] if row["batch"] == "b015-1401-1500")
        self.assertEqual(batch_015["prepared"], 100)
        self.assertEqual(batch_015["designed"], 100)
        self.assertEqual(batch_015["illustrated"], 100)
        self.assertEqual(batch_015["status"], "rendered_pending_human_qa")
        next_batch = next(row for row in index["batches"] if row["batch"] == "b016-1501-1600")
        self.assertEqual(next_batch["prepared"], 100)
        self.assertEqual(next_batch["designed"], 0)
        self.assertEqual(next_batch["illustrated"], 0)
        self.assertEqual(next_batch["status"], "prepared")

    def test_source_example_review_provenance_survives_indexing(self):
        build_index()
        index = json.loads((ROOT / ".local" / "visual-expansion" / "index.json").read_text(encoding="utf-8"))
        reviewed = {row["headword"]: row for row in index["words"] if row["meaning_status"] == "reviewed_from_source_examples"}
        self.assertEqual(set(reviewed), {"seem", "throughout", "teenager"})
        for row in reviewed.values():
            self.assertTrue(row["meaning_evidence"])
            self.assertTrue(row["senses_zh"])

    def test_oxford_dictionary_review_provenance_survives_indexing(self):
        build_index()
        index = json.loads((ROOT / ".local" / "visual-expansion" / "index.json").read_text(encoding="utf-8"))
        self.assertEqual(index["meaning_reviewed_from_dictionary"], 1)
        reviewed = [row for row in index["words"] if row["meaning_status"] == "reviewed_from_dictionary"]
        self.assertEqual([row["headword"] for row in reviewed], ["other"])
        self.assertTrue(reviewed[0]["senses_zh"])
        self.assertIn("Oxford Learner's Dictionaries", reviewed[0]["meaning_evidence"])
        self.assertIn("other_2", reviewed[0]["meaning_evidence"])

    def test_remaining_meaning_review_queue_is_explicit_and_stable(self):
        build_index()
        queue_path = ROOT / ".local" / "visual-expansion" / "meaning-review-queue.json"
        queue = json.loads(queue_path.read_text(encoding="utf-8"))
        self.assertEqual(len(queue), 45)
        self.assertEqual(len({row["id"] for row in queue}), 45)
        self.assertTrue(all(row["meaning_status"] == "needs_review" for row in queue))

    def test_image_paths_are_private_and_match_stable_ids(self):
        index = json.loads((ROOT / ".local" / "visual-expansion" / "index.json").read_text(encoding="utf-8"))
        illustrated = [row for row in index["words"] if row["visual_status"] == "rendered_pending_human_qa"]
        self.assertEqual(len(illustrated), 1500)
        self.assertEqual(len({row["id"] for row in illustrated}), 1500)
        for row in illustrated:
            with self.subTest(word=row["headword"]):
                self.assertTrue(row["image"].startswith(".local/visual-expansion/batches/"))
                self.assertTrue((ROOT / row["image"]).is_file())
                self.assertTrue(row["memory_cue"])
            self.assertEqual(row["visual_status"], "rendered_pending_human_qa")


    def test_source_content_review_flags_are_separate_from_missing_gloss_queue(self):
        queue = json.loads((ROOT / ".local" / "visual-expansion" / "lexicon-content-review-queue.json").read_text(encoding="utf-8"))
        self.assertEqual({row["headword"] for row in queue}, {"license", "anchor", "concern", "message"})
        self.assertEqual(len(queue), 4)
        missing = json.loads((ROOT / ".local" / "visual-expansion" / "meaning-review-queue.json").read_text(encoding="utf-8"))
        self.assertEqual(len(missing), 45)
        self.assertTrue({row["headword"] for row in queue}.isdisjoint({row["headword"] for row in missing}))

if __name__ == "__main__":
    unittest.main()
