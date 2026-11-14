# Handoff 85 — Batch52 GitHub image review recovery and verification

**Date:** 2026-11-10  
**Project:** `C:\Users\南金林\Desktop\Visual Vocab`  
**Device:** Lenovo `LAPTOP-SD9M89R4`  
**Branch / local HEAD:** `visual-vocab` / `81d71bba4551523edf8e0f660a1ba0a2e8bb1a1a`  
**GitHub account:** `njl719` (read-only on upstream; do not push)

## 1. Governing instruction and recovery decision

The active image-source rule remains: **do not generate vocabulary images; find existing assets on GitHub, verify exact target-sense fit and license, and stage candidates privately.**

Handoff 84 said Batch52 (5101–5200) was next. On reconnect, Batch52 audit artifacts were already present under `.local/image-audit/github-source/20261110/`, although no Batch52 handoff existed. I did not rerun or overwrite the existing audit. I recovered its evidence, reviewed all four contact sheets, checked the source map and independently reran integrity checks.

## 2. Batch52 result — Redbook 5101–5200

- Lexicon entries: 100.
- Exact same-headword Word Atlas image candidates: 80.
- Unmatched words searched on GitHub: 20.
- All 80 existing Word Atlas images are 512×512 WebP.
- All 80 local Git blob SHAs match the pinned source-map SHAs.
- Four QA-only contact sheets were visually reviewed.
- Semantic review:
  - PASS: 48
  - PASS WITH NOTE: 18
  - HOLD: 14
- Eligible for the primary target sense: **66/80 (82.5%)**.
- HOLD: 14/80 (17.5%). These remain excluded from approved coverage.

The review is based on what each image depicts relative to its Redbook target sense, not filename equality. Examples of held images include `easy`, `fact`, `fat`, `February`, `Friday`, `good`, `hear`, `her`, `hunger`, `impossible`, `it`, `January`, `July` and `June`. Full per-word decisions and notes are in the audit Markdown/JSON.

## 3. Twenty unmatched words and GitHub sourcing

Twelve raw GitHub SVGs were staged privately; eight words had no acceptable source under the current semantic/license bar.

**Staged candidates (12):**

- `eight`, `eighty`, `eleven`, `fifteen`, `fifty`, `five`, `fourteen`: exact numeral glyphs from Tabler Icons. These are compact 24×24 line icons, not full scene illustrations.
- `everyday`: Tabler recurring-calendar icon; useful routine cue, but not a literal everyday scene.
- `go`: Tabler walking icon; depicts one common sense of the highly polysemous verb.
- `goodbye`: OpenMoji waving-hand emoji; conventional farewell cue, not a full goodbye scene.
- `happy`: Tabler smiling-face icon.
- `here`: Tabler map-pin icon; cues a location, not every deictic use.

**No acceptable source (8):** `have`, `hers`, `herself`, `himself`, `his`, `how`, `its`, `itself`. Candidate repositories without a declared reuse license were rejected. Generic question-mark or pronoun glyphs were not accepted as semantic substitutes.

All twelve SVGs remain under `.local/image-audit/github-source/20261110/batch52-review-v1/github-candidates/`. None was copied into `public/atlas/img`, converted into a production asset, or activated.

## 4. Independent source, hash, format and license verification

A fresh verification script returned **PASS**:

- Word Atlas source images: 80/80 local Git blob hashes match the expected pinned GitHub hashes.
- Dimensions: 80/80 are 512×512.
- Format: 80/80 are WebP.
- New GitHub SVG candidates: 12/12 local blobs match their recorded source blob SHAs.
- Live GitHub re-fetch of those 12 files: 12/12 current remote blob SHAs match the recorded SHAs.
- Tabler `LICENSE`: exact local copy matches the live GitHub license blob SHA; MIT.
- OpenMoji `LICENSE.txt`: full exact license copy has now been added and matches the live GitHub blob SHA; CC BY-SA 4.0. The earlier `LICENSE-openmoji-CC-BY-SA-4.0-REFERENCE.txt` is intentionally an attribution/link pointer, not the full legal text; it is retained unchanged.
- Word Atlas `CONTENT_LICENSE.md`: local file hash matches the pinned GitHub version.

