# Handoff 81 — Batch48 GitHub image review

**Date:** 2026-11-09  
**Project:** `C:\Users\南金林\Desktop\Visual Vocab`  
**Device:** Lenovo `LAPTOP-SD9M89R4`  
**Branch / local HEAD:** `visual-vocab` / `81d71bba4551523edf8e0f660a1ba0a2e8bb1a1a`  
**Upstream source:** `https://github.com/designfuchen/word-atlas` (GitHub account `njl719`, read-only; do not push)

## 1. Governing instruction

The user's current image rule is binding: **do not generate images; find and reuse suitable existing images from GitHub.** This supersedes the prior Firefly workflow. No new vocabulary illustration was generated in this stage.

## 2. Batch48 result

Batch48 covers Redbook book order 4701–4800.

- Lexicon entries: 100.
- Exact same-headword GitHub image candidates: 92.
- Unmatched words searched: 8.
- All 92 candidate images are 512×512 WebP.
- All 92 local Git blob SHAs match the corresponding GitHub source-map SHA.
- Manual semantic review against the Redbook target senses:
  - PASS: 60
  - PASS WITH NOTE: 21
  - HOLD: 11
- 81/92 candidates are usable for the primary target sense; 11 are held and must not be treated as approved.

The review is deliberately about the target sense, not filename similarity. Examples of held assets include idea, idiot, instead, just, kilometer, least, landlord, masculine, nickel, nor and northwest. The specific reasons are in the per-word JSON/Markdown audit.

## 3. Eight unmatched words and GitHub search disposition

| Order | Word | Search disposition |
|---:|---|---|
| 4709 | hybrid | No acceptable source. Candidate rights unclear and image too generic. |
| 4711 | ice-cream | CC0 icon found, but only a 15×15 map glyph; not selected for the illustration set. |
| 4716 | inn | Font Awesome hotel icon with CC BY 4.0 found; not selected because it is a monochrome glyph rather than a scene illustration. |
| 4744 | lawn | MIT SVG found, but it depicts a lawn mower rather than a lawn. |
| 4746 | layoff | Candidate is a text placeholder, not an explanatory illustration; repository license not found. |
| 4751 | liberty | Apache-2.0 Statue of Liberty pictogram found; symbolic but too small/style-mismatched for the current image set. |
| 4777 | millimeter | Technically exact millimeter ruler SVG found, but repository reuse license is not stated; held. |
| 4788 | neighbor | Candidate icon found, but repository license is not stated; held. |

No unmatched candidate was accepted or added to the production image directory.

## 4. Source license and attribution

The upstream `CONTENT_LICENSE.md` offers `public/atlas/img/` and thumbnails under **CC BY 4.0**, to the extent of rights the maintainers can grant.

Required attribution: **Word Atlas contributors — CC BY 4.0**, with the license link and a note of any modifications.

The repository states that its illustrations were AI-generated, automatically checked, not proofread entry by entry, and are provided as-is without warranty. Preserve this provenance caveat; do not claim independent rights clearance beyond the stated grant.

## 5. Artifacts created

Under `.local/image-audit/github-source/20261109/`:

- `batch48-github-source-audit-v1.json` — 92 image decisions, source URLs, remote/local Git blob SHA checks, dimensions and notes; plus the eight unmatched-word search dispositions.
- `batch48-github-source-audit-v1.md` — human-readable review.
- `github-image-coverage-6529-v2.json` — new cumulative map version. The original v1 was preserved unchanged.
- `render_batch48_github_contact_sheets_v1.py` and `batch48-review-v1/` — four contact sheets used only for QA.
- `build_batch48_github_audit_v1.py` — reproducible audit builder.

Cumulative semantic review in coverage v2: Batch47 12 + Batch48 92 = **104 reviewed**; **4,742** of the 4,846 filename candidates remain pending semantic review.

## 6. Frozen boundaries

- No AI image generation.
- No production image, public atlas asset, original SVG, Redbook lexicon, APKG, native Anki collection, audio, active ledger or app code was modified.
- No new GitHub candidate was added to production.
- No QA expansion index was created or activated.
- No Git commit, push, public upload, reset, clean or cleanup was performed.
- Existing dirty worktree changes and previous handoffs were preserved.

## 7. Next execution

Proceed to **Batch49 (4801–4900)**:

1. Read the exact 100 lexicon entries and the corresponding source-map records.
2. Reuse GitHub Word Atlas assets first; verify source SHA and dimensions.
3. Build contact sheets from existing assets for visual review only.
4. Review every candidate against its Redbook target sense; do not equate a filename match with semantic approval.
5. Search GitHub for unmatched words and verify the repository's reuse license before accepting any candidate.
6. Update a new versioned source audit and handoff. Keep all mapping staged; do not activate or publish private Redbook-derived data.

**Current checkpoint:** Batch48 GitHub source audit complete. Next batch is Batch49; no production integration is authorized.
