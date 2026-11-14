# Visual Vocab handoff 66: Batch40 initial visual review

Date: 2026-11-08

## Current device and project

- Connected local device: `LAPTOP-SD9M89R4` (Lenovo).
- Project root: `C:\Users\南金林\Desktop\Visual Vocab`.
- The `$a` Desktop Commander connection was used for local inspection and file operations.
- The latest completed cumulative candidate release before this batch is v37: 253 staged images, independently verified PASS, not activated.

## Scope read and recovered

The project was inventoried before modifying anything. The directory contains about 161,942 files / 8.9 GB overall; after excluding `.git`, `node_modules` and `dist`, 116,785 files remain, including media and generated artifacts. The project-authored text/code inventory includes 1,096 JSON, 412 Python, 313 Markdown, 198 HTML, 93 MJS, 64 TS, 44 TSX, 8 JS and 5 CSS files. Binary media, dependency trees and historical generated artifacts were inventoried rather than dumped wholesale.

Read the current project control documents, Batch40 source/APKG audit, shortlist, selected dictionary context, selection, frozen prompt ledger and integrity report, Firefly generation manifest, generated review HTML/contact sheet, relevant Batch39 build and independent-verifier logic, latest handoffs 65 and 64, and the app's expansion/loading/QA integration code. No `AGENTS.md` was found.

The app integration code confirms that the Batch40 Firefly candidates live under `.local/image-audit/` and are not inserted into the active learning index by this work. Candidate packaging and learning activation remain separate operations.

## Batch40 source and selection state

Batch40 covers book order 3901–4000 (`b040-3901-4000`).

- Current source/APKG identity, POS and target-sense audit: 100/100 PASS.
- Original SVG hashes: 100/100 match; native Anki SQLite integrity: `ok`.
- Active consensus mappings in the range: 0/100.
- v37 cumulative package overlaps in the range: 0/100.
- 24 higher-risk source images were enlarged; 12 were selected and 88 deferred.
- The 12 selected words and target senses are bound to the source audit. APKG total hits and exact selected-sense hits remain separate. `revolution` and `estate` have zero exact APKG hits for their selected glosses; no total-hit count is misrepresented as an exact match.
- v1 prompts were frozen before generation with unique seeds 4001–4012 and verified prompt hashes.

## Initial Firefly generation and visual decisions

All 12 v1 images were generated at 1728×1344 and are recorded in `firefly-generated-v1/generation-manifest.json`, including file hashes, request IDs, session IDs and output URLs.

Initial review result:

- 10/12 approved for staged use only.
- 2/12 rejected:
  - `translate` v1 (seed 4002): reading and annotating, not translating between languages.
  - `convince` v1 (seed 4003): generic presentation/explanation; belief change is not clear.
- `interference` v1 (seed 4009): medium confidence. The outside group visibly interrupts a committee meeting, but the unwanted-influence aspect is partly inferred.
- The other nine approved images are high confidence: `long`, `revolution`, `estate`, `esteem`, `lobby`, `loan`, `interfere`, `intervene`, `convert`.

The initial review is recorded in:

- `.local/image-audit/generated/20261108/batch40-candidates/batch40-initial-visual-review-v1.json`
- `.local/image-audit/generated/20261108/batch40-candidates/batch40-initial-visual-review-v1.md`

Both rejected v1 images are retained as evidence. No image has been copied into the active learning layer.

## Integrity and non-mutation

- Active consensus ledger SHA-256 remains `f87b2cf6df1c4872239789d7a79c0dc51d7cba80ac0ee4e56a64386fa7776774`.
- Active index SHA-256 remains `c3b05280d2aeda6f218b07aa9d23e60222cc8343dd5e29f407d3e101b37a7633`.
- Source APKG SHA-256 remains `fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58`.
- No original SVG, source word list, scene design, APKG, native collection, active ledger/index or app source file was modified.
- No candidate package has been activated.
- Local Git branch is `visual-vocab`; `upstream` points to `designfuchen/word-atlas`. The connected `njl719` GitHub account has `pull=true`, `push=false`. No GitHub write or push was attempted.
- Existing dirty worktree is preserved: `START_HERE.md` was already modified and handoffs 36–65 were untracked. No reset, clean, checkout, commit or push was performed.

## Frozen-file note

`batch40-image-prompts-v1.json` and `batch40-prompt-integrity-v1.json` are immutable pre-generation freeze evidence. Their `frozen_not_generated` / `generationStarted=false` values describe the state at freeze time; do not rewrite them to simulate a live status. The v1 Firefly generation manifest records what was actually generated.

## Next action

1. Create `batch40-regeneration-prompts-v2.json` for only `translate` and `convince`, binding each to the source audit, selection and rejected v1 file/hash/reason.
2. Use unique seeds 4102 and 4103. Freeze exact prompt and negative-prompt SHA-256 values and write a separate v2 integrity record before generation.
3. Generate one 1728×1344 PNG per word with Adobe Firefly quality mode. Keep outputs under `firefly-generated-v2/`; record output URL, request ID, session ID, dimensions, byte count and SHA-256. Do not overwrite v1 files.
4. Inspect both v2 images at full size. If a v2 still fails, preserve it as a rejected attempt and create a separately versioned next prompt only with an explicit reason.
5. Once 12 final assets are approved, complete final provenance, PNG CRC/decode/hash checks, duplicate screening against 135 active + 253 v37 staged images, 66 pairwise comparisons, lossless WebP conversion, cumulative v38 package build, build gate and a separately executed independent verifier.
6. Require byte-for-byte preservation of all 253 v37 assets. Keep v38 disabled by default and do not modify the active ledger/index. No public GitHub upload.

## Stage status

`BATCH40_INITIAL_VISUAL_REVIEW_COMPLETE; 2_V1_REJECTIONS_RECORDED; V2_PROMPTS_NOT_YET_FROZEN; NOT_ACTIVATED`.
