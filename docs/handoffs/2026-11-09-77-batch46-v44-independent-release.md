# HANDOFF 77 · Batch46 V44 independent release · 2026-11-09

## Completed scope

Batch46 (4501–4600) is complete through independent cumulative-package verification. Continue from HANDOFF 76. V43 is immutable and preserved inside V44.

## Final result

- V44 cumulative staged candidate pack: **337 images**.
- 325 V43 images carried forward byte-for-byte.
- 12 new Batch46 images: customer, city, different, could, difficult, dream, donkey, death, dangerous, costly, dozen, destroy.
- 12/12 final Firefly PNGs downloaded, fully decoded at 1728×1344, and SHA-256 verified.
- 12/12 final images visually approved at high confidence; 0 held.
- 3 first-pass attempts rejected and retained; 3 additional exploratory images generated, reviewed and retained as not selected. Full generation log records 18 outputs; the final set remains 12.
- Exactly 12 eggs in the dozen image were manually checked on a full-resolution crop.
- 12/12 PNG-to-WebP conversions are lossless and pixel-identical.
- Independent verification: **PASS**.
- ZIP: 339 members, CRC PASS.
- Duplicate checks: 5,520 comparisons against 460 active/V43 reference images + 66 pairwise comparisons; 0 flags.
- 325 V43 assets are preserved byte-for-byte in V44.
- APKG, native Anki collection, active consensus ledger/index and original SVGs remain unchanged.
- V44 is staged only, disabled by default, and not production-activated. Explicit approval remains required before activation.

## Source and manual review

- 100-row source audit passed source identity, current SVG SHA-256, POS and active/V43 overlap checks.
- could: source v. and APKG modal v. are compatible broad/narrow verb labels. Accepted as a modal-verb subtype; source metadata unchanged.
- dozen: the complete native Anki definition and examples were manually inspected. APKG glosses were 4 hits for “十二个/一打”, 2 for “十来个/十几个”, and 5 for “许多/很多”. All 11 occurrences belong to the combined source target family; accepted by semantic equivalence. Source metadata unchanged.
- college was not selected based on total frequency because the chosen British-college sense has zero selected-sense APKG hits. Other deferred items remain in the 100-row audit.

## Release artifacts

Directory:
.local/image-audit/generated/20261109/priority-replacements-v44-merge-20261109

- Archive: priority-replacements-v44-merge.zip
- Archive SHA-256: 7e4c082fd00ea9af51c2eb58b8b4e48bf2ecb0e2ac798542b13cae2f688f728e
- Archive bytes: 292,320,416
- Manifest SHA-256: 179edb8e483e700b618c8f1c9d21380db5093e741687fbd25b0787f6d1ad8709
- Build report: PACK_BUILD_REPORT.json, SHA-256 b7a81f45785beaa46939234ab17fcf84abbf04f72ea2e15d36fe7d8ec8c9fffc
- Build gate: RELEASE_GATE_BATCH46.json, SHA-256 a7bafd811a713d2d3564c0c30710e1333b9ef73c45d7ee2bd2cf6f20c285b36c
- Independent verification: INDEPENDENT_VERIFY_V44.json, SHA-256 1a86865e8d9b8a777907e21465e997dddacf16e2f5d1a4e9e48d09e5f4b5a502
- Final release gate: FINAL_RELEASE_GATE_V44.json, SHA-256 45d8c6e14373158834403a113fb52b15256066134594c2d86ac3159c2678e706
- Technical audit: batch46-final-technical-audit-v1.json, SHA-256 2686d7dd3d717fa1d4465932e01164b7bbac8e36fcd95bcf18138b909cf3760c
- WebP conversion audit: batch46-final-webp-conversion-v1.json, SHA-256 498d12fd7d9c257e237985ae65f2cf8a32e21c1620dd2724c6cd3f5349076622
- Final summary: BATCH46_FINAL_SUMMARY.json

Evidence directory:
.local/image-audit/generated/20261109/batch46-candidates

Includes source/APKG audit v2, manual review records, frozen selection and prompts, prompt integrity, regeneration ledger, exploratory-generation log, final generation manifest v2 (18 attempts, 12 final), PNG audit, visual review, download audit v2, contact sheet, builder, independent verifier and regression tests.

## Verification and implementation notes

- Regression tests: test_batch46_apkg_review_guard_v1.py passed 2/2. The test-first fix handles apkgTargetReviewWords as structured records, not a string list.
- Active ledger images are WebP, not PNG. The V44 builder now decodes active references by actual image content and dimensions; it does not mutate or convert the active assets.
- Pillow 13.0.0 was installed into isolated temporary target C:\Temp\visual-vocab-batch46-deps; no global Python environment was changed.
- Builder emitted a non-blocking Pillow deprecation warning for Image.getdata() in the dHash helper. It did not affect the completed build or independent verification; replace with get_flattened_data() in a future builder maintenance pass.
- The additional exploratory images in firefly-generated-v3 are not part of the final pack and are explicitly logged as not selected.

## Frozen boundaries

Do not activate V44 automatically. Do not edit original SVGs, words.json, scene-design.json, scene-manifest.json, APKG, native collection, active ledger or active index. V43 remains immutable and is preserved byte-for-byte in V44. Keep all 337 candidates disabled until explicit user approval.

## Next action

Proceed to Batch47 (4601–4700). First read its words.json, scene-design.json, scene-manifest.json, QA_REPORT.json and needs-review.json; revalidate current SVG hashes, APKG note IDs/target senses/POS, active-ledger overlap and V44 overlap. Build a read-only source audit and contact sheets before selecting up to 12 high-utility words. Use V44 as the immutable cumulative base.
