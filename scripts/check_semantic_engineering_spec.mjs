#!/usr/bin/env node
/**
 * Executable automated gate for Visual Vocab Semantic Engineering Specification v2.2.
 * Reference: docs/SEMANTIC_ENGINEERING_SPEC.md
 *
 * Design principles:
 * - All core semantic/format/boundary validators are exported as pure functions for unit testing.
 * - Cleanly degrades on clean Git clones (without .local/, public/redbook/, or vocab-media.zip)
 *   while enforcing every public invariant (G1-G4), and runs the complete G1-G8 suite automatically
 *   whenever local artifacts are present (or enforces presence with --strict-local).
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { unzipSync } from "fflate";

export const EXPECTED_OPEN_ATLAS_COUNT = 7298;
export const EXPECTED_REDBOOK_COUNT = 6529;
export const EXPECTED_SAMPLE_COUNT = 100;
export const EXPECTED_WEBP_SIZE = 512;
export const MIN_WEBP_BYTES = 1024;
export const MAX_WEBP_BYTES = 150 * 1024;
export const MIN_APPROVED_FLOOR = 636;
export const DEFAULT_BEST_OF_N_MIN_CANDIDATES = 5;
export const BEST_OF_5_SELECTION_MODE = "best-of-5";
export const JURY_CRITIQUE_GEN_SELECTION_MODE = "jury-5-to-critique-gen";
export const APPROVED_MULTI_STYLES = [
  "searched-photo",
  "searched-art",
  "generated-photo",
  "generated-anime",
  "generated-cinematic",
  "warm-gouache",
];
const GENERATED_MULTI_STYLES = new Set([
  "generated-photo",
  "generated-anime",
  "generated-cinematic",
  "warm-gouache",
]);
const STYLE_TAG_ALIASES = new Map([
  ["searched-photo", "searched-photo"],
  ["searched_photo", "searched-photo"],
  ["search photo", "searched-photo"],
  ["searched-art", "searched-art"],
  ["searched_art", "searched-art"],
  ["search art", "searched-art"],
  ["generated-photo", "generated-photo"],
  ["generated_photo", "generated-photo"],
  ["gen photo", "generated-photo"],
  ["generated-anime", "generated-anime"],
  ["generated_anime", "generated-anime"],
  ["gen anime", "generated-anime"],
  ["generated-cinematic", "generated-cinematic"],
  ["generated_cinematic", "generated-cinematic"],
  ["gen cinematic", "generated-cinematic"],
  ["warm-gouache", "warm-gouache"],
  ["warm_gouache", "warm-gouache"],
  ["warm gouache", "warm-gouache"],
  ["generated-gouache", "warm-gouache"],
  ["gen gouache", "warm-gouache"],
]);
const APPROVED_OPEN_SEARCH_LICENSE_RE =
  /^(?:CC0(?:\/PD)?|PD|PUBLIC\s+DOMAIN|CC\s+BY(?:\s+\d\.\d)?|CC\s+BY-SA(?:\s+\d\.\d)?)$/i;
const REQUIRED_JURY_JUDGES = ["semantic", "impact", "craft"];
const JURY_VOTE_TOKEN_RE = /^(?:GENERATE|[1-9]\d*)(?:\(\d+(?:\.\d+)?\))?$/i;

export const WORD_ATLAS_SOURCE = "designfuchen/word-atlas";
export const WORD_ATLAS_CDN_PREFIX_RE =
  /^https:\/\/cdn\.jsdelivr\.net\/gh\/designfuchen\/word-atlas@[a-f0-9]{7,40}\/public\/atlas\/(img|thumb|audio\/(?:uk|us|ex|ex2))\/([a-z0-9-]+)\.(webp|mp3)$/i;
export const LOCAL_ATLAS_MEDIA_RE =
  /^\/atlas\/(img|thumb|audio\/(?:uk|us|ex|ex2))\/([a-z0-9-]+)\.(webp|mp3)$/i;
export const LOCAL_APPROVED_IMAGE_RE = /^\/local\/visual-approved\/rb27-[a-z0-9-]+\.webp$/;
export const LOCAL_AUDIO_UK_RE = /^\/local\/audio\/rb27-[a-z0-9-]+\/uk$/;
export const LOCAL_AUDIO_US_RE = /^\/local\/audio\/rb27-[a-z0-9-]+\/us$/;

export const PURE_FUNCTION_POS_RE = /^(prep|conj|pron|det|art|aux|int|modal)\.?$/i;
export const HTML_TAG_RE = /[<>]/;

export const ANTONYM_PREFIXES = [
  "un",
  "in",
  "im",
  "il",
  "ir",
  "dis",
  "non",
  "anti",
  "mis",
  "de",
  "counter",
];

export const ANTONYM_SUFFIXES = ["less"];

export const EXPLICIT_FALSE_FRIENDS = new Map([
  ["china", "Redbook focuses on porcelain/瓷器; Word Atlas illustrates China/中国."],
  ["gram", "Redbook entry covers -gram writing suffix; Word Atlas illustrates gram weight."],
  ["sake", "Redbook lists Japanese sake/日本清酒; Word Atlas illustrates for the sake of."],
  ["several", "Redbook primary gloss is 各自的/分别的; Word Atlas illustrates several/数个."],
]);

export const SAMPLE_VISUAL_FLAGGED = new Map([
  ["adopt", "Word Atlas shows planting seedlings rather than adopting a method or child."],
  ["advance", "Word Atlas shows a hearing aid rather than forward progress/advancement."],
  ["alter", "Word Atlas shows moving potted flowers; weak cue for alter/modify."],
  ["approach", "Word Atlas shows stacking blocks rather than approaching/dealing with."],
  ["certain", "Word Atlas shows pointing at a cupboard; unclear metaphor for certain."],
  ["context", "Word Atlas shows chasing a hat; disconnected from context/语境."],
  ["impact", "Word Atlas shows a sunny park; no visible physical or causal impact."],
]);

export const BRAND_ASSETS = [
  "brand/hero.webp",
  "brand/empty.webp",
  "brand/listen.webp",
  "brand/typing.webp",
];

export const BRAND_TOPICS = [
  "arts",
  "city",
  "daily",
  "economy",
  "education",
  "emotion",
  "environment",
  "government",
  "health",
  "history",
  "media",
  "nature",
  "science",
  "society",
  "sport",
  "technology",
  "thinking",
  "travel",
  "work",
];

export const SFX_CUES = [
  "correct",
  "wrong",
  "flip",
  "page",
  "complete",
  "streak",
  "start",
  "tap",
  "key",
  "twinkle",
  "fly",
  "ignite",
];

export const SFX_AMBIENCE = ["stars", "rain", "sea", "forest", "fire", "voyage", "cafe"];

const HUMAN_OR_VISUAL_QA_TIER_RE =
  /^(tier0_|manual_|sample_|generated_|bespoke_|custom_|audit_[bc]_|contact_sheet_|visual_qa_)|_qa_pass$/i;
const AUTO_LEXICAL_TIER_RE = /^tier[12]_/i;
const REQUIRED_GITIGNORE_TOKENS = [
  ".local/",
  "public/redbook/",
  "appdeploy.auth-login.json",
  ".env",
  "*.keystore",
  "*.jks",
  "*.p12",
  "*.pfx",
];
const FORBIDDEN_TRACKED_PATH_PATTERNS = [
  { name: "private_local_dir", re: /(^|\/)\.local\//i },
  { name: "private_redbook_dir", re: /^public\/redbook\//i },
  { name: "appdeploy_auth", re: /(^|\/)appdeploy\.auth-login\.json$/i },
  { name: "env_secret", re: /(^|\/)\.env($|\.(?!example$))/i },
  { name: "apkg_archive", re: /\.(apkg|colpkg)$/i },
  { name: "signing_key", re: /\.(keystore|jks|p12|pfx)$/i },
  { name: "build_output_dir", re: /^output\//i },
];

export function normalizeHeadword(word) {
  return String(word ?? "")
    .toLowerCase()
    .trim()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeSentenceText(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^a-z0-9'\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function cjkBigrams(text) {
  const chars = [...String(text ?? "").replace(/[^\u4e00-\u9fff]/g, "")];
  const out = new Set();
  for (let i = 0; i < chars.length - 1; i += 1) {
    out.add(chars[i] + chars[i + 1]);
  }
  return out;
}

export function normPos(pos) {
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
  if (/\bmodal\b/.test(s)) tags.add("modal");
  return tags;
}

export function isPureFunctionPos(pos) {
  return PURE_FUNCTION_POS_RE.test(String(pos ?? "").trim());
}

function compactAscii(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

/**
 * Detect whether a mapped (sourceWord, targetSlug) pair differs only by an antonym/negation affix.
 * Prevents semantic inversions such as unknown<->known, illegal<->legal, dishonor<->honor, useful<->useless.
 */
