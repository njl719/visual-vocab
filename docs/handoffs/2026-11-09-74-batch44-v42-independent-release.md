# HANDOFF 74 · Batch44 V42 independent release · 2026-11-09

## Completed scope

Batch44 (4301–4400) is complete through independent package verification. Continue from HANDOFF 73; do not repeat Batch44 or modify V41.

## Final result

- V42 cumulative candidate pack: 313 images.
- 301 V41 images carried forward byte-for-byte.
- 12 new Batch44 images: about, also, at, after, ago, almost, another, ask, agree, purpose, bank, burden.
- All 12 Firefly PNGs downloaded and fully decoded at 1728x1344; all 12 visually approved for staging.
- All 12 PNG-to-WebP conversions are lossless and pixel-identical.
- Independent verification: PASS.
- ZIP: 315 members, CRC PASS.
- Duplicate checks: 5,232 comparisons against 436 active/V41 reference images + 66 pairwise comparisons; 0 flags.
- Three APKG gloss parser flags were manually resolved as semantic equivalences; only another was selected (46 equivalent-gloss occurrences).
- APKG, native Anki collection, active consensus ledger, active index and all original SVGs remain unchanged.
- V42 is staged only, disabled by default, and not production-activated. Explicit approval remains required before activation.

## Release artifacts

Directory:
`.local/image-audit/generated/20261109/priority-replacements-v42-merge-20261109`

- Archive: `priority-replacements-v42-merge.zip`
- Archive SHA-256: `d0d2f5bab9f5f1cfda1794baf08daa314ec492f8b361f2c5874d01a55881fed5`
- Manifest SHA-256: `6d97e9c7bd65179a5a0edc0bf38eb3a76fe1f4e75b6e4fe118ac9f1f48e05867`
- Independent verification: `INDEPENDENT_VERIFY_V42.json`, SHA-256 `273c54d58dd6c2035f6ff97d7f8a768085d471307fe962d4933c5ed45aed9def`
- Final release gate: `FINAL_RELEASE_GATE_V42.json`, SHA-256 `123feb698e503fdb3356c92928d59096c178878c5921f2e5103a3881df1acd56`
- Build report: `PACK_BUILD_REPORT.json`
- Technical audit: `batch44-final-technical-audit-v1.json`
- WebP conversion: `batch44-final-webp-conversion-v1.json`

## Batch44 evidence

Candidate evidence directory:
`.local/image-audit/generated/20261109/batch44-candidates`

Includes the 100-word current-source/APKG audit, 3-item manual gloss review, frozen 12-word selection, frozen prompt ledger and integrity record, Adobe request IDs and URLs, full-resolution PNGs, PNG audit, visual review, contact sheet, build script and independent verifier.

Selection and prompts:
- Selection: `batch44-selection-v1.json`
- Prompt ledger: `batch44-image-prompts-v1.json`
- Prompt integrity: PASS
- Generation manifest: `batch44-final-generation-manifest-v1.json`
- Visual review: 12/12 approved, 0 held.

## Scripts

- `prepare_batch44_selection_and_prompts_v1.py`
- `audit_batch44_generated_images_v1.py`
- `build_batch44_cumulative_v42_v1.py`
- `verify_batch44_v42_independently_v1.py`

## Frozen boundaries

Do not activate V42 automatically. Do not edit original SVGs, words.json, scene-design.json, scene-manifest.json, APKG, native collection, active ledger or active index. V41 remains immutable and preserved byte-for-byte inside V42.

## Next action

Proceed to Batch45 (4401–4500). First read its words.json, scene-design.json, scene-manifest.json and QA_REPORT.json; revalidate current SVG hashes, APKG note IDs/target senses/POS, active-ledger overlap and V42 overlap. Build a read-only source audit and contact sheets before choosing up to 12 high-utility words. Use V42 as the immutable cumulative base.
