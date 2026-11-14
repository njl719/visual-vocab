# Visual Vocab handoff 65: Batch39 v37 independent gate

Date: 2026-11-08

## Result

Batch39 (book order 3801–3900) is complete. The current source/APKG audit verified 100/100 word identities, target senses, APKG note IDs/book order, POS compatibility and original SVG SHA-256 bindings. Native Anki SQLite integrity is `ok`.

All 100 original SVG scenes were screened; 24 higher-risk candidates were enlarged; 12 clear target-sense mismatches were selected and 88 were deferred without changing their originals. One pre-existing active mapping and one v36 package entry occur in this source range; `rid` is the pre-existing v36 overlap and was excluded from the new selection.

Final visual-semantic review approved 12/12 images for staged use only. All 12 are high confidence. `even` v1 was rejected because the child was placed inside a box; the corrected v2 (seed 4902) was accepted. The v2 image is slightly glossier than the other 11 but remains within the same 2.5D clay/pastel illustration family.

Cumulative v37 contains 253 staged alternatives: 241 inherited from v36 byte-for-byte plus 12 Batch39 images. Build gate and independent verifier both PASS. NOT ACTIVATED.

## Selected words and source/APKG evidence

| Word | Book order | Target sense | APKG total / selected-sense hits |
|---|---:|---|---:|
| for | 3854 | （表示对象、用途等）给，对，供 | 1575 / 442 |
| even | 3850 | （强调出乎意料）甚至，连，即使 | 218 / 188 |
| look | 3859 | 看；瞧 | 130 / 40 |
| art | 3832 | 艺术，美术（尤指绘画、雕刻、雕塑） | 99 / 55 |
| body | 3826 | 身体；躯体 | 48 / 33 |
| artist | 3838 | 艺术家；（尤指）画家 | 46 / 42 |
| foreign | 3857 | 外国的 | 36 / 35 |
| event | 3851 | 发生的事情；（尤指）重要事情，大事 | 34 / 20 |
| draw | 3804 | （用铅笔、钢笔或粉笔）画，描绘，描画 | 32 / 4 |
| article | 3834 | （报刊上的）文章，论文，报道 | 30 / 28 |
| artifact | 3836 | 人工制品，手工艺品（尤指有历史或文化价值的） | 26 / 26 |
| drawing | 3807 | 图画；素描画 | 24 / 24 |

APKG hit counts were used as a secondary prioritization signal, not as a substitute for visual-semantic correctness. The source audit reports exact APKG target-sense matches for all 100 rows and 100/100 POS compatibility. Memory cues contain the complete exact target sense in 80/100 rows; the remaining 20 require semantic inspection and were not automatically rejected.

## Visual and technical evidence

- Source/APKG: 100/100 identities, target senses, note IDs/book order and current SVG hashes verified; native SQLite integrity ok.
- Selection: 12 selected, 88 deferred; frozen prompt integrity PASS; 11 v1 prompts and one separately versioned `even` v2 prompt.
- Final PNGs: 12/12; 1728×1344; PNG chunk CRC, full decode, SHA-256 and dimensions verified.
- Visual review: 12/12 approved for staging only; all high confidence. The final review sheet is `batch39-final-visual-review-v1.png`.
- Rejected evidence: `even-3902.png` retained with hash and rejection reason; final asset is `even-4902-reroll-v2.png`.
- Duplicate screening: 4,512 comparisons against 135 active images + 241 v36 staged images; 66 pairwise comparisons; zero near/exact duplicate flags.
- WebP conversion: lossless=True; mean/min PSNR 99.0 dB; maximum dHash drift 0 bits.
- v37 ZIP: 255 members (253 WebP + manifest + README); all 241 v36 image bytes preserved exactly.
- Independent verifier recomputed archive/member integrity, source SVG/APKG bindings, final prompt/seed provenance, bilingual cue bindings, duplicate screening, WebP fidelity and activation boundary.

## Build-script corrections recorded

