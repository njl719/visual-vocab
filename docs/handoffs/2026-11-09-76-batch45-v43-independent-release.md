# HANDOFF 76 · Batch45 V43 independent release · 2026-11-09

## Completed scope

Batch45 (4401–4500) is complete through independent package verification. Continue from HANDOFF 75. V42 is immutable and preserved inside V43.

## Final result

- V43 cumulative candidate pack: 325 images.
- 313 V42 images carried forward byte-for-byte.
- 12 new Batch45 images: be, because, child, big, care, car, buy, beauty, best, cheap, bird, butterfly.
- All 12 Firefly PNGs downloaded and fully decoded at 1728x1344; all 12 visually approved for staging.
- All 12 PNG-to-WebP conversions are lossless and pixel-identical.
- Independent verification: PASS.
- ZIP: 327 members, CRC PASS.
- Duplicate checks: 5,376 comparisons against 448 active/V42 reference images + 66 pairwise comparisons; 0 flags.
- 313 V42 assets are preserved byte-for-byte in V43.
- 100-row source audit passed source identity and SVG-hash checks; 99/100 POS entries are compatible.
- APKG gloss for both is semantically equivalent, but source POS prep. conflicts with APKG determiner/pronoun; both was excluded from selection. No silent source metadata correction.
- APKG, native Anki collection, active consensus ledger, active index and original SVGs remain unchanged.
- V43 is staged only, disabled by default, and not production-activated. Explicit approval remains required before activation.

## Release artifacts

Directory:
`.local/image-audit/generated/20261109/priority-replacements-v43-merge-20261109`

- Archive: `priority-replacements-v43-merge.zip`
- Archive SHA-256: `c804ce915ffef3215aa37d8662dab6e239449babbe67233c0d5d45ee110c6a6a`
- Manifest SHA-256: `dc51d5d6349e7a0206cb1b71fb971b9a8ff4f50c8ca70d25968956187aebaa8d`
- Independent verification: `INDEPENDENT_VERIFY_V43.json`, SHA-256 `0bad271d7ae983b3cfdccfa02d902a7706b3c0ce122f3a94191b5e5104222763`
- Final release gate: `FINAL_RELEASE_GATE_V43.json`, SHA-256 `03ab37b6d323a9c215375e78ad2f39cf6dc3f5a82e9825212b7dd98e21ef53d1`
- Build report: `PACK_BUILD_REPORT.json`
- Technical audit: `batch45-final-technical-audit-v1.json`
- WebP conversion: `batch45-final-webp-conversion-v1.json`

## Batch45 evidence

Candidate evidence directory:
`.local/image-audit/generated/20261109/batch45-candidates`

Includes the 100-word current-source/APKG audit, manual POS review for both, frozen 12-word selection, frozen prompt ledger and integrity record, Adobe request IDs and URLs, full-resolution PNGs, PNG audit, visual review, contact sheet, build script and independent verifier.

Selection and prompts:
- Selection: `batch45-selection-v1.json`
- Prompt ledger: `batch45-image-prompts-v1.json`
- Prompt integrity: PASS
- Generation manifest: `batch45-final-generation-manifest-v1.json`
- Visual review: 12/12 approved, 0 held.

## Scripts

- `audit_batch45_sources_and_build_sheets_v2.py`
- `prepare_batch45_selection_and_prompts_v1.py`
- `audit_batch45_generated_images_v1.py`
- `build_batch45_cumulative_v43_v2.py`
- `verify_batch45_v43_independently_v2.py`

## Frozen boundaries

Do not activate V43 automatically. Do not edit original SVGs, words.json, scene-design.json, scene-manifest.json, APKG, native collection, active ledger or active index. V42 remains immutable and is preserved byte-for-byte inside V43. Keep both excluded until its source POS is authoritatively corrected.

## Next action

Proceed to Batch46 (4501–4600). First read its words.json, scene-design.json, scene-manifest.json, QA_REPORT.json and needs-review.json; revalidate current SVG hashes, APKG note IDs/target senses/POS, active-ledger overlap and V43 overlap. Build a read-only source audit and contact sheets before choosing up to 12 high-utility words. Use V43 as the immutable cumulative base.