export function isAntonymAffixMismatch(sourceWord, targetSlug) {
  const a = compactAscii(sourceWord);
  const b = compactAscii(targetSlug);
  if (!a || !b || a === b) {
    return { mismatch: false, affix: null, kind: null };
  }

  const pairs = [
    [a, b],
    [b, a],
  ];

  for (const [longer, shorter] of pairs) {
    if (shorter.length < 3) continue;
    for (const prefix of ANTONYM_PREFIXES) {
      if (longer === prefix + shorter) {
        return { mismatch: true, affix: `${prefix}-`, kind: "prefix" };
      }
    }
    for (const suffix of ANTONYM_SUFFIXES) {
      if (longer === shorter + suffix) {
        return { mismatch: true, affix: `-${suffix}`, kind: "suffix" };
      }
      if (shorter.endsWith("y") && shorter.length >= 4 && longer === `${shorter.slice(0, -1)}i${suffix}`) {
        return { mismatch: true, affix: `-${suffix}`, kind: "suffix" };
      }
    }
  }

  // Catch -ful <-> -less polarity swaps (e.g. useful <-> useless, careful <-> careless)
  for (const [withLess, withFul] of pairs) {
    if (withLess.endsWith("less") && withFul.endsWith("ful")) {
      const stemA = withLess.slice(0, -4);
      const stemB = withFul.slice(0, -3);
      if (stemA.length >= 3 && stemA === stemB) {
        return { mismatch: true, affix: "-ful/-less", kind: "polarity_suffix" };
      }
    }
  }

  return { mismatch: false, affix: null, kind: null };
}

export function isHumanOrVisualQaTier(matchTier) {
  return HUMAN_OR_VISUAL_QA_TIER_RE.test(String(matchTier ?? "").trim());
}

export function isAutoLexicalTier(matchTier) {
  return AUTO_LEXICAL_TIER_RE.test(String(matchTier ?? "").trim());
}

export function validateFalseFriend(word, source) {
  const key = normalizeHeadword(word);
  if (EXPLICIT_FALSE_FRIENDS.has(key) && source === WORD_ATLAS_SOURCE) {
    return {
      ok: false,
      reason: `Explicit false-friend "${word}" cannot use Word Atlas artwork: ${EXPLICIT_FALSE_FRIENDS.get(key)}`,
    };
  }
  return { ok: true, reason: null };
}

export function validateHoldImmutability(record, v10HoldSet = new Set()) {
  const id = String(record?.id ?? "");
  const isHeld = record?.visualStatus === "hold" || v10HoldSet.has(id);
  if (!isHeld) return { ok: true, reason: null };

  // Catalog record check: held entries must never carry a Word Atlas imageUrl (and visualStatus==='hold' must keep imageUrl===null)
  if ("imageUrl" in (record ?? {})) {
    if (record.visualStatus === "hold" && record.imageUrl !== null) {
      return {
        ok: false,
        reason: `Held catalog entry "${id}" must keep imageUrl === null (got ${record.imageUrl})`,
      };
    }
    if (typeof record.imageUrl === "string" && WORD_ATLAS_CDN_PREFIX_RE.test(record.imageUrl)) {
      return {
        ok: false,
        reason: `v10 manual_hold entry "${id}" cannot promote Word Atlas imageUrl (${record.imageUrl})`,
      };
    }
  }

  // Ledger approved entry check: only non-Word-Atlas project-original replacements may replace a hold
  if (record?.source === WORD_ATLAS_SOURCE) {
    return {
      ok: false,
      reason: `v10 manual_hold entry "${id}" cannot be promoted from ${WORD_ATLAS_SOURCE}`,
    };
  }

  return { ok: true, reason: null };
}

export function validateIpaFields(record) {
  const violations = [];
  const label = record?.id || record?.word || "unknown";
  const uk = record?.ipaUk ?? record?.ipa_uk;
  const us = record?.ipaUs ?? record?.ipa_us;

  if (typeof uk !== "string" || !uk.trim()) {
    violations.push(`${label}: missing UK IPA`);
  } else {
    if (HTML_TAG_RE.test(uk)) violations.push(`${label}: UK IPA contains raw HTML tags (${uk.slice(0, 60)})`);
    if (uk.includes("\uFFFD")) violations.push(`${label}: UK IPA contains Unicode replacement character`);
  }

  if (typeof us !== "string" || !us.trim()) {
    violations.push(`${label}: missing US IPA`);
  } else {
    if (HTML_TAG_RE.test(us)) violations.push(`${label}: US IPA contains raw HTML tags (${us.slice(0, 60)})`);
    if (us.includes("\uFFFD")) violations.push(`${label}: US IPA contains Unicode replacement character`);
  }

  return { ok: violations.length === 0, violations };
}

export function extractAtlasMediaSlug(url, expectedSubdir) {
  if (typeof url !== "string" || !url.trim()) return null;
  const m = url.match(WORD_ATLAS_CDN_PREFIX_RE) || url.match(LOCAL_ATLAS_MEDIA_RE);
  if (!m) return null;
  if (expectedSubdir && m[1].toLowerCase() !== expectedSubdir.toLowerCase()) return null;
  return m[2];
}

export function validateAudioExampleBinding(wordRecord, openAtlasById) {
  const violations = [];
  const label = `${wordRecord?.id ?? "?"} (${wordRecord?.word ?? "?"})`;
  const examples = Array.isArray(wordRecord?.examples) ? wordRecord.examples : [];

  const slots = [
    { field: "audioEx", subdir: "audio/ex", exIndex: 0 },
    { field: "audioEx2", subdir: "audio/ex2", exIndex: 1 },
  ];

  for (const { field, subdir, exIndex } of slots) {
    const audioUrl = wordRecord?.[field];
    if (!audioUrl) continue;

    const displayed = examples[exIndex]?.en ?? "";
    if (!displayed.trim()) {
      violations.push(`${label}: ${field} is set (${audioUrl}) but examples[${exIndex}].en is missing`);
      continue;
    }

    const slug = extractAtlasMediaSlug(audioUrl, subdir);
    if (!slug) {
      violations.push(`${label}: ${field} URL does not match verified Word Atlas ${subdir} format (${audioUrl})`);
      continue;
    }

    const openEntry = openAtlasById.get(slug);
    const refSentence = openEntry?.ex?.[exIndex]?.en ?? "";
    if (!openEntry || !refSentence.trim()) {
      violations.push(`${label}: ${field} references unknown Word Atlas sentence slug "${slug}"`);
      continue;
    }

    const normDisplayed = normalizeSentenceText(displayed);
    const normReference = normalizeSentenceText(refSentence);
    if (normDisplayed !== normReference) {
      violations.push(
        `${label}: ${field} text mismatch (displayed="${displayed.slice(0, 72)}" vs atlas[${slug}]="${refSentence.slice(0, 72)}")`,
      );
    }
  }

  return { ok: violations.length === 0, violations };
}