Word Atlas source:
- Repository: `designfuchen/word-atlas`
- Pinned commit: `c70d57d2b697f4de6ad512c62ba9495c4e5dc61c`
- Previously verified tree SHA: `ea6efded5fbd9f11149e53c63c58c1ca67e05f59`
- License: CC BY 4.0 to the extent of rights the maintainers can grant.
- Required attribution: **Word Atlas contributors — CC BY 4.0**.
- Preserve the repository caveat: its images were AI-generated, automatically checked, not proofread entry by entry, and provided as-is without warranty.

OpenMoji waving-hand asset:
- Source: `hfg-gmuend/openmoji/color/svg/1F44B.svg`
- License: CC BY-SA 4.0.
- Attribution: OpenMoji.
- Keep the source URL and license reference; any adaptation must comply with ShareAlike.

## 5. Lexicon metadata flags (not edited)

- `every` (5111): POS metadata is `待核`.
- `everywhere` (5116): POS metadata is `待核`.
- `four` (5132): POS is `v.` although the target entry is the numeral “四”; the image shows four oranges. Visual decision retained, metadata anomaly flagged.
- `goodbye` (5147): POS metadata is `待核`.

No Redbook source data or APKG/Anki data was changed.

## 6. Cumulative source-map state

- Batch47: 12 reviewed.
- Batch48: 92 reviewed.
- Batch49: 90 reviewed.
- Batch50: 87 reviewed.
- Batch51: 87 reviewed.
- Batch52: 80 reviewed.
- Cumulative semantic reviews: **448**.
- Filename candidates remaining pending semantic review: **4,398** of 4,846.
- Full Redbook lexicon: 6,529 entries; 1,683 still have no same-headword/normalized filename candidate and remain in the separate unmatched pool.
- Coverage v1–v5 were preserved; v6 adds Batch52 review results.

## 7. Artifacts

Under `.local/image-audit/github-source/20261110/`:

- `batch52-github-source-audit-v1.json`
- `batch52-github-source-audit-v1.md`
- `github-image-coverage-6529-v6.json`
- `batch52-review-v1/batch52-source-preflight-v1.json`
- `batch52-review-v1/batch52-github-contact-01.jpg` through `-04.jpg`
- `render_batch52_github_contact_sheets_v1.py`
- `build_batch52_github_audit_v1.py`
- `batch52-review-v1/github-candidates/` — twelve original SVGs, Tabler MIT license, OpenMoji attribution pointer, and exact OpenMoji CC BY-SA 4.0 license copy.
- `batch52-live-github-source-verification-v1.json` — live source and license blob verification record.

## 8. Frozen boundaries and worktree integrity

- No AI vocabulary image was generated.
- No production atlas image, thumbnail, app source, Redbook lexicon, APKG, native Anki collection, audio, or active ledger was changed.
- No QA expansion index was created or activated.
- No Git commit, push, public upload, reset, clean, or cleanup was performed.
- Production paths `public/atlas/img`, `public/atlas/thumb`, `src` and `data` remain clean.
- Existing dirty worktree state was preserved. Branch/HEAD remain `visual-vocab` / `81d71bba4551523edf8e0f660a1ba0a2e8bb1a1a`.
- Project search found no `AGENTS.md`. The configured local `research-continuity-auditor` path was not present, so no execution of that local skill is claimed.

## 9. Next execution

Proceed to **Batch53 (5201–5300)**:

1. Read the exact 100 Redbook entries and current coverage-v6 records.
2. Revalidate each existing GitHub image's local blob SHA and dimensions against the pinned source tree.
3. Build contact sheets from existing images for QA only.
4. Review every image against its exact Redbook target sense; HOLD weak or misleading images.
5. Search GitHub for unmatched words; verify the actual repository license and source blob before staging.
6. Write a versioned audit and a new handoff.
7. Keep all candidates under `.local`; do not generate images, alter production files, activate QA expansion, or push to GitHub.

**Checkpoint:** Batch52 is recovered and independently verified. The next unstarted batch is Batch53; production integration remains unauthorized.
