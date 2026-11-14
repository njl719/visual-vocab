# Handoff 82 — Batch49 GitHub image review

**Date:** 2026-11-09  
**Project:** `C:\Users\南金林\Desktop\Visual Vocab`  
**Device:** Lenovo `LAPTOP-SD9M89R4`  
**Branch / local HEAD:** `visual-vocab` / `81d71bba4551523edf8e0f660a1ba0a2e8bb1a1a`  
**Upstream image source:** `https://github.com/designfuchen/word-atlas` (GitHub account `njl719`, read-only; do not push)

## 1. Governing instruction

The user's current image rule remains binding: **do not generate vocabulary images; find and reuse suitable existing images from GitHub.** This supersedes prior Firefly/AI-image generation workflows.

The five contact sheets created in this stage are QA-only indexes of existing source images. They are not vocabulary illustrations and are not part of the app's production image set.

## 2. Batch49 result

Batch49 covers Redbook book order 4801–4900.

- Lexicon entries: 100.
- Exact same-headword GitHub Word Atlas image candidates: 90.
- Unmatched words searched: 10.
- All 90 candidate images are 512×512 WebP.
- All 90 local Git blob SHAs match the source-map SHA from the pinned GitHub tree.
- Manual target-sense review:
  - PASS: 65
  - PASS WITH NOTE: 19
  - HOLD: 6
- 84/90 existing images are usable for the primary target sense.
- HOLD assets: orphan, preposition, pretend, progress, rather and really. They remain excluded.

The audit checks the actual image against the Redbook sense, not merely the filename. Full notes are recorded per word in the JSON/Markdown audit.

## 3. Ten unmatched words and staged GitHub candidates

Seven raw source SVGs were fetched from GitHub into the private .local candidate directory. Each staged file's local Git blob SHA exactly matches its GitHub source blob. None was added to production.

| Order | Word | Source | License | Decision |
|---:|---|---|---|---|
| 4802 | nylon | No suitable candidate | — | Hold. A candidate shirt image is generic fabric and does not distinguish nylon. |
| 4808 | orchard | guokaigdg/animal-island-ui, 05-orchard.svg | MIT | Staged; direct orchard scene, high semantic fit. |
| 4815 | owl | Jaorow/site, img/owl.svg | Public Domain in embedded Openclipart metadata | Staged; direct cartoon owl. |
| 4819 | page | FortAwesome/Font-Awesome, file-lines.svg | CC BY 4.0 for icons | Staged with note; direct paper/page glyph, but not a scene illustration and does not cover every dictionary sense. |
| 4835 | pendulum | tabler/tabler-icons, pendulum.svg | MIT | Staged with note; direct 24×24 line icon, visual style differs from atlas illustrations. |
| 4843 | physiology | No acceptable candidate | — | Hold. A body/organ diagram was found, but its repository license is undeclared; a licensed generic silhouette is not semantically specific enough. |
| 4851 | plaintiff | No acceptable candidate | — | Hold. Search found courtroom/legal candidates with unclear reuse rights or weak person-as-plaintiff semantics. |
| 4883 | projector | tabler/tabler-icons, device-projector.svg | MIT | Staged with note; direct 24×24 projector line icon, visual style differs from atlas illustrations. |
| 4884 | pronoun | Vrroom/vectorrvnn, We-pronoun.svg | Public Domain in embedded Openclipart metadata | Staged with note; direct public-domain example of the pronoun “we”, not the whole grammatical class. |
| 4892 | quilt | joshnishikawa/savage, quilt.svg | Public Domain in embedded Openclipart metadata | Staged; direct patchwork quilt. |

Candidate files are under:

`.local/image-audit/github-source/20261109/batch49-review-v1/github-candidates/`

## 4. Cumulative source-map state

- Batch47: 12 semantic reviews.
- Batch48: 92 semantic reviews.
- Batch49: 90 semantic reviews.
- Cumulative: **194 reviewed**.
- Of 4,846 filename candidates, **4,652 remain pending semantic review**.
- The original coverage v1 and v2 files remain unchanged; v3 is the new cumulative map.

## 5. Artifacts created

Under `.local/image-audit/github-source/20261109/`:

- `batch49-github-source-audit-v1.json` — 90 visual decisions, source URLs, Redbook senses, blob checks, dimensions and notes; plus 10 unmatched-word searches.
- `batch49-github-source-audit-v1.md` — human-readable audit.
- `github-image-coverage-6529-v3.json` — cumulative map through Batch49.
- `render_batch49_github_contact_sheets_v1.py` and four contact sheets for all 90 candidates.
- `render_batch49_borderline_contact_v1.py` and one enlarged borderline sheet.
- `build_batch49_github_audit_v1.py` — reproducible audit builder.
- `batch49-review-v1/github-candidates/` — seven original GitHub SVG sources, staged only.

## 6. License and attribution

The Word Atlas source image library states CC BY 4.0, to the extent of rights the maintainers can grant. Attribution: **Word Atlas contributors — CC BY 4.0**. The repository states its images were AI-generated, automatically checked, not proofread entry by entry, and provided as-is without warranty. Preserve that caveat.

Third-party staged sources have their own terms: MIT for the orchard and Tabler icons; CC BY 4.0 for the Font Awesome page icon; embedded Openclipart public-domain metadata for owl, pronoun-we and quilt. Preserve each source URL and license notice if any candidate is later integrated.

## 7. Frozen boundaries

- No AI-generated vocabulary image.
- No production atlas image, Redbook lexicon, APKG, native Anki collection, audio, active ledger or app code was changed.
- Seven raw GitHub SVGs were staged under .local only; none was copied into `public/atlas/img`.
- No QA expansion was activated.
- No Git commit, push, public upload, reset, clean or cleanup was performed.
- Existing dirty worktree changes and previous handoffs were preserved.

## 8. Next execution

Proceed to **Batch50 (4901–5000)**:

1. Read all 100 Redbook entries and source-map records.
2. Reuse the pinned GitHub Word Atlas library first; verify local/remote blob SHA and dimensions.
3. Create contact sheets from existing images for visual QA only.
4. Review every image against its exact Redbook target sense.
5. Search GitHub for unmatched words; verify source license and actual semantic fit before staging.
6. Write a versioned audit and a new handoff.
7. Keep all private Redbook-derived mapping staged. Do not activate or publish without separate authorization.

**Current checkpoint:** Batch49 GitHub source audit complete. Next batch is Batch50; no production integration is authorized.
