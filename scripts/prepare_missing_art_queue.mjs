#!/usr/bin/env node
/**
 * Build a structured, resumable batch-completion queue & warm-gouache prompt compiler
 * for every remaining unillustrated word in the 6,529-word Redbook catalog.
 *
 * Output (all local-only under .local/, never Git-tracked):
 * - .local/image-audit/completion-queue-20261201/queue.json
 * - .local/image-audit/completion-queue-20261201/batches/batch-XXX.json (20 words / batch)
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const LEDGER_PATH = path.join(ROOT, ".local/image-audit/semantic-promo-20261201/approved-matches.json");
const CATALOG_PATH = path.join(ROOT, ".local/redbook-2027/app-catalog-6529.json");
const EXPANSION_PATH = path.join(ROOT, ".local/visual-expansion/index.json");
const OUT_ROOT = path.join(ROOT, ".local/image-audit/completion-queue-20261201");
const BATCHES_DIR = path.join(OUT_ROOT, "batches");
const GENERATED_DIR = path.join(OUT_ROOT, "generated");
const CUSTOM_APPROVED_PATH = path.join(OUT_ROOT, "custom-approved.json");

const BATCH_SIZE = 20;
const SECTION_PRIORITY = { 必考词: 0, 基础词: 1, 超纲词: 2 };

const STYLE_CONTRACT = {
  aspectRatio: "1:1",
  targetResolution: "512x512",
  format: "image/webp (quality 84, method 6)",
  stylePrefix:
    "Mid-century editorial gouache storybook illustration on warm archival cream paper (#F6EFE2), soft painterly brush grain, muted ochre (#E0B04B), terracotta (#C96A4B), botanical sage (#6C8B68), and Prussian slate blue (#284561), crisp legible silhouette, warm sunlit atmosphere, centered single visual metaphor.",
  negativePrompt:
    "text, letters, alphabet, English words, Chinese characters, numbers, typography, captions, speech bubbles, logos, watermarks, UI borders, split collage, photographic realism, neon colors, harsh 3D plastic",
};

const BOILERPLATE_CUE_RE = /同框|联想词义|的示意|：.*、.*、/;

function classifyVisualCategory(word, pos, sensesText) {
  const p = String(pos || "").toLowerCase();
  const s = String(sensesText || "");
  if (/医学|病|药|细胞|细菌|生物|基因|神经|器官|化学|物理|实验|科学|分子|原子/.test(s)) return "science_medical";
  if (/法|法院|审判|罪|刑|契约|宪|权|税|政|外交|选举|官/.test(s)) return "law_civic";
  if (/经济|金融|钱|币|税|商|贸易|市场|利润|资本|公司|银行|投资/.test(s)) return "economy_work";
  if (/自然|山|海|河|树|花|风|雨|光|太阳|气候|生态|动物|鸟|植物/.test(s)) return "nature_environment";
  if (/情绪|情感|爱|恨|怕|焦虑|喜|怒|悲|惊|羞|敬|慈|善|恶/.test(s)) return "emotion_character";
  if (/^(v|vt|vi)\.?/.test(p)) return "action_verb";
  if (/^(adj|a)\.?/.test(p)) return "attribute_contrast";
  if (/^(adv|ad)\.?/.test(p)) return "manner_adverb";
  if (/^(n)\.?/.test(p)) return "concrete_or_concept_noun";
  return "abstract_concept";
}

function buildVisualMetaphorGuidance(word, pos, primarySense, category, cleanCue) {
  const cueNote = cleanCue ? ` Scene anchor: ${cleanCue}` : "";
  switch (category) {
    case "science_medical":
      return `Depict a warm storybook scientific observation scene (brass microscope, botanical specimen, laboratory glassware, or natural phenomenon) clearly visualizing the meaning "${primarySense}" for "${word}".${cueNote}`;
    case "law_civic":
      return `Depict a sunlit classical civic or courtroom storytelling scene (scales, gavel, public plaza, council table, or official seal without readable letters) unmistakably communicating "${primarySense}" for "${word}".${cueNote}`;
    case "economy_work":
      return `Depict a tactile craft, workshop, market stall, or architectural studio scene using everyday objects (coins, ledgers without text, tools, shipping goods) to convey "${primarySense}" for "${word}".${cueNote}`;
    case "nature_environment":
      return `Depict a serene sunlit landscape or botanical close-up with clear foreground-background storytelling that unmistakably illustrates "${primarySense}" for "${word}".${cueNote}`;
    case "emotion_character":
      return `Depict an expressive human character interaction in warm golden light where posture, facial expression, and immediate surroundings make "${primarySense}" instantly readable for "${word}".${cueNote}`;
    case "action_verb":
      return `Depict a clear mid-action human or natural gesture with visible cause-and-effect motion cues (before-and-after visual state) so "${primarySense}" (${pos} ${word}) is unmistakable at a glance.${cueNote}`;
    case "attribute_contrast":
      return `Depict a clear visual contrast or exaggerated unmistakable example (e.g., comparing two adjacent objects or an iconic prototypical subject) so the quality "${primarySense}" (${pos} ${word}) reads immediately without words.${cueNote}`;
    case "manner_adverb":
      return `Depict a vivid action scene whose visual rhythm, tempo, or spatial pattern makes the manner "${primarySense}" (${pos} ${word}) immediately legible without labels.${cueNote}`;
    default:
      return `Depict one concrete, memorable everyday storybook vignette with clear focal hierarchy and zero abstract clipart so "${primarySense}" (${pos} ${word}) is intuitively understood at first glance.${cueNote}`;
  }
}

function main() {
  const ledger = JSON.parse(fs.readFileSync(LEDGER_PATH, "utf8"));
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  const expansion = JSON.parse(fs.readFileSync(EXPANSION_PATH, "utf8")).words;

  const approvedIds = new Set(ledger.approved.map((x) => x.id));
  const excludedById = new Map(ledger.excluded.map((x) => [x.id, x]));
  const expansionById = new Map(expansion.map((w) => [w.id, w]));
  const customApproved = fs.existsSync(CUSTOM_APPROVED_PATH)
    ? JSON.parse(fs.readFileSync(CUSTOM_APPROVED_PATH, "utf8"))
    : { items: [] };
  const customApprovedIds = new Set((customApproved.items ?? []).map((x) => x.id));

  const remaining = catalog.words
    .filter((w) => !approvedIds.has(w.id))
    .sort((a, b) => {
      const sa = SECTION_PRIORITY[a.section] ?? 9;
      const sb = SECTION_PRIORITY[b.section] ?? 9;
      if (sa !== sb) return sa - sb;
      return a.bookOrder - b.bookOrder;
    });

  const queueItems = remaining.map((w, idx) => {
    const ex = excludedById.get(w.id);
    const exp = expansionById.get(w.id);
    const rawCue = exp?.memory_cue ?? "";
    const cleanCue = rawCue && !BOILERPLATE_CUE_RE.test(rawCue) ? rawCue.trim() : "";
    const primarySense = (w.senses?.[0] ?? "").trim();
    const sensesText = (w.senses ?? []).join("；");
    const category = classifyVisualCategory(w.word, w.pos, sensesText);
    const metaphor = buildVisualMetaphorGuidance(w.word, w.pos, primarySense, category, cleanCue);
    const generatedPath = path.join(GENERATED_DIR, `${w.id}.webp`);
    const status = customApprovedIds.has(w.id)
      ? "qa_pass"
      : fs.existsSync(generatedPath)
        ? "generated_pending_qa"
        : "pending";
    const batchIndex = Math.floor(idx / BATCH_SIZE) + 1;
    const batchId = `batch-${String(batchIndex).padStart(3, "0")}`;

    return {
      priorityRank: idx + 1,
      batchId,
      id: w.id,
      bookOrder: w.bookOrder,
      word: w.word,
      pos: w.pos,
      section: w.section,
      unit: w.unit,
      primarySense,
      allSenses: w.senses,
      exclusionReason: ex?.reason ?? "unmatched_no_artwork_yet",
      visualCategory: category,
      status,
      outputRelPath: `.local/image-audit/completion-queue-20261201/generated/${w.id}.webp`,
      positivePrompt: `${STYLE_CONTRACT.stylePrefix} ${metaphor} Strictly zero embedded text, letters, numbers, or watermarks.`,
      negativePrompt: STYLE_CONTRACT.negativePrompt,
    };
  });

  fs.mkdirSync(BATCHES_DIR, { recursive: true });
  fs.mkdirSync(GENERATED_DIR, { recursive: true });

  // Clean stale batch files before rewriting
  for (const old of fs.readdirSync(BATCHES_DIR)) {
    if (/^batch-\d+\.json$/.test(old)) fs.unlinkSync(path.join(BATCHES_DIR, old));
  }

  const batchSummaries = [];
  for (let i = 0; i < queueItems.length; i += BATCH_SIZE) {
    const chunk = queueItems.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const batchId = `batch-${String(batchNum).padStart(3, "0")}`;
    const sections = [...new Set(chunk.map((x) => x.section))];
    const pendingCount = chunk.filter((x) => x.status === "pending").length;
    const payload = {
      schemaVersion: 1,
      batchId,
      count: chunk.length,
      pendingCount,
      sections,
      bookOrderRange: [chunk[0].bookOrder, chunk[chunk.length - 1].bookOrder],
      styleContract: STYLE_CONTRACT,
      items: chunk,
    };
    fs.writeFileSync(path.join(BATCHES_DIR, `${batchId}.json`), JSON.stringify(payload, null, 2) + "\n", "utf8");
    batchSummaries.push({
      batchId,
      count: chunk.length,
      pendingCount,
      sections,
      bookOrderRange: payload.bookOrderRange,
      firstWord: chunk[0].word,
      lastWord: chunk[chunk.length - 1].word,
    });
  }

  const countBy = (arr, fn) => {
    const out = {};
    for (const x of arr) {
      const k = fn(x);
      out[k] = (out[k] ?? 0) + 1;
    }
    return out;
  };

  const summary = {
    generatedAt: new Date().toISOString(),
    totalCatalogWords: catalog.count,
    alreadyApproved: approvedIds.size,
    remainingQueueTotal: queueItems.length,
    batchSize: BATCH_SIZE,
    totalBatches: batchSummaries.length,
    remainingBySection: countBy(queueItems, (x) => x.section),
    remainingByReason: countBy(queueItems, (x) => x.exclusionReason),
    remainingByStatus: countBy(queueItems, (x) => x.status),
    remainingByCategory: countBy(queueItems, (x) => x.visualCategory),
    localHardwareNotes: {
      detectedGpu: "NVIDIA GeForce RTX 4060 Laptop GPU (8 GB VRAM)",
      pythonTorchInstalled: true,
      diffusersInstalled: false,
      recommendedWorkflow:
        "Run batches sequentially via image-generator / Firefly / local SDXL-or-FLUX-schnell-NF4 (pip install diffusers transformers accelerate), ingest via scripts/ingest_completion_art.py, visually inspect 20-card contact sheet, approve, then run build_semantic_visual_ledger.mjs + normalize_visual_approved.py + build:redbook-full-catalog.",
    },
  };

  fs.writeFileSync(
    path.join(OUT_ROOT, "queue.json"),
    JSON.stringify(
      {
        schemaVersion: 1,
        summary,
        styleContract: STYLE_CONTRACT,
        batches: batchSummaries,
        items: queueItems,
      },
      null,
      2,
    ) + "\n",
    "utf8",
  );

  console.log(JSON.stringify(summary, null, 2));
}

main();
