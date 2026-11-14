# Visual Vocab handoff 47: Batch 31 priority selection and frozen prompts

Date: 2026-11-07

## State
Batch30 is released as staged v28 (145 images, Release Gate PASS, not activated). Batch31 source/APKG preflight and full 100-image contact-sheet review are complete. Twelve high-priority source mismatches have been selected; exact prompts and seeds are frozen. No Batch31 image has been generated yet.

## Batch31 source evidence
- Source range: b031-3001-3100; 100 rows.
- Source/APKG identity and exact target sense validation: 100/100 PASS.
- Native Anki SQLite integrity: ok.
- Active mappings in Batch31: 0/100.
- Existing v28 entries in Batch31: 0/100.
- Memory cue contains full target sense: 86/100; remaining 14 are semantic review flags, not automatic rejection.
- Source audit JSON SHA-256: 11dd93069d1e9d2220231912855df6bb13b0d08ad5d8a50b141488ba9b9ce323
- Source audit Markdown SHA-256: 48ffc3ae872c77f2d46412a724fc077a02d191e0451200d7d2c1989f1db26f6e
- Four source contact sheets were rendered and visually inspected: 100/100 images.

## Selected 12
fake, fame, family, famine, fantastic, fantasy, rebellion, recede, receipt, recipient, recipe, recite

The remaining 88 words are explicitly deferred and remain unchanged.

## Frozen prompt evidence
- Selection JSON: 4e7b657c6e2a7d8e08ed4acbe0b773213118af46b71b7445bc1738f483d58a80
- Prompt ledger v1: 03a66ff37dbb8b1ccfb7b7f43b4d03e18da776db3ae42eeac1b84f9d051f6bb0
- Prompt integrity ledger: 4d9d85f0613437b5af8cacdc9dccc006e8299cb4d1234f24e14f46ef77193a55
- Seeds: 3101, 3102, 3103, 3104, 3105, 3106, 3107, 3108, 3109, 3110, 3111, 3112
- Dimensions: 1728x1344 PNG
- Visual system: 2.5D matte-clay + layered paper-cut editorial storybook illustration, restrained sky-blue/mint/cream/coral/mustard palette, navy contours, no text.

## Non-mutation
No source SVG, words.json, scene-design.json, scene-manifest.json, APKG, native Anki collection, active consensus ledger or active index was modified. No candidate has been generated, approved or activated. v28 remains immutable, staged and disabled.

## Paths
- Source audit: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch31-candidates\batch31-current-source-apkg-audit-v1.json
- Source contact sheets: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch31-candidates
- Selection: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch31-candidates\batch31-selection-v1.json
- Selection report: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch31-candidates\batch31-selection-v1.md
- Frozen prompt ledger: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch31-candidates\batch31-image-prompts-v1.json
- Prompt hash ledger: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch31-candidates\batch31-prompt-integrity-v1.json
- Batch31 workspace: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch31-candidates

## Next step
Generate the 12 frozen prompts with Adobe Firefly. Recover each exact asset record and full-resolution PNG through its Adobe asset download URL. Inspect the complete contact sheet, then run PNG integrity, duplicate screening against 135 active + 145 v28 images, WebP fidelity conversion, cumulative v29 build and independent release gate. Do not activate any candidate without explicit user approval.
