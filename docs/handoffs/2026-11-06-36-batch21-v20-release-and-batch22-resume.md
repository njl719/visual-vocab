# Handoff 36 · Batch 21 complete, v20 verified, Batch 22 resume

Date: 2026-11-06
Project: Visual Vocab
Local root: C:\Users\南金林\Desktop\Visual Vocab
Device: LAPTOP-SD9M89R4
Remote Desktop account: 3472118136@qq.com
Branch: visual-vocab
Previous handoff: docs/handoffs/2026-11-05-35-batch21-image-qa-gate.md

## 1. Trusted current state

Batch 21 is complete:
- Words: force, literally, simply.
- Firefly prompt version: frozen v3.
- Original PNGs: 3/3 generated, 1728×1344, decoded and hash-recorded.
- Manual visual/semantic review: 3/3 approved in the separate Batch 21 review file.
- Technical audit: 3/3 PASS.
- Near-duplicate screening: zero flags against 135 active consensus images and all 72 v19 cumulative candidates.
- WebP conversion: 3/3 verified.
- Cumulative v20 package: 75 unique images, ZIP CRC/hash/dimensions verified, disabled by default, not activated.

Important ledger distinction:
- The master manual-review ledger remains 198/6,529 and was not modified.
- Batch 21's three independent manual reviews are preserved separately.
- Combined count across the two evidence locations is 201 reviewed images. Do not describe the master ledger itself as 201.

## 2. Firefly generation and manual review

Generation log:
- batch21-candidates/batch21-firefly-generation-log-v1.json

Successful outputs:
- force: Adobe output URL urn suffix d03b0658-12a7-4d88-86b8-e8e23374e33b; PNG SHA-256 9d1a8dab336418a46757be4ba67778833ec3c157e05872eab666226202ef6d4b. The captured tool result did not preserve request/session IDs; they remain null rather than guessed.
- literally: successful third attempt, requestId ca20918d-40d0-44b6-9986-e11cb4e6d0d8; PNG SHA-256 cb1beafc98a58ea0d4e2c4b97ed16225ca792f204d88c360e8e4c86ef63eb013.
- simply: requestId 1cbf49d7-de83-427f-a226-886ff5e6dd93; PNG SHA-256 cb2b91c36c945f67efd10741d77d1a81e6204f6db1b1eb24c4ace6f886a0f25b.

Two literally attempts were rejected and preserved:
- rejected/batch21-literally-rejected-01.png, SHA-256 6886ef04bf09237399051db602d55719a7911f211471bedeae4449daf9557089. It introduced an extra horizontal panel, an irrelevant lower table and too many people.
- rejected/batch21-literally-rejected-02.png, SHA-256 fc80c636fbd9f5359df7b032f76543650329cc8b9137704f9a4f4d7e561b825b. It still introduced a third adult in the figurative panel.
- Both were excluded from candidate PNGs, WebP conversion and v20.

Manual visual decisions:
- force: two fully clothed adults, a clear two-handed push and backward step. Physical force is legible without injury or weapons.
- literally: clean two-panel contrast between striking a real ice block and two people breaking the ice socially while a frosty barrier melts. Exactly two adults in the figurative panel.
- simply: one person with an idea bulb, an unfinished prototype, blueprint and tool. The image makes the idea-only-is-not-enough cue visible.
- Style remains within the Batch 20 warm ivory, sculpted 2.5D matte-clay/editorial family with navy contours. No text, logos or watermarks.

Review file:
- batch21-candidates/manual-visual-review-v1.json

## 3. Technical audit and conversion

Technical audit:
- batch21-candidates/previews/batch21-technical-audit-v1.json
- batch21-candidates/previews/batch21-technical-audit-v1.md
- batch21-candidates/previews/batch21-technical-contact-sheet-v1.png

Results:
- all 3 PNGs decode and match 1728×1344;
- all 3 have zero dHash near-duplicate flags against 135 active and 72 v19 images;
- dHash flags are screening signals only, not automatic rejection.

