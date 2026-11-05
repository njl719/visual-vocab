# Handoff 34 · Batch 22 source preflight while Batch 21 awaits Firefly quota

Date: 2026-11-05
Project: Visual Vocab
Local root: C:\Users\南金林\Desktop\Visual Vocab
Device: LAPTOP-SD9M89R4
Remote Desktop account: 3472118136@qq.com
Branch: visual-vocab
Previous handoff: docs/handoffs/2026-11-05-33-batch21-prompt-reconciliation-firefly-wait.md

## 1. Trusted state at handoff

- Batch 21 remains the active generation batch and is incomplete.
- Batch 21 source/APKG gate is complete for force, literally and simply.
- Batch 21 generated/accepted candidates: 0/3.
- Latest valid candidate package remains cumulative v19, 72 images, disabled by default.
- v20 has not been built; no candidate has been activated.
- Adobe Firefly previously reported quota reset at midnight GMT, corresponding to 2026-11-06 08:00 Singapore time. This turn did not retry generation before that reset.
- Batch 22 was preflighted in parallel only. Its generation is explicitly blocked until Batch 21 is complete and reviewed.

## 2. Batch 22 source and APKG audit

The historical queue identifies four Batch 22 words:
- vice — note 1962027000759
- form — note 1962027000771
- evil — note 1962027001414
- spite — note 1962027003283

The APKG was queried read-only. Four exact note IDs and metadata were extracted. The current SVG files were SHA-256 hashed and compared with both the historical queue and current scene manifests.

Current source/scene-manifest hashes match for all four words. The old queue hash is stale for vice, form and evil; spite still matches. Do not generate from the stale queue hashes. The current hashes are recorded in batch22-preflight-status-v1.json.

### Sense-level frequency distinctions

- vice: 5 total APKG occurrences. The selected dictionary sense “（与性或毒品有关的）罪行” has 0. A separate moral-vice noun sense has 1; four other occurrences are the prefix in vice-president. The selected dictionary sense was not silently changed.
- form: 66 total occurrences; the selected “类型；种类” sense has 29. This is the strongest exam-aligned target in Batch 22.
- evil: 3 total occurrences. The selected first adjective sense “恶毒的；邪恶的” has 0. The three occurrences are distributed across adjacent senses: “evil influences”, “flowers of evil” and “evils of human nature”.
- spite: 2 total occurrences. The selected standalone noun “恶意；怨恨” has 0. Both APKG occurrences are the fixed phrase “in spite of”: one in 2006 reading text and one in a 2025 incorrect option A. The image target remains the noun sense; phrase frequency is recorded separately.

The detailed examples, definitions and queue prompts are in batch22-apkg-source-summary-v1.md and batch22-source-preflight-v1.md.

## 3. Batch 22 proposed prompt package

Prepared but NOT activated:
- .local/image-audit/generated/20261105/batch22-image-prompts-proposed-v1.json
- .local/image-audit/generated/20261105/batch22-image-plan-proposed-v1.md

The prompts use the same Batch 20/21 style lock: premium 2.5D editorial storybook, sculpted matte clay + layered paper-cut forms, tactile surfaces, deep navy contours, warm ivory, sage/teal/powder-blue/coral/amber accents and soft warm studio lighting.

Proposed scenes:
- vice: non-glamorized refusal of a suspicious sealed packet; no explicit sexual content or consumption.
- form: one coherent tabletop scene with three visibly distinct object types; no dashboard/infographic layout.
- evil: a deliberate wicked act in a community garden; symbolic and non-graphic.
- spite: deliberate destruction of another person's miniature model to show malicious intent.

All prompts are within Firefly limits. Settings are PNG, one image per request, en-US, exact size 1728×1344, quality reasoner. No image was generated for Batch 22.

## 4. New evidence and scripts

- .local/image-audit/generated/20261105/preflight_batch22_sources.py
- .local/image-audit/generated/20261105/batch22-apkg-source-extract-v1.json
- .local/image-audit/generated/20261105/summarize_batch22_apkg.py
- .local/image-audit/generated/20261105/batch22-apkg-source-summary-v1.md
- .local/image-audit/generated/20261105/verify_batch22_source_integrity.py
- .local/image-audit/generated/20261105/batch22-source-integrity-v1.json
- .local/image-audit/generated/20261105/extract_batch22_scene_cues.py
- .local/image-audit/generated/20261105/batch22-source-scene-cues-v1.md
- .local/image-audit/generated/20261105/build_batch22_preflight_report.py
- .local/image-audit/generated/20261105/batch22-preflight-status-v1.json
- .local/image-audit/generated/20261105/batch22-source-preflight-v1.md
- .local/image-audit/generated/20261105/batch22-image-prompts-proposed-v1.json
- .local/image-audit/generated/20261105/batch22-image-plan-proposed-v1.md
- .local/image-audit/generated/20261105/update_batch22_proposal_status.py
- .local/image-audit/generated/20261105/verify_batch22_preflight.py

The APKG extraction initially hit Windows GBK stdout encoding on IPA/Chinese output; the JSON was written before stdout failed. A compact UTF-8 summary writer was then used successfully. No APKG or native collection data was modified.

## 5. Final verification

All checks passed:
- Batch 22 preflight test: APKG note IDs, target-sense frequencies, current SVG/scene hashes, stale queue hashes, prompt lengths, style and exact Firefly settings.
- Batch 21 status regression test and Handoff 33/34 + START_HERE consistency test.
- Batch 21 source SVG/scene-manifest hashes, original APKG SHA-256 and native collection SHA-256 unchanged.
- Batch 22 current source SVG hashes match all four scene-manifest hashes; only the three historical queue hashes are stale.
- Batch 21 candidate workspace remains empty; candidate count 0/3; Batch 22 candidate count 0/4.



## 6. Integrity boundaries

- Original SVGs unchanged.
- APKG and native collection queried read-only.
- Active image mapping and learning UI unchanged.
- Cumulative v19 package unchanged.
- No candidate image generated, imported or activated.
- Historical global queue not overwritten.
- No Git staging, commit, push, reset, clean or deployment.
- Existing uncommitted worktree changes preserved.

## 7. Next actions

1. Keep Batch 21 first. After the expected Firefly quota reset (2026-11-06 08:00 Singapore time), re-read the latest Batch 21 status and v3 prompt file.
2. Generate force, literally and simply one at a time with Adobe Firefly exact size 1728×1344 and quality reasoner. Inspect each full-resolution PNG before accepting.
3. Preserve original PNGs and hashes; convert only approved outputs to WebP; check against 135 active consensus images and 72 v19 candidates.
4. Build cumulative v20 only after all three Batch 21 candidates pass. Write the next handoff.
5. Only then activate Batch 22. Before generation, re-read batch22-preflight-status-v1.json and batch22-image-prompts-proposed-v1.json; use the actual current SVG hashes, not stale historical queue hashes.
6. Keep all candidates disabled until explicit user approval.

Do not claim Batch 21 complete or Batch 22 generated until the corresponding files and QA evidence exist.
