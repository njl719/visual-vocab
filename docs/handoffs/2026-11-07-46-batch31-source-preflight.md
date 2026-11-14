# Visual Vocab handoff 46: Batch 31 source/APKG preflight

Date: 2026-11-07

## Current project state
Batch 30 (book order 2901–3000) is complete as a 12-image, cumulative v28 staged package. Batch 31 (3001–3100) source/APKG preflight is now complete. Continue from Batch 31 without reopening Batch 30 unless a concrete defect or changed source hash is found.

## Batch 30 completed release
- Cumulative package: v28.0.0, 145 images = 133 v27 base images carried forward byte-for-byte + 12 Batch30 images.
- Archive: .local/image-audit/generated/20261107/priority-replacements-v28-merge-20261107/priority-replacements-v28-merge.zip
- Archive SHA-256: 6adb19cffefc5f552be9e463ff0b04a4cfb37b714b5f8df491df5037d1275b29
- Release gate: PASS; archive has 147 members; all images verified WebP 1728x1344.
- State: verified_staged_not_activated. Nothing was activated.
- Batch30 visual review: 12/12 approved; yawn remains medium-confidence and is documented.
- Batch30 technical audit: 3,216 candidate/reference comparisons; zero near-duplicate flags, zero exact duplicates; 66 pairwise comparisons, zero flags.
- Batch30 WebP conversion: 12/12 PASS; mean PSNR 42.266019 dB; minimum 38.691903 dB; max dHash drift 2 bits.
- Batch30 handoff: docs/handoffs/2026-11-07-45-batch30-v28-cumulative-release-gate.md

## Batch 31 source preflight
- Source range: b031-3001-3100; 100 rows.
- Source/APKG revalidation: 100/100 PASS.
- Native Anki SQLite integrity: ok.
- Source SVGs, word IDs, book order, exact target senses and APKG note IDs: 100/100 validated.
- Scene-design layers: 100/100 have three layers.
- Memory cues containing the complete exact target sense: 86/100. The remaining 14 are semantic-review items, not automatic rejections.
- Active consensus mappings in Batch31: 0/100.
- v28 staged package entries in Batch31: 0/100.
- Current v28 base: 145 images; independently gated and still disabled.
- No source SVG, words.json, scene-design.json, scene-manifest.json, APKG, native collection, active consensus ledger or active index was modified.

## Batch31 audit evidence
- Audit JSON: .local/image-audit/generated/20261107/batch31-candidates/batch31-current-source-apkg-audit-v1.json
- Audit JSON SHA-256: 11dd93069d1e9d2220231912855df6bb13b0d08ad5d8a50b141488ba9b9ce323
- Audit Markdown: .local/image-audit/generated/20261107/batch31-candidates/batch31-current-source-apkg-audit-v1.md
- Audit Markdown SHA-256: 48ffc3ae872c77f2d46412a724fc077a02d191e0451200d7d2c1989f1db26f6e
- Four source contact-sheet HTML files:
  - batch31-source-contact-sheet-01.html
  - batch31-source-contact-sheet-02.html
  - batch31-source-contact-sheet-03.html
  - batch31-source-contact-sheet-04.html
- Source folder: .local/visual-expansion/batches/b031-3001-3100
- Audit script: .local/image-audit/generated/20261107/batch31-candidates/audit_batch31_sources_and_build_sheets_v1.py

## Next authorized work
1. Capture the four Batch31 HTML source contact sheets as PNGs and inspect all 100 images against the exact current target senses.
2. Select at most 12 high-priority mismatches based on direct semantic teachability, visual clarity and useful coverage. Do not use APKG frequency as the sole ranking criterion.
3. Preserve the remaining source images unchanged and defer them explicitly.
4. Freeze word IDs, target senses, source hashes and prompt concepts before generating any image.
5. Keep v28 as the immutable cumulative base. Any new package must be a new version, remain disabled and preserve original SVG fallbacks.
6. Write the next handoff after the source contact-sheet review and selection stage.

## Activation boundary
Do not activate v28 or modify the active consensus ledger/index without explicit user approval. Batch31 is currently only source/APKG-audited; no new images have been generated or approved.
