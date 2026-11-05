# Handoff 24: 24-word semantic QA, 10-image cumulative Firefly pack, and false-positive review

- Date: 2026-11-04
- Device: LAPTOP-SD9M89R4
- RDC account: 3472118136@qq.com (njl719)
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Scope: continue Handoff 23; inspect exact rendered SVGs, stage replacement alternatives, preserve original assets and active app state.

## 1. Source/worktree protection

- Reconnected to the intended njl Lenovo device and RDC account.
- The Git worktree was already dirty with UI, PWA, cloud-sync, data, and test changes. Final git diff --name-only still shows the pre-existing tracked-file set; this continuation edited no tracked application source, active catalog, or active asset mapping.
- All image QA/build artifacts are under .local/; only this handoff is added under docs/handoffs/.
- No deployment, commit, or active image switch was performed.

## 2. Manual visual QA: 24 / 6,529

Exact SVGs were rendered in browser and compared with their target senses. Original SHA-256 values were checked against the metadata audit for all 24; all originals remain unchanged.

Decisions:
- alternate_recommended (10): first, ability, education, deal, channel, master, forge, sign, devote, rid.
- retain_original (12): obsession, caution, access, belong, law, certificate, fearful, philosophy, sequence, version, translation, entertain.
- content_review_required (2): handicap, assault.

Important content findings:
- handicap: source gloss contains the outdated/stigmatizing term “弱智”. This is a vocabulary-data issue; verify the intended dictionary edition and replace with neutral modern wording. Do not try to solve it by depicting disability stereotypically.
- assault: current target gloss is legally sensitive and may be too narrow/imprecise. Original shield/refusal/warning image conveys defense/deterrence, not the offence. Verify dictionary scope first; do not generate a graphic assault scene. If needed, use a neutral, non-graphic legal-report context.

The metadata heuristic produced multiple false positives. Examples retained after visual review: obsession, caution, access, belong, fearful, philosophy, sequence, version, translation, entertain, law, certificate. A metadata flag is a review prompt, not an image-rejection decision.

Files:
- .local/image-audit/full-audit-20261104/manual_visual_review_20261104.md
- .local/image-audit/full-audit-20261104/manual_visual_review_20261104.json
- .local/image-audit/full-audit-20261104/build_manual_visual_review.py
- Exact preview galleries: priority-semantic-preview-2.html, priority-semantic-preview-3.html, priority-semantic-preview-4.html under .local/image-audit/full-audit-20261104/.

Boundary: 24 exact SVGs visually reviewed; 6,505 words remain unreviewed. The earlier full-corpus audit still counts 66 indexed contact sheets as 0 visually verified in that audit run. Do not describe the whole 6,529-word corpus as manually inspected.

## 3. Firefly replacement candidates

Ten new alternatives were individually generated and visually inspected:
- first: queue order, first person enters before the others.
- ability: mechanic precisely adjusts a bicycle wheel.
- education: teacher actively explains a model to students.
- deal: dealer distributes cards; corrects original coins/receipt mismatch with target “发牌”.
- channel: television news studio; corrects original water/speaker/arrow mismatch with target “电视台”.
- master: owner/employer hands workshop keys to employee.
- forge: team completes a bridge across a difficult gap, representing forging ahead through effort.
- sign: approaching storm as an indication/omen.
- devote: sustained time and attention spent tending a plant.
- rid: unwanted clutter carried out of a room.

Local source files are 1728×1344 JPEG preview renditions from Adobe inline preview. Generated source outputs are PNG; the local JPEG preview rendition was used because the original PNG delivery endpoint was unreliable. WebP outputs use quality 86. Mean PSNR is a diagnostic against the local JPEG rendition, not the original PNG and not a substitute for semantic review.

## 4. Versioned packages and verification

Initial 5-image package:
- .local/image-audit/generated/20261104/priority-replacements-v1/priority-replacements-v1.zip
- SHA-256: a100f2c84994f4c110b7daacf788aa778227a6e23b09798b905e846342ec0d4c

Cumulative 10-image package:
- .local/image-audit/generated/20261104/priority-replacements-v2/priority-replacements-v2.zip
- SHA-256: 50e6a35ea719182777a44f532b35cb70a0003f0180a809778e9fe496895e843e
- 10 WebP assets + manifest + README; 12 archive entries.
- enabledByDefault=false, activeIndexModified=false, originalSvgModified=false.
- Rebuilt twice with identical archive SHA-256.
- Each WebP was decoded and hash/size checked; original SVG fallback paths are recorded in the manifest.
- Comparison gallery: .local/image-audit/generated/20261104/priority-replacements-v2/comparison-preview.html and .jpg.
- Builder: .local/image-audit/generated/20261104/priority-replacements-v2/build_priority_pack.py.

## 5. Verification and release boundary

- Python compilation passed for the package builder and manual review ledger builder.
- 24/24 original SVG hashes verified.
- 10/10 alternate WebP hashes, byte sizes and decodes verified.
- Cumulative archive reproducibility passed.
- No active catalog mapping, learning UI, service worker, PWA package, or production deployment was changed.
- Candidate assets remain staged and disabled. User approval is required before activation.

## 6. Next steps

1. Audit the dictionary source and modern neutral gloss for handicap; audit the intended legal sense for assault.
2. Continue exact-SVG review in small batches, prioritizing true semantic disconnects and repeated scene collisions. Preserve visually correct images even when metadata heuristics flag them.
3. Generate alternatives only after the exact original image and target sense have been inspected.
4. Keep each cumulative package versioned, hash-verified, reversible, and disabled until the user explicitly approves integration.
5. Do not run a broad rewrite or deployment while the pre-existing dirty worktree contains parallel UI/PWA/cloud-sync changes.
