# Visual Vocab · batch 17 review and v16 merge handoff

- Date: 2026-11-04
- Project: C:\Users\南金林\Desktop\Visual Vocab
- Device: LAPTOP-SD9M89R4
- Branch: visual-vocab
- Scope: targeted semantic review of ten priority words; not a corpus-wide audit.

## 1. Trusted starting state

Read the v15 build report, current manual visual review ledger, batch 17 exact-SVG selection, and batch 17 preview before making changes. v15 contained 56 verified alternatives. Its archive hash was verified before merging. Existing tracked and untracked work was preserved.

## 2. Batch 17 decisions

Rendered ten exact original SVGs in Edge and checked the word senses against the scene cues.

| Word | Decision | Finding |
|---|---|---|
| thrift | retain_original | Coins saved in a jar and a check cue directly communicate thrift and frugality. |
| thrill | retain_original | Runner, lightning and trophy communicate excitement and a thrilling experience. |
| through | retain_original | A person moving through an entrance to the far side communicates passage through. |
| worship | alternate_recommended | Original heart/star/person suggests admiration or affection but not religious worship. New image shows a person kneeling in prayer before a sacred altar. |
| towards | retain_original | A person moving toward an arrow and target communicates direction toward a goal. |
| temptation | retain_original | A person hesitating before a desirable drink with a heart cue communicates temptation. |
| tradition | alternate_recommended | Original person/flower/calendar only indirectly suggests a recurring ceremony. New image shows grandparents teaching a familiar craft to a child, making intergenerational custom explicit. |
| understanding | retain_original | Handshake and heart cue communicate mutual understanding, empathy and agreement in the supplied sense set. |
| unemployment | retain_original | A job seeker at an empty desk with application papers communicates unemployment. |
| unlike | retain_original | Contrasting heart and gear shapes separated by an arrow communicate unlike or not similar. The cue is abstract but semantically aligned. |

Two Firefly alternates were generated, downloaded, visually inspected, and compared side-by-side with the exact original SVGs.

## 3. Cumulative v16 package

- ZIP: .local\image-audit\generated\20261104\priority-replacements-v16-merge-20261104\priority-replacements-v16-merge.zip
- Manifest: .local\image-audit\generated\20261104\priority-replacements-v16-merge-20261104\package\manifest.json
- Build report: .local\image-audit\generated\20261104\priority-replacements-v16-merge-20261104\PACK_BUILD_REPORT.json
- Side-by-side preview: .local\image-audit\generated\20261104\priority-replacements-v16-merge-20261104\comparison-preview-v16.html
- Firefly generation log: .local\image-audit\generated\20261104\priority-replacements-v16-merge-20261104\firefly-generation-log.json
- Batch decisions: .local\image-audit\generated\20261104\priority-replacements-v16-merge-20261104\batch-review-v17.md
- Merge notes: .local\image-audit\generated\20261104\priority-replacements-v16-merge-20261104\MERGE_NOTES.md

v16 is a verified cumulative merge:
- v15 base: 56 images.
- New v16 images: 2.
- Total: 58 unique alternatives.
- ZIP size: 7,436,279 bytes.
- ZIP SHA-256: 33a64cf66b7f8e28eb4664b74225c5e8fe0f299b54435b75703d36152688b4e9
- Mean PSNR of the two new WebP conversions: 40.20 dB.
- Every packaged image was decoded and checked against its manifest hash and byte count.

## 4. Manual visual review ledger

- JSON: .local\image-audit\full-audit-20261104\manual_visual_review_20261104.json
- Markdown: .local\image-audit\full-audit-20261104\manual_visual_review_20261104.md
- Pre-batch-17 backup: .local\image-audit\full-audit-20261104\manual_visual_review_20261104_pre-batch17.json

Current total: 166 exact original SVGs visually reviewed out of 6,529.

| Decision | Count |
|---|---:|
| alternate_recommended | 58 |
| retain_original | 105 |
| content_review_required | 3 |
| Total | 166 |

The three content issues remain handicap, assault and manner. Manner is held for singular/plural gloss reconciliation. No source word data was changed.

## 5. Integrity and safety boundaries

- enabledByDefault=false.
- activeIndexModified=false.
- originalSvgModified=false.
- All 166 reviewed original SVG hashes were rechecked.
- Original SVGs remain fallbacks; alternatives are staged only.
- No active asset mapping, app UI, source word data, or deployment was modified.
- No Git stage, commit, or push was performed.
- Existing dirty worktree changes from parallel work were preserved.
- v16 is a local audit/replacement candidate package, not a release or deployment.

## 6. Next actions

1. Continue with the next small batch of unreviewed priority-queue words, first rendering exact originals and reading target senses.
2. Give extra attention to the variance/variation/variety semantic family and the employment/grown-up collision.
3. Only generate alternatives where the original is genuinely ambiguous, misleading, or semantically colliding.
4. Keep all new assets disabled. Activation requires explicit user approval and a separate reversible index-integration plan.
5. Do not claim the entire 6,529-image corpus has been manually reviewed.
