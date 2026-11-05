# Handoff 32 · Batch 21 source audit complete, Firefly quota blocked

Date: 2026-11-05  
Project: Visual Vocab  
Local root: C:\Users\南金林\Desktop\Visual Vocab  
Device: LAPTOP-SD9M89R4  
Branch: visual-vocab  
Previous handoff: docs/handoffs/2026-11-05-31-batch20-v19-complete.md

## 1. Current state

Batch 21 (force, literally, simply) has completed source revalidation and semantic review. Image generation is not complete because Adobe Firefly returned a rate-limit error stating that the quota resets at midnight GMT.

No Batch 21 image has been accepted, converted, or added to a candidate package. The latest valid candidate package remains v19 with 72 images, disabled by default.

## 2. Source and APKG verification

Revalidation script:
.local/image-audit/generated/20261105/revalidate_batch21_sources.py

Machine-readable evidence:
.local/image-audit/generated/20261105/batch21-source-revalidation.json

Source review contact sheet:
.local/image-audit/generated/20261105/batch21-source-contact-sheet.png

Verified:
- force: rb27-force-687; APKG note 1962027000687; target sense 武力；暴力; current SVG SHA-256 6e7e04a194172009694dd0dff6837bdc33689f11fadc0ee1a5931dfc137d9606.
- literally: rb27-literally-710; APKG note 1962027000710; target sense 按字面；字面上; current SVG SHA-256 6c18a6ad9dbf16a51328345c6f14e0c165a7fd195baee9a3aa5ef0f1d1b80a26.
- simply: rb27-simply-732; APKG note 1962027000732; target sense （强调简单）仅仅，只，不过; current SVG SHA-256 0b06eb3d28f7bc4e809e21cc5f25319ba6bfd621ec1783f0f0259dc362463231.

All three current SVG hashes match the current scene manifests. All three exact APKG note IDs, metadata and selected target senses were verified against the native Anki collection extracted from the original APKG.
- APKG SHA-256: fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58.
- Native collection SHA-256: 57a5b2f50655027cfd989b59a81af03c7a7f068cc5dc95b34ce0a805bb48efbc.

The previous queue hashes were stale for all three words. Current file hashes were recomputed; no stale queue hash was trusted.

## 3. Current-source visual decisions

- force (high confidence): current mountain/checkmark/crowd image is generic outdoor group/confirmation imagery; it does not depict coercive physical force or violence.
- literally (medium confidence): current lever/cup/talking-person image does not communicate literal-versus-figurative interpretation or concrete word-for-word meaning.
- simply (high confidence): current megaphone/newspaper/star image reads as publicity or announcement, not a straightforward/only action.

All three remain alternate_recommended.

## 4. Simply vs merely collision correction

Current merely was independently checked:
- Word ID rb27-merely-875; APKG note 1962027000875.
- Current source SHA-256: fc7495581a3aa9b925e5a760891a9b462139aafe557e6870978a0e1c478ac54e.
- Target sense: 仅仅；只不过.
- Visual cue: a person walking on a road beneath a directional arrow, with an open book at the side.

The current simply image is not an exact visual duplicate of merely. The previous duplicate claim was based on stale pre-revalidation source content and is withdrawn. New simply artwork must avoid the road/arrow/walking motif used by merely.

Control evidence:
.local/image-audit/generated/20261105/batch21-simply-merely-control.json
Comparison sheet:
.local/image-audit/generated/20261105/batch21-simply-merely-source-review.png

## 5. Image-generation plan

Prompt plan:
.local/image-audit/generated/20261105/batch21-image-prompts-v1.json

Design and quality gates:
.local/image-audit/generated/20261105/batch21-image-plan-v1.md

Planned scenes:
- force: exactly two adults in a neutral interior; one forcefully pushes the other backward. Non-graphic: no injury, blood or weapons. Clear bodily exertion.
- literally: paired literal/figurative "break the ice" vignettes. Left: physically crack a real ice block with a small wooden mallet. Right: two adults begin a conversation as a translucent social-ice barrier melts. No text.
- simply: one adult flicks a plain wall switch and a desk lamp turns on; a few unused complicated gadgets remain in the background. Avoid road, arrow, walking person and book motifs.

Style target: 2.5D matte-clay editorial storybook; warm ivory background, muted sage/ochre/slate-blue palette, crisp navy outlines, soft warm studio light. Output target: 1728×1344 PNG, then high-quality WebP after visual approval.

## 6. Generation failure and rejection record

Adobe Firefly returned:
"Rate limit exceeded. Your quota resets at midnight GMT."

Three native image-generator attempts were also made, but the tool inferred project-summary infographic montages rather than standalone vocabulary illustrations. All three outputs were rejected as the wrong deliverable type; none was imported into the project or counted as an image candidate. Do not use those outputs as word illustrations.

Current generation status:
- accepted images: 0/3.
- pending: force, literally, simply.
- WebP conversion: not started.
- v19 package: unchanged at 72 images.
- master manual visual-review ledger: unchanged at 198/6,529 pending completion of candidate generation and final batch append.

Status JSON:
.local/image-audit/generated/20261105/batch21-generation-status-v1.json

Current review:
.local/image-audit/generated/20261105/batch21-current-review-v1.md

## 7. Integrity and Git boundary

- Original SVGs unchanged.
- Original APKG and native collection unchanged.
- Source word data unchanged.
- Active consensus index and learning UI unchanged.
- v19 package unchanged and disabled by default.
- No Git staging, commit, push or deployment.
- Current branch remains visual-vocab.
- Existing worktree contains many unrelated modified/untracked files; do not reset, clean or overwrite them.

## 8. Next action

After Adobe Firefly quota reset:
1. Re-read batch21-generation-status-v1.json and batch21-image-prompts-v1.json.
2. Generate exactly one standalone image per word, in order: force, literally, simply.
3. Preview each output at full resolution. Reject ambiguity, unsafe force imagery, text artifacts or style drift.
4. Preserve rejected attempts and reasons; do not repeatedly retry the same failed prompt without a targeted correction.
5. Download original PNGs, verify 1728×1344 dimensions and SHA-256, then convert approved images to WebP.
6. Check each candidate against the 135 active consensus images and the 72-image v19 package.
7. Only after all three pass, append the three source/candidate records to the master manual-review ledger, build cumulative v20, run archive/manifest/hash/decode checks, and write Handoff 33.
8. Keep all candidates disabled until the user explicitly approves activation.

No project-completion claim should be made until the three standalone images pass review and are locally packaged.
