# Visual Vocab handoff 49: Batch 32 priority selection and frozen prompts

Date: 2026-11-07

## State
Batch31 is released as staged v29 (157 images, Release Gate PASS, not activated). Batch32 source/APKG preflight and full 100-image contact-sheet review are complete. Twelve high-priority source mismatches have been selected; exact prompts and seeds are frozen. No Batch32 image has been generated yet.

## Batch32 source evidence
- Source range: b032-3101-3200; 100 rows.
- Source/APKG identity and exact target sense validation: 100/100 PASS.
- Native Anki SQLite integrity: ok.
- Existing active mapping and v29 entry: devote only (1/100); preserved and excluded from the selection.
- Memory cue contains full target sense: 86/100; remaining 14 are semantic review flags, not automatic rejection.
- Four source contact sheets rendered: 100/100 images loaded and inspected.
- Source audit JSON SHA-256: 8fdde1f6512fa2e974459368a673949f02e0cd33893ab0a83366b74f4e6e5d2d
- Source audit Markdown SHA-256: f6599bdba0df54df775334bf01c5468919905fa00d55b3bed7f2408b6078c55c

## Selected 12
blame, miss, traffic, hormone, pregnant, tissue, blade, blaze, around, liquid, spray, squeeze

The remaining 88 words are explicitly deferred and remain unchanged.

## Frozen prompt evidence
- Selection JSON: f5c635f2cde4144b14c23b5430d1fc4551d02f155dd14601c2bd491e7502efea
- Prompt ledger v1: e980b72cd6db851a187030c7e371719f05bbf7ec1ccc1241c466ad12ffe7123b
- Prompt integrity ledger: b21b43ac01b7a3c86b6262e48942bb5bba16f0a1a5293edbdb4db5cecea74e0a
- Seeds: 3201, 3202, 3203, 3204, 3205, 3206, 3207, 3208, 3209, 3210, 3211, 3212
- Dimensions: 1728x1344 PNG
- Visual system: 2.5D matte-clay + layered paper-cut editorial storybook illustration, restrained sky-blue/mint/cream/coral/mustard palette, navy contours, no text.

## Non-mutation
No source SVG, words.json, scene-design.json, scene-manifest.json, APKG, native Anki collection, active consensus ledger or active index was modified. No candidate has been generated, approved or activated. v29 remains immutable, staged and disabled.

## Paths
- Source audit: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch32-candidates\batch32-current-source-apkg-audit-v1.json
- Source contact sheets: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch32-candidates
- Selection: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch32-candidates\batch32-selection-v1.json
- Selection report: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch32-candidates\batch32-selection-v1.md
- Frozen prompt ledger: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch32-candidates\batch32-image-prompts-v1.json
- Prompt hash ledger: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch32-candidates\batch32-prompt-integrity-v1.json
- Batch32 workspace: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch32-candidates

## Next step
Generate the 12 frozen prompts with Adobe Firefly. Recover each exact asset record and full-resolution PNG through its Adobe asset download URL. Inspect the complete contact sheet, then run PNG integrity, duplicate screening against 135 active + 157 v29 cumulative images, WebP fidelity conversion, cumulative v30 build and independent release gate. Do not activate any candidate without explicit user approval.
