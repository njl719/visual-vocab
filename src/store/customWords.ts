import type { Atlas, Entry, WordRef } from "../atlas/types";
import { hashSeed, normalize } from "../lib/text";

export const CUSTOM_WORD_PREFIX = "cw-";
export const MAX_CUSTOM_WORDS = 2000;

export interface CustomWord {
  id: string;
  word: string;
  pos: string;
  zh: string;
  ipa?: string;
  exampleEn?: string;
  exampleZh?: string;
  source?: string;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CustomWordDraft {
  word: string;
  pos?: string;
  zh: string;
  ipa?: string;
  exampleEn?: string;
  exampleZh?: string;
  source?: string;
  note?: string;
}

export interface ParsedImportResult {
  /** Lines matching a word already in the active catalog (can be immediately bookmarked & queued in FSRS). */
  matchedCatalog: {
    catalogId: string;
    word: string;
    catalogZh: string;
    userZh?: string;
    source?: string;
  }[];
  /** Lines matching a custom word already saved in the learner's custom wordbook. */
  existingCustom: {
    customId: string;
    word: string;
    zh: string;
  }[];
  /** Brand-new words not in the catalog, ready to be added as CustomWord records. */
  newWords: CustomWordDraft[];
  /** Lines ignored because they were empty, malformed, or duplicates within this paste. */
  skipped: { line: string; reason: string }[];
}

export function isCustomWordId(id: string | null | undefined): boolean {
  return typeof id === "string" && id.startsWith(CUSTOM_WORD_PREFIX);
}

function cleanText(raw: unknown, maxLen: number): string {
  return String(raw ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function makeCustomWordId(word: string, now = Date.now()): string {
  const slug = normalize(word).replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "").slice(0, 28) || "word";
  const h = hashSeed(`${slug}:${now}`).toString(36).slice(0, 6);
  return `${CUSTOM_WORD_PREFIX}${slug}-${h}`;
}

export function createCustomWord(draft: CustomWordDraft, now = Date.now(), existingId?: string): CustomWord | null {
  const word = cleanText(draft.word, 80);
  const zh = cleanText(draft.zh, 240);
  if (!word || !/[A-Za-z]/.test(word) || !zh) return null;
  const pos = cleanText(draft.pos ?? "", 24);
  const ipa = cleanText(draft.ipa ?? "", 64) || undefined;
  const exampleEn = cleanText(draft.exampleEn ?? "", 400) || undefined;
  const exampleZh = cleanText(draft.exampleZh ?? "", 400) || undefined;
  const source = cleanText(draft.source ?? "", 80) || undefined;
  const note = cleanText(draft.note ?? "", 320) || undefined;
  return {
    id: existingId && isCustomWordId(existingId) ? existingId : makeCustomWordId(word, now),
    word,
    pos,
    zh,
    ...(ipa ? { ipa } : {}),
    ...(exampleEn ? { exampleEn } : {}),
    ...(exampleZh ? { exampleZh } : {}),
    ...(source ? { source } : {}),
    ...(note ? { note } : {}),
    createdAt: now,
    updatedAt: now,
  };
}

export function sanitizeCustomWords(raw: unknown): CustomWord[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomWord[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" && isCustomWordId(obj.id) ? obj.id.trim().slice(0, 64) : "";
    const word = cleanText(obj.word, 80);
    const zh = cleanText(obj.zh, 240);
    if (!id || seen.has(id) || !word || !/[A-Za-z]/.test(word) || !zh) continue;
    seen.add(id);
    const createdAt = typeof obj.createdAt === "number" && Number.isFinite(obj.createdAt) && obj.createdAt > 0 ? obj.createdAt : Date.now();
    const updatedAt = typeof obj.updatedAt === "number" && Number.isFinite(obj.updatedAt) && obj.updatedAt >= createdAt ? obj.updatedAt : createdAt;
    const pos = cleanText(obj.pos ?? "", 24);
    const ipa = cleanText(obj.ipa ?? "", 64) || undefined;
    const exampleEn = cleanText(obj.exampleEn ?? "", 400) || undefined;
    const exampleZh = cleanText(obj.exampleZh ?? "", 400) || undefined;
    const source = cleanText(obj.source ?? "", 80) || undefined;
    const note = cleanText(obj.note ?? "", 320) || undefined;
    out.push({
      id,
      word,
      pos,
      zh,
      ...(ipa ? { ipa } : {}),
      ...(exampleEn ? { exampleEn } : {}),
      ...(exampleZh ? { exampleZh } : {}),
      ...(source ? { source } : {}),
      ...(note ? { note } : {}),
      createdAt,
      updatedAt,
    });
    if (out.length >= MAX_CUSTOM_WORDS) break;
  }
  return out;
}

const LEADING_POS_RE = /^((?:n|v|vt|vi|adj|adv|prep|conj|pron|det|art|num|interj|phr|abbr|a|ad)\.(?:\s*\/\s*(?:n|v|vt|vi|adj|adv|prep|conj)\.)?)\s+(.+)$/i;

function splitPosAndMeaning(raw: string): { pos: string; zh: string } {
  const trimmed = raw.trim();
  const m = trimmed.match(LEADING_POS_RE);
  if (m) return { pos: m[1].replace(/\s*\/\s*/g, "/"), zh: m[2].trim() };
  return { pos: "", zh: trimmed };
}

/**
 * Parse student-pasted reading vocabulary lines into catalog matches and new custom-word drafts.
 * Supports TSV (`word\tmeaning\tsource`), dash/colon/pipe separators (`word - adj. 释义`),
 * CSV (`word, adj., 释义`), and bare English words matching the active 6,529 catalog.
 */
export function parseCustomWordsInput(
  rawText: string,
  atlas: Pick<Atlas, "byWord">,
  defaultSource = "",
): ParsedImportResult {
  const matchedCatalog: ParsedImportResult["matchedCatalog"] = [];
  const existingCustom: ParsedImportResult["existingCustom"] = [];
  const newWords: CustomWordDraft[] = [];
  const skipped: ParsedImportResult["skipped"] = [];
  const seen = new Set<string>();

  const lines = String(rawText ?? "").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    let wordPart = "";
    let posPart = "";
    let zhPart = "";
    let sourcePart = defaultSource.trim();
    let exampleEn = "";

    if (line.includes("\t")) {
      const cols = line.split("\t").map((c) => c.trim());
      wordPart = cols[0] ?? "";
      if (cols.length >= 3 && /^(?:n|v|vt|vi|adj|adv|prep|conj|phr)\.?$/i.test(cols[1])) {
        posPart = cols[1].endsWith(".") ? cols[1] : `${cols[1]}.`;
        zhPart = cols[2] ?? "";
        sourcePart = cols[3] || sourcePart;
        exampleEn = cols[4] || "";
      } else {
        const split = splitPosAndMeaning(cols[1] ?? "");
        posPart = split.pos;
        zhPart = split.zh;
        sourcePart = cols[2] || sourcePart;
        exampleEn = cols[3] || "";
      }
    } else {
      const sepMatch = line.match(/^([A-Za-z][A-Za-z0-9\s'-]{0,78}?)\s*(?:[｜|：:]|\s+[-–—]\s+|,\s*)(.+)$/);
      if (sepMatch) {
        wordPart = sepMatch[1].trim();
        const rest = sepMatch[2].trim();
        // Optional trailing source tag inside brackets e.g. "[2023 英语一 Text 1]"
        const srcTag = rest.match(/[\[【]([^\]】]{2,40})[\]】]\s*$/);
        const cleanedRest = srcTag ? rest.slice(0, srcTag.index).trim() : rest;
        if (srcTag) sourcePart = srcTag[1].trim();
        // Optional "pos, meaning" comma split
        const csvPos = cleanedRest.match(/^((?:n|v|vt|vi|adj|adv|prep|conj|phr)\.?),\s*(.+)$/i);
        if (csvPos) {
          posPart = csvPos[1].endsWith(".") ? csvPos[1] : `${csvPos[1]}.`;
          zhPart = csvPos[2].trim();
        } else {
          const split = splitPosAndMeaning(cleanedRest);
          posPart = split.pos;
          zhPart = split.zh;
        }
      } else if (/^[A-Za-z][A-Za-z0-9\s'-]{0,78}$/.test(line)) {
        wordPart = line;
      } else {
        skipped.push({ line, reason: "格式无法识别，请使用「单词 - 中文释义」" });
        continue;
      }
    }

    const norm = normalize(wordPart);
    if (!norm) {
      skipped.push({ line, reason: "缺少有效英文单词" });
      continue;
    }
    if (seen.has(norm)) {
      skipped.push({ line, reason: "重复词条" });
      continue;
    }
    seen.add(norm);

    const catalogHit = atlas.byWord.get(wordPart.toLowerCase()) ?? atlas.byWord.get(norm);
    if (catalogHit && !isCustomWordId(catalogHit.id)) {
      matchedCatalog.push({
        catalogId: catalogHit.id,
        word: catalogHit.word,
        catalogZh: catalogHit.zh,
        ...(zhPart ? { userZh: zhPart } : {}),
        ...(sourcePart ? { source: sourcePart } : {}),
      });
      continue;
    }
    if (catalogHit && isCustomWordId(catalogHit.id)) {
      existingCustom.push({
        customId: catalogHit.id,
        word: catalogHit.word,
        zh: catalogHit.zh,
      });
      continue;
    }

    if (!zhPart) {
      skipped.push({ line, reason: "词库未收录该词，请补充释义（如「词 - 释义」）" });
      continue;
    }

    newWords.push({
      word: wordPart,
      pos: posPart,
      zh: zhPart,
      ...(sourcePart ? { source: sourcePart } : {}),
      ...(exampleEn ? { exampleEn } : {}),
    });
  }

  return { matchedCatalog, existingCustom, newWords, skipped };
}

/**
 * Overlay learner-owned CustomWord entries seamlessly onto the active Atlas so FSRS review,
 * search, Atlas filtering, Practice, WordSheet, and Micro-Reading all work identically on custom words.
 */
export function mergeCustomWordsIntoAtlas(base: Atlas, customWords?: readonly CustomWord[]): Atlas {
  if (!customWords || customWords.length === 0) return base;

  const customEntries = new Map<string, Entry>();
  const customRefs: WordRef[] = [];
  const cefrIdx = Math.min(3, Math.max(0, base.cefr.length - 1));
  const cefrLabel = base.cefr[cefrIdx] ?? "B2";
  const topicKey = base.topics[0]?.[0] ?? "required";

  customWords.forEach((cw) => {
    if (base.byId.has(cw.id)) return;
    const order = base.words.length + customRefs.length;
    const zhDisplay = cw.pos ? `${cw.pos} ${cw.zh}` : cw.zh;
    const ref: WordRef = {
      id: cw.id,
      word: cw.word,
      zh: zhDisplay,
      ipa: cw.ipa ?? "",
      cefr: cefrIdx,
      topic: 0,
      media: 0,
      order,
    };
    const entry: Entry = {
      id: cw.id,
      w: cw.word,
      uk: cw.ipa ?? "",
      us: cw.ipa ?? "",
      senses: [{ pos: cw.pos || "词", zh: cw.zh, en: "" }],
      ex: cw.exampleEn ? [{ en: cw.exampleEn, zh: cw.exampleZh ?? "" }] : [],
      col: [],
      fam: [],
      syn: [],
      ant: [],
      tip: "",
      note: cw.note,
      cefr: cefrLabel,
      topic: topicKey,
      unit: cw.source || "自由生词本",
      section: "自建生词",
      m: 0,
    };
    customEntries.set(cw.id, entry);
    customRefs.push(ref);
  });

  const words = [...base.words, ...customRefs];
  const byId = new Map(base.byId);
  const byWord = new Map(base.byWord);
  for (const ref of customRefs) {
    byId.set(ref.id, ref);
    const raw = ref.word.trim().toLowerCase();
    if (raw && !byWord.has(raw)) byWord.set(raw, ref);
    const norm = normalize(ref.word);
    if (norm && !byWord.has(norm)) byWord.set(norm, ref);
  }

  return {
    ...base,
    count: words.length,
    examples: base.examples + customRefs.reduce((n, r) => n + (customEntries.get(r.id)?.ex.length ?? 0), 0),
    words,
    byId,
    byWord,
    peek: (id) => customEntries.get(id) ?? base.peek(id),
    entry: async (id) => {
      const hit = customEntries.get(id);
      if (hit) return hit;
      return base.entry(id);
    },
    img: (ref, size) => (isCustomWordId(ref.id) ? null : base.img(ref, size)),
    audio: (ref, kind) => (isCustomWordId(ref.id) ? null : base.audio(ref, kind)),
  };
}
