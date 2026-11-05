# Visual Vocab · batch 14 collision audit and v13 merge handoff

- Date: 2026-11-04
- Project: C:\Users\南金林\Desktop\Visual Vocab
- Device: LAPTOP-SD9M89R4
- Branch: visual-vocab
- Scope: targeted semantic collision review; not a corpus-wide image audit.

## 1. Trusted starting state

Read the current v12 build report, current manual visual review ledger, batch 14 exact-SVG selection, and prior handoff 25 before continuing. The v12 cumulative package contained 43 alternatives. Its archive hash was verified before merging. Existing tracked and untracked work in the repository was preserved.

## 2. Batch 14 audit

Rendered 13 exact original SVGs in Edge:
- 10 new words added to the manual review ledger.
- 3 previously reviewed words reused only as comparison controls: seemingly (alternate recommended), way (retain original), and underlying (retain original).

### New review decisions

| Word | Decision | Finding |
|---|---|---|
| harm | alternate_recommended | Original warning/cross/heart scene signals danger but not damage itself. New splinted broken branch makes harm visible. |
| anguish | retain_original | Person clutching the chest with a clinical warning cue communicates severe pain and distress. |
| ignorance | alternate_recommended | New puzzled student unable to assemble a puzzle makes lack of knowledge concrete. |
| philosopher | retain_original | Thinker reading and considering a question is already semantically aligned. |
| partly | alternate_recommended | Half-painted wall makes partial completion more direct than a cloud covering a picture. |
| means | alternate_recommended | Ladder used to reach fruit shows a practical means and separates it from way. |
| temper | alternate_recommended | Irritable expression and tense posture distinguish temper from general emotion. |
| emotion | retain_original | Heart/lightning/person cue communicates strong feeling; new temper scene now supplies a distinct irritable disposition. |
| underlie | alternate_recommended | Tree roots supporting visible growth clarify the verb and distinguish it from underlying. |
| harmony | alternate_recommended | People cooperating on a shared mosaic match social harmony better than a piano-led scene. |

Seven Firefly alternates were generated, downloaded, visually inspected, and compared side-by-side with the exact original SVGs. All original SVG hashes matched the source queue.

## 3. Cumulative v13 package

- ZIP: .local\image-audit\generated\20261104\priority-replacements-v13-merge-20261104\priority-replacements-v13-merge.zip
- Manifest: .local\image-audit\generated\20261104\priority-replacements-v13-merge-20261104\package\manifest.json
- Build report: .local\image-audit\generated\20261104\priority-replacements-v13-merge-20261104\PACK_BUILD_REPORT.json
- Side-by-side preview: .local\image-audit\generated\20261104\priority-replacements-v13-merge-20261104\comparison-preview-v13.html
- Firefly generation log: .local\image-audit\generated\20261104\priority-replacements-v13-merge-20261104\firefly-generation-log.json
- Batch decisions: .local\image-audit\generated\20261104\priority-replacements-v13-merge-20261104\batch-review-v13.md
- Merge notes: .local\image-audit\generated\20261104\priority-replacements-v13-merge-20261104\MERGE_NOTES.md

v13 is a verified cumulative merge:
- v12 base: 43 images.
- New v13 images: 7.
- Total: 50 unique alternatives.
- ZIP size: 6,266,931 bytes.
- ZIP SHA-256: 4130e88a3fe490857a13000c6e896ca3fe57e761c1f2f95a16eb31b03372144f
- Mean PSNR of the seven new WebP conversions: 40.44 dB.
- Every packaged image was decoded and checked against its manifest hash and byte count.

## 4. Manual visual review ledger

- JSON: .local\image-audit\full-audit-20261104\manual_visual_review_20261104.json
- Markdown: .local\image-audit\full-audit-20261104\manual_visual_review_20261104.md
- Pre-batch-14 backup: .local\image-audit\full-audit-20261104\manual_visual_review_20261104_pre-batch14.json

Current total: 136 exact original SVGs visually reviewed out of 6,529.

| Decision | Count |
|---|---:|
| alternate_recommended | 50 |
| retain_original | 84 |
| content_review_required | 2 |
| Total | 136 |

The two unresolved content/data issues remain handicap and assault; these require dictionary/gloss review rather than image-only fixes.

## 5. Integrity and safety boundaries

- enabledByDefault=false.
- activeIndexModified=false.
- originalSvgModified=false.
- All 136 reviewed original SVG hashes were rechecked.
- Original SVGs remain fallbacks; alternatives are staged only.
- No active asset mapping, app UI, source word data, or deployment was modified.
- No Git stage, commit, or push was performed.
- Existing dirty worktree changes from parallel work were preserved.
- The v13 output is a local audit/replacement candidate package, not a release or deployment.

## 6. Next actions

1. Continue with the next small batch of unreviewed priority-queue words, first rendering exact originals and reading target senses.
2. Only generate alternatives where the original is genuinely ambiguous, misleading, or semantically colliding.
3. Keep a precise per-word decision and append a handoff after each completed batch.
4. Keep all new assets disabled. Activation requires explicit user approval and a separate reversible index-integration plan.
5. Do not claim the entire 6,529-image corpus has been manually reviewed.
