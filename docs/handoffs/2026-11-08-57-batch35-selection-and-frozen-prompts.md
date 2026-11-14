# Visual Vocab handoff 57: Batch35 selection and frozen prompts

Date: 2026-11-08

## Current trusted base
Batch34 cumulative v32 contains 193 staged images and passed its independent verifier. It remains not active. See `docs/handoffs/2026-11-08-55-batch34-v32-independent-gate.md`.

## Batch35 source and visual screening
- Range: `b035-3401-3500`; 100/100 source/APKG rows verified.
- Native Anki SQLite integrity: `None`.
- Existing active mappings in this range: 0; existing v32 staged mappings: 0.
- Three-layer scene designs: 100/100. Literal exact target phrase in memory cue: 10/100; this is a string-match diagnostic, not semantic acceptance.
- All 100 source SVGs rendered into four contact sheets; all four sheets loaded 25/25. Screened all 100 at contact-sheet scale and enlarged 24 high-risk candidates.
- Explicit false positives deferred: `between` (clock visibly lies between pen and chair) and `green` (green landscape already anchors the selected color sense). Existing clothing/fabric visuals also retained.

## Selection and prompts
- Selected 12: and, better, reproduce, space, fire, fish, tie, cloud, wet, ancestor, pollute, pollution.
- Deferred 88 without source edits.
- Selection JSON SHA-256: `d01fb3b3569cd7d3f36e5eead2d0882d12e32082a16740b75c27778f0c3627be`.
- Frozen prompt ledger SHA-256: `2996c7b285a42f87befb239693818af4091540cd13e0850b83f8a7bf8d28c81d`.
- Prompt integrity SHA-256: `d4f6badd94396264ed21f9b356b0960282d53f8e78310a96fe577e74d98f275e`; status `PASS`; all prompt hashes and 12 unique seeds verified.
- Generation has NOT started. Visual approval remains pending generated-image review.

## Evidence files
- Source audit JSON: `.local/image-audit/generated/20261108/batch35-candidates/batch35-current-source-apkg-audit-v1.json` (SHA-256 `541a9af658c7aaafe68abd631c3f210ff288e4dbcae4c6fc97767f0cc703eea9`).
- Four rendered source sheets: `.local/image-audit/generated/20261108/batch35-candidates/batch35-source-contact-sheet-rendered-01.png` through `-04.png`.
- Enlarged shortlist previews: `batch35-shortlist-1.png` and `batch35-shortlist-2.png`.
- Selection: `batch35-selection-v1.json` and `batch35-selection-v1.md`.
- Frozen prompts: `batch35-image-prompts-v1.json`; integrity: `batch35-prompt-integrity-v1.json`.
- Freeze script: `freeze_batch35_selection_and_prompts_v1.py`.

## Next step
Generate exactly these 12 frozen prompts through Adobe Firefly; resolve each asset/request ID; download original full-resolution PNGs into `attempts-fullres-v1`; verify CRC, decode, dimensions, prompt hash and source binding; then inspect all 12 and reject or amend weak images before any cumulative v33 package build. Do not modify source SVGs or active mappings.

## Runtime limitation
Desktop Commander reported 99% monthly usage consumed. Batch35 source preflight and prompt freeze completed. Full-resolution image generation persistence, technical audit and v33 packaging are not claimed complete; continue only when the local connector permits reliable completion. No background process is running.
