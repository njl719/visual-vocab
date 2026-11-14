# Visual Vocab handoff 44: Batch 29 cumulative v27 release gate

Date: 2026-11-07

## Objective and scope
Continue the 6,529-word Visual Vocab project. Preserve the current source vocabulary, target-sense mapping, original SVG fallbacks, APKG/native Anki collection, active consensus ledger and active index. This step completes Batch 29 and stages a cumulative candidate package only.

## Completed
- Revalidated current source/APKG references for 100 source rows before image selection.
- Recovered the exact 12 Adobe Firefly assets through Adobe GenAI asset records and download URLs. Prior short-URL local copies were incomplete; they remain preserved separately and are not used as final candidates.
- Full-resolution PNG integrity: 12/12; PNG chunk CRCs and full decode verified; all 1728x1344 RGB; per-file SHA-256 recorded.
- Prompt provenance corrected: if-v2 was excluded because its exact prompt could not be recovered and the earlier candidate manifest had reused a v1 prompt hash. if-v3 is selected with exact prompt/negative-prompt/seed provenance. gender-v2 prompt and output URL are preserved; its Firefly request ID was not recovered and is explicitly recorded as unavailable.
- Manual visual contact-sheet review: 12/12 passed. Full-resolution handle was also inspected. gender, handle and obesity are medium-confidence semantic cues; see the supplemental review.
- Independent technical audit: PASS. 12 candidates compared against 135 active images and 121 v26 cumulative images: 3,072 reference comparisons, zero near-duplicate flags, zero exact pixel duplicates; 66 pairwise candidate comparisons, zero flags.
- WebP conversion: 12/12 PASS at quality 90/method 6; mean PSNR 41.29084 dB; minimum 38.79507 dB; maximum dHash drift 3 bits.
- Cumulative v27 package: 121 v26 images carried forward byte-for-byte + 12 Batch29 alternatives = 133 image assets. ZIP contains 135 entries including manifest and README. ZIP CRC and every payload hash were rechecked.
- Independent release gate: PASS.

## Batch 29 words
if, machine, lack, gender, illegal, main, handle, paper, pain, obesity, hand, labour

## Release result
- Pack ID: redbook-expansion-priority-replacements-v27-merge
- Version: 27.0.0
- Package directory: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v27-merge-20261107\package
- Archive: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v27-merge-20261107\priority-replacements-v27-merge.zip
- Archive bytes: 16718203
- Archive SHA-256: 90d02bfec6126333bb236dc34714cf57a7720a0426dc17c12a10df5a09299216
- Manifest SHA-256: 973959c7cd308a21857a718cd7d0275470fc29273ab5191d4350cb926dc3ee6b
- Build report SHA-256: fd533d40fbb0ebd47f8d735faa9194436e96b2001e0821838f98b42aa84f4371
- Release gate: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v27-merge-20261107\RELEASE_GATE_BATCH29.json
- Release-gate SHA-256: e88f64f2e86eaf52748aac2c4492f1a2c70cac8def88d2dbb3b31ca89dcb72dd
- Gate status: PASS
- Package state: verified_staged_not_activated

## Non-mutation and activation boundary
enabledByDefault=false; activeIndexModified=false; originalSvgModified=false; originalApkgModified=false; nativeCollectionModified=false; activeMappingChanged=false; v27Activated=false. Original SVGs remain fallbacks. No active learning UI mapping was changed. Explicit user approval is required before activation.

## Evidence
- Source/APKG audit: 8e200ecef0f8c28c2e5a9ed1d844175dfde81a8762c17f857b675ee185e957e8
- Candidate PNG manifest v2: 7b8ffb448cb5a098a342b453eef8e46ded904fc6a368e7073fb270a2ce546f97
- Prompt amendments v2: 8bde1872bee7e200ad344e842f02d5f2be198e3ca5b040cbf8bd812f8a244f00
- Adobe asset provenance: c2201593abdd6fb383559c337d7f7f71322a09939e779afca18fd82d7cd9ac34
- Visual review v2: f96b2a5baa9857ca2c1534e56236e424c19031b7b67e3f4bf0d80e58c1303ba6
- Manual contact-sheet review: f40794ab0b463e06568dba42a33fd754c4de985ca50afea864bb4739c8f9f092
- Technical audit: 768ef602ad0a65a8534356f486272cbd9d06fa71bccbc4008b62e04dc91d78ce
- WebP conversion manifest: ea0e424c1d8984d80d15a055c9a0131ce318118b63d306746f75657ed7710244
- v26 base archive: 240b0c842580f7715a197619b32a569cd6660a7cae3172bd47fb1d706bcf8754
- APKG: fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58
- Native collection: 57a5b2f50655027cfd989b59a81af03c7a7f068cc5dc95b34ce0a805bb48efbc
- Active consensus ledger unchanged: f87b2cf6df1c4872239789d7a79c0dc51d7cba80ac0ee4e56a64386fa7776774
- Active index unchanged: c3b05280d2aeda6f218b07aa9d23e60222cc8343dd5e29f407d3e101b37a7633

## Key paths
- Candidate PNGs: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch29-candidates\attempts-fullres-v1
- Contact sheet: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch29-candidates\batch29-generated-contact-sheet-v2.png
- Manual visual review: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch29-candidates\batch29-visual-contact-sheet-human-review-v1.md
- Technical audit: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch29-candidates\previews\batch29-technical-audit-v1.md
- WebP conversion: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch29-candidates\conversion-v1
- v27 package: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v27-merge-20261107\package
- v27 archive: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v27-merge-20261107\priority-replacements-v27-merge.zip
- Build report: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v27-merge-20261107\PACK_BUILD_REPORT.json
- Release gate: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\priority-replacements-v27-merge-20261107\RELEASE_GATE_BATCH29.json
- This handoff: C:\Users\南金林\Desktop\Visual Vocab\docs\handoffs\2026-11-07-44-batch29-v27-cumulative-release-gate.md

## Next step
Do not regenerate these 12 candidates or rerun passed audits unless a source hash changes or a concrete defect is found. The next productive step is to proceed to the next 100-word batch using the same source-first review, semantic image design, full-resolution download, prompt provenance, contact-sheet review, duplicate screening, WebP fidelity and cumulative release-gate process. Do not activate v27 unless the user explicitly approves it.
