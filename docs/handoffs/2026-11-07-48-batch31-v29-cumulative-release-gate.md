# Visual Vocab handoff 48: Batch 31 cumulative v29 release gate

Date: 2026-11-07

## Objective and scope
Continue the 6,529-word Visual Vocab project. Preserve exact source word IDs and target senses, original SVG fallbacks, the APKG and native Anki collection, active consensus ledger and active index. Batch31 contributes 12 staged image alternatives only. Nothing is activated.

## Batch 31 source preflight
- Source range: b031-3001-3100; 100 rows.
- Source/APKG identity, exact target sense, source SVG and note ID validation: 100/100 PASS.
- Native Anki SQLite integrity: ok.
- Active mappings in Batch31: 0/100; existing v28 entries in Batch31: 0/100.
- Source design layers: 100/100 have three layers; complete target-sense memory cue: 86/100.
- Priority set: 12 words; remaining 88 explicitly deferred.
- Selected words: fake, fame, family, famine, fantastic, fantasy, rebellion, recede, receipt, recipient, recipe, recite

## Image generation and review
- 12/12 Adobe Firefly assets resolved with request IDs, asset IDs, download URLs and local SHA-256 provenance.
- Two concrete semantic defects were corrected through immutable prompt amendments:
  - fake-v1 was too subtle; fake-v2 shows peeling gold paint and exposed gray imitation core.
  - rebellion-v1 resembled a generic demonstration; rebellion-v2 uses a royal palace, fallen crown and snapped chain to depict an uprising.
- 12/12 final candidate PNGs: 1728x1344 RGB, full decode and PNG chunk CRC passed.
- Manual visual-semantic review: 12/12 approved. Medium-confidence notes remain for famine, fantastic and recede; details are recorded in the review report.
- Independent technical audit: PASS. Compared 12 candidates against 135 active images and 145 cumulative v28 images: 3,360 candidate/reference comparisons, zero near-duplicate flags, zero exact pixel duplicates; 66 pairwise candidate comparisons, zero flags.
- WebP conversion: 12/12 PASS, quality=90/method=6, mean PSNR 42.511926 dB, minimum 39.867260 dB, max dHash drift 1 bits.

## Cumulative v29 package
- 145 v28 images carried forward byte-for-byte + 12 Batch31 images = 157 image assets.
- ZIP members: 159 (manifest, README and 157 WebP assets).
- Pack ID: redbook-expansion-priority-replacements-v29-merge
- Version: 29.0.0
- Archive: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v29-merge-20261107\priority-replacements-v29-merge.zip
- Archive bytes: 19582375
- Archive SHA-256: c4c73def745d1e32cefff8060f221abbf2c0104ba5f2d865891c324ff88949ce
- Manifest SHA-256: 06684e315ec0f66c46ab84171326d50d3a19442dcf57cf9f4af842bf1a6346fe
- Build report SHA-256: 66d1dde3438514930e94d66f91c180b45c27da5b5cd452c1a4ac6bce962c3643
- Release gate: PASS
- Release-gate SHA-256: ec32035d76b1dc8eee07876dbb27255899ef71267c984f195f3c8351d17617c9
- State: verified_staged_not_activated

## Non-mutation and activation boundary
enabledByDefault=false; activeIndexModified=false; originalSvgModified=false; originalApkgModified=false; nativeCollectionModified=false; activeMappingChanged=false; v29Activated=false. Original SVGs remain fallbacks. No active learning UI mapping changed. Explicit user approval is required before activation.

## Evidence hashes
- Source/APKG audit: 11dd93069d1e9d2220231912855df6bb13b0d08ad5d8a50b141488ba9b9ce323
- Selection: 4e7b657c6e2a7d8e08ed4acbe0b773213118af46b71b7445bc1738f483d58a80
- Prompt ledger v1: 03a66ff37dbb8b1ccfb7b7f43b4d03e18da776db3ae42eeac1b84f9d051f6bb0
- Prompt amendment v2: 2e5ced0d29e40129e3003783b8207260b59dfb4940daca4cd6541a6e2afc3f59
- Prompt amendment v3: 0a89b516bf122bee863f7947123002a99351add8742f0c6e1ad9999e189df67f
- Prompt integrity v1/v2/v3: 4d9d85f0613437b5af8cacdc9dccc006e8299cb4d1234f24e14f46ef77193a55 / b775329796f946e772b69d2acaf311521c453f3143f59a4d1a04ec2395d98556 / 1d2ecb11375471c219662662265f21fc8a8f60b93a34b402000ae15a6cc5aa94
- Adobe asset provenance v3: 133adc0a132c7e660eb82ed1b948c845146aa72457ec46c418473c1e17920d67
- Visual review: 28a3f00a72c27d91ba791b7d45eee194d7395f803a0ad4909582a3a25d21c983
- Candidate manifest: 3e1377a519e8147527e9247851c1faf0cda3de7ca7925ae2dc629b545b1e3f84
- Technical audit: 9e75f7edfe7a4450021c90e4b19e9917e4a9c7e7f08e6dae0deb79ab27b2a034
- WebP conversion manifest/report: af952d8871106f48058909e6a2cac6d8d75afe4057019bb6a3abf2368306cc0b / ebeaa3dafad4ca38a49a89fcf326f270d2584a2cfee9d76c83de6f51a17e769e
- v28 base archive: 6adb19cffefc5f552be9e463ff0b04a4cfb37b714b5f8df491df5037d1275b29
- APKG: fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58
- Native collection: 57a5b2f50655027cfd989b59a81af03c7a7f068cc5dc95b34ce0a805bb48efbc
- Active consensus ledger unchanged: f87b2cf6df1c4872239789d7a79c0dc51d7cba80ac0ee4e56a64386fa7776774
- Active index unchanged: c3b05280d2aeda6f218b07aa9d23e60222cc8343dd5e29f407d3e101b37a7633

## Key paths
- Batch31 candidate PNGs: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch31-candidates\attempts-fullres-v1
- Contact sheet: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch31-candidates\batch31-generated-contact-sheet-v3.png
- Visual review: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch31-candidates\batch31-visual-review-v1.json
- Technical audit: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch31-candidates\previews\batch31-technical-audit-v1.json
- WebP assets and conversion evidence: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch31-candidates\conversion-v1
- v29 package: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v29-merge-20261107\package
- v29 archive: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v29-merge-20261107\priority-replacements-v29-merge.zip
- Build report: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v29-merge-20261107\PACK_BUILD_REPORT.json
- Release gate: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v29-merge-20261107\RELEASE_GATE_BATCH31.json
- This handoff: C:\Users\南金林\Desktop\Visual Vocab\docs\handoffs\2026-11-07-48-batch31-v29-cumulative-release-gate.md

## Next step
Continue with Batch32 (book order 3101–3200) from the current source, first revalidating word IDs, exact target senses, source SVGs, APKG links and the current v29 base. Do not regenerate Batch31 assets or repeat passed audits unless a concrete defect or changed source hash appears. Keep all alternatives staged and disabled; do not activate without explicit user approval.