export function validateProdVsLocalUrlBoundary(wordRecord) {
  const violations = [];
  const label = `${wordRecord?.id ?? "?"} (${wordRecord?.word ?? "?"})`;

  const prodChecks = [
    ["imageUrl", "img", "webp"],
    ["audioUk", "audio/uk", "mp3"],
    ["audioUs", "audio/us", "mp3"],
    ["audioEx", "audio/ex", "mp3"],
    ["audioEx2", "audio/ex2", "mp3"],
  ];

  for (const [field, expectedSubdir, expectedExt] of prodChecks) {
    const val = wordRecord?.[field];
    if (val === null || val === undefined) continue;
    if (typeof val !== "string" || !val.trim()) {
      violations.push(`${label}: prod field ${field} must be null or a valid HTTPS CDN URL`);
      continue;
    }
    if (/^\/local\/|^\.local\/|localhost|127\.0\.0\.1|^file:|\.\./i.test(val)) {
      violations.push(`${label}: prod field ${field} leaks local/private path (${val})`);
      continue;
    }
    const m = val.match(WORD_ATLAS_CDN_PREFIX_RE);
    if (!m || m[1].toLowerCase() !== expectedSubdir || m[3].toLowerCase() !== expectedExt) {
      violations.push(`${label}: prod field ${field} is not a pinned CC BY 4.0 Word Atlas ${expectedSubdir}/*.${expectedExt} URL (${val})`);
    }
  }

  if (wordRecord?.localImageUrl !== undefined && wordRecord.localImageUrl !== null) {
    if (typeof wordRecord.localImageUrl !== "string" || !LOCAL_APPROVED_IMAGE_RE.test(wordRecord.localImageUrl)) {
      violations.push(`${label}: localImageUrl violates DEV route allowlist (${wordRecord.localImageUrl})`);
    }
  }
  if (wordRecord?.localAudioUk !== undefined && wordRecord.localAudioUk !== null) {
    if (typeof wordRecord.localAudioUk !== "string" || !LOCAL_AUDIO_UK_RE.test(wordRecord.localAudioUk)) {
      violations.push(`${label}: localAudioUk violates DEV route allowlist (${wordRecord.localAudioUk})`);
    }
  }
  if (wordRecord?.localAudioUs !== undefined && wordRecord.localAudioUs !== null) {
    if (typeof wordRecord.localAudioUs !== "string" || !LOCAL_AUDIO_US_RE.test(wordRecord.localAudioUs)) {
      violations.push(`${label}: localAudioUs violates DEV route allowlist (${wordRecord.localAudioUs})`);
    }
  }

  return { ok: violations.length === 0, violations };
}

/**
 * Validate Best-of-N candidate selection provenance for newly generated artwork (Spec v2.1, Stage D).
 * Backward-compatible: legacy Wave 2/3 records without selectionMode==="best-of-5" pass untouched
 * unless options.requireBestOfN is explicitly true.
 */
export function validateBestOfNSelectionEntry(
  entry,
  { minCandidates = DEFAULT_BEST_OF_N_MIN_CANDIDATES, requireBestOfN = false } = {},
) {
  const violations = [];
  const label = `${entry?.id ?? "?"} (${entry?.word ?? "?"})`;
  const mode = entry?.selectionMode;

  if (!requireBestOfN && mode !== BEST_OF_5_SELECTION_MODE) {
    return { ok: true, violations };
  }

  if (mode !== BEST_OF_5_SELECTION_MODE) {
    violations.push(`${label}: expected selectionMode="${BEST_OF_5_SELECTION_MODE}" (got "${mode ?? "unset"}")`);
  }

  const candidateCount = entry?.candidateCount;
  if (typeof candidateCount !== "number" || !Number.isInteger(candidateCount) || candidateCount < minCandidates) {
    violations.push(`${label}: Best-of-N requires integer candidateCount >= ${minCandidates} (got ${JSON.stringify(candidateCount)})`);
  }

  const selected = entry?.selectedCandidate;
  const upperBound =
    typeof candidateCount === "number" && Number.isInteger(candidateCount) && candidateCount >= minCandidates
      ? candidateCount
      : minCandidates;
  if (typeof selected !== "number" || !Number.isInteger(selected) || selected < 1 || selected > upperBound) {
    violations.push(
      `${label}: Best-of-N selectedCandidate must be an integer in 1..${upperBound} (got ${JSON.stringify(selected)}; REGEN entries must not be promoted)`,
    );
  }

  const rationale = entry?.selectionRationale;
  if (typeof rationale !== "string" || rationale.trim().length < 4) {
    violations.push(`${label}: Best-of-N requires non-empty selectionRationale (>= 4 chars)`);
  } else if (rationale.includes("\uFFFD")) {
    violations.push(`${label}: Best-of-N selectionRationale contains Unicode replacement character`);
  }

  if (entry?.candidatePaths !== undefined && entry?.candidatePaths !== null) {
    if (!Array.isArray(entry.candidatePaths) || entry.candidatePaths.length < minCandidates) {
      violations.push(
        `${label}: Best-of-N candidatePaths must list at least ${minCandidates} distinct candidate files`,
      );
    } else {
      const unique = new Set(entry.candidatePaths.map((p) => String(p ?? "").trim()).filter(Boolean));
      if (unique.size !== entry.candidatePaths.length) {
        violations.push(`${label}: Best-of-N candidatePaths contains duplicate or empty entries`);
      }
    }
  }

  return { ok: violations.length === 0, violations };
}

/**
 * Normalize a styleTag (canonical slug or compact contact-sheet badge) to one of the
 * 6 approved v2.2 multi-style values, or return null if disallowed/unknown.
 */
export function normalizeStyleTag(styleTag) {
  if (typeof styleTag !== "string") return null;
  const cleaned = styleTag.trim().toLowerCase().replace(/\s+/g, " ");
  return STYLE_TAG_ALIASES.get(cleaned) ?? null;
}

function parseJuryBallotValue(raw) {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!JURY_VOTE_TOKEN_RE.test(trimmed)) return { valid: false, isGenerate: false };
    return { valid: true, isGenerate: /^GENERATE\b/i.test(trimmed) };
  }
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const vote = raw.vote;
    const score = raw.score;
    const voteOk =
      vote === "GENERATE" ||
      (typeof vote === "number" && Number.isInteger(vote) && vote >= 1);
    const scoreOk =
      score === undefined || (typeof score === "number" && Number.isFinite(score) && score >= 1 && score <= 10);
    if (!voteOk || !scoreOk) return { valid: false, isGenerate: false };
    return { valid: true, isGenerate: vote === "GENERATE" };
  }
  return { valid: false, isGenerate: false };
}

/**
 * Validate 3-Judge Blind Jury -> Critique-Driven Multi-Style Generation provenance (Spec v2.2, Stage D).
 * Backward-compatible: legacy Wave 2/3 and best-of-5 records without selectionMode==="jury-5-to-critique-gen"
 * pass untouched unless options.requireJuryCritiqueGen is explicitly true.
 */
