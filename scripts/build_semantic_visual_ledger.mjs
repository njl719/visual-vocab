#!/usr/bin/env node
/**
 * Build an auditable semantic visual-promotion ledger for the 6,529-word Redbook catalog.
 * Output: .local/image-audit/semantic-promo-20261201/approved-matches.json (gitignored, local-only).
 *
 * Strictly enforces semantic QA gates:
 * - Preserves all 636 manually approved Word Atlas matches from coverage v10.
 * - Strictly excludes all 97 manually held (`hold`) matches from coverage v10.
 * - Applies visual contact-sheet QA verdicts for the 100-word sample (82 pass, 7 flagged for custom art).
 * - Gates `pending` Word Atlas matches by primary-sense Chinese bigram overlap + POS alignment,
 *   excluding pure grammatical function words (prep/conj/pron/det/art/aux/int/modal) and false friends.
 * - Indexes visually-verified project-generated WebPs (v44 release gate PASS + dual-consensus ledger)
 *   for unmatched / held words so high-craft local art expands coverage cleanly without duplicating Word Atlas.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, ".local", "image-audit", "semantic-promo-20261201");
const OUT_PATH = path.join(OUT_DIR, "approved-matches.json");

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
}

function norm(word) {
  return String(word ?? "")
    .toLowerCase()
    .trim()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ");
}

function cjkChars(text) {
  return [...String(text ?? "").replace(/[^\u4e00-\u9fff]/g, "")];
}

function cjkBigrams(text) {
  const chars = cjkChars(text);
  const out = new Set();
  for (let i = 0; i < chars.length - 1; i += 1) {
    out.add(chars[i] + chars[i + 1]);
  }
  return out;
}

function normPos(pos) {
  const s = String(pos ?? "").toLowerCase();
  const tags = new Set();
  if (/\bn\b|\bn\./.test(s)) tags.add("n");
  if (/\b(v|vt|vi)\b|\b(v|vt|vi)\./.test(s)) tags.add("v");
  if (/\badj\b|\ba\./.test(s)) tags.add("adj");
  if (/\badv\b|\bad\./.test(s)) tags.add("adv");
  if (/\bprep\b/.test(s)) tags.add("prep");
  if (/\bconj\b/.test(s)) tags.add("conj");
  if (/\bpron\b/.test(s)) tags.add("pron");
  if (/\bdet\b/.test(s)) tags.add("det");
  if (/\bnum\b/.test(s)) tags.add("num");
  if (/\bart\b/.test(s)) tags.add("art");
  if (/\baux\b/.test(s)) tags.add("aux");
  if (/\bint\b/.test(s)) tags.add("int");
  return tags;
}

const PURE_FUNCTION_POS_RE = /^(prep|conj|pron|det|art|aux|int|modal)\.?$/i;

// Visually flagged on 2026-12-01 89-image sample contact-sheet QA (ambiguous/off-sense in Word Atlas).
const SAMPLE_VISUAL_FLAGGED = new Map([
  ["adopt", "Word Atlas shows planting seedlings in garden rows rather than adopting a method or child."],
  ["advance", "Word Atlas shows a doctor holding a tiny hearing aid rather than forward progress/advancement."],
  ["alter", "Word Atlas shows moving potted flowers on a patio; weak cue for alter/modify."],
  ["approach", "Word Atlas shows a child stacking wooden blocks rather than approaching/dealing with."],
  ["certain", "Word Atlas shows a child pointing at a cupboard; unclear visual metaphor for certain."],
  ["context", "Word Atlas shows a child chasing a hat in a field; disconnected from context/语境."],
  ["impact", "Word Atlas shows a sunny playground park; no visible physical or causal impact."],
]);

// Known high-risk false-friend headwords where Word Atlas primary sense diverges from Redbook exam sense.
const EXPLICIT_FALSE_FRIENDS = new Map([
  ["china", "Redbook focuses on porcelain/瓷器; Word Atlas illustrates China/中国."],
  ["gram", "Redbook entry covers -gram writing suffix; Word Atlas illustrates gram weight."],
  ["sake", "Redbook lists Japanese sake/日本清酒; Word Atlas illustrates for the sake of."],
  ["several", "Redbook primary gloss is 各自的/分别的; Word Atlas illustrates several/数个."],
]);

const fullCatalog = readJson(".local/redbook-2027/app-catalog-6529.json");
const sampleCatalog = readJson("public/redbook/catalog.json");
const openEntries = readJson("data/word-atlas.json");
const openIndex = readJson("public/atlas/index.json");
const coverageV10 = readJson(".local/image-audit/github-source/20261110/github-image-coverage-6529-v10.json");
const v44Manifest = readJson(
  ".local/image-audit/generated/20261109/priority-replacements-v44-merge-20261109/package/manifest.json",
);
const consensusLedger = readJson(".local/visual-expansion/consensus-ledger.json");

const visualQaVerdictsPath = path.join(ROOT, ".local/image-audit/completion-queue-20261201/visual-qa-verdicts.json");
const visualQaVerdicts = fs.existsSync(visualQaVerdictsPath)
  ? JSON.parse(fs.readFileSync(visualQaVerdictsPath, "utf8"))
  : null;
const customApprovedPath = path.join(ROOT, ".local/image-audit/completion-queue-20261201/custom-approved.json");
const customApprovedData = fs.existsSync(customApprovedPath)
  ? JSON.parse(fs.readFileSync(customApprovedPath, "utf8"))
  : null;

const ANTONYM_PREFIXES = ["un", "in", "im", "il", "ir", "dis", "non", "anti", "mis", "de", "counter", "mal"];
function isAntonymTransform(wordA, wordB) {
  const a = norm(wordA);
  const b = norm(wordB);
  if (/less$/.test(a) !== /less$/.test(b)) return true;
  for (const pre of ANTONYM_PREFIXES) {
    if (a.startsWith(pre) && a.slice(pre.length) === b) return true;
    if (b.startsWith(pre) && b.slice(pre.length) === a) return true;
  }
  return false;
}

const auditBPassById = new Map((visualQaVerdicts?.auditB?.pass ?? []).map((x) => [x.id, x]));
const auditCPassById = new Map((visualQaVerdicts?.auditC?.pass ?? []).map((x) => [x.id, x]));
const customApprovedById = new Map((customApprovedData?.items ?? []).map((x) => [x.id, x]));

const atlasImgFiles = new Set(
  fs
    .readdirSync(path.join(ROOT, "public", "atlas", "img"))
    .filter((f) => f.endsWith(".webp"))
    .map((f) => f.slice(0, -5)),
);
const atlasThumbFiles = new Set(
  fs
    .readdirSync(path.join(ROOT, "public", "atlas", "thumb"))
    .filter((f) => f.endsWith(".webp"))
    .map((f) => f.slice(0, -5)),
);

const openByNorm = new Map(openEntries.map((e) => [norm(e.w), e]));
const openIdxByNorm = new Map(openIndex.words.map((r) => [norm(r[1]), r]));
const covById = new Map(coverageV10.items.map((it) => [it.id, it]));
const sampleById = new Map(sampleCatalog.words.map((w) => [w.id, w]));

// Index all 337 v44 generated WebPs + 72 extra dual-consensus WebPs with verified disk paths.
const generatedById = new Map();
const v4xAssetPaths = new Map();
for (const v of [41, 42, 43, 44]) {
  const dirRel = `.local/image-audit/generated/20261109/priority-replacements-v${v}-merge-20261109/package/assets`;
  const dirAbs = path.join(ROOT, dirRel);
  if (!fs.existsSync(dirAbs)) continue;
  for (const file of fs.readdirSync(dirAbs)) {
    if (file.endsWith(".webp")) {
      v4xAssetPaths.set(file.slice(0, -5), `${dirRel}/${file}`);
    }
  }
}

for (const item of v44Manifest.items) {
  const relPath = v4xAssetPaths.get(item.wordId);
  if (!relPath || !fs.existsSync(path.join(ROOT, relPath))) continue;
  generatedById.set(item.wordId, {
    source: "project-generated-firefly-v44",
    license: "project-original",
    localPath: relPath,
    targetSense: item.targetSense ?? "",
    memoryCueZh: item.newMemoryCueZh ?? "",
    reviewBasis: item.visualReviewStatus ?? "release_gate_v44_pass",
    bytes: fs.statSync(path.join(ROOT, relPath)).size,
    width: item.width ?? null,
    height: item.height ?? null,
  });
}

for (const [id, entry] of Object.entries(consensusLedger)) {
  if (generatedById.has(id)) continue;
  const relPath = String(entry.image ?? "").replace(/\\/g, "/");
  if (!relPath || !fs.existsSync(path.join(ROOT, relPath))) continue;
  generatedById.set(id, {
    source: "project-consensus-ledger",
    license: "project-original",
    localPath: relPath,
    targetSense: "",
    memoryCueZh: entry.memory_cue ?? "",
    reviewBasis: entry.userRule ?? "dual-consensus",
    bytes: fs.statSync(path.join(ROOT, relPath)).size,
    width: null,
    height: null,
  });
}

const approved = [];
const excluded = [];
const sampleUpgradePlan = [];

for (const w of fullCatalog.words) {
  const key = norm(w.word);
  const sample = sampleById.get(w.id);
  const cov = covById.get(w.id);
  const oe = openByNorm.get(key);
  const oidx = openIdxByNorm.get(key);
  const gen = generatedById.get(w.id);

  // Resolve exact Word Atlas slug (including coverage v10 normalized_only such as e-mail -> email)
  const covSlug = cov?.image_path?.endsWith(".webp") ? path.basename(cov.image_path, ".webp") : "";
  const idxSlug = oidx?.[0] ?? "";
  const atlasSlug = covSlug && atlasImgFiles.has(covSlug) ? covSlug : idxSlug && atlasImgFiles.has(idxSlug) ? idxSlug : "";
  const atlasImgRel = atlasSlug ? `public/atlas/img/${atlasSlug}.webp` : null;
  const atlasThumbRel = atlasSlug && atlasThumbFiles.has(atlasSlug) ? `public/atlas/thumb/${atlasSlug}.webp` : null;

  const rbSense = (w.senses ?? []).join("；");
  const waS0 = oe?.senses?.[0];
  const waS0Text = waS0 ? `${waS0.pos} ${waS0.zh}`.trim() : "";

  // 1. Sample 100 words: apply our 2026-12-01 contact-sheet visual QA verdicts + bespoke warm-gouache upgrades
  if (sample) {
    const customRel = `.local/image-audit/sample-upgrade-20261201/${String(sample.seq).padStart(3, "0")}-${sample.word.toLowerCase()}.webp`;
    if (fs.existsSync(path.join(ROOT, customRel))) {
      approved.push({
        id: w.id,
        bookOrder: w.bookOrder,
        sampleSeq: sample.seq,
        word: w.word,
        section: w.section,
        redbookPos: w.pos,
        redbookSense: rbSense,
        atlasSense: rbSense,
        matchTier: "sample_custom_gouache_qa_pass",
        source: "project-custom-sample-gouache-20261201",
        license: "project-original",
        atlasSlug: null,
        localPath: customRel,
        localThumbPath: null,
      });
      sampleUpgradePlan.push({
        seq: sample.seq,
        id: w.id,
        word: w.word,
        status: "ready_custom_gouache_webp",
        localPath: customRel,
      });
      continue;
    }
    const flagReason = SAMPLE_VISUAL_FLAGGED.get(key);
    if (flagReason) {
      excluded.push({
        id: w.id,
        bookOrder: w.bookOrder,
        word: w.word,
        section: w.section,
        reason: "sample_visual_qa_flagged",
        note: flagReason,
        redbookSense: rbSense,
        atlasSense: waS0Text,
      });
      sampleUpgradePlan.push({
        seq: sample.seq,
        id: w.id,
        word: w.word,
        status: "needs_custom_art_semantic_upgrade",
        reason: flagReason,
      });
      continue;
    }
    if (atlasImgRel) {
      approved.push({
        id: w.id,
        bookOrder: w.bookOrder,
        sampleSeq: sample.seq,
        word: w.word,
        section: w.section,
        redbookPos: w.pos,
        redbookSense: rbSense,
        atlasSense: waS0Text,
        matchTier: "sample_visual_qa_pass",
        source: "designfuchen/word-atlas",
        license: "CC BY 4.0",
        atlasSlug,
        localPath: atlasImgRel,
        localThumbPath: atlasThumbRel,
      });
      sampleUpgradePlan.push({
        seq: sample.seq,
        id: w.id,
        word: w.word,
        status: "ready_word_atlas_webp",
        localPath: atlasImgRel,
      });
      continue;
    }
    if (gen) {
      approved.push({
        id: w.id,
        bookOrder: w.bookOrder,
        sampleSeq: sample.seq,
        word: w.word,
        section: w.section,
        redbookPos: w.pos,
        redbookSense: rbSense,
        atlasSense: gen.targetSense || rbSense,
        matchTier: "sample_generated_visual_qa_pass",
        source: gen.source,
        license: gen.license,
        atlasSlug: null,
        localPath: gen.localPath,
        localThumbPath: null,
        needsResizeNormalize: gen.bytes > 150_000,
      });
      sampleUpgradePlan.push({
        seq: sample.seq,
        id: w.id,
        word: w.word,
        status: "ready_generated_webp",
        localPath: gen.localPath,
      });
      continue;
    }
    excluded.push({
      id: w.id,
      bookOrder: w.bookOrder,
      word: w.word,
      section: w.section,
      reason: "sample_unmatched_needs_custom_art",
      note: "Not in Word Atlas or generated packs; queued for bespoke warm-gouache generation.",
      redbookSense: rbSense,
      atlasSense: "",
    });
    sampleUpgradePlan.push({
      seq: sample.seq,
      id: w.id,
      word: w.word,
      status: "needs_custom_art_unmatched",
    });
    continue;
  }

  // 2. Visually approved custom completion artwork (e.g., Wave 3 Top-24 必考词 & resumable Best-of-5 completion batches)
  const customArt = customApprovedById.get(w.id);
  if (customArt && customArt.localPath && fs.existsSync(path.join(ROOT, customArt.localPath))) {
    const tierByMode = {
      "best-of-5": "tier0_bestof5_visual_qa_pass",
      "jury-5-to-critique-gen": "tier0_jury_critique_gen_qa_pass",
    };
    approved.push({
      id: w.id,
      bookOrder: w.bookOrder,
      word: w.word,
      section: w.section,
      redbookPos: w.pos,
      redbookSense: rbSense,
      atlasSense: rbSense,
      matchTier: tierByMode[customArt.selectionMode] ?? "custom_gouache_visual_qa_pass",
      source: customArt.source ?? "project-custom-gouache-completion",
      license: customArt.license ?? "project-original",
      atlasSlug: null,
      localPath: customArt.localPath,
      localThumbPath: null,
      ...(customArt.selectionMode ? { selectionMode: customArt.selectionMode } : {}),
      ...(customArt.candidateCount !== undefined ? { candidateCount: customArt.candidateCount } : {}),
      ...(customArt.selectedCandidate !== undefined ? { selectedCandidate: customArt.selectedCandidate } : {}),
      ...(customArt.searchedCandidateCount !== undefined ? { searchedCandidateCount: customArt.searchedCandidateCount } : {}),
      ...(customArt.styleTag ? { styleTag: customArt.styleTag } : {}),
      ...(customArt.juryVotes ? { juryVotes: customArt.juryVotes } : {}),
      ...(customArt.sourceUrl ? { sourceUrl: customArt.sourceUrl } : {}),
      ...(customArt.creator ? { creator: customArt.creator } : {}),
      ...(customArt.selectionRationale ? { selectionRationale: customArt.selectionRationale } : {}),
      ...(Array.isArray(customArt.candidatePaths) && customArt.candidatePaths.length > 0
        ? { candidatePaths: customArt.candidatePaths }
        : {}),
      qaNote: customArt.note ?? "",
    });
    continue;
  }

  // 3. Existing manually approved v10 matches (636 words)
  if (cov && (cov.semantic_review_status === "pass" || cov.semantic_review_status === "pass_with_note") && atlasImgRel) {
    approved.push({
      id: w.id,
      bookOrder: w.bookOrder,
      word: w.word,
      section: w.section,
      redbookPos: w.pos,
      redbookSense: rbSense,
      atlasSense: waS0Text,
      matchTier: "manual_approved_github_v10",
      reviewStatus: cov.semantic_review_status,
      source: "designfuchen/word-atlas",
      license: "CC BY 4.0",
      atlasSlug,
      localPath: atlasImgRel,
      localThumbPath: atlasThumbRel,
    });
    continue;
  }

  // 3. Strictly honor v10 manual HOLDs — never promote a held Word Atlas image!
  //    (If a separately visually-verified generated Firefly/consensus WebP exists, record it cleanly as generated replacement.)
  if (cov && cov.semantic_review_status === "hold") {
    if (gen) {
      approved.push({
        id: w.id,
        bookOrder: w.bookOrder,
        word: w.word,
        section: w.section,
        redbookPos: w.pos,
        redbookSense: rbSense,
        atlasSense: gen.targetSense || rbSense,
        matchTier: "generated_replaces_hold_qa_pass",
        source: gen.source,
        license: gen.license,
        atlasSlug: null,
        localPath: gen.localPath,
        localThumbPath: null,
        needsResizeNormalize: gen.bytes > 150_000,
      });
    } else {
      excluded.push({
        id: w.id,
        bookOrder: w.bookOrder,
        word: w.word,
        section: w.section,
        reason: "manual_hold_v10",
        note: cov.review_note ?? "Held during manual GitHub source audit.",
        redbookSense: rbSense,
        atlasSense: waS0Text,
      });
    }
    continue;
  }

  // 4. Pending Word Atlas matches: apply strict semantic QA gate
  if (atlasImgRel && oe) {
    if (EXPLICIT_FALSE_FRIENDS.has(key)) {
      excluded.push({
        id: w.id,
        bookOrder: w.bookOrder,
        word: w.word,
        section: w.section,
        reason: "explicit_false_friend",
        note: EXPLICIT_FALSE_FRIENDS.get(key),
        redbookSense: rbSense,
        atlasSense: waS0Text,
      });
      continue;
    }

    // Audit C visually inspected PASS (contact-sheet QA verified on tier3/tier4/function words)
    const auditCHit = auditCPassById.get(w.id);
    if (auditCHit && !EXPLICIT_FALSE_FRIENDS.has(key)) {
      approved.push({
        id: w.id,
        bookOrder: w.bookOrder,
        word: w.word,
        section: w.section,
        redbookPos: w.pos,
        redbookSense: rbSense,
        atlasSense: waS0Text,
        matchTier: "tier0_visual_qa_rescue",
        source: "designfuchen/word-atlas",
        license: "CC BY 4.0",
        atlasSlug,
        localPath: atlasImgRel,
        localThumbPath: atlasThumbRel,
        qaNote: auditCHit.note ?? "",
      });
      continue;
    }

    if (PURE_FUNCTION_POS_RE.test((w.pos ?? "").trim())) {
      if (gen) {
        approved.push({
          id: w.id,
          bookOrder: w.bookOrder,
          word: w.word,
          section: w.section,
          redbookPos: w.pos,
          redbookSense: rbSense,
          atlasSense: gen.targetSense || rbSense,
          matchTier: "generated_visual_qa_pass",
          source: gen.source,
          license: gen.license,
          atlasSlug: null,
          localPath: gen.localPath,
          localThumbPath: null,
          needsResizeNormalize: gen.bytes > 150_000,
        });
      } else {
        excluded.push({
          id: w.id,
          bookOrder: w.bookOrder,
          word: w.word,
          section: w.section,
          reason: "pure_function_word_pos",
          note: `Grammatical function word (${w.pos}) held from automatic promotion pending visual review.`,
          redbookSense: rbSense,
          atlasSense: waS0Text,
        });
      }
      continue;
    }

    const rbBg = cjkBigrams(rbSense);
    const waS0Bg = cjkBigrams(waS0?.zh ?? "");
    const waAllBg = cjkBigrams((oe.senses ?? []).map((s) => s.zh).join("；"));
    const s0BigramHit = [...rbBg].some((b) => waS0Bg.has(b));
    const anyBigramHit = [...rbBg].some((b) => waAllBg.has(b));

    const rbPos = normPos(w.pos);
    const waPos0 = normPos(waS0?.pos ?? "");
    const pos0Match = [...rbPos].some((p) => waPos0.has(p));

    if (s0BigramHit && pos0Match) {
      approved.push({
        id: w.id,
        bookOrder: w.bookOrder,
        word: w.word,
        section: w.section,
        redbookPos: w.pos,
        redbookSense: rbSense,
        atlasSense: waS0Text,
        matchTier: "tier1_primary_sense_pos_exact",
        source: "designfuchen/word-atlas",
        license: "CC BY 4.0",
        atlasSlug,
        localPath: atlasImgRel,
        localThumbPath: atlasThumbRel,
      });
      continue;
    }

    if (s0BigramHit) {
      approved.push({
        id: w.id,
        bookOrder: w.bookOrder,
        word: w.word,
        section: w.section,
        redbookPos: w.pos,
        redbookSense: rbSense,
        atlasSense: waS0Text,
        matchTier: "tier2_primary_sense_cross_pos",
        source: "designfuchen/word-atlas",
        license: "CC BY 4.0",
        atlasSlug,
        localPath: atlasImgRel,
        localThumbPath: atlasThumbRel,
      });
      continue;
    }

    // Secondary-sense / weak matches: use verified generated WebP if present, otherwise hold out for review.
    if (gen) {
      approved.push({
        id: w.id,
        bookOrder: w.bookOrder,
        word: w.word,
        section: w.section,
        redbookPos: w.pos,
        redbookSense: rbSense,
        atlasSense: gen.targetSense || rbSense,
        matchTier: "generated_visual_qa_pass",
        source: gen.source,
        license: gen.license,
        atlasSlug: null,
        localPath: gen.localPath,
        localThumbPath: null,
        needsResizeNormalize: gen.bytes > 150_000,
      });
      continue;
    }

    excluded.push({
      id: w.id,
      bookOrder: w.bookOrder,
      word: w.word,
      section: w.section,
      reason: anyBigramHit ? "tier3_secondary_sense_only" : "tier4_weak_or_no_primary_overlap",
      note: "Does not share a 2-char Chinese bigram with Word Atlas primary sense #1; requires visual review.",
      redbookSense: rbSense,
      atlasSense: waS0Text,
    });
    continue;
  }

  // 5. Unmatched in Word Atlas: check visually verified Audit B (spelling / direct inflection / sibling) before fallback!
  const auditBHit = auditBPassById.get(w.id);
  if (
    auditBHit &&
    auditBHit.atlasSlug &&
    atlasImgFiles.has(auditBHit.atlasSlug) &&
    !EXPLICIT_FALSE_FRIENDS.has(key) &&
    !isAntonymTransform(w.word, auditBHit.atlasSlug)
  ) {
    const tierMap = {
      SPELL: "tier2_spelling_variant_qa_pass",
      INFL: "tier2_inflection_qa_pass",
      DERIV: "tier2_derivational_qa_pass",
    };
    const matchedOe = openByNorm.get(norm(auditBHit.atlasSlug));
    approved.push({
      id: w.id,
      bookOrder: w.bookOrder,
      word: w.word,
      section: w.section,
      redbookPos: w.pos,
      redbookSense: rbSense,
      atlasSense: matchedOe?.senses?.[0] ? `${matchedOe.senses[0].pos} ${matchedOe.senses[0].zh}`.trim() : "",
      matchTier: tierMap[auditBHit.kind] ?? "tier2_morph_qa_pass",
      source: "designfuchen/word-atlas",
      license: "CC BY 4.0",
      atlasSlug: auditBHit.atlasSlug,
      localPath: `public/atlas/img/${auditBHit.atlasSlug}.webp`,
      localThumbPath: atlasThumbFiles.has(auditBHit.atlasSlug) ? `public/atlas/thumb/${auditBHit.atlasSlug}.webp` : null,
      qaNote: auditBHit.note ?? "",
    });
    continue;
  }

  // 6. Unmatched in Word Atlas: promote visually verified Firefly/consensus generated WebPs!
  if (gen) {
    approved.push({
      id: w.id,
      bookOrder: w.bookOrder,
      word: w.word,
      section: w.section,
      redbookPos: w.pos,
      redbookSense: rbSense,
      atlasSense: gen.targetSense || rbSense,
      matchTier: "generated_unmatched_qa_pass",
      source: gen.source,
      license: gen.license,
      atlasSlug: null,
      localPath: gen.localPath,
      localThumbPath: null,
      needsResizeNormalize: gen.bytes > 150_000,
    });
  } else {
    excluded.push({
      id: w.id,
      bookOrder: w.bookOrder,
      word: w.word,
      section: w.section,
      reason: "unmatched_no_artwork_yet",
      note: "No Word Atlas or verified generated illustration yet; renders upgraded editorial bookplate.",
      redbookSense: rbSense,
      atlasSense: "",
    });
  }
}

// Compute summary statistics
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
  totalCatalogWords: fullCatalog.words.length,
  approvedTotal: approved.length,
  approvedCoveragePct: Number(((approved.length / fullCatalog.words.length) * 100).toFixed(1)),
  excludedTotal: excluded.length,
  approvedByTier: countBy(approved, (x) => x.matchTier),
  approvedBySection: countBy(approved, (x) => x.section),
  approvedBySource: countBy(approved, (x) => x.source),
  approvedInFirst100: approved.filter((x) => x.bookOrder <= 100).length,
  approvedInFirst500: approved.filter((x) => x.bookOrder <= 500).length,
  excludedByReason: countBy(excluded, (x) => x.reason),
  sampleUpgradeSummary: countBy(sampleUpgradePlan, (x) => x.status),
  generatedPoolIndexed: generatedById.size,
  generatedActivatedForUnmatchedOrHoldOrSample: approved.filter((x) => x.source !== "designfuchen/word-atlas").length,
};

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(
  OUT_PATH,
  JSON.stringify(
    {
      schemaVersion: 1,
      policy: {
        description:
          "Auditable semantic QA ledger for Visual Vocab 6,529-word catalog. Preserves v10 manual passes, strictly honors v10 holds, applies 2026-12-01 sample visual QA, gates pending Word Atlas matches by primary-sense bigram + POS alignment (excluding function words & false friends), and wires verified generated WebPs for unmatched/held entries.",
        sourceAttribution: {
          wordAtlas: {
            repository: "designfuchen/word-atlas",
            commit: "c70d57d2b697f4de6ad512c62ba9495c4e5dc61c",
            license: "CC BY 4.0",
          },
          generatedReplacements: {
            releaseGate: "FINAL_RELEASE_GATE_V44 (337 PASS) + consensus-ledger (72 extra dual-consensus)",
            license: "project-original",
          },
        },
      },
      summary,
      sampleUpgradePlan: sampleUpgradePlan.sort((a, b) => a.seq - b.seq),
      approved,
      excluded,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

console.log(JSON.stringify(summary, null, 2));
console.log("Wrote ledger to:", OUT_PATH);
