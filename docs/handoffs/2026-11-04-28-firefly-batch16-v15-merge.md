# Visual Vocab · batch 16 review and v15 merge handoff

- Date: 2026-11-04
- Project: C:\Users\南金林\Desktop\Visual Vocab
- Device: LAPTOP-SD9M89R4
- Branch: visual-vocab
- Scope: targeted semantic review of ten priority words; not a corpus-wide audit.

## 1. Trusted starting state

Read the v14 build report, current manual visual review ledger, batch 16 exact-SVG selection, and original-vs-Firefly comparison. v14 contained 53 verified alternatives. Its archive hash was verified before merging. Existing work was preserved.

## 2. Batch 16 decisions

Ten exact original SVGs were rendered in Edge and compared with target senses and scene cues.

| Word | Decision | Finding |
|---|---|---|
| quest | retain_original | Climber moving toward a distant target on a mountain communicates exploration and pursuit. |
| scheme | alternate_recommended | Original document/frame/gear composition is generic and overlaps with management. Alternate shows a planner organizing connected steps into a coherent plan or system. |
| science | retain_original | Microscope, beaker and textbook form a clear natural-science research scene. |
| per | alternate_recommended | Original coins/calendar/scale suggests finance or a daily rate but does not clearly express each unit. Alternate repeats apple-and-token pairings in separate compartments. |
| rank | retain_original | Podium and medal communicate rank, status or level. |
| meaning | alternate_recommended | Original book and thinker are generic reading/study. Alternate shows a pictogram being understood and acted upon, making the meaning conveyed by a sign explicit. |
| meantime | retain_original | Calendar, clock and hourglass communicate the interval during which something else happens. |
| meanwhile | retain_original | Two activities proceeding along parallel lines communicate simultaneous events and distinguish meanwhile from meantime. |
| opinion | retain_original | A person thinking, speaking and raising a hand communicates a personal view or opinion. |
| opportunity | retain_original | An open door, star and person moving toward it communicate a chance or opportunity. |

Three Firefly alternates were generated, downloaded, decoded, and visually inspected against exact original SVGs. The first per candidate was rejected because it did not clearly express the per-unit relation. A revised separate-compartment design was selected. The first meaning prompt was rejected by the image provider; a simpler umbrella-pictogram scene succeeded.

## 3. Cumulative v15 package

- ZIP: .local\image-audit\generated\20261104\priority-replacements-v15-merge-20261104\priority-replacements-v15-merge.zip
- Manifest: .local\image-audit\generated\20261104\priority-replacements-v15-merge-20261104\package\manifest.json
- Build report: .local\image-audit\generated\20261104\priority-replacements-v15-merge-20261104\PACK_BUILD_REPORT.json
- Side-by-side preview: .local\image-audit\generated\20261104\priority-replacements-v15-merge-20261104\comparison-preview-v15.html
- Firefly generation log: .local\image-audit\generated\20261104\priority-replacements-v15-merge-20261104\firefly-generation-log.json
- Batch decisions: .local\image-audit\generated\20261104\priority-replacements-v15-merge-20261104\batch-review-v16.md
- Merge notes: .local\image-audit\generated\20261104\priority-replacements-v15-merge-20261104\MERGE_NOTES.md

Verified cumulative merge:
- v14 base: 53 images.
- New v15 images: 3.
- Total: 56 unique alternatives.
- ZIP size: 7,172,423 bytes.
- ZIP SHA-256: 1769f06be42da0d91fa98fe57b025e6b4eac226cfe0ad0b084dc734da4c7da6b
- Mean PSNR of the three new WebP conversions: 40.06 dB.
- Every packaged image was decoded and checked against manifest hash and byte count.

## 4. Manual visual review ledger

- JSON: .local\image-audit\full-audit-20261104\manual_visual_review_20261104.json
- Markdown: .local\image-audit\full-audit-20261104\manual_visual_review_20261104.md
- Pre-batch-16 backup: .local\image-audit\full-audit-20261104\manual_visual_review_20261104_pre-batch16.json

Current total: 156 exact original SVGs visually reviewed out of 6,529.

| Decision | Count |
|---|---:|
| alternate_recommended | 56 |
| retain_original | 97 |
| content_review_required | 3 |
| Total | 156 |

The three content issues remain handicap, assault, and manner. manner is held for singular/plural gloss reconciliation; no source word data was modified.

## 5. Integrity and safety boundaries

- enabledByDefault=false.
- activeIndexModified=false.
- originalSvgModified=false.
- All 156 reviewed original SVG hashes were rechecked.
- Original SVGs remain fallbacks; alternatives are staged only.
- No active asset mapping, app UI, source word data, or deployment was modified.
- No Git stage, commit, or push was performed.
- Existing dirty worktree changes were preserved.
- v15 is a local audit/replacement candidate package, not a release or deployment.

## 6. Next actions

1. Continue with the next ten unreviewed priority-queue words, starting at book order 421.
2. Render exact originals and read target senses before deciding.
3. Generate alternates only for genuine semantic ambiguity or collision.
4. Keep all new assets disabled. Activation requires explicit user approval and a separate reversible index-integration plan.
5. Do not claim the entire 6,529-image corpus has been manually reviewed.
