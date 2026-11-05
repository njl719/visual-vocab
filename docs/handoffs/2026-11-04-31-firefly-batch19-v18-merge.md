# Visual Vocab · batch 19 review and v18 merge handoff

- Date: 2026-11-04
- Project: C:\Users\南金林\Desktop\Visual Vocab
- Device: LAPTOP-SD9M89R4
- Branch: visual-vocab
- Scope: ten priority words plus one goal/outcome collision-control word; not a corpus-wide audit.

## 1. Trusted starting state

Read the v17 build report, current manual visual review ledger, batch 19 exact-SVG selection, and goal/outcome collision-control preview before making changes. v17 contained 62 verified alternatives. Its archive hash was verified before merging. Existing tracked and untracked work was preserved.

## 2. Batch 19 decisions

Rendered ten priority originals plus outcome as a comparison control. All eleven exact SVGs were hash-checked and visually reviewed.

| Word | Decision | Finding |
|---|---|---|
| charge | retain_original | Coins, receipt and arrow communicate a fee or charge for goods and services. |
| charm | retain_original | Heart, star and spotlight communicate attraction, appeal and charm. |
| democracy | retain_original | A crowd participating in a vote with equality cues communicates democracy. |
| demographic | retain_original | Population group, graph and globe communicate demographic data. |
| denial | retain_original | A person refusing a document with a warning cue communicates denial. |
| fear | retain_original | A worried person facing warning and lightning cues communicates fear and anxiety. |
| feedback | retain_original | A student returning information to a presenter with a loop arrow communicates feedback. |
| feeling | retain_original | A person touching the chest with hand and heart cues communicates inner feeling and sensation. |
| goal | alternate_recommended | The selected target sense is 球门, but the original runner/target/trophy scene depicts an objective or outcome and collides with outcome. The alternate depicts a football entering a physical goal net. |
| health | retain_original | Nurse, heart and shield directly communicate health and health condition. |
| outcome | retain_original | The runner reaching a finish line with a result marker and trophy communicates result/effect. This was added as a collision control for goal. |

One Firefly alternate was generated, downloaded, visually inspected, and compared side-by-side with the exact original SVG.

## 3. Collision resolution

The goal/outcome pair reused the same runner/target/trophy scene.
- goal's selected target sense is the physical football goalpost (球门), so it now uses a football entering a goal net while the goalkeeper dives.
- outcome retains the runner/finish-line/result scene, which directly represents a result or effect.

This is a genuine semantic correction, not merely a stylistic preference.

## 4. Cumulative v18 package

- ZIP: .local\image-audit\generated\20261104\priority-replacements-v18-merge-20261104\priority-replacements-v18-merge.zip
- Manifest: .local\image-audit\generated\20261104\priority-replacements-v18-merge-20261104\package\manifest.json
- Build report: .local\image-audit\generated\20261104\priority-replacements-v18-merge-20261104\PACK_BUILD_REPORT.json
- Side-by-side preview: .local\image-audit\generated\20261104\priority-replacements-v18-merge-20261104\comparison-preview-v18.html
- Goal/outcome original collision-control preview: .local\image-audit\full-audit-20261104\priority-semantic-preview-19.html
- Firefly generation log: .local\image-audit\generated\20261104\priority-replacements-v18-merge-20261104\firefly-generation-log.json
- Batch decisions: .local\image-audit\generated\20261104\priority-replacements-v18-merge-20261104\batch-review-v19.md
- Merge notes: .local\image-audit\generated\20261104\priority-replacements-v18-merge-20261104\MERGE_NOTES.md

v18 is a verified cumulative merge:
- v17 base: 62 images.
- New v18 images: 1.
- Total: 63 unique alternatives.
- ZIP size: 8,100,238 bytes.
- ZIP SHA-256: 99122bccc9a0f054b871c878c09fc0b4b80125cfe3212462592429101849db0e
- Mean PSNR of the new WebP conversion: 40.70 dB.
- Every packaged image was decoded and checked against its manifest hash and byte count.

## 5. Manual visual review ledger

- JSON: .local\image-audit\full-audit-20261104\manual_visual_review_20261104.json
- Markdown: .local\image-audit\full-audit-20261104\manual_visual_review_20261104.md
- Pre-batch-19 backup: .local\image-audit\full-audit-20261104\manual_visual_review_20261104_pre-batch19.json

Current total: 188 exact original SVGs visually reviewed out of 6,529.

| Decision | Count |
|---|---:|
| alternate_recommended | 63 |
| retain_original | 122 |
| content_review_required | 3 |
| Total | 188 |

The three content issues remain handicap, assault and manner. No new source-data issue was found in batch 19.

## 6. Integrity and safety boundaries

- enabledByDefault=false.
- activeIndexModified=false.
- originalSvgModified=false.
- All 188 reviewed original SVG hashes were rechecked.
- v18 archive SHA-256, ZIP structure, image decodes, asset hashes and byte counts independently passed.
- Original SVGs remain fallbacks; alternatives are staged only.
- No active asset mapping, app UI, source word data, or deployment was modified.
- No Git stage, commit, or push was performed.
- Existing dirty worktree changes were preserved.
- v18 is a local audit/replacement candidate package, not a release or deployment.

## 7. Next actions

1. Continue with the next ten unreviewed priority-queue words: highly, likewise, self, circumstance, acquisition, action, activity, despite, energy and engagement.
2. Render exact originals and read target senses before deciding.
3. Keep source/gloss anomalies separate from image defects.
4. Keep all new assets disabled. Activation requires explicit user approval and a separate reversible index-integration plan.
5. Do not claim the entire 6,529-image corpus has been manually reviewed.
