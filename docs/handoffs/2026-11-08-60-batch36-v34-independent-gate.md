# Visual Vocab handoff 60: Batch36 v34 independent gate

Date: 2026-11-08

## Result
Batch36 (book order 3501–3600) completed. All 100 source SVGs were screened; 24 higher-risk candidates were enlarged and inspected; 12 target-sense mismatches were selected and generated. Final visual review approved 12/12 for staged use only. Two first versions were rejected and replaced: blood v1 (four corner symbols) -> blood v2; appendix v1 (unrelated speech bubbles) -> appendix v2.

Cumulative v34 contains 217 staged alternatives: 205 carried forward byte-for-byte from v33 plus 12 Batch36 images. Independent verifier PASS. NOT ACTIVATED.

## Selected words
- greet, greeting, beat, blind, block, blood, tongue, torch, appendix, appetite, applaud, applause.
- 88 words deferred without source modification.
- Distinctions: greet (welcoming action) vs greeting (card/message); applaud (one person clapping) vs applause (audience response).

## Visual and technical evidence
- Source/APKG audit: 100/100 rows; native SQLite integrity ok; five active consensus entries exist in the full batch range, but none of the 12 selected words is already active or in v33.
- All final PNGs: 1728×1344; 10 v1 + 2 v2. PNG CRC, full decode, SHA-256 and dimensions verified.
- Duplicate screening: 4,080 candidate/reference comparisons (135 active + 205 v33) and 66 pairwise comparisons; zero near/exact duplicate flags.
- WebP quality 100, method 6: mean PSNR 42.556286 dB; minimum 39.637689 dB; maximum dHash drift 2 bits.
- v34 ZIP: 219 members (217 WebP + manifest + README); all 205 v33 image bytes preserved exactly.
- Independent verifier: PASS; recomputed archive/member integrity, source bindings, duplicate checks, WebP fidelity and activation boundary.

## Package and evidence
- ZIP: .local/image-audit/generated/20261108/priority-replacements-v34-merge-20261108/priority-replacements-v34-merge.zip
- Manifest: same folder package/manifest.json; build report PACK_BUILD_REPORT.json; build gate RELEASE_GATE_BATCH36.json; independent report INDEPENDENT_VERIFY_V34.json; final gate FINAL_RELEASE_GATE_V34.json.
- Independent verifier script: verify_v34_independently_v1.py.
- Batch36 source audit, selection, frozen prompts, generation logs, final provenance, visual review, technical audit, WebP conversion and contact sheet are under .local/image-audit/generated/20261108/batch36-candidates/.

## Non-mutation and activation boundary
- Active consensus ledger and active index hashes unchanged.
- Original source SVGs, APKG, native Anki collection and learning history unchanged.
- All 217 candidate images remain staged; enabledByDefault=false; no production activation or GitHub push.
- Activation still requires explicit user approval.

## Provenance note
- The final selected blood v2 is the previously frozen asset (seed 3613, SHA-256 e5f697db3c11f6c84d49af20b1e5b14d037946fae40c9b8a93bbf889307a9bfe). Appendix v2 uses seed 3614. A separate exploratory blood render was retained as a non-selected asset and is not in v34.
- The selection/prompt ledger is a pre-generation freeze snapshot; generation and regeneration evidence are recorded in the subsequent logs.
- Corrected inherited Batch33/3201–3300 headings in Batch36 audit Markdown/contact sheets/generator; source audit JSON and source hashes remain unchanged.

## Git and project state
- No app source code, active learning UI, active mapping, or public GitHub repository was changed.
- Existing tracked START_HERE.md modification and prior untracked handoffs were observed and left untouched; this handoff is added separately.

## Next step
Start Batch37 (3601–3700) from the current source/APKG and scene-design state. Re-run source integrity and active/v34 overlap checks, render all 100 source images, inspect them, enlarge at most 24 candidates, then select at most 12 true target-sense mismatches. Freeze prompts and hashes before generation. Do not activate v34.

## Key hashes
- v34 archive SHA-256: 2af12365ba6fa2fdbe0f981d2165374fc0a4a8ab7d555e8b371a4fe82c410d9f
- v34 manifest SHA-256: d534d90a631923b0185d584c7bcf1d4987aa7a0385fb70d650613b200cb3bcfe
- independent verifier report SHA-256: b77c09d09b55c7ea88685d83908002a1b80ccdfd5bab5eb3d1e478943816cebe
- final release gate SHA-256: 8b5b37933a280d368e555b50670c27b7f08f1c5ed8e8589ca4f2cb75147a6647
- active ledger SHA-256: f87b2cf6df1c4872239789d7a79c0dc51d7cba80ac0ee4e56a64386fa7776774
- active index SHA-256: c3b05280d2aeda6f218b07aa9d23e60222cc8343dd5e29f407d3e101b37a7633
