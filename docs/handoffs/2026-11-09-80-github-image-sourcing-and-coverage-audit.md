# Handoff 80 — GitHub image sourcing replaces Batch47 generation

**Date:** 2026-11-09  
**Project:** `C:\Users\南金林\Desktop\Visual Vocab`  
**Device:** Lenovo `LAPTOP-SD9M89R4`  
**Branch / local HEAD:** `visual-vocab` / `81d71bba4551523edf8e0f660a1ba0a2e8bb1a1a`  
**Upstream:** `https://github.com/designfuchen/word-atlas` (read-only through GitHub account `njl719`)

## 1. User instruction and scope change

The user explicitly changed the image-source rule: **do not generate new images; find and reuse suitable images from GitHub.**

This supersedes the previous Batch47 plan to resume the four frozen Firefly prompts. The frozen selection, prompt ledger, existing 8 Firefly outputs, and their audit evidence were left unchanged. No new image was generated. Existing Firefly outputs were retained as historical staging artifacts and are not used in the GitHub-only source map.

## 2. Batch47 GitHub source audit

Batch47 covers Redbook book order 4601–4700. Its 12 frozen selections all have same-headword images in the upstream GitHub repository:

- during — 4601
- electricity — 4609
- enjoy — 4618
- enough — 4619
- excessive — 4624
- explain — 4628
- farmer — 4635
- festival — 4637
- forest — 4646
- genetic — 4668
- history — 4696
- home — 4698

All 12 source files were fetched from GitHub main and their Git blob SHA values matched the local tracked files **12/12**. All are 512×512 WebP illustrations. The images were visually reviewed against the Redbook target senses: **11 PASS, 1 PASS WITH NOTE**.

- `during`: PASS WITH NOTE. The concert-in-progress image provides a contextual cue for “during an event”, although the temporal relation is not graphically explicit. A GitHub search for more direct “during” SVG assets returned unrelated technical files.
- `electricity`: PASS for the physical electricity/electrical-energy sense; the image does not encode the figurative “excitement” sense.
- `enough`: PASS for sufficient quantity.
- `excessive`: PASS for overuse/too much.
- The remaining eight entries pass their primary target senses as documented in the JSON audit.

**Important distinction:** these 12 files are already the current `public/atlas/img/` assets in the same repository. They are reusable for the private Redbook lexicon, but they are **not new replacement images**. Do not add them to the V45 replacement pack or count them as 12 new alternatives.

## 3. Full 6,529-word GitHub coverage audit

The local Redbook lexicon contains 6,529 entries. The upstream repository's current main tree contains 7,298 `public/atlas/img/*.webp` assets and 7,298 matching thumbnails.

A filename join found:

| Result | Count |
|---|---:|
| Exact headword filename matches | 4,845 |
| Punctuation-normalized only (`e-mail` → `email.webp`) | 1 |
| Total filename candidates | 4,846 |
| No same-name/normalized candidate | 1,683 |
| Candidate filename coverage | 74.22% |

This is **filename coverage only**, not semantic approval. Each of the 4,846 candidates still needs review against the Redbook target sense. The 1,683 unmatched words need further GitHub sourcing or an explicitly reviewed alias search; do not substitute loosely related images automatically.

### Upstream tree integrity

- GitHub main commit: `c70d57d2b697f4de6ad512c62ba9495c4e5dc61c`
- Tree SHA: `ea6efded5fbd9f11149e53c63c58c1ca67e05f59`
- Remote image count: 7,298
- Local tracked image count: 7,298
- Sorted path + Git blob SHA set digest matched: `c2a63621e98869ff` (FNV-1a 64 summary digest)
- Batch47's 12 individual remote/local Git blob SHA checks also matched.

## 4. License and attribution

The upstream `CONTENT_LICENSE.md` states that `public/atlas/img/` is offered under **CC BY 4.0**, to the extent the maintainers can grant rights. Required attribution:

`Word Atlas contributors — CC BY 4.0`

License: https://creativecommons.org/licenses/by/4.0/  
Repository license statement: https://github.com/designfuchen/word-atlas/blob/main/CONTENT_LICENSE.md

The repository also states that illustrations were AI-generated, automatically checked, not proofread entry by entry, and supplied as-is without warranty. Preserve that provenance caveat. Do not describe the images as manually authored or independently rights-cleared beyond the repository's stated grant.

## 5. Artifacts created

All source-audit artifacts are under the Git-ignored `.local/` directory:

- `.local/image-audit/github-source/20261109/build_github_image_audit_v1.cjs`
- `.local/image-audit/github-source/20261109/github-image-coverage-6529-v1.json`
- `.local/image-audit/github-source/20261109/github-image-coverage-6529-v1.md`
- `.local/image-audit/github-source/20261109/batch47-github-source-audit-v1.json`

The coverage JSON records every exact/normalized candidate, its Redbook ID/order/POS/senses, source path/URL, Git blob SHA, and semantic-review state. The Batch47 JSON records the 12 visual decisions and notes.

## 6. What was not changed

- No new image generation.
- No existing image, SVG, APKG, native Anki collection, or audio file was modified.
- No public atlas image was replaced.
- No `/local/qa-expansion/index.json` was created; no Redbook expansion was activated.
- V44 remains 337 staged candidates, PASS, disabled by default.
- V45 was not built: the GitHub assets are already base assets, not new replacement candidates.
- No Git commit, push, upload, or cleanup was performed.
- The pre-existing dirty worktree and handoff history were preserved.

## 7. Next execution

1. Continue the 6,529-word source map by batch, using the upstream GitHub image library first.
2. For each filename match, inspect the actual image against the Redbook target sense before marking it usable.
3. For unmatched words, search GitHub for a concrete image and verify repository license/attribution before download.
4. Keep candidate mapping staged; only integrate into `/local/qa-expansion/index.json` after the source map and runtime path are verified. Do not activate or publish private Redbook-derived data without explicit authorization.
5. Do not resume Firefly or any other image-generation provider under the current instruction.

**Current completion:** Batch47 GitHub source discovery and visual audit complete (12/12); full lexicon filename coverage audit complete (6,529/6,529 evaluated); semantic review of the remaining 4,834 filename candidates remains open.
