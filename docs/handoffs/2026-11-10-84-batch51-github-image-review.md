# Handoff 84 — Batch51 GitHub image review

**Date:** 2026-11-10  
**Project:** C:\Users\南金林\Desktop\Visual Vocab  
**Device:** Lenovo LAPTOP-SD9M89R4  
**Branch / local HEAD:** visual-vocab / 81d71bba4551523edf8e0f660a1ba0a2e8bb1a1a  
**GitHub source account:** njl719 (read-only; do not push)

## 1. Governing instruction

The active rule is unchanged: do not generate vocabulary images. Find existing images on GitHub, verify source identity, license and exact target-sense fit, and stage candidates privately. A filename match is not semantic approval.

Batch50 was already complete in Handoff 83. It was read and verified before starting this batch; it was not repeated.

## 2. Batch51 result: Redbook 5001–5100

- Lexicon entries: 100.
- Exact same-headword Word Atlas image candidates: 87.
- Unmatched words searched: 13.
- All 87 source images are 512×512 WebP.
- All 87 local Git blob SHAs match the pinned GitHub source-map SHAs.
- Manual target-sense review:
  - PASS: 62
  - PASS WITH NOTE: 14
  - HOLD: 11
- 76/87 images are eligible for the primary target sense.
- HOLD: truth, until, western, widow, worst, adverb, anyone, August, aunt, daughter and earn.

Four QA-only contact sheets were visually reviewed. The notes are recorded for every matched word in the JSON/Markdown audit. The review is based on the depicted content, not just the filename.

## 3. Thirteen unmatched words and GitHub search

Seven original GitHub SVGs were staged under:

.local/image-audit/github-source/20261110/batch51-review-v1/github-candidates/

All seven local Git blob SHAs match the GitHub source blob SHAs.

| Order | Word | Staged GitHub candidate | License | Fit / disposition |
|---:|---|---|---|---|
| 5012 | tub | Tabler bath.svg and bucket.svg | MIT | Two alternatives: bathtub and bucket/pail. Both map to a tub/container sense; small line icons, staged only. |
| 5013 | tumor | None accepted | — | Search returned datasets/classification projects, not a clearly licensed directly usable tumor illustration. |
| 5019 | used | None accepted | — | Second-hand/used-goods search results were irrelevant; the entry has several senses and no single direct candidate was found. |
| 5023 | venue | Tabler building-stadium.svg | MIT | Direct example of an event venue; compact line icon, staged only. |
| 5024 | verb | None accepted | — | Generic grammar icon rejected because it does not distinguish verbs from other parts of speech. |
| 5025 | victory | Tabler trophy.svg | MIT | Direct conventional symbol for winning/achievement, staged only. |
| 5026 | vigorous | Tabler run.svg | MIT | Running/exercise cue; intensity is inferred, staged with note. |
| 5034 | voltage | tscircuit dc_voltmeter.svg | MIT | Direct DC voltmeter schematic symbol, staged only. |
| 5041 | wary | None accepted | — | Eye/warning icon rejected because warning is not the same as a wary/cautious person. |
| 5048 | whether | None accepted | — | Abstract conjunction; no direct visual was found that would not invent explanatory text. |
| 5059 | a/an | None accepted | — | Grammatical function; no direct licensed GitHub illustration found. |
| 5078 | color | Tabler palette.svg | MIT | Direct color-palette cue, staged only. |
| 5087 | do | None accepted | — | Highly polysemous verb; a generic action image would overfit one sense and misrepresent the entry. |

The seven staged SVGs are:
- tabler-bath.svg
- tabler-bucket.svg
- tabler-building-stadium.svg
- tabler-trophy.svg
- tabler-run.svg
- tabler-palette.svg
- tscircuit-dc-voltmeter.svg

Two exact MIT license texts are staged beside them. Tabler Icons copyright: Paweł Kuna, 2020–2026. tscircuit schematic-symbols copyright: tscircuit, 2024.

## 4. Cumulative source-map state

- Batch47: 12 reviewed.
- Batch48: 92 reviewed.
- Batch49: 90 reviewed.
- Batch50: 87 reviewed.
- Batch51: 87 reviewed.
- Cumulative semantic reviews: 368.
- Filename candidates still pending semantic review: 4,478.
- Coverage v1–v4 preserved unchanged; v5 is the new cumulative map.

## 5. Artifacts created

Under .local/image-audit/github-source/20261110/:

- batch51-github-source-audit-v1.json
- batch51-github-source-audit-v1.md
- github-image-coverage-6529-v5.json
- batch51-review-v1/batch51-source-preflight-v1.json
- render_batch51_github_contact_sheets_v1.py
- Four contact sheets: batch51-github-contact-01.jpg through -04.jpg
- build_batch51_github_audit_v1.py
- batch51-review-v1/github-candidates/ with seven original SVGs and two MIT license texts

## 6. License and attribution

Word Atlas attribution: Word Atlas contributors — CC BY 4.0, to the extent the maintainers can grant rights. The repository says its illustrations were AI-generated, automatically checked, not proofread entry by entry, and supplied as-is without warranty. Preserve this caveat.

Third-party candidates retain their source-specific MIT terms. Keep each original source URL and the associated license text if a candidate is later integrated.

## 7. Frozen boundaries and verification

- No AI-generated vocabulary image.
- Batch51's pre-existing local SVGs were not used as GitHub source assets.
- No production atlas image, Redbook lexicon, APKG, native Anki collection, audio, active ledger or app code was modified.
- Seven raw GitHub SVGs and two license texts were staged under .local only.
- No QA expansion index was created or activated.
- No Git commit, push, public upload, reset, clean or cleanup was performed.
- Git branch remains visual-vocab; HEAD remains 81d71bba4551523edf8e0f660a1ba0a2e8bb1a1a.
- Production path check for public/atlas/img, public/atlas/thumb and src returned no changes.

## 8. Next execution

Proceed to Batch52 (5101–5200):

1. Read the exact 100 Redbook entries and current source-map records.
2. Verify every local/remote GitHub blob SHA and image dimension.
3. Build contact sheets from existing GitHub images for QA only.
4. Review each image against its exact target sense.
5. Search GitHub for unmatched words and reject weak semantic matches or unclear licenses.
6. Write a versioned audit and handoff.
7. Keep every result staged; no production integration or activation is authorized.

**Checkpoint:** Batch51 GitHub source audit complete. Next is Batch52; production integration remains off.
