# Visual Vocab handoff 64: Batch38 v36 independent gate

Date: 2026-11-08

## Result
Batch38 (book order 3701–3800) is complete. The current source/APKG audit verified 100/100 word identities and source SVG hashes; the native Anki SQLite integrity check is ok. All 100 source scenes were screened, 24 higher-risk candidates were enlarged, 12 target-sense mismatches were selected, and 88 words were deferred without changing their originals.

Final visual-semantic review approved 12/12 for staged use only. Eleven images are high confidence; stranger is medium confidence because unfamiliarity is inferred from the first-meeting interaction rather than directly observable. Except v1 was rejected; the frozen v2 (seed 3813) is the accepted final asset.

Cumulative v36 contains 241 staged alternatives: 229 inherited from v35 byte-for-byte plus 12 Batch38 images. The independent verifier and final release gate both PASS. NOT ACTIVATED.

## Selected words and source/APKG evidence

| Word | Book order | Frozen target sense | Visual confidence | APKG total / selected-sense hits |
|---|---:|---|---|---:|
| bring | 3789 | 带…到某处；带来；取来 | high | 79/12 |
| down | 3797 | 向下；朝下；在下面 | high | 80/4 |
| worry | 3776 | 担心；担忧；发愁 | high | 25/13 |
| worse | 3777 | 更差的；更糟的；更坏的 | high | 18/6 |
| stranger | 3760 | 陌生人 | medium | 15/15 |
| stream | 3763 | 小河；溪 | high | 16/0 |
| core | 3703 | 最重要的部分；核心；要点；精髓 | high | 12/3 |
| couple | 3790 | 两人；两件事物 | high | 11/2 |
| except | 3722 | （用于所言不包括的人或事物前）除…之外 | high | 10/8 |
| trick | 3769 | 诡计；花招；骗局；把戏 | high | 10/4 |
| correspond | 3708 | 相一致；符合 | high | 16/16 |
| monitor | 3748 | 显示屏；监视器；（计算机）显示器 | high | 7/0 |

APKG hit counts were used as a secondary prioritization signal, not as a substitute for visual-semantic correctness. Stream and monitor have zero selected-sense hits in the APKG audit but were retained because the original scenes did not express the selected source sense and the new visual anchors directly do so.

Worldwide was excluded from image selection because the source POS and APKG POS disagree; it remains a metadata-review issue, not a generated-image candidate.

## Visual and technical evidence
- Source/APKG: 100/100 identities and current SVG hashes verified; native SQLite integrity ok.
- Selection: 12 selected, 88 deferred; frozen prompt ledger integrity PASS; 11 v1 prompts and one separately versioned except v2 prompt.
- Final PNGs: 12/12; 1728×1344; PNG chunk CRC, full decode, SHA-256 and dimensions verified.
- Visual review: 12/12 approved for staging only; stranger medium confidence, all other items high confidence.
- Duplicate screening: 4,368 comparisons against 135 active images + 229 v35 staged images; 66 pairwise comparisons; zero near/exact duplicate flags.
- WebP conversion: lossless=True; mean PSNR 99.0 dB; minimum 99.0 dB; maximum dHash drift 0 bits.
- v36 ZIP: 243 members (241 WebP + manifest + README); all 229 v35 image bytes preserved exactly.
- Independent verifier recomputed archive/member integrity, source SVG/APKG bindings, final prompt/seed provenance, bilingual cue bindings, duplicate screening, WebP fidelity and activation boundary.
- 75 legacy entries inherited from v35 predate per-item activation flags. They were preserved byte-for-byte; the v35 independent gate and v36 package-level disabled flags remain authoritative. The 12 Batch38 additions carry explicit per-item disabled flags.

## Extra attempt / authoritative review
- except-4809-v2.png (seed 4809) is an extra, unselected attempt retained with hash and request provenance in batch38-extra-attempt-log-v1.json; it is not included in v36.
- batch38-contact-sheet-v2.jpg is a scratch comparison sheet containing that extra attempt.
- Authoritative final review sheet: batch38-final-visual-review-v1.png; authoritative final except asset: except-3813-reroll-v2.png (seed 3813).

## Package and evidence
- ZIP: .local/image-audit/generated/20261108/priority-replacements-v36-merge-20261108/priority-replacements-v36-merge.zip
- Manifest: same folder package/manifest.json
- Build report: PACK_BUILD_REPORT.json
- Build gate: RELEASE_GATE_BATCH38.json
- Independent report: INDEPENDENT_VERIFY_V36.json
- Final gate: FINAL_RELEASE_GATE_V36.json
- Independent verifier: .local/image-audit/generated/20261108/batch38-candidates/verify_v36_independently_v1.py
- Batch38 source audit, selection, prompts, regeneration, provenance, visual review, technical audit, conversion and contact sheets are under .local/image-audit/generated/20261108/batch38-candidates/.

## Non-mutation and activation boundary
- Active consensus ledger and active index hashes unchanged.
- All 100 original source SVGs unchanged.
- Source APKG, native Anki collection and learning history unchanged.
- All 241 candidate images remain staged; enabledByDefault=false; no production activation and no public GitHub upload.
- Activation requires explicit user approval.

## Key hashes
- v36 archive SHA-256: 9e4a09fd3a1dbab7cb1ebb6c85ea400db6b4d94cae92f50ac4c388296aa408a9
- v36 manifest SHA-256: afdf88afd906391a0360101829b192ac2c3fee0e72daa92941533c90ea022931
- independent verifier report SHA-256: 2e1ce0ea230eb71cb6ec031c9bd9bb2909f844a52f3324433c713fb9be9d780c
- final release gate SHA-256: 5711e81dd06da0173a266894c19e25553444bb4167bb56167a781834beda9cef
- v35 base archive SHA-256: 519ee142e513387d0818486747671bc36d5e95ad0ac45fda2eda2fc72de652e9
- active ledger SHA-256: f87b2cf6df1c4872239789d7a79c0dc51d7cba80ac0ee4e56a64386fa7776774
- active index SHA-256: c3b05280d2aeda6f218b07aa9d23e60222cc8343dd5e29f407d3e101b37a7633

## Next step
Start Batch39 (book order 3801–3900) from the current source/APKG/scene state. Re-run source identity, POS/target-sense, original SVG hash, active/v36 overlap and native collection integrity checks; screen all 100 original scenes, enlarge at most 24 candidates, select at most 12 true target-sense mismatches, and freeze prompts before generation. Do not activate v36.