Conversion manifest:
- batch21-candidates/batch21-conversion-manifest-v1.json
- force PNG→WebP PSNR: 42.506 dB
- literally PNG→WebP PSNR: 42.358 dB
- simply PNG→WebP PSNR: 40.794 dB
- mean: 41.886 dB
- 2 earlier WebP assets were reused and re-verified; 1 was newly converted.

A real converter bug was found during the 2→3 incremental conversion: the first converter refused to overwrite an existing WebP, but also failed to reuse it, so it could not resume after partial success. The converter was corrected to:
- reuse only when the prior manifest, PNG hash and WebP hash all match;
- re-verify dimensions and format;
- refuse unmanifested or mismatched existing assets;
- preserve prior manifest entries and never overwrite a valid WebP.

The corrected conversion completed 3/3 with no overwrite.

## 4. Cumulative v20 package

Build script:
- .local/image-audit/generated/20261105/build_priority_pack_v20_merge.py

Output:
- .local/image-audit/generated/20261105/priority-replacements-v20-merge-20261106/package/
- .local/image-audit/generated/20261105/priority-replacements-v20-merge-20261106/priority-replacements-v20-merge.zip
- .local/image-audit/generated/20261105/priority-replacements-v20-merge-20261106/PACK_BUILD_REPORT.json
- .local/image-audit/generated/20261105/priority-replacements-v20-merge-20261106/batch21-three-approved-contact-sheet.png
- Independent release verifier: .local/image-audit/generated/20261105/verify_batch21_v20_release.py

Build report:
- status: verified_staged_not_activated
- 72 verified v19 base + 3 Batch 21 candidates = 75 unique images
- archive bytes: 9,617,803
- archive SHA-256: f9a8c0552e95f8417cc62ba6f27f5ea208794eb67da68c02b8887392b8be7352
- mean Batch 21 PNG→WebP PSNR: 41.886 dB
- 135 active images and 72 v19 candidates compared
- enabledByDefault=false; activeIndexModified=false; originalSvgModified=false

The builder loads the scene manifest from each word's actual source batch. This matters because force is in b007-0601-0700, while literally and simply are in b008-0701-0800.

The report distinguishes the unchanged master review ledger (198) from the three separate Batch 21 reviews (combined total 201). The master ledger was not edited.

## 5. Current status and documentation

- batch21-generation-status-v2.json is the authoritative post-generation status.
- batch21-generation-status-v1.json is retained as the historical pre-quota snapshot and must not be read as the current count.
- batch21-candidates/README.md documents the completed state, rejected attempts, idempotent converter and v20 package.
- START_HERE.md now points to Handoff 36, status v2, generation log and v20 package.
- v19 archive/package was used as a verified base and not modified.

## 6. Integrity and authorization boundary

No changes were made to:
- original SVGs;
- original Redbook APKG;
- native collection;
- active consensus ledger/mappings;
- learning UI or application source;
- v19 package.

No v20 activation, deployment, Git stage/commit/push/reset/clean was performed. All candidates remain disabled by default. Explicit user approval is required before activation.

Regression/integrity checks passed:
- verify_batch21_qa_gate.py
- verify_batch21_v20_release.py
- verify_batch21_handoff_workspace.py
- verify_batch21_integrity.py (all three source SVG hashes, APKG and native collection unchanged)
- test_batch21_status_update.py

The APKG SHA-256 remains:
fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58

## 7. Next work: Batch 22

Batch 22 words: vice, form, evil, spite.

The prior source preflight found that historical queue hashes for vice, form and evil are stale, while spite's queue hash matched at that time. The source SVGs and scene manifests matched during the earlier preflight, but that is not a substitute for a fresh current check.

Next actions:
1. Re-read Batch 22 proposal, APKG note evidence, source integrity and all four prompt texts.
2. Re-run read-only source/APKG/scene-manifest revalidation from current files. Refresh hashes for vice/form/evil/spite and confirm target senses.
3. Only after the current hashes and prompts reconcile, promote the proposed Batch 22 prompt file to an active generation status.
4. Generate one word at a time through Adobe Firefly, inspect every output, preserve rejects, run technical screening and manual review.
5. Keep v20 disabled until the user explicitly authorizes activation.

Do not assume Batch 22 is active merely because Batch 21 is complete. Do not reuse stale queue hashes or overwrite any source files.
