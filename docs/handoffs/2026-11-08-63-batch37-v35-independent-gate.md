# Visual Vocab handoff 63: Batch37 v35 independent gate

Date: 2026-11-08

## Result
Batch37 (book order 3601–3700) completed. All 100 source SVG/APKG rows passed read-only identity and integrity checks; all 100 source images were screened; 24 high-risk candidates were enlarged and reviewed; 12 target-sense mismatches were selected and generated. Final visual review approved 12/12 for staged use only. still v1 was rejected and v2 selected. as remains explicitly medium confidence as a visual mnemonic for the selected comparison sense, not full grammatical coverage.

Cumulative v35 contains 229 staged alternatives: 217 carried forward byte-for-byte from v34 plus 12 Batch37 images. Independent verifier PASS. NOT ACTIVATED.

## Selected words
- luxury, cost, count, country, countryside, exercise, motor, still, trap, worker, as, copy.
- 88 words deferred without source modification.
- Semantic distinction: country is a nation/state; countryside is a rural landscape.
- still v2 replaces the rejected bus-stop v1 with continued late-night studying.

## Visual and technical evidence
- Source/APKG audit: 100/100 rows; native SQLite integrity ok; no active consensus or v34 overlap for selected words.
- Final visual review: 12/12 approved for staged use only; 11 high confidence, as medium.
- Final PNGs: 12/12, 1728×1344; PNG chunk CRC, full decode, SHA-256 and dimensions verified.
- Duplicate screening: 4,224 candidate/reference comparisons (135 active + 217 v34) and 66 pairwise comparisons; zero near/exact duplicate flags.
- WebP conversion: lossless=True; mean PSNR 99.0 dB; minimum 99.0 dB; maximum dHash drift 0 bits.
- v35 ZIP: 231 members (229 WebP + manifest + README); all 217 v34 image bytes preserved exactly.
- Independent verifier: PASS; recomputed archive/member integrity, source bindings, prompt/seed bindings, duplicate checks, WebP fidelity and activation boundary.

## Package and evidence
- ZIP: .local/image-audit/generated/20261108/priority-replacements-v35-merge-20261108/priority-replacements-v35-merge.zip
- Manifest: same folder package/manifest.json; build report PACK_BUILD_REPORT.json; build gate RELEASE_GATE_BATCH37.json; independent report INDEPENDENT_VERIFY_V35.json; final gate FINAL_RELEASE_GATE_V35.json.
- Independent verifier: .local/image-audit/generated/20261108/batch37-candidates/verify_v35_independently_v1.py.
- Batch37 source audit, selection, frozen prompts, regeneration, final provenance, visual review, technical audit, WebP conversion and contact sheet are under .local/image-audit/generated/20261108/batch37-candidates/.

## Non-mutation and activation boundary
- Active consensus ledger and active index hashes unchanged.
- Original source SVGs, APKG, native Anki collection and learning history unchanged.
- All 229 candidate images remain staged; enabledByDefault=false; no production activation or GitHub push.
- Activation still requires explicit user approval.

## Key hashes
- v35 archive SHA-256: 519ee142e513387d0818486747671bc36d5e95ad0ac45fda2eda2fc72de652e9
- v35 manifest SHA-256: aee2156c9dc11d8aa21bc7d1f3475b5d172c7110570008b487e298fdaf9de3b8
- independent verifier report SHA-256: d2065f37806ad999d70e1a6e552e06c03253654b76d1ceac6691d631742b8166
- final release gate SHA-256: d8e510111694652de181d9d11078d0a03259904598c1b5cc4cd44ad609faf7bf
- active ledger SHA-256: f87b2cf6df1c4872239789d7a79c0dc51d7cba80ac0ee4e56a64386fa7776774
- active index SHA-256: c3b05280d2aeda6f218b07aa9d23e60222cc8343dd5e29f407d3e101b37a7633

## Next step
Start Batch38 (3701–3800) from current source/APKG/scene state. Re-run source integrity, active/v35 overlap and exact word identity checks; render all 100 source images; inspect them, enlarge at most 24 candidates, select at most 12 true target-sense mismatches, and freeze prompts before generation. Do not activate v35.