export function validateJuryCritiqueGenEntry(
  entry,
  { minSearchedCandidates = DEFAULT_BEST_OF_N_MIN_CANDIDATES, requireJuryCritiqueGen = false } = {},
) {
  const violations = [];
  const label = `${entry?.id ?? "?"} (${entry?.word ?? "?"})`;
  const mode = entry?.selectionMode;

  if (!requireJuryCritiqueGen && mode !== JURY_CRITIQUE_GEN_SELECTION_MODE) {
    return { ok: true, violations };
  }

  if (mode !== JURY_CRITIQUE_GEN_SELECTION_MODE) {
    violations.push(
      `${label}: expected selectionMode="${JURY_CRITIQUE_GEN_SELECTION_MODE}" (got "${mode ?? "unset"}")`,
    );
  }

  const searchedCount = entry?.searchedCandidateCount;
  if (typeof searchedCount !== "number" || !Number.isInteger(searchedCount) || searchedCount < minSearchedCandidates) {
    violations.push(
      `${label}: jury-5-to-critique-gen requires integer searchedCandidateCount >= ${minSearchedCandidates} (got ${JSON.stringify(searchedCount)})`,
    );
  }

  const canonicalStyle = normalizeStyleTag(entry?.styleTag);
  if (!canonicalStyle) {
    violations.push(
      `${label}: jury-5-to-critique-gen requires valid styleTag in [${APPROVED_MULTI_STYLES.join(", ")}] (got ${JSON.stringify(entry?.styleTag)})`,
    );
  } else if (!GENERATED_MULTI_STYLES.has(canonicalStyle)) {
    violations.push(
      `${label}: jury-5-to-critique-gen requires a generated multi-style tag, not "${canonicalStyle}"`,
    );
  }

  const votes = entry?.juryVotes;
  if (!votes || typeof votes !== "object" || Array.isArray(votes)) {
    violations.push(`${label}: jury-5-to-critique-gen requires juryVotes object with semantic/impact/craft ballots`);
  } else {
    let generateVotes = 0;
    for (const judge of REQUIRED_JURY_JUDGES) {
      if (!(judge in votes)) {
        violations.push(`${label}: juryVotes missing required judge "${judge}"`);
        continue;
      }
      const parsed = parseJuryBallotValue(votes[judge]);
      if (!parsed.valid) {
        violations.push(`${label}: juryVotes.${judge} has invalid ballot (${JSON.stringify(votes[judge])})`);
      } else if (parsed.isGenerate) {
        generateVotes += 1;
      }
    }
    if (violations.length === 0 && generateVotes < 1) {
      violations.push(`${label}: jury-5-to-critique-gen requires at least one GENERATE vote in juryVotes`);
    }
  }

  const rationale = entry?.selectionRationale;
  if (typeof rationale !== "string" || rationale.trim().length < 4) {
    violations.push(`${label}: jury-5-to-critique-gen requires non-empty selectionRationale (>= 4 chars)`);
  } else if (rationale.includes("\uFFFD")) {
    violations.push(`${label}: jury-5-to-critique-gen selectionRationale contains Unicode replacement character`);
  }

  return { ok: violations.length === 0, violations };
}

export function validateLedgerEntry(item, ctx = {}) {
  const violations = [];
  const v10HoldSet = ctx.v10HoldSet ?? new Set();
  const label = `${item?.id ?? "?"} (${item?.word ?? "?"})`;

  if (!item?.id || !item?.word) {
    violations.push(`${label}: missing required id or word`);
  }
  if (!item?.matchTier || (!isHumanOrVisualQaTier(item.matchTier) && !isAutoLexicalTier(item.matchTier))) {
    violations.push(`${label}: invalid or unapproved matchTier "${item?.matchTier}"`);
  }
  if (!item?.source || !item?.license) {
    violations.push(`${label}: missing provenance source or license`);
  } else {
    if (item.source === WORD_ATLAS_SOURCE && item.license !== "CC BY 4.0") {
      violations.push(`${label}: Word Atlas source must declare license "CC BY 4.0" (got "${item.license}")`);
    }
    if (item.source.startsWith("project-") && item.license !== "project-original") {
      violations.push(`${label}: project asset must declare license "project-original" (got "${item.license}")`);
    }
    if (item.source.startsWith("openverse:") || item.source === "wikimedia") {
      if (!APPROVED_OPEN_SEARCH_LICENSE_RE.test(String(item.license).trim())) {
        violations.push(
          `${label}: open-search asset must declare an approved open license (CC0/PD, CC BY, CC BY-SA; got "${item.license}")`,
        );
      }
      if (typeof item.creator !== "string" || !item.creator.trim()) {
        violations.push(`${label}: open-search asset (${item.source}) missing required creator attribution`);
      }
      if (typeof item.sourceUrl !== "string" || !/^https?:\/\//i.test(item.sourceUrl.trim())) {
        violations.push(`${label}: open-search asset (${item.source}) missing valid HTTP(S) sourceUrl`);
      }
    }
  }
  if (item?.styleTag !== undefined && item?.styleTag !== null && !normalizeStyleTag(item.styleTag)) {
    violations.push(`${label}: invalid styleTag "${item.styleTag}"`);
  }
  if (!item?.localPath || typeof item.localPath !== "string") {
    violations.push(`${label}: missing localPath`);
  }

  const holdCheck = validateHoldImmutability(item, v10HoldSet);
  if (!holdCheck.ok) violations.push(holdCheck.reason);

  const ffCheck = validateFalseFriend(item?.word, item?.source);
  if (!ffCheck.ok) violations.push(ffCheck.reason);

  if (item?.source === WORD_ATLAS_SOURCE && item?.atlasSlug) {
    const ant = isAntonymAffixMismatch(item.word, item.atlasSlug);
    if (ant.mismatch) {
      violations.push(
        `${label}: antonym-affix violation (${ant.affix}) mapping "${item.word}" -> Word Atlas "${item.atlasSlug}"`,
      );
    }
  }

  if (isPureFunctionPos(item?.redbookPos) && isAutoLexicalTier(item?.matchTier)) {
    violations.push(
      `${label}: pure function word (${item.redbookPos}) cannot be auto-promoted in ${item.matchTier} without visual QA tier`,
    );
  }

  const bestOfRes = validateBestOfNSelectionEntry(item, {
    minCandidates: ctx.minCandidates ?? DEFAULT_BEST_OF_N_MIN_CANDIDATES,
  });
  violations.push(...bestOfRes.violations);

  const juryRes = validateJuryCritiqueGenEntry(item, {
    minSearchedCandidates: ctx.minSearchedCandidates ?? DEFAULT_BEST_OF_N_MIN_CANDIDATES,
  });
  violations.push(...juryRes.violations);

  return { ok: violations.length === 0, violations };
}

/** Parse RIFF/WEBP binary dimensions (supports VP8 lossy, VP8L lossless, VP8X extended). */
export function parseWebpDimensions(bytes) {
  if (!bytes || bytes.length < 30) return null;
  // RIFF....WEBP
  if (
    bytes[0] !== 0x52 ||
    bytes[1] !== 0x49 ||
    bytes[2] !== 0x46 ||
    bytes[3] !== 0x46 ||
    bytes[8] !== 0x57 ||
    bytes[9] !== 0x45 ||
    bytes[10] !== 0x42 ||
    bytes[11] !== 0x50
  ) {
    return null;
  }
  const tag = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
  if (tag === "VP8 ") {
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return null;
    const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
    const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
    return width > 0 && height > 0 ? { width, height, codec: "VP8" } : null;
  }
  if (tag === "VP8L") {
    if (bytes[20] !== 0x2f) return null;
    const bits = (bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24)) >>> 0;
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return width > 0 && height > 0 ? { width, height, codec: "VP8L" } : null;
  }
  if (tag === "VP8X") {
    const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
    const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
    return width > 0 && height > 0 ? { width, height, codec: "VP8X" } : null;
  }
  return null;
}

export function isValidMp3Header(bytes) {
  if (!bytes || bytes.length < 4) return false;
  const isId3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
  const isFrameSync = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
  return isId3 || isFrameSync;
}

