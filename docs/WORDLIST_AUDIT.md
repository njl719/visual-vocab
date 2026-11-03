# 2027 Redbook wordlist source audit

**Updated:** 2026-11-03  
**Status:** GitHub APKG source acquired and hash-verified; 6,529 ordered vocabulary entries extracted privately; 100-word sample assembled and validated with 100/100 word audio (UK+US) and 100/100 examples (96 source-extracted, 4 project-authored).

## Selected source

- Repository: https://github.com/CHNragdoll/anki-pipeline
- Release tag: `redbook-2027.10.06`
- Release asset: `2027-RedBook-Full-Unified-Inline-Examples-20261024.apkg`
- Local path: `.local/redbook-2027/source/2027-RedBook-Full-Unified-Inline-Examples-20261024.apkg`
- Bytes: 287,185,119
- SHA-256: `fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58`
- Companion checksum file matches the locally calculated SHA-256.
- Companion verification JSON records 6,532 total notes/cards, including 6,529 primary word notes, 2 merged word notes and 1 deck guide note.

The package is a community-maintained 2027 Redbook Anki export, not a publisher-issued digital vocabulary file. Its internal data integrity and the source package hash are verified. This does not independently certify every definition against the printed book.

## Extraction and reconciliation

The APKG uses the modern-v3 Anki package format and a Zstandard-compressed `collection.anki21b`. The extracted SQLite database passes `PRAGMA quick_check = ok`.

The importer reads both the primary vocabulary model and the merged-word model. It reconciles the Redbook `Meta` locator into:
- section: 必考词 / 基础词 / 超纲词
- unit or overflow letter
- global source order 1..6529
- Anki note ID

Result:
- 6,529 ordered entries
- 6,529 unique normalized headwords
- 81 section/unit groups
- section counts: 必考词 1,853; 基础词 3,669; 超纲词 1,007
- two additional primary-model notes (`teem`, `deep-rooted`) have non-Redbook study-state metadata and no reliable Redbook position. They are isolated in `.local/redbook-2027/words.unlocated-review.json`, not silently inserted into the ordered list.

The APKG metadata does not provide a reliable printed page number for every word. Therefore `book_page` is nullable and remains null. Do not infer printed pages from note IDs, unit order, or another edition.

## 100-word sample

The private sample contains exactly 100 source-present words, manually curated into five visual-learning groups (20 each):
- concrete_noun
- action_verb
- attribute
- abstract
- confusable_or_polysemy

All 100 sample entries have project-authored concise Chinese meanings, UK/US IPA fields, exact APKG note/unit/order locators, stable IDs, and source hash provenance. This is a sample selection, not a claim that these are the first 100 words in book order.

96 sample words have a first example available in the private APKG field; the remaining 4 (`bacteria`, `balloon`, `administer`, `distinct`) use project-authored original examples written on 2026-11-03 (see `.local/redbook-2027/original-examples.json`). Examples are kept only in the local private catalog. The public repository must not receive the APKG, full dictionary fields, copyrighted examples, or generated derivatives that reproduce them.

### Word audio (added 2026-11-03)

All 100 sample words are mapped to the APKG's own pronunciation audio (27,559 MP3 files ship inside the source package). The Audio note field carries HTML `<audio>` tags with dictionary source and accent metadata (oxford/cambridge/webster × uk/us). `scripts/build_private_catalog.py` resolves each word's preferred UK and US file through the APKG media manifest (original filename → stored numeric name) into `.local/media-map.json` (`uk`/`us` keys) and the catalog (`/local/media/{uk|us}/N`). The dev-server middleware sniffs MP3 magic bytes because stored files have no extension. Audio is source-derived content and stays under `.local/`.

## Visual assets and application integration

- `.local/catalog.json`: local-only 100-word catalog consumed by the existing private Atlas loader.
- `.local/media-map.json`: local-only media routing table.
- `.local/redbook-2027/images/001.svg` through `100.svg`: 100 original, replaceable SVG scene illustrations (v2), each composed from three semantic layers and a context-specific environment.
- The first emoji/pictogram pass has been replaced by original scene SVGs. Word-specific scene design and original example mappings remain under .local/ and are excluded from Git. Each image uses a semantic anchor plus two contextual clues, with a consistent editorial palette and no English headword printed in the artwork. These are structured vector scenes, not hand-painted or photorealistic images; their learning usefulness still needs user testing.
- The Vite local-media middleware serves private catalog and images without copying them into `dist`. The contact sheet is `.local/redbook-2027/scene-contact-sheet.png`.
- The Me page labels the dataset as “红宝书 100 词样板”; the footer and onboarding language have been adapted from IELTS to postgraduate-exam vocabulary.

## Validation evidence

- APKG SHA-256 exact match.
- SQLite quick_check: ok.
- 6,529 ordered source locators form a complete 1..6529 sequence.
- 6,529 unique normalized headwords; no duplicate normalized entries.
- 2 unlocated notes retained separately for review.
- 100 sample words; exactly 20 per group.
- 100 v2 scene SVG files and 100 catalog entries generated; all SVGs parse, are unique, contain no text nodes, and map to the intended sample sequence. Microsoft Edge loaded all 100 media routes successfully.
- 100/100 examples (96 source-extracted; 4 project-authored originals).
- 100/100 words mapped to UK+US pronunciation audio from the source package; `/local/media/uk/1` returns 200 `audio/mpeg` and loads in an Audio element (duration ≈ 1.2 s).
- Python suite: 32 tests passed, including 7 scene-illustration tests.
- JSON Schema/AJV: all 100 sample entries passed; null/missing printed-page metadata allowed; unknown fields rejected.
- Redbook CLI validation: 100 verified source entries passed.
- Frontend suite: 27 tests passed.
- Production build: passed after the latest code and scene-pipeline changes; desktop and mobile UI self-rating checks passed at 1280x900 and 390x844.

## Rights and handling

The repository's MIT license applies to repository code, not automatically to the Redbook-derived vocabulary selection, dictionary content, real exam examples, audio or third-party media inside the APKG. Keep the APKG and all extracted source-derived content under `.local/`, which is Git-ignored. Do not publish them or push them to GitHub. The local study build is for the user's personal learning environment.

## Next steps

1. Run the post-integration build and tests.
2. Verify the app in a real browser, switch to “红宝书 100 词样板”, and inspect image/audio loading and FSRS state separation.
3. Have the user test the 100 v2 scenes, identify low-recall or ambiguous images, and revise only those scenes before scaling.
4. Add explicit image/word association and recall tests, not only the existing generic quiz modes.
5. Get the user's sample approval before expanding visual work to the full 6,529 words.
6. Preserve the two unlocated notes in the review queue until their correct section/order can be established.
