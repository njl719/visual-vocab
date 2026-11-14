# HANDOFF 75 · Batch45 selection and prompts frozen · 2026-11-09

## Scope

Continue from HANDOFF 74. Batch45 is 4401–4500. V42 is the immutable cumulative base. This handoff records source preflight, one POS mismatch, frozen selection and prompt provenance.

## Source audit

- Batch: b045-4401-4500
- 100/100 source rows and SVG hashes verified.
- 0 active consensus overlaps; 0 V42 candidate overlaps.
- Native Anki collection integrity: ok.
- 88/100 existing memory cues contain the exact target gloss.
- APKG target gloss parser: 99 exact matches + 1 manual review.
- POS: 99 compatible + 1 mismatch; 0 unparsed.
- needs-review.json is empty.
- V42 base archive SHA-256: d0d2f5bab9f5f1cfda1794baf08daa314ec492f8b361f2c5874d01a55881fed5.
- Authoritative audit: batch45-candidates/batch45-current-source-apkg-audit-v1.json, SHA-256 481b1c4cb6533f7b749c4e441c82ae7d6562009461785afd32c7255a76a5f855.

## POS mismatch: both

- Source POS: prep.
- APKG POS: determiner, pronoun.
- Source target: 两个都；双方.
- APKG gloss: （与复数名词连用）两个，两个都.
- APKG target gloss is semantically equivalent (38 occurrences), but the POS mismatch is real. Exclude both from selection until the source metadata is corrected through the authorized metadata workflow. No silent relabeling.

## Frozen selection

| Word | APKG total / selected-sense hits |
|---|---:|
| be | 4341 / 2296 |
| because | 196 / 172 |
| child | 184 / 129 |
| big | 112 / 77 |
| care | 70 / 50 |
| car | 41 / 41 |
| buy | 44 / 38 |
| beauty | 26 / 26 |
| best | 155 / 21 |
| cheap | 21 / 21 |
| bird | 27 / 20 |
| butterfly | 19 / 19 |

88 words remain deferred. The selection prioritizes selected-sense exam frequency, lexical utility and a clear text-free visual scene. be is retained because its selected identity/information sense occurs 2,296 times; the image will teach the copular identity sense rather than attempt to depict every grammatical use.

## Prompt freeze

- Selection: batch45-selection-v1.json
- Selection SHA-256: 4b94de798860dfda3184b333d4e4305bc457f1ac462f84d0309a168b4688bd9a
- Prompt ledger: batch45-image-prompts-v1.json
- Prompt SHA-256: e07efce9f05ad1065e413d8033717bbaa65a63e5593ce90e146187113a9b4b23
- Prompt integrity: PASS; 12 unique seeds and 12 unique word IDs.
- Seeds: 5601–5612.
- Scenes: identity/role (be), rain causing umbrella use (because), child, large-versus-small dogs (big), caregiver (care), passenger car (car), checkout purchase (buy), admired garden beauty, competition winner (best), low-cost versus premium item (cheap), bird and butterfly.

## Files created

- batch45-manual-apkg-pos-review-v1.json
- batch45-selection-v1.json and .md
- batch45-image-prompts-v1.json
- batch45-prompt-integrity-v1.json
- batch45-selected-12-dictionary-context.md
- prepare_batch45_selection_and_prompts_v1.py

## Frozen boundaries

No original SVG, words.json, scene-design.json, scene-manifest.json, APKG, native Anki collection, active consensus ledger/index or V42 package was modified. Candidate images remain disabled pending explicit approval.

## Next action

Generate the 12 frozen prompts with Adobe Firefly. Download and hash full-resolution PNGs, inspect all images against the exact APKG target sense, reject/regenerate only weak items, build cumulative V43 (313 V42 carry-forward + 12 Batch45 assets), and run independent verification. Keep both excluded until its source POS is authoritatively corrected.