export function validateSampleMediaPackBuffer(zipBytes, options = {}) {
  const expectedSize = options.expectedWebpSize ?? EXPECTED_WEBP_SIZE;
  const maxImageBytes = options.maxImageBytes ?? MAX_WEBP_BYTES;
  const minImageBytes = options.minImageBytes ?? MIN_WEBP_BYTES;
  const violations = [];

  let files;
  try {
    files = unzipSync(zipBytes instanceof Uint8Array ? zipBytes : new Uint8Array(zipBytes));
  } catch (err) {
    return { ok: false, metrics: {}, violations: [`Failed to unzip media pack: ${err?.message ?? err}`] };
  }

  const manifestBytes = files["media-manifest.json"];
  if (!manifestBytes) {
    return { ok: false, metrics: {}, violations: ["media-manifest.json missing from vocab-media.zip"] };
  }

  let manifest;
  try {
    manifest = JSON.parse(new TextDecoder().decode(manifestBytes));
  } catch (err) {
    return { ok: false, metrics: {}, violations: [`Invalid media-manifest.json: ${err?.message ?? err}`] };
  }

  if (manifest.packVersion !== 1) violations.push(`Expected packVersion=1, got ${manifest.packVersion}`);
  if (manifest.datasetId !== "redbook-2027-sample-100") {
    violations.push(`Expected datasetId=redbook-2027-sample-100, got ${manifest.datasetId}`);
  }
  if (manifest.wordCount !== EXPECTED_SAMPLE_COUNT) {
    violations.push(`Expected wordCount=${EXPECTED_SAMPLE_COUNT}, got ${manifest.wordCount}`);
  }
  if (manifest.imageCount !== EXPECTED_SAMPLE_COUNT) {
    violations.push(`Expected imageCount=${EXPECTED_SAMPLE_COUNT}, got ${manifest.imageCount}`);
  }
  if (manifest.imageFormat !== "webp" || manifest.webpImageCount !== EXPECTED_SAMPLE_COUNT || manifest.svgImageCount !== 0) {
    violations.push(
      `Sample pack must be 100% WebP (0 legacy SVG); manifest has format=${manifest.imageFormat}, webp=${manifest.webpImageCount}, svg=${manifest.svgImageCount}`,
    );
  }
  if (manifest.pronunciationCount !== EXPECTED_SAMPLE_COUNT * 2) {
    violations.push(`Expected pronunciationCount=200, got ${manifest.pronunciationCount}`);
  }

  const legacySvgs = Object.keys(files).filter((name) => /^redbook\/images\/.*\.svg$/i.test(name));
  if (legacySvgs.length > 0) {
    violations.push(`Found ${legacySvgs.length} legacy SVG file(s) in sample pack: ${legacySvgs.slice(0, 5).join(", ")}`);
  }

  let webpOk = 0;
  let minBytesObserved = Infinity;
  let maxBytesObserved = 0;
  for (let seq = 1; seq <= EXPECTED_SAMPLE_COUNT; seq += 1) {
    const imgKey = `redbook/images/${String(seq).padStart(3, "0")}.webp`;
    const buf = files[imgKey];
    if (!buf) {
      violations.push(`Missing sample WebP: ${imgKey}`);
      continue;
    }
    minBytesObserved = Math.min(minBytesObserved, buf.length);
    maxBytesObserved = Math.max(maxBytesObserved, buf.length);
    if (buf.length < minImageBytes || buf.length > maxImageBytes) {
      violations.push(`${imgKey}: byte size ${buf.length} outside allowed range [${minImageBytes}, ${maxImageBytes}]`);
    }
    const dims = parseWebpDimensions(buf);
    if (!dims || dims.width !== expectedSize || dims.height !== expectedSize) {
      violations.push(
        `${imgKey}: expected ${expectedSize}x${expectedSize} WebP, got ${dims ? `${dims.width}x${dims.height} (${dims.codec})` : "unparseable/non-WebP"}`,
      );
    } else {
      webpOk += 1;
    }

    for (const accent of ["uk", "us"]) {
      const audioKey = `redbook/audio/${seq}-${accent}.mp3`;
      const audioBuf = files[audioKey];
      if (!audioBuf) {
        violations.push(`Missing sample audio: ${audioKey}`);
      } else if (!isValidMp3Header(audioBuf)) {
        violations.push(`${audioKey}: invalid MP3 header bytes`);
      }
    }
  }

  const requiredAux = [
    ...BRAND_ASSETS,
    ...BRAND_TOPICS.map((t) => `brand/topic-${t}.webp`),
    ...SFX_CUES.map((c) => `sfx/${c}.mp3`),
    ...SFX_AMBIENCE.map((a) => `sfx/amb-${a}.mp3`),
  ];
  for (const aux of requiredAux) {
    if (!files[aux]) violations.push(`Missing required pack asset: ${aux}`);
  }

  return {
    ok: violations.length === 0,
    metrics: {
      totalFiles: Object.keys(files).length,
      webpImagesValid: webpOk,
      legacySvgCount: legacySvgs.length,
      minImageBytes: Number.isFinite(minBytesObserved) ? minBytesObserved : 0,
      maxImageBytes: maxBytesObserved,
      pronunciationsExpected: EXPECTED_SAMPLE_COUNT * 2,
    },
    violations,
  };
}

function extractScopedBlock(source, startRe, stopRe, maxChars = 1800) {
  const startMatch = source.match(startRe);
  if (!startMatch || startMatch.index === undefined) return null;
  const from = startMatch.index;
  const rest = source.slice(from + startMatch[0].length, from + maxChars);
  const stopMatch = rest.match(stopRe);
  const endOffset = stopMatch && stopMatch.index !== undefined ? startMatch[0].length + stopMatch.index : maxChars;
  return source.slice(from, from + endOffset);
}

