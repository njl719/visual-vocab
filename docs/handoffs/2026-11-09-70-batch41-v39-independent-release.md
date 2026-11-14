# HANDOFF 70 · Batch41 v39 independent release · 2026-11-09

## Final result

**Batch41 completed. Cumulative v39 candidate pack passed an independent reproducible release gate.**

- Batch: b041-4001-4100
- Source/APKG audit: 100/100 entries verified; native Anki SQLite integrity is ok; 0 POS mismatches; 0 active-ledger overlaps; 0 v38 overlaps.
- Selection: 12 high-utility words; 88 deferred and retained in the source audit.
- Final images: 12/12 visually approved at high confidence.
- Cumulative v39: 277 images = 265 v38 images carried forward byte-for-byte + 12 Batch41 additions.
- ZIP: 279 members (277 WebP assets + manifest + README), 151,563,836 bytes.
- Duplicate audit: 4,800 candidate/reference comparisons against 135 active + 265 v38 references; 66 candidate-pair comparisons; zero flags.
- WebP: mean/min PSNR 99.0 dB; max dHash drift 0.
- APKG, native Anki collection, active consensus ledger/index, and original SVGs unchanged.
- Staged only: enabledByDefault=false; no production activation; explicit user approval remains required.

## Batch41 selected words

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

All 12 selected items have exact APKG target-sense matches and POS checks. Selection was based on APKG frequency/sense evidence, lexical utility, visual discriminability and category diversity.

### Image QA

- extra v1 was rejected because the count/additional relation was ambiguous. The v2 regeneration clearly shows two existing plates plus one separate third plate. The rejected v1 remains preserved.
- Final contact sheet: .local/image-audit/generated/20261109/batch41-candidates/batch41-firefly-review-final-v1.jpg.
- All other images directly depict their target meanings in one coherent, realistic everyday scene.
- Final PNGs are 1728×1344, fully decoded, SHA-256 recorded, and retained in the evidence folder.
- Final visual review: batch41-final-visual-review-v1.json.

## Cumulative package and independent verification

Package folder:
.local/image-audit/generated/20261109/priority-replacements-v39-merge-20261109/

Key files:
- priority-replacements-v39-merge.zip
- package/manifest.json
- PACK_BUILD_REPORT.json
- RELEASE_GATE_BATCH41.json
- INDEPENDENT_VERIFY_V39.json
- INDEPENDENT_VERIFY_V39_REPRODUCIBLE.json
- FINAL_RELEASE_GATE_V39.json
- batch41-final-technical-audit-v1.json
- batch41-final-webp-conversion-v1.json

Reproducible verifier:
.local/image-audit/generated/20261109/batch41-candidates/verify_v39_independently_v1.py

The verifier was saved and executed successfully after the inline independent audit. It independently checked source/APKG/SVG bindings, ZIP CRC and manifest membership, v38 byte preservation, all PNG/WebP hashes and dimensions, 4,800 duplicate comparisons, 66 pairwise comparisons, WebP fidelity, and the no-activation boundary.

### Release hashes

- Archive SHA-256: 1e363be638b17fa56c92acc5ef21b231a7ea53ce9d7823567b841f9d8d16675a
- Manifest SHA-256: 61c633262f0b1905cf7f8bed55e927891c704bdc3245f8a15a6abeb92f1141fa
- Independent report SHA-256: 08eb6683df748ba511e3e93a13ef14f459199bf4fc79fd71b824a12e17e0cd57
- Reproducible verifier SHA-256: 37d32c1ed32cfd64efad8e284b3306d9d4ed52cb13bf90197c4781d27f142160
- Final release gate SHA-256: ef01330ebdb8a6600de2d0ed16d14fc21b3f05d7e4ebea2f6dbbf6ff4ca3d5e9

## Evidence paths

Batch41 evidence:
.local/image-audit/generated/20261109/batch41-candidates/

- Source audit: batch41-current-source-apkg-audit-v1.json
- Frozen shortlist: batch41-selection-v1.json
- Frozen prompts: batch41-image-prompts-v1.json
- Prompt integrity: batch41-prompt-integrity-v1.json
- Initial generation manifest: firefly-generated-v1/generation-manifest.json
- Final generation manifest: batch41-final-generation-manifest-v1.json
- Extra v2 prompt: batch41-regeneration-extra-v2.json
- Final visual review: batch41-final-visual-review-v1.json
- Final PNG audit: batch41-final-png-audit-v1.json
- Final contact sheet: batch41-firefly-review-final-v1.jpg
- Reproducible verifier: verify_v39_independently_v1.py

## Corrections and lessons

1. Reused the current source/APKG audit builder only after changing the base package reference from v37 to v38 and the expected base count from 253 to 265.
2. The inherited generic SVG scene cues were visually weak for several selected words. The final prompts were rewritten around a single, concrete semantic anchor; source SVGs remain untouched as fallbacks.
3. extra required one regeneration to make the additive count relation unmistakable. Both versions and their provenance are retained.
4. The first independent verifier draft had two schema assumptions wrong (posCheck belongs to the source-audit row, and final PNG byte/seed values come from the PNG audit). Those verifier bugs were corrected; the final persisted verifier executed and passed.
5. The package builder and independent verifier both preserved the staged-only boundary. Do not interpret the PASS gate as permission to activate or publish the assets.

## Next action

Proceed to Batch42 (4101–4200). First inspect the existing batch artifacts and latest source queue; perform fresh current SVG/scene manifest/words/APKG identity, target-sense, POS, hash and overlap checks. Only then select up to 12 high-utility words and freeze prompts. Do not regenerate Batch41 or repeat closed v39 checks. Keep candidate packs disabled by default and do not push private redbook-derived files to GitHub.

## Frozen boundaries

- Do not modify active consensus ledger/index or production mapping.
- Do not modify original SVGs, APKG, or native Anki collection.
- Do not enable staged alternatives by default.
- Do not overwrite v38/v39 archives or frozen evidence.
- Keep all rejected image attempts and provenance.
- No public GitHub upload of .local/ redbook-derived source, candidate or audit data.
