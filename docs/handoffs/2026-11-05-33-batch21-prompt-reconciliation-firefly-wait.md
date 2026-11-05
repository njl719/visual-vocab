# Handoff 33 · Batch 21 prompt reconciliation, fallback rejection and Firefly quota wait

Date: 2026-11-05  
Project: Visual Vocab  
Local root: C:\Users\南金林\Desktop\Visual Vocab  
Device: LAPTOP-SD9M89R4  
Remote Desktop account: 3472118136@qq.com  
Branch: visual-vocab  
Previous handoff: docs/handoffs/2026-11-05-32-batch21-source-audit-generation-blocked.md

## 1. Current state

Batch 21 remains incomplete. The source/APKG gate is complete for force, literally and simply, but no new image candidate has passed generation or review:
- accepted Batch 21 images: 0/3.
- pending: force, literally, simply.
- latest valid candidate package: cumulative v19, 72 images, disabled by default.
- cumulative v20 has not been built.
- no candidate has been activated.

Adobe Firefly previously returned a rate-limit response saying the quota resets at midnight GMT. That corresponds to 08:00 Singapore time on 2026-11-06. The quota has not been rechecked in this turn.

## 2. Important semantic correction: simply

The original Batch 21 v1 prompt for simply showed a wall switch turning on a lamp. That emphasized "in a simple way", but it was not the strongest match for the selected Redbook target sense:
- target sense: （强调简单）仅仅，只，不过.
- Redbook examples include "it takes more than simply having a good idea", "you will simply be welcomed in", and "rather than simply managing it".

The v3 prompt retains the directly supported example "more than simply having a good idea": one light-bulb idea alone, alongside an unfinished prototype and blueprint that show additional practical work is required. It is deliberately distinct from merely's current road/arrow/walking-person cue.

The switch-to-lamp v1 prompt is superseded and must not be used.

## 3. Current-source review text reconciled

The source hashes and scene-manifest hashes were verified before generation. However, the older review-decision JSON contained descriptions of stale SVG states:
- force: older review text described a gear/lightning scene; the current source is mountain/checkmark/crowd.
- literally: older review text described a book/eye scene; the current source is lever/cup/talking person.
- simply: older review text claimed a presenter/board/target duplicate of merely; the current source is megaphone/newspaper/star.

The new batch21-source-revalidation.json now:
- preserves each stale original text in previousReviewFinding;
- sets reviewFinding to the currentSourceVisualFinding;
- marks reviewFindingSuperseded=true with an explicit reason.

The previous simply/merely duplicate claim is withdrawn. The current simply source (megaphone/newspaper/star) is not an exact visual duplicate of current merely (walking person/road/arrow/book).

## 4. Current Batch 21 source evidence

All three source SVG hashes still match the current scene manifests:
- force: rb27-force-687; APKG note 1962027000687; target sense 武力；暴力; SHA-256 6e7e04a194172009694dd0dff6837bdc33689f11fadc0ee1a5931dfc137d9606.
- literally: rb27-literally-710; APKG note 1962027000710; target sense 按字面；字面上; SHA-256 6c18a6ad9dbf16a51328345c6f14e0c165a7fd195baee9a3aa5ef0f1d1b80a26.
- simply: rb27-simply-732; APKG note 1962027000732; target sense （强调简单）仅仅，只，不过; SHA-256 0b06eb3d28f7bc4e809e21cc5f25319ba6bfd621ec1783f0f0259dc362463231.

Original APKG SHA-256: fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58.  
Native collection SHA-256: 57a5b2f50655027cfd989b59a81af03c7a7f068cc5dc95b34ce0a805bb48efbc.

The APKG and native collection hashes were rechecked with streaming SHA-256. A first verification one-liner used read_bytes() on the 287 MB APKG and raised MemoryError; no source was changed. The streaming verifier passed.

## 5. Updated generation design

