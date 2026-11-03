# Redbook 2027 dataset workspace

The public folder contains the schema and blank templates only. It must not contain a copied book scan, full copyrighted explanation, third-party APKG export or private learner data.

## Entry fields

- `id`: stable project ID, prefixed `rb27-`.
- `headword` / `lemma`: printed form and normalized lexical base form.
- `pos`: part of speech.
- `section`: 必考词, 基础词 or 超纲词.
- `unit`, `book_order`, `book_page`: exact printed source location.
- `core_meaning_zh`: concise project-authored meaning, not a pasted paragraph.
- `source`: source-manifest identity and page/entry locator.
- `verification_status`: unverified, verified, review_needed or rejected.
- `sample_group`: one of the five sample categories.
- `example_en` / `example_zh`: original or separately licensed example pair.
- `visual_concept`: one concrete visual memory scene, not a generic decorative image.

## Source files

Place private originals under `.local/redbook-2027/source/`. Keep the source manifest and working master under `.local/redbook-2027/`. The .local directory is ignored by Git.

The public CSV files are empty templates. Do not fill book order or page from another edition. Mark an entry verified only after checking the exact 2027 edition and recording a reproducible locator.

## Validation

Run `python scripts/validate_redbook.py --input PATH`. Use `--require-verified --expected-count 100` for the sample release gate.