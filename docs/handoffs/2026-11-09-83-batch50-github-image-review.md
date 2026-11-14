# Handoff 83 — Batch50 GitHub image review

**Date:** 2026-11-09  
**Project:** `C:\Users\南金林\Desktop\Visual Vocab`  
**Device:** Lenovo `LAPTOP-SD9M89R4`  
**Branch / local HEAD:** `visual-vocab` / `81d71bba4551523edf8e0f660a1ba0a2e8bb1a1a`  
**Upstream image source:** `https://github.com/designfuchen/word-atlas` (GitHub account `njl719`, read-only; do not push)

## 1. Governing instruction

The active image rule remains: **do not generate vocabulary images; source existing assets from GitHub, verify semantic fit and license, and stage before production integration.** No image generation occurred in this stage.

## 2. Batch50 result

Batch50 covers Redbook book order 4901–5000.

- Lexicon entries: 100.
- Exact same-headword Word Atlas image candidates: 87.
- Unmatched words searched: 13.
- All 87 candidates are 512×512 WebP.
- All 87 local Git blob SHAs match the pinned GitHub source-map SHA.
- Manual target-sense review:
  - PASS: 71
  - PASS WITH NOTE: 9
  - HOLD: 7
- 80/87 existing images are usable for their primary target sense.
- HOLD assets: seldom, soon, southeast, southwest, stupid, thus and till.

The audit checks the image itself against the Redbook target sense. Filename equality alone does not confer approval.

## 3. Thirteen unmatched words and GitHub search

Seven raw source SVGs were staged under `.local/image-audit/github-source/20261109/batch50-review-v1/github-candidates/`. All seven local Git blob SHAs exactly match their GitHub source blobs.

| Order | Word | Search result | License / disposition |
|---:|---|---|---|
| 4904 | rectangle | Tabler rectangle outline | MIT; direct shape, 24×24 line icon; staged only. |
| 4908 | robe | No acceptable source | An Apache-2.0 monk/terminal logo contains a robe as one element but is not a clean robe illustration. |
| 4914 | salient | No acceptable source | A highlighter tool is not the adjective salient; heraldic “salient” assets depict leaping animals, a different sense. |
| 4918 | search | Tabler magnifying glass | MIT; direct search/find cue, 24×24 line icon; staged only. |
| 4942 | sophomore | No acceptable source | Generic student/college imagery cannot establish second-year status; found portfolio banner is not a reusable illustration. |
| 4946 | spade | Tabler shovel | MIT; direct gardening spade/shovel for the neutral primary sense 锹；铲; staged only. Secondary offensive sense is not depicted. |
| 4958 | stair | Tabler stairs | MIT; direct steps icon, 24×24; staged only. |
| 4959 | staircase | Tabler stairs-up | MIT; ascending flight icon, 24×24; staged only. |
| 4960 | stairway | Naraku stairway / Openclipart source | MIT repository and embedded Public Domain metadata; 512×512 monochrome staircase silhouette; staged only. |
| 4962 | stereo | Tabler device-speaker | MIT; speaker icon tagged stereo/hifi; it shows one speaker rather than a complete system; staged only. |
| 4963 | stocking | No acceptable source | Material Design candidate depicts a Christmas stocking, not long women's hosiery. |
| 4975 | sulfur | No acceptable source | A yellow sulfur periodic-table tile was found, but its repository declares no reuse license. |
| 4988 | testimony | No acceptable source | A generic testimony-bubble icon was found, but the repository declares no reuse license and the asset does not clearly depict sworn testimony. |

The exact Tabler MIT license and Naraku repository MIT license are staged under `github-candidates/licenses/`. No candidate has been converted, copied to `public/atlas/img`, or activated.

## 4. Semantic review and content anomalies

- **stair (4958):** source lexicon marks POS as `adj.`, but its target senses are noun meanings “梯级；楼梯”. Flagged as a likely POS mismatch. No lexicon edit was made.
- **stereo (4962):** POS is `adj.`, while the Chinese target gloss reads as a noun/system. Flagged for checking the exact source entry; no lexicon edit was made.
- **spade (4946):** the Redbook entry includes an offensive racial slur as a secondary sense. The image audit deliberately targets only the neutral primary gardening-tool sense and does not depict/promote the slur.

## 5. Cumulative source-map state

- Batch47: 12 semantic reviews.
- Batch48: 92 semantic reviews.
- Batch49: 90 semantic reviews.
- Batch50: 87 semantic reviews.
- Cumulative: **281 reviewed**.
- Of 4,846 filename candidates, **4,565 remain pending semantic review**.
- Coverage v1–v3 are preserved unchanged; v4 is the new cumulative map.

## 6. Artifacts created

Under `.local/image-audit/github-source/20261109/`:

- `batch50-github-source-audit-v1.json` — 87 per-word decisions, source URLs, local/remote blob checks, dimensions and notes; plus 13 unmatched-word searches.
- `batch50-github-source-audit-v1.md` — human-readable audit.
- `github-image-coverage-6529-v4.json` — cumulative map through Batch50.
- `render_batch50_github_contact_sheets_v1.py` and four QA-only contact sheets.
- `build_batch50_github_audit_v1.py` — reproducible audit builder.
- `batch50-review-v1/github-candidates/` — seven raw GitHub SVGs and two exact MIT license texts.

## 7. License and attribution

The Word Atlas source library states CC BY 4.0 to the extent of rights the maintainers can grant. Attribution: **Word Atlas contributors — CC BY 4.0**. The repository states its images were AI-generated, automatically checked, not proofread entry by entry, and provided as-is without warranty. Preserve this caveat.

Third-party staged assets retain source-specific terms: Tabler Icons MIT (Copyright © 2020–2026 Paweł Kuna) and the Naraku stairway repository MIT license plus embedded Openclipart Public Domain metadata.

## 8. Frozen boundaries and verification

- No AI-generated vocabulary image.
- No production atlas image, Redbook lexicon, APKG, native Anki collection, audio, active ledger or app code was modified.
- Seven raw GitHub SVGs and license texts were staged under .local only.
- No QA expansion index was created or activated.
- No Git commit, push, public upload, reset, clean or cleanup was performed.
- Git branch remains `visual-vocab`; HEAD remains `81d71bba4551523edf8e0f660a1ba0a2e8bb1a1a`.
- Production-path status check for `public/atlas/img`, `public/atlas/thumb` and `src` returned no changes.

## 9. Next execution

Proceed to **Batch51 (5001–5100)**:

1. Read the exact 100 Redbook entries and source-map records.
2. Use the pinned GitHub Word Atlas source first; verify local/remote blob SHA and image dimensions.
3. Build contact sheets from existing images for QA only.
4. Review every candidate against the exact target sense.
5. Search GitHub for unmatched words; reject poor semantic matches and unclear licenses.
6. Write a versioned audit and handoff.
7. Keep all results staged. No production integration or activation is authorized.

**Current checkpoint:** Batch50 GitHub source audit complete. Next batch is Batch51; production integration remains off.
