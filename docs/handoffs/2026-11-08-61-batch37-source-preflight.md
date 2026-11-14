# Visual Vocab handoff 61: Batch37 source/APKG preflight

Date: 2026-11-08

## Result
Batch37 (3601–3700) source/APKG preflight PASS. All 100 word identities, current target senses, source SVG hashes, scene-design layer counts and APKG note identities were checked read-only. Native Anki SQLite integrity is ok.

## Counts
- Source rows: 100/100.
- Three-layer scene designs: 100/100.
- Original SVG hashes: 100 unique.
- Active consensus mappings in this batch: 0.
- Existing v34 staged entries in this batch: 0.
- Exact memory-cue/target string matches: 86/100; this is a string diagnostic, not a semantic QA decision.
- All four Edge source contact sheets rendered and all 100/100 images loaded.

## Evidence
- Audit JSON SHA-256: 6a9e535175e81d10f1efe3e6a62d417cca378f30bdda8cff18dcb22d532ac38a
- Audit Markdown SHA-256: c10242ae8d244ec393ea8fe58ee217f2fd186632235218eab2c91b73c312db3e
- Script: .local/image-audit/generated/20261108/audit_batch37_sources_and_build_sheets_v1.py.
- Four contact sheets: batch37-source-contact-sheet-01.html through -04.html in batch37-candidates.

## Non-mutation
- v34 archive/release gate validated as the cumulative base.
- Active ledger/index, APKG, native collection, original SVGs and learning history were not modified.
- No image generation or selection was part of this source preflight.

## Next
Enlarge and inspect up to 24 high-risk source images; select at most 12 true target-sense mismatches; freeze exact prompts and hashes before generation.

