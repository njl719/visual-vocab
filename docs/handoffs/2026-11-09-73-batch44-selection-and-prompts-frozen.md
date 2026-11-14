# HANDOFF 73 · Batch44 selection and prompts frozen · 2026-11-09

## Scope and verified base

Continue from HANDOFF 72. Batch44 is the range 4301–4400. Do not repeat Batch43/V41 or change production assets.

- Current source/APKG audit: `.local/image-audit/generated/20261109/batch44-candidates/batch44-current-source-apkg-audit-v1.json`
- 100/100 current word/manifest/design/SVG identity checks passed; 100 unique current SVG hashes.
- Native Anki collection integrity: `ok`.
- 0/100 active consensus overlaps; 0/100 V41 candidate overlaps.
- POS: 100/100 compatible; no mismatch or unparsed POS.
- APKG gloss parsing: 97 exact matches + 3 manually resolved semantic-equivalence cases.
- V41 base archive SHA-256: `98075bc9067f8110558af5286f2153c8f2de87e8f5e7e2daeffd38e7d894b956`; V41 independent release gate remains PASS.

## Manual APKG gloss review

All three parser flags were inspected against the complete APKG Oxford gloss and examples:

- `another`: source “另一个的；又一个；另一个” vs APKG “又一；再一；另一（事物或人）”; equivalent determiner/pronoun sense, 46 APKG occurrences. Accepted and selected.
- `acre`: both glosses identify the acre unit; 4,840 square yards is approximately 4,049.9 m², consistent with the source's rounded 4,047 m². Accepted, not selected.
- `afternoon`: APKG “下午（中午12点至下午6点左右）” is a more explicit gloss of “下午；午后”. Accepted, not selected; APKG frequency is zero.

Evidence: `.local/image-audit/generated/20261109/batch44-candidates/batch44-manual-apkg-sense-review-v1.json`

## Frozen 12-word selection

| Word | APKG total / selected-sense hits |
|---|---:|
| about | 499 / 349 |
| also | 214 / 214 |
| at | 602 / 113 |
| after | 140 / 69 |
| ago | 54 / 54 |
| almost | 44 / 44 |
| another | 95 / 46 |
| ask | 91 / 32 |
| agree | 42 / 31 |
| purpose | 30 / 28 |
| bank | 31 / 27 |
| burden | 15 / 15 |

88 other words remain deferred in the source audit. `always` and `already` were not selected because one static image risks teaching a vague repetition/completion interpretation rather than their temporal target meanings. `rural` remains a strong candidate for a later batch.

## Frozen prompt package

- Selection: `batch44-selection-v1.json`
- Selection hash: `396825b354f4f866864a98f1329e320b7e4204f8da92c1d7c9305fb01f343e47`
- Prompts: `batch44-image-prompts-v1.json`
- Prompt hash: `5cea4a20f43376c8657dac9494f33a3d3e7c1390e45b85854777af60b9c293dd`
- Prompt integrity: PASS; 12 unique seeds, 12 unique word IDs, all current SVG hashes bound.
- Seeds: 5401–5412.
- Prompts target the exact sense using text-free realistic scenes: topic discussion, additive same action, a person at a place, dishwashing after dinner, childhood photo/ago, one missing puzzle piece/almost, one additional cup/another, student asking, colleagues agreeing, archer's objective/purpose, bank teller, and responsibility burden.

The four source contact sheets had a stale range label (4101–4200). Corrected v4 copies now state 4301–4400; v3 originals are preserved.

## Files created

- `batch44-manual-apkg-sense-review-v1.json`
- `batch44-selection-v1.json`
- `batch44-selection-v1.md`
- `batch44-image-prompts-v1.json`
- `batch44-prompt-integrity-v1.json`
- `batch44-selected-12-dictionary-context.md`
- `batch44-source-contact-sheet-v4-01.html` through `v4-04.html`
- `prepare_batch44_selection_and_prompts_v1.py`

## Frozen boundaries

No original SVG, words.json, scene-design.json, scene-manifest.json, APKG, native Anki collection, active consensus ledger/index or V41 archive was modified. No candidate image has been activated.

## Next action

Generate the 12 frozen prompts with Adobe Firefly, download full-resolution PNGs, verify dimensions and SHA-256, review visual semantics against the exact APKG target sense, retain rejected attempts, regenerate only weak items, then build cumulative V42 (301 V41 assets carried forward + 12 Batch44 additions) and run a reproducible independent release gate. Do not overwrite V41 or modify production mappings.
