# Batch 29 handoff 路 12 image candidates 路 2026-11-07

## Completed
- Revalidated 100/100 Batch 29 source rows against words.json, scene-design.json, scene-manifest.json and native APKG.
- Native SQLite integrity: ok; source SVG hashes 100/100 matched and unique.
- Visually reviewed four contact sheets covering all 100 original images.
- Selected 12 severe semantic mismatches; remaining 88 deferred, not approved.
- Generated and inspected 12 Adobe Firefly candidates. if, main and obesity use second versions after first-pass semantic review.
- Downloaded 12 candidates; PNG signatures and 1728x1344 dimensions validated; SHA-256 recorded.
- Generated 12-image contact sheet; browser image-load QA: 12/12.
- Original SVGs, word data, scene design, scene manifest, APKG, native collection, active consensus ledger and active index were not modified.

## Candidate review
| Word | Candidate | Review |
|---|---|---|
| if | v2 | Rain/open umbrella vs sun/closed umbrella; conditional relation visible |
| machine | v1 | Motor, gears and conveyor |
| lack | v1 | Mostly empty shelves and empty basket |
| gender | v1 | Inclusive equal-role group; contextual semantic review still needed |
| illegal | v1 | Restricted barrier, guard and prohibition symbol |
| main | v2 | Dominant broad central boulevard vs narrow side streets |
| handle | v1 | Person catches and sorts a difficult workload |
| paper | v1 | Blank sheet and curled edge |
| pain | v1 | Adult holding painful knee |
| obesity | v2 | Waist-measurement consultation; dignity/context review still needed |
| hand | v1 | Open hand; five fingers visually checked |
| labour | v1 | Blacksmith actively hammering metal |

## Evidence
- Source audit SHA-256: 8e200ecef0f8c28c2e5a9ed1d844175dfde81a8762c17f857b675ee185e957e8
- Prompt ledger SHA-256: 04cfc216932a618dd4be76a452b24a69b455f7f1191e16186f0be9621e8df058
- Candidate manifest SHA-256: 4e172e06b8aaec28806ff48abf76e42f86a2ce9831d1f9236505e6a0bb4f67f3
- Contact sheet SHA-256: 60426bc95c85b7d34beab2de2d65149ccfaa35e5fa53c432498e543fd8cd0efd
- Active consensus ledger unchanged: f87b2cf6df1c4872239789d7a79c0dc51d7cba80ac0ee4e56a64386fa7776774
- Active index unchanged: c3b05280d2aeda6f218b07aa9d23e60222cc8343dd5e29f407d3e101b37a7633

## Files
- Candidate manifest: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch29-candidates\batch29-generated-candidates-manifest-v1.json
- Contact sheet: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch29-candidates\batch29-generated-contact-sheet-v1.png
- Source audit: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch29-candidates\batch29-current-source-apkg-audit-v1.json
- Prompt ledger: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch29-candidates\batch29-image-prompts-v1.json
- Selection: C:\Users\南金林\Desktop\Visual Vocab\.local\image-audit\generated\20261107\batch29-candidates\batch29-selection-v1.json

## Release boundary and next step
None of the 12 candidates is activated in production. No active consensus mapping or cumulative release archive was changed. Next, resolve gender and obesity contextual checks, then compare candidates against exact APKG target senses at normal display size. Only after approval prepare a separate merge and run the existing release gate. Keep the other 88 deferred until separately reviewed.
