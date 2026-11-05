# Visual Vocab · batches 20–27 semantic audit and Firefly queue handoff

- Date: 2026-11-04
- Project: C:\Users\南金林\Desktop\Visual Vocab
- Device: LAPTOP-SD9M89R4
- Branch: visual-vocab
- Scope: eight priority batches, 80 priority words and 8 semantic comparison controls.

## 1. Trusted base

- Latest authoritative cumulative replacement package remains v18.
- v18 contains 63 alternatives.
- v18 ZIP SHA-256: 99122bccc9a0f054b871c878c09fc0b4b80125cfe3212462592429101849db0e
- v18 ZIP structure and CRC integrity were rechecked and passed.
- Master exact-SVG manual review ledger remains 188 records:
  - alternate_recommended: 63
  - retain_original: 122
  - content_review_required: 3
- The three earlier content-review issues remain handicap, assault and manner.

## 2. Newly staged semantic reviews

Eight batches were reviewed against the exact original SVGs and selected target senses. Every source SVG SHA-256 was checked. The 88 new records are staged separately and have NOT been appended to the master ledger yet, because batch 20 still needs its Firefly generation and package merge first.

| Batch | Priority words | Comparison controls | Exact SVGs reviewed | Alternates | Retained |
|---|---:|---:|---:|---:|---:|
| 20 | 10 | 0 | 10 | 2 | 8 |
| 21 | 10 | 1 | 11 | 3 | 8 |
| 22 | 10 | 2 | 12 | 4 | 8 |
| 23 | 10 | 1 | 11 | 2 | 9 |
| 24 | 10 | 1 | 11 | 2 | 9 |
| 25 | 10 | 2 | 12 | 0 | 12 |
| 26 | 10 | 1 | 11 | 1 | 10 |
| 27 | 10 | 0 | 10 | 0 | 10 |
| **Total** | **80** | **8** | **88** | **14** | **74** |

### Batch-specific semantic decisions

- Batch 20: likewise and acquisition require alternatives.
- Batch 21: force, literally and simply require alternatives. The simply/merely scene collision is exact at the visual-concept level; merely is retained as the comparison anchor.
- Batch 22: vice, evil and spite form a near-identical warning/heart/person cluster; all three need distinct scenes. form also needs a category/type scene rather than a paper-form scene.
- Batch 23: recognition needs an explicit familiar-person recognition scene. solution is replaced with a completed practical resolution, while solve remains the action of solving.
- Batch 24: combat needs opposing sides and active conflict. disable needs a clear power-off action, distinct from breakdown's damaged mechanism.
- Batch 25: no alternatives recommended. The previous/subsequent controls use reversed temporal ordering; hitherto remains a time span reaching the present.
- Batch 26: phase needs a sequence of process stages; period remains the time-span comparison anchor.
- Batch 27: all ten originals retained.

## 3. Firefly generation queue

- Queue directory: .local\image-audit\generated\20261104\firefly-generation-queue-20261105
- Main queue: firefly-generation-queue.json
- Verification: QUEUE_VERIFICATION_REPORT.json
- README: README.md
- Count: 14 queued alternatives.
- All 14 source SVG hashes were rechecked against their selection records.
- No output PNG exists yet; no generation is falsely marked complete.

Queue order:
1. likewise
2. acquisition
3. force
4. literally
5. simply
6. vice
7. form
8. evil
9. spite
10. recognition
11. solution
12. combat
13. disable
14. phase

The queue contains full prompts, negative prompts, 4:3 aspect ratio, 2.4MP resolution, one image per request, and exact output filenames.

## 4. Firefly quota boundary

Adobe Firefly returned a provider quota/rate-limit error and stated the reset is at GMT 00:00. That corresponds to 2026-11-05 08:00 Singapore time.

No further generation request was sent after that error. The queue is ready for execution after reset. Generate sequentially, inspect every output, and reject any semantically weak result rather than forcing it into the package.

## 5. Exact review and preview files

All are under .local\image-audit\full-audit-20261104:

- Batch 20: batch20-review-decisions.json, batch-review-v20-pending-generation.md, priority-semantic-preview-20.html
- Batch 21: batch21-review-decisions.json, batch-review-v21-pending-generation.md, priority-semantic-preview-21.html
- Batch 22: batch22-review-decisions.json, batch-review-v22-pending-generation.md, priority-semantic-preview-22.html
- Batch 23: batch23-review-decisions.json, batch-review-v23-pending-generation.md, priority-semantic-preview-23.html
- Batch 24: batch24-review-decisions.json, batch-review-v24-pending-generation.md, priority-semantic-preview-24.html
- Batch 25: batch25-review-decisions.json, batch-review-v25.md, priority-semantic-preview-25.html
- Batch 26: batch26-review-decisions.json, batch-review-v26-pending-generation.md, priority-semantic-preview-26.html
- Batch 27: batch27-review-decisions.json, batch-review-v27.md, priority-semantic-preview-27.html

## 6. Integrity boundaries

- All 88 newly reviewed exact original SVG hashes passed.
- v18 remains unchanged and authoritative.
- All 14 generated-image candidates remain pending, not generated.
- No original SVG, source word data, active asset mapping or learning-app UI was modified.
- No app deployment, Git stage, commit or push occurred.
- Existing dirty worktree changes were preserved.
- The master ledger remains at 188 until batch 20 is generated and merged in order.

## 7. Next execution sequence

1. After 2026-11-05 08:00 Singapore time, start with the two batch-20 alternatives.
2. Inspect the downloaded PNGs against the exact originals and target senses.
3. Append batch 20 decisions and build cumulative v19 from v18 only after both alternatives pass.
4. Continue batches 21, 22, 23, 24 and 26 in order, creating a verified cumulative package and handoff at each step.
5. Append batches 25 and 27 to the manual review ledger without generating new assets.
6. Keep all staged alternatives disabled until explicit user approval and a separate reversible activation plan.
