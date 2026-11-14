# HANDOFF 72 · Batch43 v41 independent release · 2026-11-09

## Final result

**Batch43 is complete. Cumulative v41 passed a reproducible independent release gate.**

- Batch range: 4201–4300.
- Fresh source/APKG audit: 100/100 rows verified; 100/100 selected-sense checks exact; 0 POS mismatches; native Anki SQLite integrity check = ok.
- Six entries in this range already have active consensus images and were excluded. Zero entries overlap the v40 candidate package.
- Shortlist: 12 selected; 88 deferred and retained in the full source audit.
- Final visual review: 12/12 approved at high confidence; 0 held.
- Cumulative v41: 301 candidate images = 289 v40 assets carried forward byte-for-byte + 12 Batch43 additions.
- ZIP: 303 members (301 WebP assets + manifest + README), 210,454,197 bytes. ZIP_STORED is used because WebP assets are already compressed; this avoids expensive redundant compression.
- Independent duplicate audit: 5,088 comparisons against 135 active + 289 v40 images; 66 candidate-pair comparisons; zero flags.
- PNG→lossless WebP: all 12 pixel-identical after decode; project PSNR sentinel 99.0 dB; max dHash drift 0.
- APKG, native Anki collection, active consensus ledger/index, and original SVGs unchanged.
- Staged only: enabledByDefault=false; production not activated; explicit user approval remains required.

## Batch43 selected words

| Word | Word ID | APKG total / selected-sense hits |
|---|---|---:|
| much | rb27-much-4295 | 963 / 642 |
| protect | rb27-protect-4240 | 45 / 35 |
| further | rb27-further-4214 | 32 / 17 |
| multiple | rb27-multiple-4300 | 16 / 16 |
| owner | rb27-owner-4233 | 15 / 15 |
| province | rb27-province-4245 | 12 / 11 |
| curb | rb27-curb-4265 | 12 / 11 |
| prosperity | rb27-prosperity-4238 | 10 / 10 |
| surround | rb27-surround-4258 | 9 / 8 |
| supermarket | rb27-supermarket-4254 | 7 / 7 |
| curriculum | rb27-curriculum-4268 | 7 / 7 |
| surgery | rb27-surgery-4276 | 7 / 6 |

Selection requires exact APKG target-sense match, matching POS, exact current word/source identity, and zero active/v40 overlap. Ranking considers selected-sense APKG frequency, lexical utility, visual clarity and category diversity. The original source memory cue did not contain the full exact target string for province and curb; their final Firefly alternatives use explicit, target-faithful visual cues and are separately reviewed.

## Visual QA and rejected attempts

- much v1 was rejected because a stack of countable books risked encoding many rather than the selected adverbial degree/quantity sense. v2 uses two transparent jugs with a large difference in uncountable water volume.
- further v1 was rejected because a generic mountain hike did not show passing a current point. v2 shows the hiker beyond a first trail marker and continuing toward a second marker farther ahead.
- curriculum v1 was rejected because textbooks alone could be interpreted as study materials. v2 shows a teacher organizing a full school-year course plan.
- All three v1 attempts remain in firefly-generated-v1; v2 prompts, seeds and request IDs are separately recorded. No rejected attempt was overwritten.
- Final contact sheet: .local/image-audit/generated/20261109/batch43-candidates/batch43-firefly-review-final-v1.jpg.
- Final PNGs: 1728×1344, fully decoded, SHA-256 recorded.
- Final visual review: batch43-final-visual-review-v1.json.

## Cumulative package and independent verification

Package folder:
.local/image-audit/generated/20261109/priority-replacements-v41-merge-20261109/

Key files:
- priority-replacements-v41-merge.zip
- package/manifest.json
- PACK_BUILD_REPORT.json
- RELEASE_GATE_BATCH43.json
- INDEPENDENT_VERIFY_V41.json
- INDEPENDENT_VERIFY_V41_REPRODUCIBLE.json
- FINAL_RELEASE_GATE_V41.json
- batch43-final-technical-audit-v1.json
- batch43-final-webp-conversion-v1.json

