# Handoff 86 — Batch53 GitHub image review and Batch54 resume

**Date:** 2026-11-10  
**Project:** `C:\Users\南金林\Desktop\Visual Vocab`  
**Device:** Lenovo `LAPTOP-SD9M89R4`  
**Branch / HEAD:** `visual-vocab` / `81d71bba4551523edf8e0f660a1ba0a2e8bb1a1a`  
**GitHub account:** `njl719` (read-only on upstream)

## 1. Governing rule

Continue the existing Visual Vocab project. Do not generate vocabulary images. Find reusable images on GitHub, pin source commits, verify exact source blob hashes and licenses, manually judge target-sense fit, and keep candidates staged privately. Do not push to GitHub or activate new assets in production without the separate integration authorization.

## 2. Batch53 completed: Redbook 5201–5300

- Lexicon entries: 100.
- Existing Word Atlas exact-headword matches: 87.
- Unmatched words searched: 13.
- All 87 existing image files are 512×512 WebP.
- All 87 local Git blob hashes match the pinned Word Atlas GitHub source commit `c70d57d2b697f4de6ad512c62ba9495c4e5dc61c`.
- Five QA contact sheets were manually reviewed against the Redbook primary senses.
- Existing-image semantic decisions:
  - PASS: 48
  - PASS WITH NOTE: 19
  - HOLD: 20
  - Useful primary-sense cues: **67/87**
- The 20 HOLD items remain excluded from accepted semantic coverage. Notes identify the mismatch or ambiguity per word.

## 3. New GitHub assets staged and reviewed

Fourteen raw SVG candidates were staged privately for eleven unmatched words.

**Candidate semantic review:**
- PASS: 5 assets — noodle, nineteen, ninety, no (Mulberry), okay.
- PASS WITH NOTE: 3 assets — o'clock/clock, not/cross-mark, oneself/mirror.
- HOLD: 6 assets — generic me silhouette, selfie for me, might/biceps, only/number-one, and the weaker generic ban/no-entry alternatives for no.

Two unmatched words have no acceptable license-verifiable source candidate in this batch: **nonetheless** and **of**.

The exact Mulberry symbols for nineteen, ninety and no came from Cboard's bundled Mulberry library. Cboard README explicitly declares Mulberry Symbols CC BY-SA 4.0 separately from Cboard's GPLv3 code license. The Mulberry assets are therefore tracked with CC BY-SA 4.0 attribution, not treated as GPL code.

A superficially exact nineteen SVG was also found in `niris/anglizbot`, but that repository has no declared license and the SVG has no embedded reuse license. It was rejected; the licensed Mulberry alternative was used.

## 4. Source and license integrity

All 14 candidate SVGs match exact GitHub blob hashes at immutable commits:

- Tabler Icons: `58f60538fe2fab2e1459a09198f9bd3b033bf90e` (MIT).
- OpenMoji: `3e01de523ddefe9c5e46a7765b15efef04bf9002` (CC BY-SA 4.0).
- Cboard/Mulberry: `30ce75b9796867b8a2e69f94dc8030fe0bddfee9` (Mulberry Symbols CC BY-SA 4.0, evidenced by the pinned README blob).
- Sakura Ramen: `74e14561b46e352870b54ae65a5ed34ed5213145` (MIT).

The local candidate files were written from base64-fetched GitHub bytes to preserve exact blob content. Exact hash checks passed for 14/14 candidate SVGs. Exact hash checks also passed for three full license files (Tabler MIT, OpenMoji CC BY-SA 4.0, Sakura Ramen MIT) and the Cboard README used as Mulberry license evidence.

## 5. Coverage state

New coverage file: `.local/image-audit/github-source/20261110/github-image-coverage-6529-v7.json`.

- Full lexicon: 6,529 words.
- Filename matches: 4,846.
- No filename match: 1,683.
- Cumulative manually reviewed filename matches: **535**.
- Remaining filename candidates pending semantic review: **4,311**.
- v1–v6 were preserved; v7 adds Batch53 review and unmatched-word search outcomes.

Batch53 source audit:
- `.local/image-audit/github-source/20261110/batch53-github-source-audit-v1.json`
- `.local/image-audit/github-source/20261110/batch53-github-source-audit-v1.md`

Source verification:
- `.local/image-audit/github-source/20261110/batch53-review-v1/batch53-live-word-atlas-blob-verification-v1.json`
- `.local/image-audit/github-source/20261110/batch53-review-v1/batch53-github-candidate-source-manifest-v1.json`
- `.local/image-audit/github-source/20261110/batch53-review-v1/verify_batch53_source_integrity_v1.py`

Contact sheets:
- `batch53-review-v1/batch53-github-contact-01.jpg` through `-05.jpg`.

## 6. Lexicon metadata flag

- `ninety` (book order 5271) has POS metadata `待核`.
- It was recorded as a metadata flag only. No Redbook entry was edited.

## 7. Frozen boundaries and worktree

- No AI image generation.
- No production atlas images or thumbnails changed.
- No app source, Redbook lexicon, APKG/Anki collection, audio, or QA expansion index changed.
- No Git commit, push, reset, clean, or cleanup.
- Production paths `public/atlas/img`, `public/atlas/thumb`, `src`, and `data` are clean.
- Branch and HEAD remain unchanged.
- The 14 new SVGs and all provenance/license evidence remain under `.local/image-audit/github-source/20261110/batch53-review-v1/github-candidates/`.
- No local `AGENTS.md` was found in the project scan. The configured local `research-continuity-auditor` skill path was unavailable, so no execution of that local skill is claimed.

## 8. Next execution: Batch54 (5301–5400)

1. Read the exact 100 Redbook entries and coverage-v7 state.
2. Revalidate existing Word Atlas image blob hashes against the pinned source commit; verify 512×512 WebP dimensions.
3. Render contact sheets for QA only.
4. Manually review every image against the Redbook primary sense; HOLD ambiguous or mismatched images.
5. Search GitHub for the unmatched words; pin commits, verify blob hashes, and verify license before staging.
6. Update the coverage map to v8 only after the batch audit is complete.
7. Write the next handoff.
8. Keep all candidates under `.local`; do not generate images, edit production files, activate QA expansion, or push.

**Checkpoint:** Batch53 is complete and independently source-verified. Batch54 is the next unstarted batch.
