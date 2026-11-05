import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / ".local" / "visual-expansion"
sys.path.insert(0, str(ROOT / "scripts"))
from build_visual_expansion_index import build_index


class VisualExpansionIndexTests(unittest.TestCase):
    def load_index(self):
        return json.loads((PRIVATE / "index.json").read_text(encoding="utf-8"))

    def test_full_index_tracks_all_words_and_rendered_batches(self):
        summary = build_index()
        index = self.load_index()
        self.assertEqual(index["total_words"], 6529)
        self.assertEqual(index["illustrated"], 6529)
        self.assertEqual(index["pending_illustration"], 0)
        self.assertEqual(index["prepared"], 6529)
        self.assertEqual(index["designed"], 6529)
        self.assertEqual(index["meaning_needs_review"], 0)
        self.assertEqual(index["meaning_reviewed_from_examples"], 6)
        self.assertEqual(index["meaning_reviewed_from_dictionary"], 47)
        self.assertEqual(summary["illustrated"], 6529)
        self.assertEqual(len(index["batches"]), 66)
        self.assertTrue(all(
            row["prepared"] == row["designed"] == row["illustrated"]
            for row in index["batches"]
        ))
        batch_016 = next(row for row in index["batches"] if row["batch"] == "b016-1501-1600")
        self.assertEqual(batch_016["illustrated"], 100)
        self.assertEqual(batch_016["status"], "rendered_pending_human_qa")
        batch_066 = next(row for row in index["batches"] if row["batch"] == "b066-6501-6529")
        self.assertEqual(batch_066["prepared"], 29)
        self.assertEqual(batch_066["illustrated"], 29)
        self.assertEqual(batch_066["status"], "rendered_pending_human_qa")

    def test_source_example_review_provenance_survives_indexing(self):
        build_index()
        index = self.load_index()
        reviewed = {
            row["headword"]: row
            for row in index["words"]
            if row["meaning_status"] == "reviewed_from_source_examples"
        }
        self.assertEqual(
            set(reviewed),
            {"seem", "throughout", "teenager", "license", "anchor", "concern"},
        )
        for row in reviewed.values():
            self.assertTrue(row["meaning_evidence"])
            self.assertTrue(row["senses_zh"])

    def test_dictionary_review_provenance_survives_indexing(self):
        build_index()
        index = self.load_index()
        reviewed = [
            row for row in index["words"]
            if row["meaning_status"] == "reviewed_from_dictionary"
        ]
        self.assertEqual(len(reviewed), 47)
        self.assertTrue(all(row["meaning_evidence"] and row["senses_zh"] for row in reviewed))
        other = next(row for row in reviewed if row["headword"] == "other")
        self.assertIn("Oxford Learner's Dictionaries", other["meaning_evidence"])
        self.assertIn("other_2", other["meaning_evidence"])

    def test_remaining_meaning_review_queue_is_empty_and_explicit(self):
        build_index()
        queue_path = PRIVATE / "meaning-review-queue.json"
        queue = json.loads(queue_path.read_text(encoding="utf-8"))
        self.assertEqual(queue, [])
        self.assertEqual(self.load_index()["meaning_needs_review"], 0)

    def test_image_paths_are_private_and_match_stable_ids(self):
        index = self.load_index()
        illustrated = [
            row for row in index["words"]
            if row["visual_status"] == "rendered_pending_human_qa"
        ]
        self.assertEqual(len(illustrated), 6529)
        self.assertEqual(len({row["id"] for row in illustrated}), 6529)
        for row in illustrated:
            with self.subTest(word=row["headword"]):
                self.assertTrue(row["image"].startswith(".local/visual-expansion/batches/"))
                self.assertTrue((ROOT / row["image"]).is_file())
                self.assertTrue(row["memory_cue"])
            self.assertEqual(row["visual_status"], "rendered_pending_human_qa")

    def test_source_content_review_flags_are_separate_from_missing_gloss_queue(self):
        queue = json.loads((PRIVATE / "lexicon-content-review-queue.json").read_text(encoding="utf-8"))
        self.assertEqual({row["headword"] for row in queue}, {"license", "anchor", "concern", "message"})
        self.assertEqual(len(queue), 4)
        missing = json.loads((PRIVATE / "meaning-review-queue.json").read_text(encoding="utf-8"))
        self.assertEqual(len(missing), 0)
        self.assertTrue({row["headword"] for row in queue}.isdisjoint({row["headword"] for row in missing}))


if __name__ == "__main__":
    unittest.main()
