# Handoff 23: Firefly pilot visual QA, local staging, and full-corpus audit correction

- Date: 2026-11-04
- Device: LAPTOP-SD9M89R4
- RDC account: 3472118136@qq.com (njl719)
- Project root: C:\Users\南金林\Desktop\Visual Vocab
- Scope: continue Handoff 22; inspect Firefly pilot, complete local staging, correct audit claims, preserve active app/source state.

## 1. Source state and protection

The project was reconnected on the intended njl Lenovo device/account. Before changes, git status showed a dirty worktree containing pre-existing UI, PWA, cloud-sync, tests and deployment files. No tracked application source was edited, staged, reset or overwritten in this continuation. All new audit/pilot artifacts are under .local/, except this handoff and the pilot README.

The active 100-word sample is public/redbook/catalog.json. The five exploratory words lawsuit, threaten, polite, endeavour and income are not in this 100-word sample; they belong to the larger 6,529-word expansion.

## 2. Firefly 10-image sample pilot

All 10 sample words were individually previewed. Nine final images are local PNG files. The selected evidence image is a 1728×1344 JPEG rendition from Adobe inline preview because the original PNG delivery endpoint repeatedly stalled; the earlier generic investigation image is retained as evidence-v1-investigation.png.

Final decisions:
- artifact: pass; ancient vessel as historical human-made object.
- cargo: pass; container ship and freight.
- abandon: pass with scope note; backpack left behind while a person walks away.
- absorb: pass; water visibly absorbed into a sponge.
- cautious: pass; careful step on a slippery narrow path.
- coherent: pass with scope note; three ordered growth panels linked by a continuous ribbon. The earlier jigsaw image was rejected as too generic and replaced.
- anxiety: pass; worried expression/posture and clock.
- evidence: pass; matching fingerprints on an evidence plate. The earlier magnifying-glass investigation image was replaced.
- contract: pass; two parties sign an agreement and shake hands.
- charge: pass with scope note; fee/payment only, not the separate accusation sense.

Files:
- .local/firefly-pilot-20261104/manifest.json
- .local/firefly-pilot-20261104/PILOT_QA.md
- .local/firefly-pilot-20261104/preview.html
- .local/firefly-pilot-20261104/build_manifest.py
- .local/firefly-pilot-20261104/README.md

The manifest script confirmed 10/10 local assets verified. The preview gallery was opened on the connected computer.

Activation remains false. No active SVG, catalog mapping, public build, or learning UI has been changed. User approval is still required before turning on the Firefly tier. If approved, integrate only through a separate versioned asset directory and reversible mapping; preserve SVG fallback.

## 3. Five additional 6,529-word candidates

Five extra Firefly images were generated, individually previewed, downloaded and validated at 1728×1344 PNG:
- lawsuit
- threaten
- polite
- endeavour
- income

Files:
- .local/image-audit/generated/20261104/{lawsuit,threaten,polite,endeavour,income}.png
- .local/image-audit/generated/20261104/exploratory_manifest.json
- .local/image-audit/generated/20261104/build_exploratory_manifest.py

These are candidate replacements for the full 6,529-word expansion and are not part of the 100-word sample pilot. They remain staged, not activated.

## 4. Full-corpus audit: corrected epistemic status

The first audit report overstated visual coverage. The corrected script/report now explicitly says this was metadata/heuristic triage only: 66 contact sheets are available/indexed, but 0 are counted as visually verified in that run. Do not describe the 6,529 images as manually inspected.

Recomputed metadata triage:
- 6,529 words across 66 batches.
- 3,422 unflagged (no metadata rule triggered; not an approval).
- 1,985 review_candidate.
- 1,122 replacement_candidate.
- Existing triage flags: 646; abstract/confusable priority review: 918.
- Exact same-background + same-asset clusters: 188 clusters covering 422 words; 234 excess instances.
- Identical SHA-256 clusters: 63 clusters covering 132 words.
- 897 words use prop:puzzle; 868 are flagged by a Chinese/English string heuristic only. This is a candidate queue, not a human rejection.
- Original SVG assets modified: false.

Files:
- scripts/build_image_audit.py
- .local/image-audit/full-audit-20261104/image_audit_full.json
- .local/image-audit/full-audit-20261104/image_replace_queue.json
- .local/image-audit/full-audit-20261104/image_review_queue.json
- .local/image-audit/full-audit-20261104/image_audit_report.md

The script compiles and reruns. The labels unflagged/review_candidate/replacement_candidate are not release approvals. Puzzle compatibility and cue overlap are string-based proxies with false positives/negatives.

## 5. Next safe steps

1. Get the user's style/preview approval before enabling any pilot image in the active learning UI.
2. If approved, stage the 10 sample images into a separate versioned public asset tier, update a reversible mapping, retain original SVG fallback, then run schema/build/UI tests.
3. Continue actual image-by-image semantic QA for the 6,529-word expansion. Do not claim corpus-wide visual inspection based on metadata or contact-sheet file counts.
4. Review replacement_candidate queue in batches, prioritizing exact scene collisions, byte-identical images, and visually generic puzzle motifs. Only change an asset after inspecting its exact rendered image against its target sense.
5. Keep the five exploratory images separate until their target-sense scope and release batch are approved.

No deployment or publication was performed in this handoff.
