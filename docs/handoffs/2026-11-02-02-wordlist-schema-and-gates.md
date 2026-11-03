# Handoff 02: wordlist schema and sample gates

- Date: 2026-11-02
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Base application commit: 19a9bd889d2f642fef1d8d0eef85a3f35e1a66ff

## Files created

- data/redbook-2027/schema.json
- data/redbook-2027/wordlist-template.csv
- data/redbook-2027/source-manifest-template.csv
- data/redbook-2027/README.md
- scripts/validate_redbook.py
- scripts/select_redbook_sample.py
- tests/test_validate_redbook.py
- tests/test_select_redbook_sample.py
- docs/WORDLIST_AUDIT.md
- THIRD_PARTY_NOTICES.md
- README.md

Private local placeholders were created under .local/redbook-2027/ and are excluded by the existing .gitignore.

## Data contract

Each word entry requires a stable rb27-* ID, printed headword, lemma, part of speech, Redbook section, unit, global book order, printed page, concise project-authored Chinese meaning, source locator, verification status and one of five sample groups.

The validator rejects missing fields, invalid enums, malformed source records, duplicate IDs, Unicode-normalized duplicate headwords, duplicate book order, invalid page/order values, unknown fields and unverified entries when the verified-only gate is enabled.

The selector accepts verified entries only. It requires the requested quota in all five groups, samples deterministically when a group has more candidates than needed, and sorts each selected group by printed book order. It fails closed rather than filling a shortage with unverified words.

## Verification evidence

- RED was observed for the validator test before implementation: missing scripts.validate_redbook module.
- After implementation: 10 validator tests passed.
- RED was observed for the selector test before implementation: missing scripts.select_redbook_sample module.
- After implementation: 5 selector tests passed.
- Schema JSON parsed successfully with Python's standard JSON parser.
- CLI smoke test passed: one verified fixture entry validated with --require-verified --expected-count 1.
- Test commands:
  - python -m unittest discover -s tests -p test_validate_redbook.py -v
  - python -m unittest discover -s tests -p test_select_redbook_sample.py -v

## Content status

- Verified Redbook words: 0.
- Sample words: 0 / 100.
- Images/audio: not generated.
- No book-derived content has been copied into the public repository.
- The local source manifest is intentionally empty pending the exact 2027 source.

## Next steps

1. Finish npm ci, then run the upstream TypeScript tests and production build.
2. Receive the exact 2027 edition's source pages or a personal wordlist export.
3. Record the original file's SHA-256 and exact edition evidence under .local/redbook-2027/source/.
4. Populate the master list with page/unit/order locators and keep entries unverified until checked.
5. Run the 100-word selector only after 20 verified entries exist in every sample group.
6. After the sample is source-verified, create original visual memory scenes and integrate the sample as an isolated private dataset.

## Known limits

The retail listing is not a full vocabulary source. The public Anki APKG is not treated as a licensed content feed. Do not invent page numbers, copy long book definitions/examples, or mark a candidate verified based on another edition.