export function validateBlindQuizSourceCode(learnSource, illustrationSource) {
  const violations = [];
  const learn = String(learnSource ?? "");
  const illo = String(illustrationSource ?? "");

  const checks = [
    {
      name: '"picture" blind-quiz step',
      block: extractScopedBlock(
        learn,
        /step\.kind\s*===\s*["']picture["']/,
        /step\.kind\s*===|function\s+[A-Z]\w*\s*\(/,
      ),
    },
    {
      name: '"RecallPrompt" blind-quiz step',
      block: extractScopedBlock(learn, /function\s+RecallPrompt\b/, /\bfunction\s+[A-Z]\w*\s*\(/),
    },
    {
      name: '"SpellPrompt" step',
      block: extractScopedBlock(learn, /function\s+SpellPrompt\b/, /\bfunction\s+[A-Z]\w*\s*\(/),
    },
  ];

  for (const { name, block } of checks) {
    if (!block) {
      violations.push(`Learn.tsx: missing ${name}`);
      continue;
    }
    const tags = [...block.matchAll(/<Illustration\b[^>]*>/g)].map((m) => m[0]);
    if (tags.length === 0 || tags.some((tag) => !/\bconcealWord\b/.test(tag))) {
      violations.push(`Learn.tsx: ${name} must render <Illustration ... concealWord />`);
    }
  }

  if (illo) {
    if (!/\bconcealWord\??\s*:\s*boolean/.test(illo) || !/!concealWord\b/.test(illo)) {
      violations.push("Illustration.tsx: must declare and enforce concealWord?: boolean on fallback plates");
    }
  }

  return { ok: violations.length === 0, violations };
}

export function validateGitignoreRules(gitignoreText) {
  const lines = new Set(
    String(gitignoreText ?? "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#")),
  );
  const violations = [];
  for (const token of REQUIRED_GITIGNORE_TOKENS) {
    if (!lines.has(token)) {
      violations.push(`.gitignore missing mandatory boundary rule: ${token}`);
    }
  }
  return { ok: violations.length === 0, violations };
}

export function validateTrackedFilesBoundary(trackedPaths) {
  const violations = [];
  for (const rawPath of trackedPaths ?? []) {
    const p = String(rawPath).replace(/\\/g, "/");
    for (const rule of FORBIDDEN_TRACKED_PATH_PATTERNS) {
      if (rule.re.test(p)) {
        violations.push(`Forbidden path tracked in Git (${rule.name}): ${p}`);
      }
    }
  }
  return { ok: violations.length === 0, violations };
}

function readJsonFile(absPath) {
  return JSON.parse(fs.readFileSync(absPath, "utf8"));
}

function makeCheck(id, name, required, status, metrics, violations = []) {
  return { id, name, required, status, metrics, violations };
}

export function runSemanticEngineeringGate({ rootDir = process.cwd(), strictLocal = false } = {}) {
  const checks = [];
  const openIndexPath = path.join(rootDir, "public", "atlas", "index.json");
  const openDataPath = path.join(rootDir, "data", "word-atlas.json");

  let openAtlasById = new Map();
  let atlasImgSlugs = new Set();
  let atlasThumbSlugs = new Set();

  // G1: Open Word Atlas Integrity (always required)
  {
    const violations = [];
    const metrics = {};
    if (!fs.existsSync(openIndexPath) || !fs.existsSync(openDataPath)) {
      violations.push("Missing public/atlas/index.json or data/word-atlas.json");
    } else {
      const openIndex = readJsonFile(openIndexPath);
      const openEntries = readJsonFile(openDataPath);
      openAtlasById = new Map(openEntries.map((e) => [e.id, e]));
      metrics.openIndexCount = openIndex.count;
      metrics.openDataCount = openEntries.length;
      if (openIndex.count !== openIndex.words.length) {
        violations.push(`openIndex.count (${openIndex.count}) !== openIndex.words.length (${openIndex.words.length})`);
      }
      if (openEntries.length !== openIndex.count) {
        violations.push(`data/word-atlas.json count (${openEntries.length}) !== public/atlas/index.json count (${openIndex.count})`);
      }
      if (openIndex.count !== EXPECTED_OPEN_ATLAS_COUNT) {
        violations.push(`Expected ${EXPECTED_OPEN_ATLAS_COUNT} open atlas entries, got ${openIndex.count}`);
      }
      const imgDir = path.join(rootDir, "public", "atlas", "img");
      const thumbDir = path.join(rootDir, "public", "atlas", "thumb");
      if (fs.existsSync(imgDir)) {
        atlasImgSlugs = new Set(
          fs
            .readdirSync(imgDir)
            .filter((f) => f.endsWith(".webp"))
            .map((f) => f.slice(0, -5)),
        );
      }
      if (fs.existsSync(thumbDir)) {
        atlasThumbSlugs = new Set(
          fs
            .readdirSync(thumbDir)
            .filter((f) => f.endsWith(".webp"))
            .map((f) => f.slice(0, -5)),
        );
      }
      metrics.atlasImgWebpCount = atlasImgSlugs.size;
      metrics.atlasThumbWebpCount = atlasThumbSlugs.size;
      if (atlasImgSlugs.size < openIndex.count) {
        violations.push(`public/atlas/img has ${atlasImgSlugs.size} WebPs, expected >= ${openIndex.count}`);
      }
      if (atlasThumbSlugs.size < openIndex.count) {
        violations.push(`public/atlas/thumb has ${atlasThumbSlugs.size} WebPs, expected >= ${openIndex.count}`);
      }
      // Spot-check first/middle/last WebP binary headers in public/atlas/img
      const slugsArr = [...atlasImgSlugs];
      const probeIndices = [0, Math.floor(slugsArr.length / 2), slugsArr.length - 1].filter(
        (idx) => idx >= 0 && idx < slugsArr.length,
      );
      for (const idx of probeIndices) {
        const slug = slugsArr[idx];
        const buf = fs.readFileSync(path.join(imgDir, `${slug}.webp`));
        const dims = parseWebpDimensions(buf);
        if (!dims || dims.width !== EXPECTED_WEBP_SIZE || dims.height !== EXPECTED_WEBP_SIZE) {
          violations.push(`public/atlas/img/${slug}.webp invalid dimensions: ${JSON.stringify(dims)}`);
        }
      }
    }
    checks.push(
      makeCheck("G1", "open_atlas_integrity", true, violations.length ? "FAIL" : "PASS", metrics, violations),
    );
  }

  // G2: Blind Quiz Zero-Leak Static Invariant (always required)
  {
    const learnPath = path.join(rootDir, "src", "pages", "Learn.tsx");
    const illoPath = path.join(rootDir, "src", "ui", "Illustration.tsx");
    const violations = [];
    if (!fs.existsSync(learnPath) || !fs.existsSync(illoPath)) {
      violations.push("Missing src/pages/Learn.tsx or src/ui/Illustration.tsx");
    } else {
      const res = validateBlindQuizSourceCode(
        fs.readFileSync(learnPath, "utf8"),
        fs.readFileSync(illoPath, "utf8"),
      );
      violations.push(...res.violations);
    }
    checks.push(
      makeCheck("G2", "blind_quiz_zero_leak", true, violations.length ? "FAIL" : "PASS", { checkedSteps: 3 }, violations),
    );
  }

  // G3: Rights, Privacy & Git Release Boundary Gate (always required)
  {
    const violations = [];
    const metrics = { gitChecked: false, trackedFilesScanned: 0 };
    const gitignorePath = path.join(rootDir, ".gitignore");
    if (!fs.existsSync(gitignorePath)) {
      violations.push("Missing .gitignore");
    } else {
      const gi = validateGitignoreRules(fs.readFileSync(gitignorePath, "utf8"));
      violations.push(...gi.violations);
    }
    if (fs.existsSync(path.join(rootDir, ".git"))) {
      try {
        const stdout = execFileSync("git", ["ls-files", "-z"], {
          cwd: rootDir,
          maxBuffer: 32 * 1024 * 1024,
        }).toString("utf8");
        const tracked = stdout.split("\0").filter(Boolean);
        metrics.gitChecked = true;
        metrics.trackedFilesScanned = tracked.length;
        const tb = validateTrackedFilesBoundary(tracked);
        violations.push(...tb.violations);
      } catch (err) {
        violations.push(`Failed to run git ls-files boundary check: ${err?.message ?? err}`);
      }
    }
    checks.push(
      makeCheck("G3", "rights_and_release_boundary", true, violations.length ? "FAIL" : "PASS", metrics, violations),
    );
  }

  // G4: Authoritative Spec Presence & Section Integrity (always required)
  {
    const specPath = path.join(rootDir, "docs", "SEMANTIC_ENGINEERING_SPEC.md");
    const violations = [];
    const requiredSections = [
      "## 1.",
      "## 2.",
      "## 3.",
      "## 4.",
      "## 5.",
      "## 6.",
    ];
    if (!fs.existsSync(specPath)) {
      violations.push("Missing authoritative specification: docs/SEMANTIC_ENGINEERING_SPEC.md");
    } else {
      const text = fs.readFileSync(specPath, "utf8");
      for (const sec of requiredSections) {
        if (!text.includes(sec)) violations.push(`docs/SEMANTIC_ENGINEERING_SPEC.md missing section "${sec}"`);
      }
    }
    checks.push(
      makeCheck(
        "G4",
        "spec_document_presence",
        true,
        violations.length ? "FAIL" : "PASS",
        { sectionsChecked: requiredSections.length },
        violations,
      ),
    );
  }

  // G5: Sample Media Pack (optional on clean clone unless strictLocal)
  {
    const zipPath = path.join(rootDir, "public", "resources", "vocab-media.zip");
    if (!fs.existsSync(zipPath)) {
      checks.push(
        makeCheck(
          "G5",
          "sample_media_pack",
          strictLocal,
          strictLocal ? "FAIL" : "SKIPPED_ABSENT",
          { path: "public/resources/vocab-media.zip" },
          strictLocal ? ["Missing public/resources/vocab-media.zip under --strict-local"] : [],
        ),
      );
    } else {
      const res = validateSampleMediaPackBuffer(fs.readFileSync(zipPath));
      checks.push(
        makeCheck("G5", "sample_media_pack", strictLocal, res.ok ? "PASS" : "FAIL", res.metrics, res.violations),
      );
    }
  }

  // G6: Sample Catalog Integrity (optional on clean clone unless strictLocal)
  {
    const samplePath = path.join(rootDir, "public", "redbook", "catalog.json");
    if (!fs.existsSync(samplePath)) {
      checks.push(
        makeCheck(
          "G6",
          "sample_catalog_integrity",
          strictLocal,
          strictLocal ? "FAIL" : "SKIPPED_ABSENT",
          { path: "public/redbook/catalog.json" },
          strictLocal ? ["Missing public/redbook/catalog.json under --strict-local"] : [],
        ),
      );
    } else {
      const violations = [];
      const catalog = readJsonFile(samplePath);
      const words = Array.isArray(catalog.words) ? catalog.words : [];
      if (catalog.schemaVersion !== 1 || catalog.id !== "redbook-2027-sample-100" || words.length !== EXPECTED_SAMPLE_COUNT) {
        violations.push(`Invalid sample catalog header or count (${words.length})`);
      }
      const seenIds = new Set();
      for (let i = 0; i < words.length; i += 1) {
        const w = words[i];
        if (w.seq !== i + 1) violations.push(`Sample seq mismatch at index ${i}: got ${w.seq}`);
        if (!w.id || seenIds.has(w.id)) violations.push(`Duplicate or missing sample id at seq ${w.seq}`);
        seenIds.add(w.id);
        const ipaCheck = validateIpaFields(w);
        violations.push(...ipaCheck.violations);
        for (const field of ["meaning", "sentence", "translation", "hint"]) {
          const val = String(w[field] ?? "");
          if (!val.trim()) violations.push(`${w.id}: empty sample field ${field}`);
          if (val.includes("\uFFFD")) violations.push(`${w.id}: replacement char in sample field ${field}`);
        }
      }
      checks.push(
        makeCheck(
          "G6",
          "sample_catalog_integrity",
          strictLocal,
          violations.length ? "FAIL" : "PASS",
          { wordsChecked: words.length },
          violations,
        ),
      );
    }
  }

  // Preload v10 manual holds if available (shared by G7 and G8)
  const v10Path = path.join(
    rootDir,
    ".local",
    "image-audit",
    "github-source",
    "20261110",
    "github-image-coverage-6529-v10.json",
  );
  const v10HoldSet = new Set();
  if (fs.existsSync(v10Path)) {
    const v10 = readJsonFile(v10Path);
    for (const item of v10.items ?? []) {
      if (item.semantic_review_status === "hold") v10HoldSet.add(item.id);
    }
  }

  // G7: Full 6,529 Catalog Semantic Fidelity (optional on clean clone unless strictLocal)
  {
    const fullPath = path.join(rootDir, ".local", "redbook-2027", "app-catalog-6529.json");
    if (!fs.existsSync(fullPath)) {
      checks.push(
        makeCheck(
          "G7",
          "full_catalog_semantic_fidelity",
          strictLocal,
          strictLocal ? "FAIL" : "SKIPPED_ABSENT",
          { path: ".local/redbook-2027/app-catalog-6529.json" },
          strictLocal ? ["Missing .local/redbook-2027/app-catalog-6529.json under --strict-local"] : [],
        ),
      );
    } else {
      const violations = [];
      const catalog = readJsonFile(fullPath);
      const words = Array.isArray(catalog.words) ? catalog.words : [];
      if (catalog.schemaVersion !== 2 || catalog.count !== EXPECTED_REDBOOK_COUNT || words.length !== EXPECTED_REDBOOK_COUNT) {
        violations.push(`Invalid full catalog version/count: schemaVersion=${catalog.schemaVersion}, count=${catalog.count}, words=${words.length}`);
      }

      const seenIds = new Set();
      const seenWords = new Set();
      let approvedCount = 0;
      let sampleCount = 0;
      let audioExChecked = 0;
      let audioEx2Checked = 0;
      let localImgChecked = 0;
      const normDir = path.join(rootDir, ".local", "image-audit", "semantic-promo-20261201", "normalized");

      for (let i = 0; i < words.length; i += 1) {
        const w = words[i];
        if (w.bookOrder !== i + 1) violations.push(`bookOrder gap at index ${i}: got ${w.bookOrder}`);
        if (!w.id || seenIds.has(w.id)) violations.push(`Duplicate/missing id at ${i}: ${w.id}`);
        seenIds.add(w.id);
        const normW = normalizeHeadword(w.word);
        if (!normW || seenWords.has(normW)) violations.push(`Duplicate/missing headword at ${i}: ${w.word}`);
        seenWords.add(normW);

        if (w.sampleSeq !== null) sampleCount += 1;
        if (w.visualStatus === "approved") approvedCount += 1;

        const ipaRes = validateIpaFields(w);
        violations.push(...ipaRes.violations);

        const holdRes = validateHoldImmutability(w, v10HoldSet);
        if (!holdRes.ok) violations.push(holdRes.reason);

        const urlRes = validateProdVsLocalUrlBoundary(w);
        violations.push(...urlRes.violations);

        if (w.imageUrl) {
          const slug = extractAtlasMediaSlug(w.imageUrl, "img");
          if (slug) {
            if (atlasImgSlugs.size > 0 && !atlasImgSlugs.has(slug)) {
              violations.push(`${w.id}: imageUrl slug "${slug}" missing from public/atlas/img/`);
            }
            if (atlasThumbSlugs.size > 0 && !atlasThumbSlugs.has(slug)) {
              violations.push(`${w.id}: imageUrl slug "${slug}" missing from public/atlas/thumb/`);
            }
            const ffRes = validateFalseFriend(w.word, WORD_ATLAS_SOURCE);
            if (!ffRes.ok) violations.push(`${w.id}: ${ffRes.reason}`);
            const antRes = isAntonymAffixMismatch(w.word, slug);
            if (antRes.mismatch) {
              violations.push(`${w.id}: antonym-affix imageUrl violation (${antRes.affix}): "${w.word}" -> "${slug}"`);
            }
          }
        }

        if (w.localImageUrl) {
          const fileName = path.basename(w.localImageUrl);
          const absLocal = path.join(normDir, fileName);
          if (!fs.existsSync(absLocal)) {
            violations.push(`${w.id}: localImageUrl target missing on disk (${absLocal})`);
          } else {
            const buf = fs.readFileSync(absLocal);
            const dims = parseWebpDimensions(buf);
            if (!dims || dims.width !== EXPECTED_WEBP_SIZE || dims.height !== EXPECTED_WEBP_SIZE) {
              violations.push(`${w.id}: localImageUrl ${fileName} must be 512x512 WebP (got ${JSON.stringify(dims)})`);
            }
            if (buf.length < MIN_WEBP_BYTES || buf.length > MAX_WEBP_BYTES) {
              violations.push(`${w.id}: localImageUrl ${fileName} size ${buf.length} outside [${MIN_WEBP_BYTES}, ${MAX_WEBP_BYTES}]`);
            }
            localImgChecked += 1;
          }
        }

        if (w.audioEx) audioExChecked += 1;
        if (w.audioEx2) audioEx2Checked += 1;
        const exRes = validateAudioExampleBinding(w, openAtlasById);
        violations.push(...exRes.violations);

        if (typeof w.memoryCue === "string" && w.memoryCue.includes("\uFFFD")) {
          violations.push(`${w.id}: memoryCue contains Unicode replacement character`);
        }
      }

      if (sampleCount !== EXPECTED_SAMPLE_COUNT) {
        violations.push(`Expected ${EXPECTED_SAMPLE_COUNT} sample words in full catalog, got ${sampleCount}`);
      }
      if (approvedCount < MIN_APPROVED_FLOOR) {
        violations.push(`Approved Word Atlas count (${approvedCount}) regressed below v10 floor (${MIN_APPROVED_FLOOR})`);
      }

      checks.push(
        makeCheck(
          "G7",
          "full_catalog_semantic_fidelity",
          strictLocal,
          violations.length ? "FAIL" : "PASS",
          {
            wordsChecked: words.length,
            sampleWords: sampleCount,
            approvedAtlasImages: approvedCount,
            localNormalizedImagesChecked: localImgChecked,
            audioExVerified: audioExChecked,
            audioEx2Verified: audioEx2Checked,
            v10HoldsProtected: v10HoldSet.size,
          },
          violations,
        ),
      );
    }
  }

  // G8: Semantic Promotion Ledger Integrity (optional on clean clone unless strictLocal)
  {
    const ledgerPath = path.join(
      rootDir,
      ".local",
      "image-audit",
      "semantic-promo-20261201",
      "approved-matches.json",
    );
    if (!fs.existsSync(ledgerPath)) {
      checks.push(
        makeCheck(
          "G8",
          "semantic_ledger_integrity",
          strictLocal,
          strictLocal ? "FAIL" : "SKIPPED_ABSENT",
          { path: ".local/image-audit/semantic-promo-20261201/approved-matches.json" },
          strictLocal ? ["Missing semantic promotion ledger under --strict-local"] : [],
        ),
      );
    } else {
      const violations = [];
      const ledger = readJsonFile(ledgerPath);
      const approved = Array.isArray(ledger.approved) ? ledger.approved : [];
      const excluded = Array.isArray(ledger.excluded) ? ledger.excluded : [];

      if (approved.length + excluded.length !== EXPECTED_REDBOOK_COUNT) {
        violations.push(
          `Ledger partition incomplete: approved (${approved.length}) + excluded (${excluded.length}) !== ${EXPECTED_REDBOOK_COUNT}`,
        );
      }

      const approvedIds = new Set();
      const excludedIds = new Set();

      for (const item of approved) {
        if (approvedIds.has(item.id)) violations.push(`Duplicate approved ledger id: ${item.id}`);
        approvedIds.add(item.id);
        const res = validateLedgerEntry(item, { v10HoldSet });
        violations.push(...res.violations);
        if (item.localPath) {
          const absAsset = path.join(rootDir, item.localPath);
          if (!fs.existsSync(absAsset)) {
            violations.push(`${item.id}: ledger approved localPath missing on disk (${item.localPath})`);
          }
        }
      }

      for (const item of excluded) {
        if (excludedIds.has(item.id)) violations.push(`Duplicate excluded ledger id: ${item.id}`);
        if (approvedIds.has(item.id)) violations.push(`Ledger overlap: id "${item.id}" appears in both approved and excluded`);
        excludedIds.add(item.id);
      }

      // Also validate Best-of-5 and Jury-5-to-Critique-Gen provenance on custom-approved.json records when present
      const bestOf5CheckedIds = new Set(
        approved.filter((it) => it?.selectionMode === BEST_OF_5_SELECTION_MODE).map((it) => it.id),
      );
      const juryCritiqueGenCheckedIds = new Set(
        approved.filter((it) => it?.selectionMode === JURY_CRITIQUE_GEN_SELECTION_MODE).map((it) => it.id),
      );
      const customApprovedPath = path.join(
        rootDir,
        ".local",
        "image-audit",
        "completion-queue-20261201",
        "custom-approved.json",
      );
      if (fs.existsSync(customApprovedPath)) {
        const customApproved = readJsonFile(customApprovedPath);
        const customItems = Array.isArray(customApproved?.items) ? customApproved.items : [];
        for (const entry of customItems) {
          if (entry?.selectionMode === BEST_OF_5_SELECTION_MODE) {
            bestOf5CheckedIds.add(entry.id);
            const bRes = validateBestOfNSelectionEntry(entry, { minCandidates: DEFAULT_BEST_OF_N_MIN_CANDIDATES });
            violations.push(...bRes.violations);
          } else if (entry?.selectionMode === JURY_CRITIQUE_GEN_SELECTION_MODE) {
            juryCritiqueGenCheckedIds.add(entry.id);
            const jRes = validateJuryCritiqueGenEntry(entry, {
              minSearchedCandidates: DEFAULT_BEST_OF_N_MIN_CANDIDATES,
            });
            violations.push(...jRes.violations);
          }
        }
      }

      checks.push(
        makeCheck(
          "G8",
          "semantic_ledger_integrity",
          strictLocal,
          violations.length ? "FAIL" : "PASS",
          {
            approvedTotal: approved.length,
            excludedTotal: excluded.length,
            coveragePct: Number(((approved.length / EXPECTED_REDBOOK_COUNT) * 100).toFixed(1)),
            bestOf5EntriesChecked: bestOf5CheckedIds.size,
            juryCritiqueGenEntriesChecked: juryCritiqueGenCheckedIds.size,
          },
          violations,
        ),
      );
    }
  }

  const passed = checks.filter((c) => c.status === "PASS").length;
  const failed = checks.filter((c) => c.status === "FAIL").length;
  const skipped = checks.filter((c) => c.status === "SKIPPED_ABSENT").length;
  const totalViolations = checks.reduce((sum, c) => sum + c.violations.length, 0);

  return {
    ok: failed === 0,
    schemaVersion: 2,
    generatedAt: new Date().toISOString(),
    mode: strictLocal ? "strict-local" : skipped > 0 ? "public-only-degraded" : "full-workspace",
    rootDir,
    summary: {
      totalChecks: checks.length,
      passed,
      failed,
      skipped,
      totalViolations,
    },
    checks,
  };
}

export function formatHumanReport(report) {
  const lines = [
    `Visual Vocab Semantic Engineering Gate v${report.schemaVersion} — ${report.ok ? "PASS" : "FAIL"} (${report.mode})`,
    `Checks: ${report.summary.passed} PASS, ${report.summary.failed} FAIL, ${report.summary.skipped} SKIPPED (${report.summary.totalViolations} violations)`,
    "------------------------------------------------------------------------",
  ];
  for (const c of report.checks) {
    const tag = c.status === "PASS" ? "[PASS]" : c.status === "FAIL" ? "[FAIL]" : "[SKIP]";
    const metricText = Object.entries(c.metrics ?? {})
      .map(([k, v]) => `${k}=${v}`)
      .join(", ");
    lines.push(`${tag} ${c.id} ${c.name}${metricText ? ` (${metricText})` : ""}`);
    for (const v of c.violations.slice(0, 12)) {
      lines.push(`       - ${v}`);
    }
    if (c.violations.length > 12) {
      lines.push(`       ... and ${c.violations.length - 12} more violation(s)`);
    }
  }
  return lines.join("\n");
}

function isDirectCliRun() {
  if (!process.argv[1]) return false;
  return path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
}

if (isDirectCliRun()) {
  const args = new Set(process.argv.slice(2));
  const jsonOnly = args.has("--json");
  const strictLocal = args.has("--strict-local");
  const report = runSemanticEngineeringGate({ rootDir: process.cwd(), strictLocal });

  if (jsonOnly) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatHumanReport(report));
    console.log("");
    console.log(JSON.stringify({ ok: report.ok, mode: report.mode, summary: report.summary }, null, 2));
  }
  process.exit(report.ok ? 0 : 1);
}