Use batch21-image-prompts-v3.json and batch21-image-plan-v3.md. v2 is preserved for audit but superseded because its style wording did not match Batch 20's approved material, contour and warm accent language closely enough.

Style has been reconciled against the Batch 20 nine-approved contact sheet and exact Firefly prompt language:
- premium 2.5D editorial storybook illustration;
- sculpted matte clay and layered paper-cut forms, tactile surfaces and deep navy contours;
- warm ivory setting with restrained sage, teal, powder blue, coral and amber accents;
- soft warm studio lighting, balanced 4:3 landscape composition and strong thumbnail readability;
- no text, labels, UI elements, dashboards or poster layouts.

Exact Firefly settings are stored in v3: PNG, one image per request, en-US, `size=1728x1344`, quality reasoner. Do not pass `aspectRatio`, `resolutionLevel` or `referenceImage` together with the exact size.

Planned scenes:
- force: exactly two adults in a neutral indoor setting; one non-graphically shoves the other backward. No injury, blood, bruises, weapons, uniforms, military setting or crowd.
- literally: diptych contrasting a real ice block being broken with two people beginning a conversation as a symbolic social-ice barrier melts. No words or speech bubbles.
- simply: one idea bulb alone is not enough; an unfinished prototype and blueprint show the additional work needed. Avoid the road/arrow/walking motifs used by merely.

## 6. Rejected native ImageGen outputs

Two additional ChatGPT ImageGen attempts were made in this turn. Both were project-summary dashboards/infographics rather than standalone word illustrations. They contained fabricated completion/approval badges, fake quality metrics and false v20 progress. They were rejected and were not imported into the project.

Evidence:
- batch21-imagegen-rejected-attempts-v1.json
- file IDs, filenames, dimensions, sizes and SHA-256 hashes are recorded there.

Across the prior and current attempts:
- native ImageGen outputs attempted: 5.
- accepted word illustrations: 0.
- imported into the project: 0.

Do not use any of those dashboard outputs as vocabulary images. Do not copy their fabricated metrics into project documentation.

## 7. Generation status

Machine-readable status:
.local/image-audit/generated/20261105/batch21-generation-status-v1.json

Current status: source_revalidation_complete_generation_waiting_for_firefly_quota.
- Active prompt version: v3, matched to Batch 20's approved 2.5D matte-clay + layered-paper-cut style; v2 remains preserved but is superseded.
- Firefly generation settings: PNG, n=1, en-US, exact size 1728×1344, quality reasoner; do not combine exact size with aspectRatio/resolutionLevel/referenceImage.
- Adobe Firefly: rate-limited; wait for quota reset.
- Native ImageGen: five wrong-deliverable dashboard outputs rejected; zero accepted.
- candidate images: 0/3.
- WebP conversion: not started.
- v19 package: unchanged at 72 images.

## 8. Scripts and verification

New reconciliation/prompt preparation script:
.local/image-audit/generated/20261105/reconcile_batch21_and_prepare_v2.py

Current generation prompt and plan:
- `.local/image-audit/generated/20261105/batch21-image-prompts-v3.json`
- `.local/image-audit/generated/20261105/batch21-image-plan-v3.md`
- `.local/image-audit/generated/20261105/update_batch21_prompt_v3_status.py`

Regression test:
.local/image-audit/generated/20261105/test_batch21_status_update.py

Integrity verifier:
.local/image-audit/generated/20261105/verify_batch21_integrity.py

Additional APKG evidence and handoff verification:
- `.local/image-audit/generated/20261105/extract_batch21_apkg_examples.py`
- `.local/image-audit/generated/20261105/batch21-apkg-note-fields-v1.json`
- `.local/image-audit/generated/20261105/batch21-apkg-example-review-v1.md`
- `.local/image-audit/generated/20261105/update_batch21_source_gate_metadata.py`
- `.local/image-audit/generated/20261105/verify_batch21_handoff_workspace.py`

