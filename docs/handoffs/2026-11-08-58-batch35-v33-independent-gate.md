# Visual Vocab handoff 58: Batch35 v33 independent gate

Date: 2026-11-08

## Result
Batch35 (3401–3500) completed. 12/12 new images passed visual-semantic review, PNG integrity, duplicate screening, WebP fidelity and independent cumulative-package verification. v33 contains 205 staged alternatives: 193 carried forward byte-for-byte from v32 plus 12 Batch35 images. **Independent verifier PASS. Not activated.**

## Visual decisions
- Selected: and, better, reproduce, space, fire, fish, tie, cloud, wet, ancestor, pollute, pollution.
- All 12 approved at high confidence for staged use only.
- `reproduce` now depicts document copying, not biological reproduction. `pollute` depicts the discharge action; `pollution` depicts the resulting polluted environment, with distinct Adobe asset IDs.
- 88 other words deferred. `between` and `green` were screened but deliberately retained because their existing images already matched the target sense sufficiently.

## Technical evidence
- Source/APKG audit: 100/100 rows; native SQLite integrity `ok`; 0 active mappings and 0 v32 overlaps. Audit SHA-256: `541a9af658c7aaafe68abd631c3f210ff288e4dbcae4c6fc97767f0cc703eea9`.
- Selection SHA-256: `d01fb3b3569cd7d3f36e5eead2d0882d12e32082a16740b75c27778f0c3627be`; prompt ledger SHA-256: `2996c7b285a42f87befb239693818af4091540cd13e0850b83f8a7bf8d28c81d`.
- Adobe provenance SHA-256: `f2a43d07d099ad0a3bea7cd1a531b1819a76f2a44bc6d97b223a64eb0bbe7207`; visual review SHA-256: `0dfe5e167478f8f4970cd81b6a0d35308005fd9caf46217fe54e6e3742336cd3`.
- Duplicate screening: 3,936 candidate/reference comparisons (135 active + 193 v32) and 66 pairwise comparisons; zero near/exact duplicate flags.
- WebP quality 90, method 6: mean PSNR 42.153276 dB; minimum 38.011954 dB; max dHash drift ≤4 bits.
- v33 archive has 207 members (205 WebP + manifest + README); 193 v32 images preserved byte-for-byte.
- v33 archive SHA-256: `a6c460c06e4aa3408b74504b20d4634e50d1e53197fec68bf39239ad531eb037`.
- Release gate SHA-256: `7eae174fcc464ae5d95723824daa3e3a4c7b0502f7ee2b8e02baae174c5ac987`.
- Independent verifier SHA-256: `453aa11e6889d9b2e3955eef6131ac8a46dfd04fc954da5ada48eee6e6e5839b`; status PASS.

## Deliverables
- ZIP: `.local/image-audit/generated/20261108/priority-replacements-v33-merge-20261108/priority-replacements-v33-merge.zip`
- Manifest: same folder `package/manifest.json`; build report `PACK_BUILD_REPORT.json`; release gate `RELEASE_GATE_BATCH35.json`.
- Independent verifier/result: `verify_v33_independently_v1.py`, `INDEPENDENT_VERIFY_V33.json`.
- Batch35 source audit, selection, frozen prompts, Adobe provenance, final visual review, technical audit and WebP conversion are under `.local/image-audit/generated/20261108/batch35-candidates/`.

## Non-mutation
No source SVG, APKG, native Anki database, learning history, active consensus ledger or active index was modified. All v33 images remain staged and disabled; explicit user approval is required for activation. No private vocabulary data were pushed to public GitHub.

## Next step
Batch36, book order 3501–3600: read and audit source/APKG, render all original images, screen high-risk candidates, select at most 12, freeze prompts, then generate and gate. Do not reopen Batch35/v33 absent a concrete defect.

## Runtime note
Desktop Commander had reported 99% monthly usage. Batch35 build and independent verification completed in this run; no background continuation is claimed.
