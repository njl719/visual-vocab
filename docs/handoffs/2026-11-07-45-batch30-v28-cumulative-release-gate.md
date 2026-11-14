# Visual Vocab handoff 45: Batch 30 cumulative v28 release gate

Date: 2026-11-07

## Objective and scope
Continue the 6,529-word Visual Vocab project. Preserve exact source word IDs and target senses, original SVG fallbacks, the APKG and native Anki collection, active consensus ledger and active index. Batch 30 contributes 12 staged image alternatives only. Nothing is activated.

## Batch 30 selection
- Source range: book order 2901–3000, 100 rows revalidated.
- Priority set: 12 words; remaining 88 deferred without implicit approval.
- Selected words: sample, sandwich, satellite, ultraviolet, umbrella, unanimous, uncover, valve, wagon, waist, wake, yawn
- Source-to-target mismatches were the selection driver; APKG frequency was recorded as context, not used as the sole criterion.

## Image production and review
- 12/12 Adobe Firefly assets recovered using asset IDs, request IDs, output URLs and download URLs.
- PNGs: 1728x1344 RGB; full decode and PNG chunk CRC checks passed 12/12.
- sample-v1 is preserved but superseded because it had a conspicuous dark navy footer band. sample-v2 is the selected full-bleed alternative.
- Manual visual-semantic review: 12/12 approved. yawn is medium-confidence because a close-up open mouth can be read as a scream without context; keep this note visible in future user testing.
- Independent technical audit: PASS. Compared 12 candidates against 135 active images and 133 v27 cumulative images: 3,216 candidate/reference comparisons, zero near-duplicate flags, zero exact pixel duplicates; 66 pairwise candidate comparisons, zero flags.
- WebP conversion: 12/12 PASS, quality=90/method=6, mean PSNR 42.266019 dB, minimum 38.691903 dB, max dHash drift 2 bits.

## Cumulative v28 package
- 133 v27 images carried forward byte-for-byte + 12 Batch30 images = 145 image assets.
- ZIP members: 147 (manifest, README and 145 WebP assets).
- Pack ID: redbook-expansion-priority-replacements-v28-merge
- Version: 28.0.0
- Archive: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v28-merge-20261107\priority-replacements-v28-merge.zip
- Archive bytes: 18074368
- Archive SHA-256: 6adb19cffefc5f552be9e463ff0b04a4cfb37b714b5f8df491df5037d1275b29
- Manifest SHA-256: cea569dcaf1ba42b0bf95e499079e2ca6fe9ae19ee7398ab83c2d7486d1078f3
- Build report SHA-256: a409db83d95116281b8e203af83dba72f8dfdd84bfa0018ce7f2d00d05e66c24
- Release gate: PASS
- Release-gate SHA-256: dafe08bc7f7616ed0e452be771251eab49f5d3e5ccb45aed34fb72a3f7429005
- State: verified_staged_not_activated

## Non-mutation and activation boundary
enabledByDefault=false; activeIndexModified=false; originalSvgModified=false; originalApkgModified=false; nativeCollectionModified=false; activeMappingChanged=false; v28Activated=false. Original SVGs remain fallbacks. No active learning UI mapping changed. Explicit user approval is required before activation.

## Evidence hashes
- Source/APKG audit: dd7abc638cea415d19053ad6037842df7a49643703efa6a6d0ae82d13ac21973
- Selection ledger: 495f95650d572d8d16a1d6e0489c28896abe5ddbf9dfeb012328c30364583b52
- Prompt ledger v1: 70c10b96ad320fb85b0b162d47421c6fcee8598c4c15817558680e7e2711ef1e
- Prompt amendment v2: a37599fb15ea02380d5ea77bd079b413271e23d38640ef9d47fe115d8a445f88
- Adobe asset provenance v2: 1c2be977bf70375f5e0150e8a8193a78145376b3994caa4c017142e29199876d
- Visual review v1: ee6d93684806663cfbeb4a9e08e702851a759aaad3404e2aa8415c48aa77d3f7
- Candidate manifest v2: 19e0b36eac5a198f0c434b1033dd9af9e346cb36e86adb630cfbb1ee780af9a8
- Technical audit v1: 0eb36778dc916fd0e1b62fab0e1513c6d922a4449d21a1770498ee205b39fd32
- WebP conversion manifest: 59646c63272e61e89d464b6481480383b9f258ebb2901cc3cb44b39bd3a5bc4e
- v27 base archive: 90d02bfec6126333bb236dc34714cf57a7720a0426dc17c12a10df5a09299216
- APKG: fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58
- Native collection: 57a5b2f50655027cfd989b59a81af03c7a7f068cc5dc95b34ce0a805bb48efbc
- Active consensus ledger unchanged: f87b2cf6df1c4872239789d7a79c0dc51d7cba80ac0ee4e56a64386fa7776774
- Active index unchanged: c3b05280d2aeda6f218b07aa9d23e60222cc8343dd5e29f407d3e101b37a7633

## Key paths
- Candidate PNGs: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch30-candidates\attempts-fullres-v1
- Contact sheet: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch30-candidates\batch30-generated-contact-sheet-v2.png
- Manual review: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch30-candidates\batch30-visual-review-v1.md
- Technical audit: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch30-candidates\previews\batch30-technical-audit-v1.md
- WebP assets and conversion evidence: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch30-candidates\conversion-v1
- v28 package: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v28-merge-20261107\package
- v28 archive: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v28-merge-20261107\priority-replacements-v28-merge.zip
- Build report: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v28-merge-20261107\PACK_BUILD_REPORT.json
- Release gate: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v28-merge-20261107\RELEASE_GATE_BATCH30.json
- This handoff: C:\Users\南金林\Desktop\Visual Vocab\docs\handoffs\2026-11-07-45-batch30-v28-cumulative-release-gate.md

## Next step
Continue with Batch 31 (book order 3001–3100) from the current source, first revalidating its word IDs, exact target senses, source SVGs, APKG links and current v28 base. Do not regenerate Batch30 assets or repeat passed audits unless a concrete defect or changed source hash appears. Do not activate v28 without explicit user approval.
