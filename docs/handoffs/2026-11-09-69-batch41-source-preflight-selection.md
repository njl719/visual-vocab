# HANDOFF 69 · Batch41 source preflight and frozen 12-word shortlist · 2026-11-09

## Scope completed

Completed Batch40 v38 independent release and continued into Batch41 (4001–4100). Batch41's 100 source words, scene design, scene manifest, needs-review list, and QA report were read. Four 25-word source contact sheets were rendered and visually inspected; all 100 SVGs loaded.

## Batch41 source/APKG preflight

Audit:
.local\image-audit\generated\20261109\batch41-candidates\batch41-current-source-apkg-audit-v1.json
Markdown:
.local\image-audit\generated\20261109\batch41-candidates\batch41-current-source-apkg-audit-v1.md

Status: batch41_source_integrity_pass_apkg_target_and_visual_review_required

- 100/100 word identities and order match the scene manifest.
- 100/100 target senses are present in the current dictionary senses and pass the APKG target-string check.
- 100/100 source SVG hashes match the scene manifest; all 100 hashes are unique.
- 100/100 Anki note IDs and Meta/book-order bindings pass.
- Native Anki SQLite integrity: ok.
- POS mismatches: 0.
- Active consensus entries in this batch: 0.
- v38 package overlaps: 0.
- All 100 designs have exactly three layers.
- 88/100 current memory cues contain the exact target sense; 12 do not. This is not silently accepted: selected candidates receive newly written target-specific cues and Firefly prompts.
- Original Batch41 SVGs, words.json, scene-design.json, scene-manifest.json, APKG, native collection, active ledger and index were not modified.

## Visual source audit

Rendered sheets:
- batch41-source-review-v1-01.png
- batch41-source-review-v1-02.png
- batch41-source-review-v1-03.png
- batch41-source-review-v1-04.png

All four sheets contain 25/25 successfully loaded SVGs. Visual review found many generic or semantically weak source scenes (e.g. unrelated puzzle/heart/scale/megaphone motifs for target words). Do not inherit those as final images. Use the frozen new Firefly prompts instead.

## Frozen 12-word selection

Selection: batch41-selection-v1.json
Dictionary context: batch41-selected-12-dictionary-context.md
Prompt ledger: batch41-image-prompts-v1.json
Prompt integrity: batch41-prompt-integrity-v1.json

Selected:
1. contact
2. contain
3. crime
4. crop
5. criterion
6. extra
7. friendship
8. fuel
9. hygiene
10. invention
11. huge
12. audience

88 other words are deferred, not discarded. Selection balances APKG frequency and selected-sense evidence, lexical utility, category diversity and direct visualizability. All selected entries have exact current target-sense support, and none is already active or in v38.

SHA-256:
- Source audit: 6ef3230cb6ef900647935fb4188a996d28153f5dc9683654d1ad4d144662b7e0
- Selection: 210649e99cc755530ed89eedaf2259609d7913bfc9f4c1142cf9352327f7d8b4
- Frozen prompts: 31b806043c18430d55c975d1f9b532054c6324919af59c932edc67a1347f530f
- Prompt integrity: 31e667ce27b2755ebf15a4debe65b60c24d5f656929ed8a89a069364e0874ebb

## Next action

Initialize Adobe Firefly and generate the 12 frozen prompts at 1728x1344, one image per prompt, using quality reasoning and the frozen seeds 4401–4412. Save output URLs, request IDs, seeds, PNG hashes, and file sizes. Do not modify prompts after seeing outputs; if a regeneration is necessary, append a versioned prompt and preserve the rejected original. Visually review all 12, then build a staged candidate pack only after source, image, provenance, duplicate, and fidelity checks pass.

## Frozen boundaries

- Do not modify active consensus ledger/index or production mapping.
- Do not mutate original SVGs or APKG/native collection.
- Do not enable any staged image by default.
- Do not overwrite v38 or Batch41 source-audit/selection/prompt evidence.
- Keep all rejected generation attempts and exact provenance.
