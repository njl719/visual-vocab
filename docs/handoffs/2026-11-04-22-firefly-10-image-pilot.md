# Handoff 22: Adobe Firefly 10-image visual-vocabulary pilot

- Date: 2026-11-04
- Device: LAPTOP-SD9M89R4
- Remote Desktop Commander account: 3472118136@qq.com (njl719)
- Project root: `C:\Users\南金林\Desktop\Visual Vocab`
- Pilot directory: `.local/firefly-pilot-20261104/`
- Generation tool: Adobe Firefly `image_generate`
- Status: 10/10 generations succeeded; 1 sample displayed; local PNG transfer incomplete; no app integration.

## 1. Project state read before generation

Read the project README/entry docs, current visual-expansion design brief, scene illustration generator, batch design script, current sample-100 lexicon, and latest handoffs (including 19–21). The project already contains 6,529 generated SVG assets across 66 batches. Handoff 21 reports 5,220 keyword-hit scenes and 1,309 fallback-layer scenes, with semantic QA still outstanding.

The Git worktree was already dirty before this task, including UI, PWA/cloud-sync, tests and deployment-related files. No tracked source file was edited, staged, reset, or overwritten.

## 2. Pilot design

Ten sample words were selected across five semantic groups, two per group:

| Word | Target meaning | Group |
|---|---|---|
| artifact | 文物；人工制品 | concrete_noun |
| cargo | 货物 | concrete_noun |
| abandon | 放弃；抛弃 | action_verb |
| absorb | 吸收；理解 | action_verb |
| cautious | 谨慎的 | attribute |
| coherent | 连贯的；一致的 | attribute |
| anxiety | 焦虑；忧虑 | abstract |
| evidence | 证据 | abstract |
| contract | 合同；契约 | confusable_or_polysemy |
| charge | 费用；收费 | confusable_or_polysemy |

Shared art direction: 4:3 landscape, 2.4MP target, premium 2.5D editorial storybook illustration, clay-and-paper-cut forms, matte tactile surfaces, navy contours, warm ivory environment, restrained sage/teal/powder-blue/coral/amber palette, soft studio lighting, one clear focal action, and no text/letters/numbers/logos/watermarks.

## 3. Generation results

All 10 `image_generate` calls returned `success=true`. The exact Adobe output URLs and request IDs are in `.local/firefly-pilot-20261104/manifest.json`.

The `artifact` image was selected for the first preview and shown through Adobe's interactive image preview. It represents a historical human-made object displayed in a museum setting.

## 4. Local transfer limitation

A local download was attempted for the Firefly output URL. The Adobe short URL redirected to an S3-accelerate URL. A one-byte range request returned HTTP 206, but the full transfer stalled around 991 KB and a subsequent chunk transfer timed out at the device's network connection stage. The incomplete file was removed. Do not treat any local PNG as complete.

Current pilot folder contains:
- `README.md`
- `manifest.json`

The generated assets remain accessible through the stable Adobe short URLs in the manifest and the displayed preview widget. If local copies are required, retry download later or use the preview widget's download control; verify file size and PNG dimensions before treating any file as complete.

## 5. Quality and integration boundary

No generated image has passed human semantic QA yet. In particular:
- `abandon`: confirm the leaving-behind action is unmistakable rather than looking like a temporary rest.
- `absorb`: confirm the water visibly enters the sponge.
- `coherent`: confirm the joined puzzle communicates logical consistency rather than mere complexity.
- `anxiety`: keep the visual cue readable but not melodramatic.
- `evidence`: ensure the clues read as proof/evidence, not generic detective imagery.
- `contract`: no legible text should appear on the agreement.
- `charge`: confirm the money/receipt scene reads as a fee or payment.

Do not integrate these images into the default learning UI or replace any existing SVG until the user approves the style and the images pass semantic review. The 6,529 existing assets remain unchanged.

## 6. Next action

Wait for the user's reaction to the `artifact` preview. If the style is approved, review the other nine images and select only the images whose target meaning is unambiguous. Then decide whether to integrate a small, separately versioned Firefly asset tier; preserve existing SVG fallback and maintain a reversible mapping.
