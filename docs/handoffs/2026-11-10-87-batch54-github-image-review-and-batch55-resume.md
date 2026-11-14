# Handoff 87 — Batch54 GitHub image review and Batch55 resume

**Date:** 2026-11-10  
**Project:** `C:\Users\南金林\Desktop\Visual Vocab`  
**Device:** Lenovo `LAPTOP-SD9M89R4`  
**Branch / HEAD:** `visual-vocab` / `81d71bba4551523edf8e0f660a1ba0a2e8bb1a1a`  
**GitHub account:** `njl719` (read-only on upstream)

## 1. Governing rule

Continue the existing Visual Vocab project. Do not generate vocabulary images. Find reusable images on GitHub, pin source commits, verify exact source blob hashes and licenses, manually judge target-sense fit, and keep new candidates staged privately. Do not push to GitHub or activate new assets in production without separate integration authorization.

## 2. Batch54 completed: Redbook 5301–5400

- Lexicon entries: 100.
- Existing Word Atlas exact-headword matches: 90.
- Unmatched words searched: 10.
- All 90 existing image files are 512×512 WebP.
- All 90 local Git blob hashes match the pinned Word Atlas GitHub source commit `c70d57d2b697f4de6ad512c62ba9495c4e5dc61c`.
- All 90 live GitHub blob hashes re-fetched at that pinned commit match the source map.
- Five QA contact sheets were manually reviewed against the Redbook primary senses.
- Existing-image semantic decisions:
  - PASS: 63
  - PASS WITH NOTE: 17
  - HOLD: 10
  - Useful primary-sense cues: **80/90**.
- The 10 HOLD items remain excluded from accepted semantic coverage; each has a specific mismatch/ambiguity note.

## 3. New GitHub assets staged and reviewed

Twelve raw SVG candidates were staged privately for nine unmatched words.

**Candidate semantic review:**
- PASS: 6 assets — past, pickup truck, sad-person pictograms, seven, six.
- PASS WITH NOTE: 6 assets — family pictograms for ours, female-side pictogram for she, clock for sometime, music/musical-notes for song.
- One unmatched word has no acceptable candidate: **somehow**.

The exact-name Somehow.svg candidate in `2024Simi/Simi2-iOS` was rejected because the repository has no LICENSE file or declared reuse license. Another exact-name result in MrDalili/gptDictionary references an externally hosted image and has no declared reuse license; it was also rejected.

## 4. Source and license integrity

All 12 candidate SVGs match exact GitHub blob hashes at immutable commits:

- Cboard/Mulberry: `30ce75b9796867b8a2e69f94dc8030fe0bddfee9` — Mulberry Symbols CC BY-SA 4.0, explicitly declared in Cboard README. This symbol license is separate from Cboard's GPLv3 code license.
- Twitter Twemoji: `bad3bceeafc901ace42a3dfe0421db6388daafb9` — graphics CC BY 4.0.

Exact local Git blob checks passed for all 12 candidate SVGs, the full Twemoji CC BY 4.0 license text, and the two pinned repository README files used as license/attribution evidence. Twemoji README explicitly accepts attribution in a project README, About section, footer, or source.

## 5. Coverage state

New coverage file: `.local/image-audit/github-source/20261110/github-image-coverage-6529-v8.json`.

- Full lexicon: 6,529 words.
- Filename matches: 4,846.
- No filename match: 1,683.
- Cumulative manually reviewed filename matches: **625**.
- Remaining filename candidates pending semantic review: **4,221**.
- v1–v7 were preserved; v8 adds Batch54 review and unmatched-word search outcomes.

Batch54 source audit:
- `.local/image-audit/github-source/20261110/batch54-github-source-audit-v1.json`
- `.local/image-audit/github-source/20261110/batch54-github-source-audit-v1.md`

Verification records:
- `.local/image-audit/github-source/20261110/batch54-review-v1/batch54-live-word-atlas-blob-verification-v1.json`
- `.local/image-audit/github-source/20261110/batch54-review-v1/batch54-github-candidate-source-manifest-v1.json`
- `.local/image-audit/github-source/20261110/batch54-review-v1/batch54-final-verification-v1.json`

Contact sheets:
- `batch54-review-v1/batch54-github-contact-01.jpg` through `-05.jpg`.

## 6. Frozen boundaries and worktree

- No AI image generation.
- No production atlas images or thumbnails changed.
- No app source, Redbook lexicon, APKG/Anki collection, audio, or QA expansion index changed.
- No Git commit, push, reset, clean, or cleanup.
- Production paths `public/atlas/img`, `public/atlas/thumb`, `src`, and `data` are clean.
- Branch and HEAD remain `visual-vocab` / `81d71bba4551523edf8e0f660a1ba0a2e8bb1a1a`.
- All new SVGs and provenance/license evidence remain under `.local/image-audit/github-source/20261110/batch54-review-v1/github-candidates/`.
- No local `AGENTS.md` was found in the project scan. The configured local `research-continuity-auditor` skill path was unavailable, so no execution of that local skill is claimed.

## 7. Next execution: Batch55 (5401–5500)

1. Read the exact 100 Redbook entries and coverage-v8 state.
2. Revalidate existing Word Atlas image blob hashes against the pinned source commit; verify 512×512 WebP dimensions.
3. Render contact sheets for QA only.
4. Manually review every image against the Redbook primary sense; HOLD ambiguous or mismatched images.
5. Search GitHub for unmatched words; pin commits, verify blob hashes, and verify license before staging.
6. Update the coverage map to v9 only after the batch audit is complete.
7. Write the next handoff.
8. Keep all candidates under `.local`; do not generate images, edit production files, activate QA expansion, or push.

**Checkpoint:** Batch54 is complete and independently source-verified. Batch55 is the next unstarted batch.
