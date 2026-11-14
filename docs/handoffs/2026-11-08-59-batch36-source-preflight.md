# Visual Vocab handoff 59: Batch36 source/APKG preflight

Date: 2026-11-08

## Trusted base
Batch35 completed as cumulative v33 with 205 staged images and independent verifier PASS; not activated. See `docs/handoffs/2026-11-08-58-batch35-v33-independent-gate.md`.

## Batch36 preflight
- Range: `b036-3501-3600`; status `batch36_source_and_apkg_revalidation_pass_visual_review_required`.
- Verified source/APKG rows: 100/100; native SQLite integrity: `ok`.
- Active mappings in range: 5; existing v33 staged entries in range: 0.
- Three-layer scene designs: 100/100; literal exact-target cue matches: 86/100 (string diagnostic only).
- Audit JSON SHA-256: `f40c9af4fe586ce12b544a6c3c4b9bdba08a2cffba5c8e137c8251279c70c247`; Markdown SHA-256: `c8e732b5112f0435f88160739bd7be4ff0b75b448bc37c9943b3b7b3211ccf4a`.

## Evidence
- Script: `.local/image-audit/generated/20261108/audit_batch36_sources_and_build_sheets_v1.py`.
- Audit JSON: `.local/image-audit/generated/20261108/batch36-candidates/batch36-current-source-apkg-audit-v1.json`.
- Audit Markdown: `.local/image-audit/generated/20261108/batch36-candidates/batch36-current-source-apkg-audit-v1.md`.
- Four contact sheets: `batch36-source-contact-sheet-01.html` through `-04.html` in the same candidate directory.

## Next step
Render and inspect all four source contact sheets; enlarge up to 24 high-risk candidates; select at most 12 true target/scene mismatches; freeze exact prompts and hashes before generation. No source SVG, APKG, active mappings, learning history or public GitHub data may be changed.

## Runtime note
Desktop Commander reported 99% monthly usage consumed during this session. Batch36 source audit completed if this handoff exists; no generation or background continuation is claimed.

## Metadata correction
- Corrected inherited Batch33/3201–3300 headings in the Batch36 audit Markdown, source-contact-sheet HTMLs and generator to Batch36/3501–3600. Source audit JSON and all source hashes remain unchanged.
