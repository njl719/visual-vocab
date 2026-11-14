# HANDOFF 78 · Batch47 source audit + partial generation · 2026-11-09

## Current status

Continue from HANDOFF 77. Batch47 covers book order 4601–4700. The current authorized cumulative base is V44, which is immutable and contains 337 staged candidates. Batch47 selection and prompt ledger are frozen, but the full image batch is not complete.

## Source audit

- Source audit v2: 100/100 rows verified against words.json, scene-design.json and scene-manifest.json.
- All 100 current SVG hashes match the source manifest and are unique.
- Scene design: 100/100 entries have three layers.
- Native Anki collection integrity: `ok`.
- APKG note IDs and Meta/book-order identity: 100/100.
- Active consensus overlap: 0.
- V44 manifest overlap: 0.
- POS mismatch count: 0.
- One source POS remains unresolved: `hi` is explicitly `待核`. APKG labels its greeting use `exclam.` and has four greeting occurrences, but do not silently repair the source POS. It is excluded from this batch.
- Two APKG target-gloss flags were manually reviewed:
  - `gallon`: the native Anki entry has zero true measurement-unit hits. The only pending occurrence is the proper name Chrysanthi Gallon and is explicitly classified as wrong_lemma/proper_name. Excluded from frequency-priority selection.
  - `hi`: target greeting is supported by four APKG occurrences, but source POS remains unresolved. Excluded pending authorized source metadata review.
- APKG target-gloss parser: 98 exact matches + 2 manual-review flags. Both flags are resolved with explicit exclusions; no source metadata was changed.

## Frozen 12-word selection

| Word | APKG total | Selected-sense hits |
|---|---:|---:|
| during | 65 | 51 |
| forest | 46 | 46 |
| home | 115 | 38 |
| explain | 48 | 24 |
| genetic | 23 | 23 |
| enough | 64 | 18 |
| festival | 21 | 18 |
| history | 83 | 16 |
| enjoy | 32 | 16 |
| farmer | 15 | 15 |
| excessive | 12 | 12 |
| electricity | 8 | 8 |

Selection rationale is in `.local/image-audit/generated/20261109/batch47-candidates/batch47-selection-v1.md`. Total frequency was not substituted for selected-sense frequency. In particular, `high` has 141 total hits but zero target-sense hits, and `few` has 119 total hits but only 6 selected-sense hits. `expensive` is deferred because V44 already contains the close synonym `costly`; `farm` is deferred in favor of the more frequent and visually distinct person/occupation `farmer`.

## Image generation state

- Frozen prompt ledger: 12 prompts, unique seeds 5901–5912; prompt integrity PASS.
- Generated/downloaded/fully decoded: 8/12.
- Visually approved at high confidence: 8/8 reviewed.
- Pending: `enjoy`, `farmer`, `excessive`, `electricity`.
- The 8 completed images are in `batch47-candidates/firefly-generated-v1/`.
- Full PNG validation passed for all eight: PNG chunk CRCs, full zlib IDAT decompression, 1728×1344 dimensions, scanline structure.
- Visual review:
  - during: simultaneous reading and rain make the temporal relation clear.
  - forest: dense mature woodland, unmistakable forest.
  - home: parent and child enter a lived-in home.
  - explain: teacher explains a physical solar-system model to an attentive student.
  - genetic: prominent DNA double helix and genetics researcher.
  - enough: four family members each have food and share a serving dish, communicating sufficient quantity.
  - festival: outdoor band, stage, lighting and crowd, clearly a music festival.
  - history: visitor studies ancient artifacts in a museum.
- Adobe Firefly `image_generate` returned “Rate limit exceeded. Your quota resets at midnight GMT” for the remaining four prompts. The same generation request was retried once and rate-limited again. GenAIAsset searches for the four missing subjects returned no recoverable assets.
- Do not substitute a different provider or change frozen prompts/seeds. Resume with the same four prompts after Adobe's quota reset. At UTC+8, midnight GMT corresponds to 08:00 local time on 2026-11-10.

## Evidence files

Directory: `.local/image-audit/generated/20261109/batch47-candidates`

- `batch47-current-source-apkg-audit-v2.json`
- `batch47-current-source-apkg-audit-v2.md`
- `batch47-manual-primary-source-review-v1.md`
- `batch47-manual-apkg-pos-review-v1.json`
- `batch47-manual-apkg-sense-review-v1.json`
- `batch47-selection-v1.json` and `batch47-selection-v1.md`
- `batch47-image-prompts-v1.json`
- `batch47-prompt-integrity-v1.json`
- `batch47-generation-manifest-partial-v1.json`
- `batch47-png-audit-partial-v1.json`
- `batch47-visual-review-partial-v1.json`
- `batch47-download-audit-partial-v1.json`
- `BATCH47_PARTIAL_SUMMARY.json`
- `audit_batch47_sources_and_build_sheets_v1.py` and v2
- `prepare_batch47_selection_and_prompts_v1.py`
- `audit_batch47_partial_generation_v1.py` (failed because isolated Pillow binary was unavailable; preserve the failed attempt)
- `audit_batch47_partial_generation_v2.py` (successful standard-library PNG integrity audit)

## Frozen boundaries

- Do not modify original SVGs, words.json, scene-design.json, scene-manifest.json, APKG, native Anki collection, active consensus ledger/index, or V44.
- Do not activate any candidate image.
- Do not build or release V45 from only eight of the twelve frozen selections.
- Keep the 12-word selection, prompts, seeds and target senses frozen.
- Keep the first eight approved images and their hashes unchanged.

## Next action

After Adobe Firefly quota resets, generate exactly the remaining four frozen prompts (enjoy/5909, farmer/5910, excessive/5911, electricity/5912), download and fully decode them, perform visual-semantic review and duplicate checks against the 135 active + 337 V44 reference images and all 12 new images, then build cumulative V45 (349 images) and run independent verification. Only after independent PASS should a new release handoff be written.