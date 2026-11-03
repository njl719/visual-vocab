import unittest

from scripts.select_redbook_sample import SAMPLE_GROUP_ORDER, select_sample


def make_entries(per_group, *, first_group_verified=None):
    entries = []
    order = 0
    for group_index, group in enumerate(SAMPLE_GROUP_ORDER):
        slug = group.replace("_", "-")
        for number in range(1, per_group + 1):
            order += 1
            verified = True
            if group_index == 0 and first_group_verified is not None:
                verified = number <= first_group_verified
            entries.append(
                {
                    "id": f"rb27-{slug}-{number}",
                    "headword": f"sample-{slug}-{number}",
                    "lemma": f"sample-{slug}-{number}",
                    "pos": "n.",
                    "section": "必考词",
                    "unit": "必考词 Unit 01",
                    "book_order": order,
                    "book_page": 10 + order // 20,
                    "core_meaning_zh": "测试用原创释义",
                    "source": {
                        "source_id": "RB27-BOOK-001",
                        "source_type": "user_owned_book",
                        "title": "考研英语红宝书 2027",
                        "locator": f"Unit 01, entry {order}",
                    },
                    "verification_status": "verified" if verified else "unverified",
                    "sample_group": group,
                }
            )
    return entries


class SelectSampleTests(unittest.TestCase):
    def test_selects_exact_quota_for_each_group_and_preserves_book_order(self):
        entries = make_entries(21)
        sample = select_sample(entries, per_group=20, seed=2027)
        self.assertEqual(len(sample), 100)
        for group in SAMPLE_GROUP_ORDER:
            selected = [entry for entry in sample if entry["sample_group"] == group]
            self.assertEqual(len(selected), 20)
            orders = [entry["book_order"] for entry in selected]
            self.assertEqual(orders, sorted(orders))

    def test_selection_is_deterministic_for_a_fixed_seed(self):
        entries = make_entries(21)
        first = select_sample(entries, per_group=20, seed=2027)
        second = select_sample(entries, per_group=20, seed=2027)
        self.assertEqual([entry["id"] for entry in first], [entry["id"] for entry in second])

    def test_unverified_entries_do_not_fill_the_quota(self):
        entries = make_entries(20, first_group_verified=19)
        with self.assertRaisesRegex(ValueError, "concrete_noun.*19 verified"):
            select_sample(entries, per_group=20, seed=2027)

    def test_unverified_extra_candidates_are_ignored_when_quota_is_met(self):
        entries = make_entries(1)
        extra = dict(entries[0])
        extra.update(
            id="rb27-extra-unverified",
            headword="extra-unverified",
            lemma="extra-unverified",
            book_order=1000,
            verification_status="unverified",
        )
        entries.append(extra)
        sample = select_sample(entries, per_group=1, seed=2027)
        self.assertEqual(len(sample), 5)
        self.assertNotIn(extra["id"], {entry["id"] for entry in sample})

    def test_rejects_non_positive_quota(self):
        with self.assertRaises(ValueError):
            select_sample(make_entries(1), per_group=0, seed=2027)


if __name__ == "__main__":
    unittest.main()
