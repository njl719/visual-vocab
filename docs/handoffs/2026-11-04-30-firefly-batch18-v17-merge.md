# Visual Vocab · batch 18 review and v17 merge handoff

- Date: 2026-11-04
- Project: C:\Users\南金林\Desktop\Visual Vocab
- Device: LAPTOP-SD9M89R4
- Branch: visual-vocab
- Scope: ten priority words plus one collision-control word; not a corpus-wide audit.

## 1. Trusted starting state

Read the v16 build report, current manual visual review ledger, batch 18 exact-SVG selection and collision-control preview before making changes. v16 contained 58 verified alternatives. Its archive hash was verified before merging. Existing tracked and untracked work was preserved.

## 2. Batch 18 decisions

Rendered ten priority originals plus grown-up as a collision control. All 11 exact SVGs were hash-checked and visually reviewed.

| Word | Decision | Finding |
|---|---|---|
| variance | retain_original | Graph, scale and spread cue communicate variation in magnitude or a statistical difference. |
| variation | alternate_recommended | Original frame/ring/arrow does not clearly show a changed form. New image presents several forms of the same flower. |
| variety | retain_original | A container of different fruits and flowers communicates a range of kinds. |
| welfare | retain_original | A person receiving assistance among a group communicates well-being and social welfare. |
| comparison | retain_original | Balance scale and parallel markers communicate examining two things under the same standard. |
| difference | alternate_recommended | Original scale-and-arrow image nearly duplicates comparison. Unequal block towers depict the resulting difference rather than the act of comparing. |
| emphasis | retain_original | Spotlight isolating one focal object directly communicates emphasis and importance. |
| employment | retain_original | Office worker, briefcase and calendar directly communicate employment. Keep this scene for the work sense. |
| outside | retain_original | A person moving from a doorway into outdoor space directly communicates outside and outdoors. |
| bias | alternate_recommended | Original scale is visually level despite its cue claiming it is tilted. New image shows an observer secretly weighting one side. |
| grown-up | alternate_recommended | Its original office-worker scene duplicates employment. New image contrasts a visibly adult person with a child. |

Four Firefly alternates were generated, downloaded, visually inspected, and compared side-by-side with the exact original SVGs.

## 3. Collision resolution

The priority queue flagged employment/grown-up as a duplicate scene. Both original SVGs used the same office-worker/briefcase/calendar concept.
- employment was retained because the scene directly represents work and employment.
- grown-up was replaced with an adult/child contrast to represent maturity and adulthood.

The three-way semantic family variance/variation/variety and the comparison/difference pair were also reviewed:
- variance: quantitative spread or degree of change.
- variation: a changed form within one kind.
- variety: different kinds or types.
- comparison: the act of examining two things.
- difference: the resulting dissimilarity or gap.

## 4. Cumulative v17 package

- ZIP: .local\image-audit\generated\20261104\priority-replacements-v17-merge-20261104\priority-replacements-v17-merge.zip
- Manifest: .local\image-audit\generated\20261104\priority-replacements-v17-merge-20261104\package\manifest.json
- Build report: .local\image-audit\generated\20261104\priority-replacements-v17-merge-20261104\PACK_BUILD_REPORT.json
- Side-by-side preview: .local\image-audit\generated\20261104\priority-replacements-v17-merge-20261104\comparison-preview-v17.html
- Original collision-control preview: .local\image-audit\full-audit-20261104\priority-semantic-preview-18-collision-control.html
- Firefly generation log: .local\image-audit\generated\20261104\priority-replacements-v17-merge-20261104\firefly-generation-log.json
- Batch decisions: .local\image-audit\generated\20261104\priority-replacements-v17-merge-20261104\batch-review-v18.md
- Merge notes: .local\image-audit\generated\20261104\priority-replacements-v17-merge-20261104\MERGE_NOTES.md

v17 is a verified cumulative merge:
- v16 base: 58 images.
- New v17 images: 4.
- Total: 62 unique alternatives.
- ZIP size: 7,970,536 bytes.
- ZIP SHA-256: 60afbd51dedb0ebc26f4173f9ec5780d814a32f57c162af85a2ff522088e9dc9
- Mean PSNR of the four new WebP conversions: 40.39 dB.
- Every packaged image was decoded and checked against its manifest hash and byte count.

## 5. Manual visual review ledger

- JSON: .local\image-audit\full-audit-20261104\manual_visual_review_20261104.json
- Markdown: .local\image-audit\full-audit-20261104\manual_visual_review_20261104.md
- Pre-batch-18 backup: .local\image-audit\full-audit-20261104\manual_visual_review_20261104_pre-batch18.json

Current total: 177 exact original SVGs visually reviewed out of 6,529.

| Decision | Count |
|---|---:|
| alternate_recommended | 62 |
| retain_original | 112 |
| content_review_required | 3 |
| Total | 177 |

The three content issues remain handicap, assault and manner. No new source-data issue was found in batch 18.

## 6. Integrity and safety boundaries

- enabledByDefault=false.
- activeIndexModified=false.
- originalSvgModified=false.
- All 177 reviewed original SVG hashes were rechecked.
- Original SVGs remain fallbacks; alternatives are staged only.
- No active asset mapping, app UI, source word data, or deployment was modified.
- No Git stage, commit, or push was performed.
- Existing dirty worktree changes from parallel work were preserved.
- v17 is a local audit/replacement candidate package, not a release or deployment.

## 7. Next actions

1. Continue with the next small batch of unreviewed priority-queue words, first rendering exact originals and reading target senses.
2. Inspect goal carefully because its selected target sense is 球门 while the original scene uses target/runner/trophy assets and is flagged as colliding with outcome.
3. Keep source/gloss anomalies separate from image defects.
4. Keep all new assets disabled. Activation requires explicit user approval and a separate reversible index-integration plan.
5. Do not claim the entire 6,529-image corpus has been manually reviewed.