The initial Batch39 v37 build script contained count mismatches. The run was stopped by its own guards; no partial v37 output was produced by that failed run. The corrected v3 builder was then executed successfully.

- The v36 base ZIP has 243 members (241 images + manifest + README), not 255.
- The v37 manifest contains 253 images, not 241.
- The v37 release gate records 255 ZIP members, 253 images, 241 carried-forward images and 12 new images.
- The independent verifier was separately corrected to distinguish the pre-existing v36 `rid` entry from the 12 new Batch39 entries. It now verifies the new selected set exactly while requiring the pre-existing `rid` entry to remain carried forward.

## Package and evidence

- ZIP: `.local/image-audit/generated/20261108/priority-replacements-v37-merge-20261108/priority-replacements-v37-merge.zip`
- Manifest: same folder `package/manifest.json`
- Build report: `PACK_BUILD_REPORT.json`
- Build gate: `RELEASE_GATE_BATCH39.json`
- Independent report: `INDEPENDENT_VERIFY_V37.json`
- Final gate: `FINAL_RELEASE_GATE_V37.json`
- Builder: `.local/image-audit/generated/20261108/batch39-candidates/build_batch39_v37_gated_v3.py`
- Independent verifier: `.local/image-audit/generated/20261108/batch39-candidates/verify_v37_independently_v3.py`
- Batch39 source audit, selection, prompts, regeneration, provenance, visual review, contact sheets and final PNGs are under `.local/image-audit/generated/20261108/batch39-candidates/`.

## Key hashes

- v37 archive SHA-256: `bfd1bd6ad0224b85dc46cf7952db4deac0595c165d9cbbf9af71bc468bc78a80`
- v37 manifest SHA-256: `971b5b0472c249317b66e8e60e06edfb752a4bf4e335ef4229e8a90376af9bf0`
- independent verifier script SHA-256: `aa1d3267ad0578c32683056421f063df0c2de34d3acf1526cd10ee0aa2303850`
- independent report SHA-256: `66ebafe0551c33261abfe652230a9d6ec1b9eb2692de82e640c2e4314615918a`
- final release gate SHA-256: `995b22ff4bd9f12a4a093a0d50ca89159290af67a0095632516669c97e778925`
- v36 base archive SHA-256: `9e4a09fd3a1dbab7cb1ebb6c85ea400db6b4d94cae92f50ac4c388296aa408a9`
- active ledger SHA-256: `f87b2cf6df1c4872239789d7a79c0dc51d7cba80ac0ee4e56a64386fa7776774`
- active index SHA-256: `c3b05280d2aeda6f218b07aa9d23e60222cc8343dd5e29f407d3e101b37a7633`
- source APKG SHA-256: `fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58`
- native Anki collection SHA-256: `57a5b2f50655027cf989b59a81af03c7a7f068cc5dc95b34ce0a805bb48efbc`

## GitHub and non-mutation boundary

- Connected GitHub identity: `njl719`.
- Repository: `designfuchen/word-atlas`, public; connected account permissions are `pull=true`, `push=false`.
- No push, PR, public upload or remote mutation was attempted.
- Redbook-derived source vocabulary, APKG, native collection, candidate assets and audit evidence remain private under `.local/`; they are not to be uploaded to the public repository.
- Active consensus ledger and active index hashes unchanged.
- All 100 original source SVGs, APKG, native collection and learning history unchanged.
- All 253 candidate images remain staged; `enabledByDefault=false`; no production activation. Activation requires explicit user approval.
- Preserve the existing uncommitted worktree. Do not reset, clean or push.

## Next step

Start Batch40 (book order 3901–4000) by inspecting any existing local Batch40 artifacts before creating work. Continue from the highest verified checkpoint; if no valid source audit exists, re-run source identity, POS/target-sense, original SVG hash, active/v37 overlap and native collection integrity checks. Screen all 100 original scenes, enlarge at most 24 candidates, select at most 12 true target-sense mismatches, freeze prompts before generation, then perform visual-semantic review, technical/duplicate audit, WebP conversion and an independent v38 release gate. Do not activate v37 or v38.
