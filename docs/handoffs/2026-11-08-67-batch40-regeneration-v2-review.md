# Visual Vocab handoff 67: Batch40 regeneration v2 review

Date: 2026-11-08

## Device and scope

- Device: Lenovo `LAPTOP-SD9M89R4`.
- Project: `C:\Users\南金林\Desktop\Visual Vocab`.
- Continued from handoff 66. This stage covers only the two rejected Batch40 v1 images.
- The v1 prompt ledger and both v1 PNGs remain immutable.

## Frozen v2 prompts and generation

A separate v2 prompt ledger was created and integrity-checked before generation:

- Prompt ledger: `.local/image-audit/generated/20261108/batch40-candidates/batch40-regeneration-prompts-v2.json`
- Prompt ledger SHA-256: `f301786038613b58b10efbb6fe056a84f69859cd09e6b246b74a7ceaad7374fe`
- Integrity record: `batch40-regeneration-prompt-integrity-v2.json`
- Integrity SHA-256: `26a11697bf81ca7c522ce24e699ee7fa7641a12edd6ad5732e24ed2f5dd1234c`
- Unique seeds: `translate=4102`, `convince=4103`.
- Both prompts are within Firefly limits; source SVG and rejected v1 image hashes were rechecked.

Adobe Firefly generated both v2 images at 1728×1344 in quality mode. Files and provenance are in:

- `.local/image-audit/generated/20261108/batch40-candidates/firefly-generated-v2/generation-manifest.json`
- Generation manifest SHA-256: `e709af88248496505a798fb57a4d77945663b99c1bf871c7891477f26d7bd1c5`

Both PNGs passed Pillow decode/CRC and exact-dimension checks:

| Word | Seed | SHA-256 | Result |
|---|---:|---|---|
| translate | 4102 | `6d0e6b6f0055e5a1b6c2f8dacff2340e1fbe66b472e11fe1b00eb6db1de54907` | Rejected |
| convince | 4103 | `cfb5797977ff82e641e8d38433c86d40cc5d050e2dd45134fc290d0d94598400` | Approved for staging |

## Full-size visual review

Review file: `batch40-regeneration-review-v2.json`

- Review SHA-256: `e9fcaa9b5e2ab05211dede13cd2dd8b5384834caf9c5845a04422c9eba7953a7`
- `convince` v2 PASS, high confidence: the researcher presents a visible result chart; the previously skeptical colleague nods and reaches to shake hands. The evidence-to-acceptance transition communicates persuasion.
- `translate` v2 REJECT: the interpreter arrangement is clearer than v1, but a speech bubble contains malformed pseudo-Chinese characters. This is a real learner-facing text defect, not a stylistic preference.

The v2 translation image is preserved as a rejected attempt. Do not overwrite it or the v1 attempt.

## Current Batch40 state

- Original v1 assets: 12 generated, 10 approved for staging, 2 rejected.
- v2 replacements: 1 approved (`convince`), 1 rejected (`translate`).
- Current final candidate set: 11/12 accepted for staging, 1 word still unresolved.
- The only unresolved word is `translate`.
- No images have been activated or copied into the learning layer.
- No active ledger/index, APKG, original SVG, source word list or app source file was changed.
- No GitHub write/push was attempted; connected `njl719` has pull-only access.

## Next action

Create a separately frozen v3 prompt for `translate` only, seed `4202`. The failure mechanism is now specific: Firefly keeps adding pseudo-writing when the prompt uses speech bubbles or open books. Remove all speech bubbles, books, pages, documents, signs, flags and writing-bearing props. Depict oral translation directly: a professional interpreter wearing a discreet headset sits between two delegates, listens to one, turns to relay the same message to the other, and the second delegate nods in understanding. No visible writing, glyphs, symbols or speech bubbles anywhere.

Freeze prompt and negative-prompt hashes, then generate one 1728×1344 PNG. Preserve all v1/v2 attempts. If v3 still contains pseudo-text or fails to depict translation, do not force approval; record the failure and design a new visual mechanism.

After `translate` passes, perform the final 12-image full-size review, technical/provenance checks, duplicate screening, lossless WebP conversion, cumulative v38 build and independent release gate. Keep the batch disabled and staged only.