Verification performed:
- The status updater initially raised KeyError because the persisted schema nests nativeImageGenerator under generation. The root cause was confirmed from the JSON keys.
- A regression test was written and observed failing (RED), then the updater was corrected to use generation.nativeImageGenerator and preserve previousReviewFinding idempotently.
- The test now passes.
- The reconciliation script was run twice; it preserves the first superseded finding and updates status to five rejected outputs, zero accepted.
- The read-only APKG extractor was corrected for Windows GBK stdout, output path and JSON newline handling; the UTF-8 JSON extraction now parses and contains exactly 3 note records.
- The workspace verifier's empty-folder check was corrected to inspect directory contents rather than the truthiness of generator objects.
- Final verification passes: handoff/START_HERE/status/workspace consistency, status regression test, all 3 current SVG-to-scene-manifest hashes, original APKG hash and native collection hash.
- Candidate workspace folders are empty; accepted candidate count remains 0/3.

## 9. Integrity and Git boundary

- Original SVGs unchanged.
- Original APKG and native collection unchanged.
- Source word data unchanged.
- Active consensus index and learning UI unchanged.
- Cumulative v19 package unchanged and disabled by default.
- No candidate image imported or activated.
- No Git staging, commit, push or deployment.
- Existing worktree changes were preserved; do not reset or clean.

## 10. Next action

After the Firefly quota reset (expected 08:00 Singapore time on 2026-11-06):
1. Re-read batch21-generation-status-v1.json and batch21-image-prompts-v3.json.
2. Generate one standalone image at a time using Adobe Firefly quality mode, exact size 1728×1344, in order: force, literally, simply.
3. Preview each full-resolution output. Reject any dashboard/infographic layout, text artifacts, semantic ambiguity, style drift, or unsafe force imagery.
4. Download original PNGs into a dedicated Batch 21 candidate folder. Verify file decode, dimensions, SHA-256 and provenance.
5. Convert only approved PNGs to WebP. Verify WebP decode, dimensions, size and visual fidelity.
6. Check each candidate against the 135 active consensus images and the 72-image v19 package.
7. Append the three completed records to the master manual-review ledger and build cumulative v20 only after all three pass.
8. Run ZIP CRC, manifest, image decode, hash, duplicate and byte-count checks. Write Handoff 34.
9. Keep all alternatives disabled until the user explicitly approves activation.

Do not claim Batch 21 complete until all three standalone illustrations have passed visual QA and have been packaged locally.

## 11. Additional read-only APKG example audit

The native Anki collection was queried read-only for the three exact note IDs. Extracted fields are preserved in `.local/image-audit/generated/20261105/batch21-apkg-note-fields-v1.json`; the semantic/frequency interpretation is documented in `.local/image-audit/generated/20261105/batch21-apkg-example-review-v1.md`.

Important evidence distinction:
- `force` target sense “武力；暴力” exists in the dictionary entry but has **0** counted APKG exam hits. Other noun senses such as “力；力量” and “强大效力；巨大影响” have hits. Keep the selected dictionary-sense illustration, but do not claim this sense is common in the exam corpus.
- `literally` target sense “按字面；字面上” has **1** hit. The 2025 example explicitly contrasts “literally or figuratively”.
- `simply` target sense “仅仅，只，不过” has **32** hits. The 2025 example “it takes more than simply having a good idea” directly supports the v3 idea-versus-execution illustration.

The APKG extraction first hit a Windows GBK stdout encoding error on IPA characters, then a wrong output-path calculation. Both were corrected in the read-only extractor; the final UTF-8 extraction completed for all 3 note IDs. No APKG or collection data was modified.

A dedicated empty candidate workspace was also created at `.local/image-audit/generated/20261105/batch21-candidates/` with `source-png/`, `assets/`, `previews/` and `rejected/` subfolders. Its README fixes the one-image-per-word generation contract, 1728×1344 output, QA gates, hash comparisons and no-activation boundary. No image files have been added yet.