Reproducible verifier:
.local/image-audit/generated/20261109/batch43-candidates/verify_v41_independently_v1.py

The persisted verifier compiled and executed successfully. It independently checked v40 carry-forward bytes, ZIP CRC/member count, manifest and image hashes, source/APKG/SVG bindings, frozen prompts and v2 regeneration provenance, visual-review and PNG bindings, 5,088 duplicate comparisons, 66 pairwise comparisons, WebP pixel equivalence, and the no-activation boundary.

### Release hashes

- Archive SHA-256: 98075bc9067f8110558af5286f2153c8f2de87e8f5e7e2daeffd38e7d894b956
- Manifest SHA-256: dfb976a7915527155cc1f0b62bd254a661a39b7c1e7264e7524e1f97858c11cf
- Independent report SHA-256: 31afe83ddbabe8ac29120e6186eca60b04dc80d23ee36b362927d11b1418bbdc
- Reproducible verifier SHA-256: 3a7f04bedfcd24ffb0f984b66f63a536f9eaf177e8dc2857bf039676f423c92e
- Reproducible verifier report SHA-256: 54b6d6baac80397bf5c4736d827e720cf49cfb39184fa9ba62099634d3a2d420
- Final release gate SHA-256: 68351d6900cc4f9c5d0faf441c86d61b29f6aeab6f46d9e1e7503bcbb163c8d8

## Evidence paths

Batch43 evidence:
.local/image-audit/generated/20261109/batch43-candidates/

- Source/APKG audit: batch43-current-source-apkg-audit-v1.json
- Frozen shortlist: batch43-selection-v1.json
- Frozen prompts: batch43-image-prompts-v1.json
- Prompt integrity: batch43-prompt-integrity-v1.json
- Initial generation manifest: firefly-generated-v1/generation-manifest.json
- Final generation manifest: batch43-final-generation-manifest-v1.json
- Rejected v1 provenance: batch43-regeneration-review-v2.json
- Final visual review: batch43-final-visual-review-v1.json
- Final PNG audit: batch43-final-png-audit-v1.json
- Final contact sheet: batch43-firefly-review-final-v1.jpg
- Reproducible verifier: verify_v41_independently_v1.py

## Corrections and lessons

1. Batch43 source audit correctly found six already-active entries in the 100-word range. They were not duplicated in the candidate package.
2. The initial shortlist deliberately retained much because its selected adverbial target sense has 642 APKG hits; its v1 image was replaced to avoid a many/much ambiguity.
3. The v41 package uses ZIP_STORED. WebP images are already compressed, so recompressing hundreds of assets added CPU cost without meaningful size benefit.
4. The independent verifier was corrected for the three v2 regeneration records and the two selected words whose original memory cues lacked exact target strings. The final persisted verifier compiled and passed.
5. The 99.0 dB PSNR value is the project's sentinel for exact pixel equality (zero MSE), not a finite physical upper bound. The independent check also confirmed zero dHash drift.

## Next action

Proceed to Batch44 (4301–4400). First inspect existing artifacts and the current source queue. Then run a fresh current SVG/scene-manifest/words/APKG identity, target-sense, POS, hash and overlap audit against v41. Only after preflight passes, select up to 12 high-utility words, freeze prompts, generate and review images, build v42, and run an independent reproducible gate. Do not regenerate Batch43 or repeat the closed v41 checks.

## Frozen boundaries

- Do not modify active consensus ledger/index or production mapping.
- Do not modify original SVGs, APKG, or native Anki collection.
- Do not enable staged alternatives by default.
- Do not overwrite v40/v41 archives or frozen evidence.
- Keep rejected image attempts and provenance.
- No public GitHub upload of .local/ redbook-derived source, candidate or audit data.
