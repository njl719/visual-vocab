# Handoff 35 · Batch 21 image QA gate

Date: 2026-11-05
Project: Visual Vocab
Local root: C:\Users\南金林\Desktop\Visual Vocab
Device: LAPTOP-SD9M89R4
Remote Desktop account: 3472118136@qq.com
Branch: visual-vocab
Previous handoff: docs/handoffs/2026-11-05-34-batch22-source-preflight-and-batch21-wait.md

## 1. Trusted state

- Batch 21 remains the active generation batch: force, literally, simply.
- Approved prompt file: batch21-image-prompts-v3.json.
- Exact Firefly settings: PNG, one image per request, en-US, 1728×1344, quality reasoner.
- Firefly previously returned rate_limit_exceeded with “Quota resets at midnight GMT.” The expected reset is 2026-11-06 08:00 Singapore time.
- At this handoff, no Batch 21 PNG has been generated or accepted; candidate count remains 0/3.
- Batch 22 source/APKG preflight and proposed prompts remain complete but inactive. Batch 22 cannot begin before Batch 21 is finished.
- v19 remains the latest cumulative candidate package: 72 unique images, disabled by default. Active consensus ledger contains 135 images.

## 2. New Batch 21 technical audit pipeline

Created:
- batch21-candidates/audit_batch21_candidate_assets.py
- batch21-candidates/previews/batch21-technical-audit-v1.json
- batch21-candidates/previews/batch21-technical-audit-v1.md
- batch21-candidates/previews/batch21-technical-contact-sheet-v1.png

The script is safe to run after each Firefly PNG is placed in source-png. It:
- verifies image decode, PNG format and exact 1728×1344 dimensions;
- records SHA-256 and HSV summary statistics;
- computes a 64-bit difference hash for screening;
- compares each candidate against all 135 active-ledger images and all 72 cumulative v19 package images;
- flags possible perceptual similarities for manual comparison only;
- produces a contact sheet and JSON/Markdown report.

Important correction during implementation: the first draft accidentally pointed at the nine new Batch 20 candidate manifest entries. It was corrected to the cumulative v19 package manifest at priority-replacements-v19-merge-20261105/package/manifest.json. The final successful run confirms 135 active images and all 72 cumulative v19 images were screened. The dHash threshold is a review flag, not an automatic duplicate verdict.

Current result:
- status: awaiting_generation
- candidate PNGs present: 0/3
- active raster references screened: 135/135
- v19 raster references screened: 72/72

## 3. Manual visual review gate

Created:
- batch21-candidates/manual-visual-review-template-v1.json
- batch21-candidates/manual-visual-review-v1.json

All three words remain pending. The review file requires every word-specific semantic check, style consistency, coherent composition, absence of text/logo/watermark and acceptable visual quality to be explicitly true before a word can be marked approved.

No item has been approved. The template is not an image acceptance record.

## 4. Conversion gate

Created:
- batch21-candidates/convert_only_visually_approved_batch21.py
- batch21-candidates/batch21-conversion-manifest-v1.json
- batch21-candidates/verify_batch21_qa_gate.py

The converter:
- reads the technical audit and manual review record;
- converts only candidates explicitly marked approved with every required check true;
- requires the exact word-specific checklist and frozen target sense;
- refuses to convert a PNG whose SHA-256 changed after the latest technical audit;
- refuses to overwrite existing WebP files;
- verifies WebP decode and 1728×1344 dimensions;
- checks exact hashes against the 135 active images and all 72 v19 package images;
- records PNG-to-WebP PSNR;
- never activates images or changes active mappings.

A dry run with all items pending completed successfully:
- status: no_approved_candidates
- converted: 0
- compared: 135 active + 72 cumulative v19
- no WebP was created.

## 5. Documentation updates

- batch21-candidates/README.md now documents the technical audit, manual review and conversion gates.
- START_HERE.md now points to Handoff 35 and all new QA scripts/reports.
- Batch 21 generation status remains unchanged; it still correctly records the Firefly quota wait and 0/3 candidates.

## 6. Verification and integrity boundaries

Successful checks:
- technical audit script ran without candidate PNGs and reported awaiting_generation;
- all 135 active ledger images and 72 v19 package images were successfully hashed for perceptual screening;
- conversion dry run correctly returned 0 conversions with all reviews pending;
- Batch 21 source SVG hashes still match their scene manifests;
- APKG and native collection hashes were verified unchanged in the prior integrity run;
- Batch 21 QA Gate verifier passed: 135 active + 72 cumulative v19 reference screening, pending manual-review hold and 0/3 conversion dry-run;
- Batch 22 preflight test passed after updating its handoff-chain assertion to Handoff 35;
- Batch 21 status regression test passed;
- Handoff 33/34/35 + START_HERE consistency test passed after updating the workspace verifier to recognize the new QA artifacts;
- candidate PNG/WebP/rejected directories remain empty; the previews directory contains only the technical placeholder contact sheet and audit reports.

No original SVG, APKG, native collection, active mapping, learning UI, v19 archive or existing worktree changes were modified. No Git stage/commit/push/reset/clean or deployment was performed.

## 7. Next actions

1. After the expected quota reset at 2026-11-06 08:00 Singapore time, re-read Batch 21 status and prompt v3 before generating.
2. Generate force, literally and simply one at a time through Adobe Firefly. Do not use the rejected native ImageGen dashboard route.
3. Save each original PNG in source-png, then run audit_batch21_candidate_assets.py. Inspect both full-resolution image and contact sheet.
4. Record the actual manual visual decision in manual-visual-review-v1.json. Do not approve a weak or ambiguous image merely to complete the batch.
5. Run convert_only_visually_approved_batch21.py only after review checks are all true.
6. After all three pass, build cumulative v20 and run archive/hash/dimension/duplicate verification. Keep all candidates disabled pending explicit user approval.
7. Only then activate Batch 22 using its current source hashes, not stale historical queue hashes.

Do not claim Batch 21 complete, v20 built or Batch 22 generated until the corresponding files and evidence exist.
