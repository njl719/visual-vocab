# Visual Vocab handoff 52: Batch33 recovery and whatever-v2

Date: 2026-11-08

## Scope
Resumed from handoff 51 without resetting the existing dirty worktree. Read the Batch33 source audit, selection, frozen prompts, amendment and integrity ledgers; verified repository permission via the connected njl719 GitHub account. Upstream designfuchen/word-atlas grants pull=true, push=false; no push was attempted.

## Actual recovered state
Handoff 51 said no Batch33 images existed. This was stale: attempts-fullres-v1 already contains 12 PNGs, and attempts-fullres-v2 contained any-v2.png. Adobe provenance v1/v2, contact sheets v1/v2 and amended prompt integrity v2 are present. The last independently passed package remains v30 with 169 staged, disabled images. No v31 pack or Batch33 QA approval was found at the beginning of this turn.

## Visual inspection and correction
Reviewed the Batch33 v2 contact sheet against exact senses in batch33-selection-v1.md. The whatever-v1 illustration depicts a person lifting a cardboard box; it does not clearly convey the selected emphatic negative sense: 一点儿都（不）；丝毫（不）；什么都（没有）. It should NOT be approved as a semantic replacement.

Generated an explicit v2 correction with Adobe Firefly: a clearly inverted empty box, nothing dropping onto a bare table; kept v1 unchanged. Prompt seed 3332, 1728x1344 PNG, requestId 83d1559e-972d-4a54-b4b8-d7ca481c8f54, outputUrl https://photoshop-api.adobe.io/v2/short-url/urn:aaid:ps:US:61fb8f21-8e94-4ed7-9a77-1a6267c45e18. Downloaded to .local/image-audit/generated/20261107/batch33-candidates/attempts-fullres-v2/whatever-v2.png. Pillow decode/verify passed, dimensions 1728x1344, bytes 2020338. The generated image is a candidate, NOT yet independently approved; no image generated for this batch is activated.

## Remaining QA gate
1. Independently inspect whatever-v2 at native size and check whether the visual actually conveys absence. If ambiguous, reject and keep original SVG.
2. Reconcile approved candidates for all 12 words, explicitly recording any-v2 and whatever-v2 supersession and all rejects. Check the exact word ID, book order, selected sense and original source hash for each.
3. Validate each final PNG, compare against 135 active + 169 v30 candidate images and pairwise among Batch33 candidates; convert only approved images to WebP with fidelity report.
4. Build cumulative v31 from immutable v30, run independent release gate and retain enabledByDefault=false; do not modify active learning index without separate explicit approval.
5. Update START_HERE.md latest pointer only once the actual gate state is verified. Preserve uncommitted handoffs and private .local assets; never upload redbook/APKG/private images to public GitHub.

## Evidence boundaries
Passing PNG decode alone is NOT full semantic or release approval. No changes to source SVGs, APKG/native Anki collection, active consensus mapping, learning records or prior staged v30 package were requested or performed in this turn.

## Verification added
- Frontend `npm.cmd test`: PASS, process exit code 0. (Using `npm` alone in PowerShell was blocked by script execution policy, so `npm.cmd` was used without changing policy.)
- `npm.cmd run build`: PASS, TypeScript and Vite production build, 1629 modules, process exit code 0.
- `git diff --check`: no whitespace errors reported; Git warned only about future LF to CRLF conversion in START_HERE.md.
- Additional immutable amendment ledger: `.local/image-audit/generated/20261107/batch33-candidates/batch33-whatever-amendment-v2.json` with exact used prompt, Adobe request ID, PNG byte count, and SHA-256 `fb61b02659e08091013119648fb3041d9838ef53e71753065848d24eaf092fbd`.
- Desktop Commander reported 95% monthly usage at the end of verification. No remote build/test process is left pending. Batch33 semantic approval and v31 release gate remain NOT DONE.
