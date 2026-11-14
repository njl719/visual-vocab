# Visual Vocab handoff 50: Batch 32 cumulative v30 release gate

Date: 2026-11-07

## Objective and scope
Continue the 6,529-word Visual Vocab expansion. Preserve exact source word IDs and target senses, original SVG fallbacks, APKG/native Anki collection, active consensus ledger and active index. Batch32 contributes 12 staged image alternatives only. Nothing is activated.

## Batch32 source preflight
- Source range: b032-3101-3200; 100 rows.
- Source/APKG identity, exact target sense, source SVG and note ID validation: 100/100 PASS.
- Native Anki SQLite integrity: ok.
- The sole pre-existing active/v29 mapping in Batch32 is devote (1/100); it is preserved and excluded.
- 100/100 source designs contain three layers; complete target-sense memory cues: 86/100.
- Priority set: 12 words; remaining 88 explicitly deferred.
- Selected words: blame, miss, traffic, hormone, pregnant, tissue, blade, blaze, around, liquid, spray, squeeze

## Image generation and review
- 12/12 Adobe Firefly assets resolved with request IDs, asset IDs, download URLs and local SHA-256 provenance.
- 12/12 final candidate PNGs: 1728x1344 RGB, full decode and PNG chunk CRC passed.
- Manual visual-semantic review: 12/12 approved. Eleven high-confidence; hormone medium-confidence because the endocrine-system illustration is semantically correct but more diagrammatic than an everyday scene.
- Independent technical audit: PASS. Compared 12 candidates against 135 active images and 157 cumulative v29 images: 3,504 candidate/reference comparisons, zero near-duplicate flags, zero exact pixel duplicates; 66 pairwise candidate comparisons, zero flags.
- WebP conversion: 12/12 PASS, quality=90/method=6, mean PSNR 42.128138 dB, minimum 40.386556 dB, max dHash drift 2 bits.

## Cumulative v30 package
- 157 v29 images carried forward byte-for-byte + 12 Batch32 images = 169 image assets.
- ZIP members: 171 (manifest, README and 169 WebP assets).
- Pack ID: redbook-expansion-priority-replacements-v30-merge
- Version: 30.0.0
- Archive: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v30-merge-20261107\priority-replacements-v30-merge.zip
- Archive bytes: 21185109
- Archive SHA-256: ee78220c82a2964459e9bc338ac26f62d23dfee7e942bdcd0c0ba36f8716d66a
- Manifest SHA-256: c76772eb3404570faf855dd38be63e6efafbb63e816e1faf72130f0530c245cb
- Build report SHA-256: 3d15dc408bc1501ffcfd7101176fd6f10a71a69f40984d8e9b37f2c276e49298
- Release gate: PASS
- Release-gate SHA-256: 5307f4b998540a80d0187562b47f5760e270f9fa4ae676c3565fafba280f5c27
- State: verified_staged_not_activated

## Non-mutation and activation boundary
enabledByDefault=false; activeIndexModified=false; originalSvgModified=false; originalApkgModified=false; nativeCollectionModified=false; activeMappingChanged=false; v30Activated=false. Original SVGs remain fallbacks. No active learning UI mapping changed. Explicit user approval is required before activation.

## Evidence hashes
- Source/APKG audit: 8fdde1f6512fa2e974459368a673949f02e0cd33893ab0a83366b74f4e6e5d2d
- Selection: f5c635f2cde4144b14c23b5430d1fc4551d02f155dd14601c2bd491e7502efea
- Prompt ledger: e980b72cd6db851a187030c7e371719f05bbf7ec1ccc1241c466ad12ffe7123b
- Prompt integrity: b21b43ac01b7a3c86b6262e48942bb5bba16f0a1a5293edbdb4db5cecea74e0a
- Adobe asset provenance: e8e14a06797a2387f78fa41fd35ba4b1adf980ccb09fdf73302cfaf0abba87ba
- Visual review: 1dacf41110d435d45d3f5424f26e1e8b9f10a08023863709e6c6ea90079e2655
- Approved list: 9147c49487f6fec1c0bb84b862ce2623b00645c9b56a9aa9304b8a9d2814e69e
- Candidate manifest: ce1aeae19caa979406908328a578f8beb35c79f1fc07854d58d9ab6aeee79697
- Technical audit: d72cee64d88453758213881cdcdaacf49ccf6b869061af892707e0ad1ce65bed
- WebP conversion manifest/report: b0ced38f26b72cffa35e93880b33590d30f3a73c68619ba2adfd645659aeeae9 / 05329bca8068f058d1c11bf8d1f398ddfa3ada74aee672f8b1d5fba8a6fbe714
- v29 base archive: c4c73def745d1e32cefff8060f221abbf2c0104ba5f2d865891c324ff88949ce
- APKG: fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58
- Native collection: 57a5b2f50655027cfd989b59a81af03c7a7f068cc5dc95b34ce0a805bb48efbc
- Active consensus ledger unchanged: f87b2cf6df1c4872239789d7a79c0dc51d7cba80ac0ee4e56a64386fa7776774
- Active index unchanged: c3b05280d2aeda6f218b07aa9d23e60222cc8343dd5e29f407d3e101b37a7633

## Key paths
- Batch32 candidate PNGs: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch32-candidates\attempts-fullres-v1
- Contact sheet: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch32-candidates\batch32-generated-contact-sheet-v1.png
- Visual review: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch32-candidates\batch32-visual-review-v1.json
- Technical audit: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch32-candidates\previews\batch32-technical-audit-v1.json
- WebP assets and conversion evidence: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch32-candidates\conversion-v1
- v30 package: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v30-merge-20261107\package
- v30 archive: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v30-merge-20261107\priority-replacements-v30-merge.zip
- Build report: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v30-merge-20261107\PACK_BUILD_REPORT.json
- Release gate: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v30-merge-20261107\RELEASE_GATE_BATCH32.json
- This handoff: C:\Users\南金林\Desktop\Visual Vocab\docs\handoffs\2026-11-07-50-batch32-v30-cumulative-release-gate.md

## Next step
Continue with Batch33 (book order 3201–3300) from the current source. First revalidate word IDs, exact target senses, source SVGs, APKG links and the current v30 base. Do not regenerate Batch32 assets or repeat passed audits unless a concrete defect or changed source hash appears. Keep all alternatives staged and disabled; do not activate without explicit user approval.
