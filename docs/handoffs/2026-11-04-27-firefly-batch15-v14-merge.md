# Visual Vocab · batch 15 review and v14 merge handoff

- Date: 2026-11-04
- Project: C:\Users\南金林\Desktop\Visual Vocab
- Device: LAPTOP-SD9M89R4
- Branch: visual-vocab
- Scope: targeted semantic review of ten priority words; not a corpus-wide audit.

## 1. Trusted starting state

Read the v13 build report, current manual visual review ledger, batch 15 exact-SVG selection, and batch 15 preview before making changes. v13 contained 50 verified alternatives. Its archive hash was verified before merging. Existing tracked and untracked work was preserved.

## 2. Batch 15 decisions

Rendered ten exact original SVGs in Edge and checked the word senses against the scene cues.

| Word | Decision | Finding |
|---|---|---|
| illusion | retain_original | The mismatched mirror reflection and question cue directly communicate an illusion or false impression. |
| imagination | retain_original | The thought cloud transforming from an idea/light bulb into a new scene communicates imagination. |
| leadership | retain_original | A person ahead of a group with a crown cue communicates leadership. |
| legislation | alternate_recommended | Original gavel/document/building is generic law/courtroom imagery. New legislative chamber shows a bill and voting. |
| leisure | retain_original | Reading and coffee in a park directly communicate leisure. |
| levy | alternate_recommended | Original coins/document is generic finance. New image shows a tax official receiving a compulsory tax payment. |
| management | retain_original | Manager, gear and work document form a coherent management cue, though somewhat generic. |
| manner | content_review_required | The hand/greeting scene plausibly represents polite interaction, but the source gloss 礼貌；礼仪 maps more directly to plural manners. Verify the exact source-book gloss before finalizing. |
| occurrence | retain_original | Calendar, domino and record document communicate an event being recorded as it happens. |
| passion | alternate_recommended | Original heart/lightning/person motif nearly duplicates emotion. New image depicts an artist absorbed in a pursuit, clarifying intense enthusiasm. |

Three Firefly alternates were generated, downloaded, visually inspected, and compared side-by-side with the exact original SVGs.

## 3. Lexical issue: manner

Cambridge distinguishes singular manner as a way or behavior from plural manners as polite behavior:
https://dictionary.cambridge.org/us/dictionary/english/manner

Oxford likewise lists polite behavior under plural manners and singular manner as the way something is done or the way somebody behaves:
https://www.oxfordlearnersdictionaries.com/definition/english/manner

This is a source/gloss reconciliation issue, not an image-generation issue. The entry is held as content_review_required. No source word data was changed and no alternate was generated.

## 4. Cumulative v14 package

- ZIP: .local\image-audit\generated\20261104\priority-replacements-v14-merge-20261104\priority-replacements-v14-merge.zip
- Manifest: .local\image-audit\generated\20261104\priority-replacements-v14-merge-20261104\package\manifest.json
- Build report: .local\image-audit\generated\20261104\priority-replacements-v14-merge-20261104\PACK_BUILD_REPORT.json
- Side-by-side preview: .local\image-audit\generated\20261104\priority-replacements-v14-merge-20261104\comparison-preview-v14.html
- Firefly generation log: .local\image-audit\generated\20261104\priority-replacements-v14-merge-20261104\firefly-generation-log.json
- Batch decisions: .local\image-audit\generated\20261104\priority-replacements-v14-merge-20261104\batch-review-v15.md
- Merge notes: .local\image-audit\generated\20261104\priority-replacements-v14-merge-20261104\MERGE_NOTES.md

v14 is a verified cumulative merge:
- v13 base: 50 images.
- New v14 images: 3.
- Total: 53 unique alternatives.
- ZIP size: 6,760,085 bytes.
- ZIP SHA-256: 24d5894b04aa3f07a623dd2189ef050251c1a524f96849ba712a1545d7b749ec
- Mean PSNR of the three new WebP conversions: 40.06 dB.
- Every packaged image was decoded and checked against its manifest hash and byte count.

## 5. Manual visual review ledger

- JSON: .local\image-audit\full-audit-20261104\manual_visual_review_20261104.json
- Markdown: .local\image-audit\full-audit-20261104\manual_visual_review_20261104.md
- Pre-batch-15 backup: .local\image-audit\full-audit-20261104\manual_visual_review_20261104_pre-batch15.json

Current total: 146 exact original SVGs visually reviewed out of 6,529.

| Decision | Count |
|---|---:|
| alternate_recommended | 53 |
| retain_original | 90 |
| content_review_required | 3 |
| Total | 146 |

The three content issues are handicap, assault, and manner. The first two remain earlier dictionary/gloss issues; manner is newly flagged for singular/plural gloss reconciliation.

## 6. Integrity and safety boundaries

- enabledByDefault=false.
- activeIndexModified=false.
- originalSvgModified=false.
- All 146 reviewed original SVG hashes were rechecked.
- Original SVGs remain fallbacks; alternatives are staged only.
- No active asset mapping, app UI, source word data, or deployment was modified.
- No Git stage, commit, or push was performed.
- Existing dirty worktree changes from parallel work were preserved.
- v14 is a local audit/replacement candidate package, not a release or deployment.

## 7. Next actions

1. Continue with the next small batch of unreviewed priority-queue words, first rendering exact originals and reading target senses.
2. Only generate alternatives where the original is genuinely ambiguous, misleading, or semantically colliding.
3. Keep source/gloss anomalies separate from image defects.
4. Keep all new assets disabled. Activation requires explicit user approval and a separate reversible index-integration plan.
5. Do not claim the entire 6,529-image corpus has been manually reviewed.
