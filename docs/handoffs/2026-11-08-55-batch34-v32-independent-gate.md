# Visual Vocab handoff 55: Batch34 v32 cumulative release

Date: 2026-11-08

## Result
Batch34 (book order 3301?3400) completed. 12 of 12 selected new illustrations passed full-resolution visual-semantic review, PNG integrity checks, duplicate screening and WebP fidelity gates. Cumulative v32 now contains 193 staged alternatives: 181 images carried forward byte-for-byte from independently verified v31 plus 12 new Batch34 images. **Independent verifier PASS. v32 remains NOT ACTIVE.**

## Visual decisions
- Selected: arm, conjunction, discharge, fog, bleed, blend, comfort, erase, dig, digest, migrate, pot.
- 88 other words deferred without source edits.
- All 12 generated images are 1728?1344 PNG, full decode and CRC verified.
- Conjunction v1 was rejected: two speech bubbles with house/umbrella icons could be interpreted as alternatives. Conjunction v2 was generated, downloaded and approved: two pictogram clause panels are joined by one prominent interlocking chain-link bridge. V1 remains preserved as rejected evidence; v2 is the selected release candidate.
- Final visual review confidence: high for all 12; approved for staged use only, not a claim of measured learning gain or exhaustive polysemy coverage.

## Technical evidence
- Batch34 source/APKG preflight: 100/100 rows, native SQLite integrity `ok`, 0 existing active mappings and 0 v31 overlaps. Source audit SHA-256: `233377016c174a3e5be70740e8c3e1b02f3c189b8787ea5276f76cdb525b85a3`.
- Selection: 12 selected / 88 deferred. Selection SHA-256: `76fd7930bd3ad78e1463cedfecf2b8981d7d64991a652c9138c89a0612f0f793`.
- Provenance v2 SHA-256: `d99b76a3578cf9839322641d72c12786de7f8f1d4d64439ca54b2eb5c2d03dbd`.
- Visual review SHA-256: `b6e1f466800b9159077fe03ac19e5ab511c21ed890a6d575d3656b0873d4b592`.
- Cross-library duplicate screen: 3,792 comparisons (135 active + 181 v31); 66 candidate-pair comparisons; zero near/exact duplicate flags.
- WebP quality 90, method 6: mean PSNR 41.782310 dB, minimum 39.420299 dB, maximum dHash drift 3 bits.
- v32 ZIP: 195 members (193 WebP + manifest + README), all hashes and decodes checked; 181 v31 assets preserved byte-for-byte.
- v32 archive SHA-256: `1070d878399425dae681abc5ca39308474738d254727e89c54780cdc7fe323cb`.
- Release gate SHA-256: `63c0eb011e71878bc9aa675413a77da1d14f0a8c273a309c76018f53471fee07`.
- Independent verifier SHA-256: `f5f0aa33e5f3fb576f2fefa6e17a8d5a96f8326802497322e657384b9a01f31c`.
- Independent verifier status: PASS; `activeMappingUnchanged=true`, `enabledByDefault=false`, `productionActivated=false`.

## Deliverables
- Cumulative v32 ZIP: `.local/image-audit/generated/20261108/priority-replacements-v32-merge-20261108/priority-replacements-v32-merge.zip`
- Manifest: same folder `package/manifest.json`
- Build report: `PACK_BUILD_REPORT.json`
- Release gate: `RELEASE_GATE_BATCH34.json`
- Independent verifier: `verify_v32_independently_v1.py`
- Independent result: `INDEPENDENT_VERIFY_V32.json`
- Batch34 source audit: `.local/image-audit/generated/20261108/batch34-candidates/batch34-current-source-apkg-audit-v1.json`
- Selection and frozen prompts: `batch34-selection-v1.json`, `batch34-image-prompts-v1.json`
- Adobe provenance: `batch34-adobe-asset-provenance-v1.json` (initial), `batch34-adobe-asset-provenance-v2.json` (final; conjunction v2 selected)
- Conjunction amendment: `batch34-conjunction-amendment-v2.json`
- Final visual review: `batch34-final-visual-review-v1.json`
- Technical audit: `batch34-final-technical-audit-v1.json`
- WebP conversion: `batch34-final-webp-conversion-v1.json`
- Main builder: `build_batch34_v32_gated_v1.py`

## Non-mutation / safety boundary
No source SVG, APKG, native Anki database, learning history, active consensus ledger or active index was modified. No image is activated. Do not push private vocabulary data or candidate assets to public GitHub. Actual activation requires explicit user approval.

## Next step
Batch35, book order 3401?3500: first read the latest source and prior handoff, audit 100 word senses against the native APKG, render original images, select at most 12 high-value mismatches, freeze prompts, then generate and gate. Do not reopen Batch34/v32 absent a concrete defect.

## Runtime note
Desktop Commander reported 99% of the monthly usage budget consumed during this work. The v32 build and independent gate completed successfully; further local-device operations may be limited until usage resets. No background continuation is claimed.
