# HANDOFF 71 · Batch42 v40 independent release · 2026-11-09

## Final result

**Batch42 is complete. Cumulative v40 passed a reproducible independent release gate.**

- Batch range: 4101–4200.
- Fresh source/APKG audit: 100/100 rows verified; exact target-sense and POS checks passed for all selected words; 0 active-ledger overlaps; 0 v39 candidate overlaps.
- Shortlist: 12 selected, 88 deferred and retained in the full audit.
- Final visual review: 12/12 approved at high confidence; 0 held.
- Cumulative v40: 289 candidate images = 277 v39 assets carried forward byte-for-byte + 12 Batch42 additions.
- ZIP: 291 members (289 WebP assets + manifest + README), 179,583,050 bytes.
- Independent duplicate audit: 4,944 comparisons against 135 active + 277 v39 images; 66 candidate-pair comparisons; zero flags.
- PNG→lossless WebP: all 12 pixel-identical after decode; project PSNR sentinel 99.0 dB; max dHash drift 0.
- APKG, native Anki collection, active consensus ledger/index, and original SVGs unchanged.
- Staged only: enabledByDefault=false; production not activated; explicit user approval remains required.

## Batch42 selected words

| Word | Word ID | APKG total / selected-sense hits |
|---|---|---:|
| freedom | rb27-freedom-4146 | 19 / 15 |
| automation | rb27-automation-4181 | 16 / 16 |
| fresh | rb27-fresh-4152 | 14 / 4 |
| explanation | rb27-explanation-4136 | 12 / 10 |
| automatic | rb27-automatic-4180 | 11 / 5 |
| frequent | rb27-frequent-4151 | 10 / 9 |
| crash | rb27-crash-4112 | 10 / 7 |
| creature | rb27-creature-4115 | 9 / 8 |
| draft | rb27-draft-4120 | 8 / 8 |
| strive | rb27-strive-4155 | 6 / 6 |
| expedition | rb27-expedition-4131 | 6 / 5 |
| sudden | rb27-sudden-4171 | 5 / 4 |

Selection used target-sense frequency, lexical utility, scene clarity and category diversity. All selected entries have exact APKG target-sense matches, matching POS, exact current source identity, and no active/v39 overlap.

## Visual QA and rejected attempts

- automatic v1 was rejected: the door/person scene did not prove the door was opening without contact. v2 shows a clearly moving sensor-operated sliding door.
- frequent v1 was rejected: repeated occurrence was not visually explicit. v2 shows the same event marker recurring across many calendar dates.
- Both v1 attempts remain in firefly-generated-v1/; v2 prompts, seeds and request IDs are separately recorded. No rejected attempt was overwritten.
- Final contact sheet: .local/image-audit/generated/20261109/batch42-candidates/batch42-firefly-review-final-v1.jpg.
- Final PNGs: 1728×1344, fully decoded, SHA-256 recorded.
- Final visual review: batch42-final-visual-review-v1.json.

## Cumulative package and independent verification

Package folder:
.local/image-audit/generated/20261109/priority-replacements-v40-merge-20261109/

Key files:
- priority-replacements-v40-merge.zip
- package/manifest.json
- PACK_BUILD_REPORT.json
- RELEASE_GATE_BATCH42.json
- INDEPENDENT_VERIFY_V40.json
- INDEPENDENT_VERIFY_V40_REPRODUCIBLE.json
- FINAL_RELEASE_GATE_V40.json
- batch42-final-technical-audit-v1.json
- batch42-final-webp-conversion-v1.json

Reproducible verifier:
.local/image-audit/generated/20261109/batch42-candidates/verify_v40_independently_v1.py

The persisted verifier compiled and executed successfully. It independently checked v39 carry-forward bytes, ZIP CRC/member count, manifest and image hashes, source/APKG/SVG bindings, frozen prompts and v2 regeneration provenance, visual-review and PNG bindings, 4,944 duplicate comparisons, 66 pairwise comparisons, WebP pixel equivalence, and the no-activation boundary.

### Release hashes

- Archive SHA-256: 86e11978d11724cefac2ef1ac9f333529c619f3a8ca84758ad108ce446b67e4a
- Manifest SHA-256: 16db438324268d327c70e63ce32ea5a42a5bdaea11d99e97fcf8074a65ff6052
- Independent report SHA-256: 47f108b229c7cbda1c0a858b6ed01d774441fb37f5d410c35f9e1cecb64c791f
- Reproducible verifier SHA-256: 3a307d0ec713fb1228627991fb89f5ed6994f1a10401b3e73199fc13b93c3d58
- Reproducible verifier report SHA-256: abab7f0b7cf571f520b8de576b11923cd4d34a1d7bf249fd4eb642954ef07542
- Final release gate SHA-256: 2b60bad3c33fa06797a6052ed0265f33e5713849dc8ee7ceaad76321e524cdcd

## Evidence paths

Batch42 evidence:
.local/image-audit/generated/20261109/batch42-candidates/

- Source/APKG audit: batch42-current-source-apkg-audit-v1.json
- Frozen shortlist: batch42-selection-v1.json
- Frozen prompts: batch42-image-prompts-v1.json
- Prompt integrity: batch42-prompt-integrity-v1.json
- First-pass generation manifest: firefly-generated-v1/generation-manifest.json
- Final generation manifest: batch42-final-generation-manifest-v1.json
- Rejected v1 provenance: batch42-regeneration-review-v2.json
- Final visual review: batch42-final-visual-review-v1.json
- Final PNG audit: batch42-final-png-audit-v1.json
- Final contact sheet: batch42-firefly-review-final-v1.jpg
- Reproducible verifier: verify_v40_independently_v1.py

## Corrections and lessons

1. The first independent verifier draft referenced v38 and the old cumulative count. It was replaced before execution with the correct v39→v40 chain.
2. The first verifier execution exposed a schema mistake: webpSha256 is recorded in the WebP conversion report, not on the manifest item. The verifier was corrected to cross-check the conversion report, then compiled and passed.
3. The v40 builder took several minutes because it recompressed the cumulative archive. The resulting ZIP passed CRC, member, hash and independent carry-forward checks.
4. The 99.0 dB PSNR value is the project's sentinel for exact pixel equality (zero MSE), not a finite physical upper bound. The independent check also confirmed zero dHash drift.

## Next action

Proceed to Batch43 (4201–4300). First inspect any existing artifacts and source queue. Then run a fresh current SVG/scene-manifest/words/APKG identity, target-sense, POS, hash and overlap audit against v40. Only after the preflight passes, select up to 12 high-utility words, freeze prompts, generate and review images, build v41, and run an independent reproducible gate. Do not regenerate Batch42 or repeat the closed v40 checks.

## Frozen boundaries

- Do not modify active consensus ledger/index or production mapping.
- Do not modify original SVGs, APKG, or native Anki collection.
- Do not enable staged alternatives by default.
- Do not overwrite v39/v40 archives or frozen evidence.
- Keep rejected image attempts and provenance.
- No public GitHub upload of .local/ redbook-derived source, candidate or audit data.
