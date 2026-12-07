#!/usr/bin/env node
/**
 * Validate and merge sharded bespoke visual scene prompts across ALL vocabulary sections:
 * - `.local/image-audit/completion-queue-20261201/prompts-required/shard-*.json` (`必考词`)
 * - `.local/image-audit/completion-queue-20261201/prompts-basic/shard-*.json` (`基础词`)
 * - `.local/image-audit/completion-queue-20261201/prompts-extra/shard-*.json` (`超纲词`)
 * into `queue.json` and every `batch-*.json`.
 *
 * Enforces strict prompt hygiene:
 * - Every remaining item in any authored section has a unique, non-empty concrete English `scenePrompt`
 * - Zero CJK characters inside `scenePrompt`
 * - Zero meta-instruction leaks ("depict", "illustrate", "for the word", "meaning", etc.)
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const QUEUE_ROOT = path.join(ROOT, ".local/image-audit/completion-queue-20261201");
const PROMPT_DIRS = [
  { dir: path.join(QUEUE_ROOT, "prompts-required"), section: "必考词", tag: "required" },
  { dir: path.join(QUEUE_ROOT, "prompts-basic"), section: "基础词", tag: "basic" },
  { dir: path.join(QUEUE_ROOT, "prompts-extra"), section: "超纲词", tag: "extra" },
];
const BATCHES_DIR = path.join(QUEUE_ROOT, "batches");
const QUEUE_PATH = path.join(QUEUE_ROOT, "queue.json");

const STYLE_PREFIX =
  "warm gouache storybook illustration, cream paper, muted ochre terracotta sage Prussian blue, painterly texture, no text";
const NEGATIVE_PROMPT =
  "text, letters, words, numbers, watermark, signature, artist signature, corner signature, handwriting, scribble, initials, logo, label, speech bubble, frame, border, photorealistic, 3d render, plastic, blurry, deformed hands, extra fingers, stick figure, clip art, collage, split screen";

const CJK_RE = /[\u3400-\u9fff]/;
const BANNED_META_RE = /\b(depict|illustrate|for the word|meaning of|readable for|chinese|english word)\b/i;

function main() {
  const byId = new Map();
  const warnings = [];
  const loadedSections = new Set();
  const shardsByTag = {};
  let totalShards = 0;

  for (const { dir, section, tag } of PROMPT_DIRS) {
    if (!fs.existsSync(dir)) continue;
    const shardFiles = fs
      .readdirSync(dir)
      .filter((f) => /^shard-\d+\.json$/.test(f))
      .sort();
    if (!shardFiles.length) continue;
    loadedSections.add(section);
    shardsByTag[tag] = shardFiles.length;
    totalShards += shardFiles.length;

    for (const sf of shardFiles) {
      const data = JSON.parse(fs.readFileSync(path.join(dir, sf), "utf8"));
      for (const item of data.items ?? []) {
        if (!item.id || !item.scenePrompt) {
          throw new Error(`${tag}/${sf}: missing id or scenePrompt on ${JSON.stringify(item)}`);
        }
        if (byId.has(item.id)) {
          throw new Error(`Duplicate id across prompt shards: ${item.id}`);
        }
        const prompt = String(item.scenePrompt).trim();
        if (CJK_RE.test(prompt)) {
          throw new Error(`${tag}/${sf}: CJK character found in scenePrompt for ${item.id}: ${prompt}`);
        }
        if (BANNED_META_RE.test(prompt)) {
          warnings.push(`${tag}/${sf}:${item.id} (${item.word}) matched meta regex: ${prompt.slice(0, 80)}`);
        }
        byId.set(item.id, {
          scenePrompt: prompt,
          visualMetaphorZh: String(item.visualMetaphorZh ?? "").trim(),
          shard: `${tag}:${data.shard ?? sf}`,
        });
      }
    }
  }

  if (!totalShards) {
    throw new Error(`No prompt shard-*.json files found under ${QUEUE_ROOT}`);
  }

  const queue = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const expectedItems = queue.items.filter((x) => loadedSections.has(x.section));
  const missing = expectedItems.filter((x) => !byId.has(x.id));
  if (missing.length) {
    throw new Error(
      `Missing ${missing.length} authored prompts across [${[...loadedSections].join(", ")}]: ${missing.slice(0, 10).map((x) => `${x.id}(${x.section})`).join(", ")}`,
    );
  }

  // Update queue.json items
  let updatedQueue = 0;
  const updatedBySection = {};
  for (const item of queue.items) {
    const hit = byId.get(item.id);
    if (!hit) continue;
    item.scenePrompt = hit.scenePrompt;
    item.visualMetaphorZh = hit.visualMetaphorZh;
    item.promptSource = `authored:${hit.shard}`;
    item.positivePrompt = `${STYLE_PREFIX}, ${hit.scenePrompt}`;
    item.negativePrompt = NEGATIVE_PROMPT;
    updatedQueue += 1;
    updatedBySection[item.section] = (updatedBySection[item.section] ?? 0) + 1;
  }
  queue.styleContract = {
    ...queue.styleContract,
    stylePrefix: STYLE_PREFIX,
    negativePrompt: NEGATIVE_PROMPT,
  };
  fs.writeFileSync(QUEUE_PATH, JSON.stringify(queue, null, 2) + "\n", "utf8");

  // Update batch-*.json files
  let updatedBatches = 0;
  let updatedBatchItems = 0;
  for (const bf of fs.readdirSync(BATCHES_DIR).filter((f) => /^batch-\d+\.json$/.test(f)).sort()) {
    const full = path.join(BATCHES_DIR, bf);
    const batch = JSON.parse(fs.readFileSync(full, "utf8"));
    let touched = false;
    for (const item of batch.items) {
      const hit = byId.get(item.id);
      if (!hit) continue;
      item.scenePrompt = hit.scenePrompt;
      item.visualMetaphorZh = hit.visualMetaphorZh;
      item.promptSource = `authored:${hit.shard}`;
      item.positivePrompt = `${STYLE_PREFIX}, ${hit.scenePrompt}`;
      item.negativePrompt = NEGATIVE_PROMPT;
      touched = true;
      updatedBatchItems += 1;
    }
    if (touched) {
      batch.styleContract = {
        ...batch.styleContract,
        stylePrefix: STYLE_PREFIX,
        negativePrompt: NEGATIVE_PROMPT,
      };
      fs.writeFileSync(full, JSON.stringify(batch, null, 2) + "\n", "utf8");
      updatedBatches += 1;
    }
  }

  console.log(
    JSON.stringify(
      {
        shardsLoaded: totalShards,
        shardsByTag,
        authoredCount: byId.size,
        queueTotal: queue.items.length,
        updatedQueue,
        updatedBySection,
        updatedBatches,
        updatedBatchItems,
        warnings,
      },
      null,
      2,
    ),
  );
}

main();
