import { api } from "@appdeploy/client";
import type { Atlas, AtlasSourceStats, Entry, IndexRow, WordRef } from "./types";
import { MEDIA } from "./types";
import { IS_PUBLIC_FULL_SITE } from "../config";
import { normalize } from "../lib/text";
import {
  loadMediaPack,
  mediaUrl,
  resolveFullCatalogAudioUrl,
  resolveFullCatalogImageUrl,
  resolveLocalApprovedImageUrl,
  resolveSampleImageUrl,
  toAtlasThumbUrl,
} from "../lib/media";

export {
  resolveFullCatalogAudioUrl,
  resolveFullCatalogImageUrl,
  resolveLocalApprovedImageUrl,
  resolveSampleImageUrl,
  toAtlasThumbUrl,
};

export function buildWordMap(words: readonly WordRef[]): Map<string, WordRef> {
  const byWord = new Map<string, WordRef>();
  for (const w of words) {
    const raw = w.word.trim().toLowerCase();
    if (raw && !byWord.has(raw)) byWord.set(raw, w);
    const norm = normalize(w.word);
    if (norm && !byWord.has(norm)) byWord.set(norm, w);
  }
  return byWord;
}

const BASE = (import.meta.env?.BASE_URL ?? "/").replace(/\/$/, "");
const url = (p: string) => `${BASE}/atlas/${p}`;

interface IndexFile {
  id: string;
  name: string;
  count: number;
  examples: number;
  illustrated: number;
  chunk: number;
  topics: [string, string][];
  cefr: string[];
  words: IndexRow[];
}

export async function loadOpenAtlas(): Promise<Atlas> {
  const res = await fetch(url("index.json"));
  if (!res.ok) throw new Error(`词库索引加载失败（${res.status}）`);
  const idx = (await res.json()) as IndexFile;
  const words: WordRef[] = idx.words.map((r, order) => ({
    id: r[0],
    word: r[1],
    zh: r[2],
    ipa: r[3],
    cefr: r[4],
    topic: r[5],
    media: r[6],
    order,
  }));
  const byId = new Map(words.map((w) => [w.id, w]));
  const byWord = buildWordMap(words);
  const cache = new Map<string, Entry>();
  const pending = new Map<number, Promise<void>>();

  const loadChunk = (n: number) => {
    let p = pending.get(n);
    if (!p) {
      p = fetch(url(`entries/${n}.json`))
        .then((r) => {
          if (!r.ok) throw new Error(`词条加载失败（${r.status}）`);
          return r.json() as Promise<Entry[]>;
        })
        .then((list) => list.forEach((e) => cache.set(e.id, e)))
        .catch((e) => {
          pending.delete(n);
          throw e;
        });
      pending.set(n, p);
    }
    return p;
  };

  return {
    id: idx.id,
    name: idx.name,
    kind: "open",
    count: idx.count,
    examples: idx.examples,
    illustrated: idx.illustrated,
    topics: idx.topics,
    cefr: idx.cefr,
    words,
    byId,
    byWord,
    peek: (id) => cache.get(id),
    async entry(id) {
      const hit = cache.get(id);
      if (hit) return hit;
      const ref = byId.get(id);
      if (!ref) throw new Error(`没有找到词条 ${id}`);
      await loadChunk(Math.floor(ref.order / idx.chunk));
      const e = cache.get(id);
      if (!e) throw new Error(`没有找到词条 ${id}`);
      return e;
    },
    img: (ref, size = "full") =>
      ("media" in ref && typeof ref.media === "number" ? ref.media : (ref as Entry).m) & MEDIA.img
        ? url(`${size === "thumb" ? "thumb" : "img"}/${ref.id}.webp`)
        : null,
    audio(ref, kind) {
      const m = "media" in ref && typeof ref.media === "number" ? ref.media : (ref as Entry).m;
      const bit = MEDIA[kind];
      return m & bit ? url(`audio/${kind}/${ref.id}.mp3`) : null;
    },
  };
}

interface RedbookWord {
  id: string;
  seq: number;
  word: string;
  pos: string;
  meaning: string;
  senses?: string[];
  sensePos?: string[];
  ipa_uk: string;
  ipa_us: string;
  sentence: string;
  translation: string;
  examples?: { en: string; zh: string }[];
  col?: string[];
  fam?: string[];
  syn?: string[];
  ant?: string[];
  note?: string;
  hint: string;
  cefr: number;
  topic: number;
}

interface RedbookCatalog {
  schemaVersion: number;
  id: string;
  name: string;
  count: number;
  examples: number;
  illustrated: number;
  topics: [string, string][];
  cefr: string[];
  words: RedbookWord[];
}

/** 学习词库：100 词样板 + 命中层扩充词（design_source 非 fallback）。
 *  2026-11-04 用户仲裁「命中层直接开放」；扩充词图片/发音走中间件 URL。 */
export async function loadPrivateAtlas(): Promise<Atlas> {
  const base = import.meta.env.BASE_URL;
  const [response] = await Promise.all([
    fetch(base + "redbook/catalog.json", { cache: "no-cache" }),
    loadMediaPack(),
  ]);
  if (!response.ok) throw new Error("体验词库加载失败（" + response.status + "）");
  const catalog = (await response.json()) as RedbookCatalog;
  if (catalog.schemaVersion !== 1 || catalog.id !== "redbook-2027-sample-100" || catalog.words.length < 100) {
    throw new Error("线上词库不是经过核验的样板。");
  }

  const entries = new Map<string, Entry>();
  const seen = new Set<string>();
  const words: WordRef[] = catalog.words.map((word, order) => {
    if (!word.id || !word.word || seen.has(word.id)) throw new Error("样板词条 ID 缺失或重复。");
    seen.add(word.id);
    const image = resolveSampleImageUrl(word.seq);
    const uk = mediaUrl("redbook/audio/" + word.seq + "-uk.mp3");
    const us = mediaUrl("redbook/audio/" + word.seq + "-us.mp3");
    if (!image || !uk || !us) throw new Error("词条 " + word.word + " 的插画或发音资源不完整。");

    const media = MEDIA.img | MEDIA.uk | MEDIA.us;
    const topicName = catalog.topics[word.topic]?.[0] ?? "thinking";
    const senses =
      Array.isArray(word.senses) && word.senses.length > 0
        ? buildRedbookSenses(word.senses, word.pos, word.sensePos)
        : buildRedbookSenses([word.meaning], word.pos);
    const ex =
      Array.isArray(word.examples) && word.examples.length > 0
        ? word.examples
        : word.sentence
          ? [{ en: word.sentence, zh: word.translation }]
          : [];
    entries.set(word.id, {
      id: word.id,
      w: word.word,
      uk: word.ipa_uk,
      us: word.ipa_us,
      senses,
      ex,
      col: word.col ?? [],
      fam: word.fam ?? [],
      syn: word.syn ?? [],
      ant: word.ant ?? [],
      tip: word.hint,
      note: word.note || undefined,
      cefr: catalog.cefr[word.cefr] ?? "B1",
      topic: topicName,
      m: media,
      media: { img: image, uk, us },
    });
    return {
      id: word.id,
      word: word.word,
      zh: (word.pos + " " + word.meaning).trim(),
      ipa: word.ipa_uk || word.ipa_us,
      cefr: word.cefr,
      topic: word.topic,
      media,
      order,
    };
  });

  const byId = new Map(words.map((word) => [word.id, word]));

  // 命中层扩充词（design_source 非 fallback_template）自动并入学习词库。
  // 图片/发音走中间件 URL（/local/qa-expansion/… 与 /local/audio/…）。
  try {
    const qaRes = await fetch("/local/qa-expansion/index.json", { cache: "no-cache" });
    if (qaRes.ok) {
      const qa = (await qaRes.json()) as {
        batches: { batch: string; items: { id: string; headword?: string; pos?: string; target_sense?: string; memory_cue?: string; image?: string | null; uk?: string | null; us?: string | null; design_source?: string }[] }[];
      };
      const seenWords = new Set(words.map((w) => w.word.toLowerCase()));
      for (const b of qa.batches ?? []) {
        for (const it of b.items ?? []) {
          if (!it.id || !it.headword) continue;
          const ds = it.design_source ?? "";
          if (!ds || ds.startsWith("fallback_template")) continue;
          if (byId.has(it.id) || seenWords.has(it.headword.toLowerCase())) continue;
          seenWords.add(it.headword.toLowerCase());
          const image = it.image ?? null;
          const uk = it.uk ?? null;
          const us = it.us ?? null;
          const m = (image ? MEDIA.img : 0) | (uk ? MEDIA.uk : 0) | (us ? MEDIA.us : 0);
          const pos = (it.pos ?? "").trim();
          const zh = (it.target_sense ?? "").trim();
          entries.set(it.id, {
            id: it.id,
            w: it.headword,
            uk: "",
            us: "",
            senses: [{ pos, zh, en: "" }],
            ex: [],
            col: [],
            fam: [],
            syn: [],
            ant: [],
            tip: it.memory_cue ?? "",
            cefr: "B1",
            topic: "thinking",
            m,
            media: { img: image, uk, us },
          });
          words.push({
            id: it.id,
            word: it.headword,
            zh: `${pos} ${zh}`.trim(),
            ipa: "",
            cefr: 2,
            topic: 16,
            media: m,
            order: words.length,
          });
          byId.set(it.id, words[words.length - 1]);
        }
      }
    }
  } catch {
    // 扩充词加载失败不阻塞样板
  }

  return {
    id: catalog.id,
    name: words.length > 100 ? catalog.name + " · 扩充 " + (words.length - 100) + " 词" : catalog.name,
    kind: "private",
    count: words.length,
    examples: words.reduce((total, word) => total + (entries.get(word.id)?.ex.length ?? 0), 0),
    illustrated: words.filter((word) => word.media & MEDIA.img).length,
    topics: catalog.topics,
    cefr: catalog.cefr,
    words,
    byId,
    byWord: buildWordMap(words),
    peek: (id) => entries.get(id),
    entry: async (id) => {
      const entry = entries.get(id);
      if (!entry) throw new Error("没有找到词条 " + id);
      return entry;
    },
    img: (ref) => entries.get(ref.id)?.media?.img ?? null,
    audio: (ref, kind) => entries.get(ref.id)?.media?.[kind] ?? null,
  };
}


interface FullRedbookWord {
  id: string;
  word: string;
  pos: string;
  senses: string[];
  sensePos?: string[];
  ipaUk: string;
  ipaUs: string;
  section: string;
  unit: string;
  bookOrder: number;
  topicIndex: number;
  cefr: string;
  memoryCue: string;
  meaningStatus: string;
  visualStatus: "sample" | "approved" | "pending" | "hold" | "unmatched";
  sampleSeq: number | null;
  imageUrl: string | null;
  localImageUrl?: string | null;
  audioUk: string | null;
  audioUs: string | null;
  localAudioUk?: string | null;
  localAudioUs?: string | null;
  audioEx: string | null;
  audioEx2: string | null;
  examples: { en: string; zh: string }[];
  col: string[];
  fam: string[];
  syn: string[];
  ant: string[];
  note: string;
}

interface FullRedbookCatalog {
  schemaVersion: number;
  catalogVersion: number;
  catalogHash?: string;
  id: string;
  name: string;
  count: number;
  examples: number;
  illustrated: number;
  topics: [string, string][];
  cefr: string[];
  stats: AtlasSourceStats;
  sourceAttribution?: { repository: string; license: string; commit: string; url: string };
  chunkSize?: number;
  chunkCount?: number;
  words: FullRedbookWord[];
}

export class FullCatalogAuthRequiredError extends Error {
  constructor() {
    super("登录后才能加载完整 6,529 词词库。");
    this.name = "FullCatalogAuthRequiredError";
  }
}

export class FullCatalogCapacityError extends Error {
  constructor() {
    super("完整词库仅向已取得会员名额的登录账号开放；当前账号未取得名额，已切换到 100 词体验版。");
    this.name = "FullCatalogCapacityError";
  }
}

function isFullCatalogCapacityError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const value = error as {
    message?: unknown;
    code?: unknown;
    response?: { data?: { error?: unknown; message?: unknown } };
    data?: { error?: unknown; message?: unknown };
  };
  const message = [
    value.message,
    value.code,
    value.response?.data?.error,
    value.response?.data?.message,
    value.data?.error,
    value.data?.message,
  ]
    .filter((part): part is string => typeof part === "string")
    .join(" ")
    .toLowerCase();
  return (
    message.includes("trial_full") ||
    message.includes("试用版最多开放 30 个账号") ||
    message.includes("试用名额已满")
  );
}

function errorTextOf(error: unknown): string {
  if (!error) return "";
  if (typeof error === "string") return error.toLowerCase();
  if (typeof error !== "object") return String(error).toLowerCase();
  const value = error as {
    message?: unknown;
    code?: unknown;
    status?: unknown;
    response?: { status?: unknown; data?: { error?: unknown; message?: unknown } };
    data?: { error?: unknown; message?: unknown };
  };
  return [
    value.message,
    value.code,
    value.status,
    value.response?.status,
    value.response?.data?.error,
    value.response?.data?.message,
    value.data?.error,
    value.data?.message,
  ]
    .filter((part) => typeof part === "string" || typeof part === "number")
    .map(String)
    .join(" ")
    .toLowerCase();
}

export function isAuthDeniedError(error: unknown): boolean {
  const msg = errorTextOf(error);
  return (
    /\b(401|403)\b/.test(msg) ||
    msg.includes("unauthorized") ||
    msg.includes("unauthenticated") ||
    msg.includes("forbidden")
  );
}

export function isNetworkTransportError(error: unknown): boolean {
  if (isAuthDeniedError(error) || isFullCatalogCapacityError(error)) return false;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const msg = errorTextOf(error);
  return (
    msg.includes("failed to fetch") ||
    msg.includes("network") ||
    msg.includes("offline") ||
    msg.includes("load failed") ||
    msg.includes("err_internet") ||
    msg.includes("econnrefused") ||
    msg.includes("timeout") ||
    msg.includes("timed out")
  );
}

export interface OfflineEntitlement {
  uid: string;
  grantedAt: number;
  expiresAt: number;
}

export const OFFLINE_ENTITLEMENT_KEY = "word-atlas:offline-entitlement:v1";
const OFFLINE_ENTITLEMENT_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export function writeOfflineEntitlement(uid: string, now = Date.now()): void {
  if (!uid || typeof localStorage === "undefined") return;
  try {
    const payload: OfflineEntitlement = { uid, grantedAt: now, expiresAt: now + OFFLINE_ENTITLEMENT_TTL_MS };
    localStorage.setItem(OFFLINE_ENTITLEMENT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore restricted storage errors.
  }
}

export function readOfflineEntitlement(now = Date.now()): OfflineEntitlement | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(OFFLINE_ENTITLEMENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineEntitlement>;
    if (
      typeof parsed.uid !== "string" ||
      !parsed.uid.trim() ||
      typeof parsed.grantedAt !== "number" ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt <= now
    ) {
      return null;
    }
    return { uid: parsed.uid, grantedAt: parsed.grantedAt, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

export function clearOfflineEntitlement(): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(OFFLINE_ENTITLEMENT_KEY);
  } catch {
    // Ignore storage removal errors.
  }
}

const FULL_CATALOG_CACHE_DB = "visual-vocab-private-catalog";
const FULL_CATALOG_CACHE_STORE = "catalogs";
export const FULL_CATALOG_CACHE_KEY = "redbook-2027-full-6529-v3";
const LEGACY_CATALOG_CACHE_KEY = "redbook-2027-full-6529-v2";

function openFullCatalogCache(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(FULL_CATALOG_CACHE_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(FULL_CATALOG_CACHE_STORE)) {
        request.result.createObjectStore(FULL_CATALOG_CACHE_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("无法打开本地词库缓存"));
  });
}

async function readFullCatalogCache(): Promise<FullRedbookCatalog | null> {
  if (typeof indexedDB === "undefined") return null;
  try {
    const db = await openFullCatalogCache();
    const value = await new Promise<FullRedbookCatalog | null>((resolve, reject) => {
      const request = db
        .transaction(FULL_CATALOG_CACHE_STORE, "readonly")
        .objectStore(FULL_CATALOG_CACHE_STORE)
        .get(FULL_CATALOG_CACHE_KEY);
      request.onsuccess = () => resolve((request.result as FullRedbookCatalog | undefined) ?? null);
      request.onerror = () => reject(request.error ?? new Error("读取词库缓存失败"));
    });
    db.close();
    return value?.schemaVersion === 2 && value.count === 6529 && value.words?.length === 6529
      ? value
      : null;
  } catch {
    return null;
  }
}

async function writeFullCatalogCache(catalog: FullRedbookCatalog): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  try {
    const db = await openFullCatalogCache();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(FULL_CATALOG_CACHE_STORE, "readwrite");
      const store = tx.objectStore(FULL_CATALOG_CACHE_STORE);
      store.put(catalog, FULL_CATALOG_CACHE_KEY);
      store.delete(LEGACY_CATALOG_CACHE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("保存词库缓存失败"));
      tx.onabort = () => reject(tx.error ?? new Error("保存词库缓存中断"));
    });
    db.close();
  } catch {
    // 缓存失败不阻塞在线学习；下次启动会重新从受保护接口加载。
  }
}

function validateFullRedbookCatalog(catalog: FullRedbookCatalog): void {
  if (catalog.schemaVersion !== 2 || catalog.id !== "redbook-2027-sample-100") {
    throw new Error("完整词库版本或数据集身份不匹配。");
  }
  if (catalog.count !== 6529 || catalog.words?.length !== 6529) {
    throw new Error("完整词库数量不正确，拒绝加载不完整数据。");
  }
  const ids = new Set<string>();
  for (let i = 0; i < catalog.words.length; i += 1) {
    const word = catalog.words[i];
    if (!word.id || !word.word || !word.senses?.length || ids.has(word.id) || word.bookOrder !== i + 1) {
      throw new Error("完整词库在第 " + (i + 1) + " 条存在缺失、重复或顺序错误。");
    }
    ids.add(word.id);
  }
}

const LEADING_POS_PREFIX_RE =
  /^[,;，；\s]*((?:(?:phr\.\s*v|interj|modal|prep|conj|pron|abbr|pref|suff|adj|adv|det|art|num|int|aux|vt|vi|pl|n|v|a|ad)\.(?:\s*,\s*)?)+)\s+(.+)$/i;
const GLUED_SENSE_PREFIX_RE =
  /^义：.+?\s+((?:(?:phr\.\s*v|interj|modal|prep|conj|pron|abbr|pref|suff|adj|adv|det|art|num|int|aux|vt|vi|pl|n|v|a|ad)\.)(?:\s*,\s*(?:phr\.\s*v|interj|modal|prep|conj|pron|abbr|pref|suff|adj|adv|det|art|num|int|aux|vt|vi|pl|n|v|a|ad)\.)*)\s+(.+)$/i;

/** Build per-sense POS+gloss rows, stripping stray leaked POS / "义：" prefixes while preserving Redbook order. */
export function buildRedbookSenses(senses: string[], defaultPos: string, sensePos?: string[]): Entry["senses"] {
  return senses.map((rawZh, index) => {
    const trimmed = String(rawZh ?? "").trim();
    const glued = trimmed.match(GLUED_SENSE_PREFIX_RE);
    const match = glued ? null : trimmed.match(LEADING_POS_PREFIX_RE);
    const inlinePos = glued
      ? glued[1].replace(/\s+/g, " ").replace(/,\s*$/, "").trim()
      : match
        ? match[1].replace(/\s+/g, " ").replace(/,\s*$/, "").trim()
        : "";
    const zh = glued ? glued[2].trim() : match ? match[2].trim() : trimmed;
    const explicitPos = typeof sensePos?.[index] === "string" ? sensePos[index].trim() : "";
    return {
      pos: explicitPos || inlinePos || defaultPos,
      zh,
      en: "",
    };
  });
}

function buildFullRedbookAtlas(catalog: FullRedbookCatalog): Atlas {
  const isDev = Boolean(import.meta.env?.DEV);
  const isPublicFull = IS_PUBLIC_FULL_SITE;
  const entries = new Map<string, Entry>();
  const words: WordRef[] = catalog.words.map((word) => {
    const sampleImage = word.sampleSeq ? resolveSampleImageUrl(word.sampleSeq) : null;
    const sampleUk = word.sampleSeq
      ? mediaUrl("redbook/audio/" + word.sampleSeq + "-uk.mp3")
      : null;
    const sampleUs = word.sampleSeq
      ? mediaUrl("redbook/audio/" + word.sampleSeq + "-us.mp3")
      : null;
    const resolvedAtlasImg = resolveFullCatalogImageUrl(word.imageUrl, isDev);
    const curatedLocalImg = resolveLocalApprovedImageUrl(word.localImageUrl, isDev, isPublicFull);
    const img = sampleImage || curatedLocalImg || resolvedAtlasImg;
    const uk = sampleUk || resolveFullCatalogAudioUrl(word.audioUk, word.localAudioUk, "uk", isDev, undefined, isPublicFull);
    const us = sampleUs || resolveFullCatalogAudioUrl(word.audioUs, word.localAudioUs, "us", isDev, undefined, isPublicFull);
    const exAudio = word.sampleSeq ? null : resolveFullCatalogAudioUrl(word.audioEx, null, "ex", isDev);
    const ex2Audio = word.sampleSeq ? null : resolveFullCatalogAudioUrl(word.audioEx2, null, "ex2", isDev);
    const effectiveVisualStatus = !sampleImage && curatedLocalImg ? "approved" : word.visualStatus;
    const media = (img ? MEDIA.img : 0)
      | (uk ? MEDIA.uk : 0)
      | (us ? MEDIA.us : 0)
      | (exAudio ? MEDIA.ex : 0)
      | (ex2Audio ? MEDIA.ex2 : 0);
    const topicKey = catalog.topics[word.topicIndex]?.[0] ?? "required";
    entries.set(word.id, {
      id: word.id,
      w: word.word,
      uk: word.ipaUk,
      us: word.ipaUs,
      senses: buildRedbookSenses(word.senses, word.pos, word.sensePos),
      ex: word.examples ?? [],
      col: word.col ?? [],
      fam: word.fam ?? [],
      syn: word.syn ?? [],
      ant: word.ant ?? [],
      tip: word.memoryCue ?? "",
      cefr: word.cefr || "B1",
      topic: topicKey,
      note: word.note || undefined,
      unit: word.unit,
      section: word.section,
      bookOrder: word.bookOrder,
      meaningStatus: word.meaningStatus,
      visualStatus: effectiveVisualStatus,
      m: media,
      media: { img, uk, us, ex: exAudio, ex2: ex2Audio },
    });
    return {
      id: word.id,
      word: word.word,
      zh: word.senses.join("；"),
      ipa: word.ipaUk || word.ipaUs,
      cefr: Math.max(0, catalog.cefr.indexOf(word.cefr)),
      topic: word.topicIndex,
      media,
      order: word.bookOrder - 1,
    };
  });
  const byId = new Map(words.map((word) => [word.id, word]));
  const byWord = buildWordMap(words);
  return {
    id: catalog.id,
    name: catalog.name,
    kind: "private",
    count: catalog.count,
    examples: catalog.examples,
    illustrated: words.filter((word) => (word.media & MEDIA.img) !== 0).length,
    topics: catalog.topics,
    cefr: catalog.cefr,
    sourceStats: catalog.stats,
    words,
    byId,
    byWord,
    peek: (id) => entries.get(id),
    entry: async (id) => {
      const entry = entries.get(id);
      if (!entry) throw new Error("没有找到词条 " + id);
      return entry;
    },
    img: (ref, size = "full") => {
      const full = entries.get(ref.id)?.media?.img ?? null;
      return size === "thumb" ? toAtlasThumbUrl(full) : full;
    },
    audio: (ref, kind) => entries.get(ref.id)?.media?.[kind] ?? null,
  };
}

export interface BootProgress {
  stage: "cache" | "manifest" | "chunks" | "media" | "ready";
  percent: number;
  detail: string;
}

export interface LoadFullAtlasOptions {
  userId?: string | null;
  offlineFallback?: boolean;
  onProgress?: (progress: BootProgress) => void;
  /** Fired asynchronously when a newer public catalog was downloaded in the background for next reload. */
  onCatalogUpdated?: (info: { version: number; hash?: string }) => void;
}

/** Combine concurrent catalog-chunk and media-pack fractions into a monotonic 0..100 boot percentage. */
export function combineBootProgress(chunkFraction: number, mediaFraction: number): number {
  const c = Math.min(1, Math.max(0, Number.isFinite(chunkFraction) ? chunkFraction : 0));
  const m = Math.min(1, Math.max(0, Number.isFinite(mediaFraction) ? mediaFraction : 0));
  return Math.min(99, Math.max(5, Math.round(5 + c * 58 + m * 36)));
}

type PublicCatalogManifest = Omit<FullRedbookCatalog, "words"> & {
  chunkSize: number;
  chunkCount: number;
};

async function fetchPublicManifest(): Promise<PublicCatalogManifest> {
  const res = await fetch(`${BASE}/public-catalog/manifest.json`, { cache: "no-cache" });
  if (!res.ok) throw new Error("公开词库清单加载失败（" + res.status + "）");
  return (await res.json()) as PublicCatalogManifest;
}

async function fetchPublicCatalogChunks(
  manifest: PublicCatalogManifest,
  onChunkDone?: (done: number, total: number) => void,
): Promise<FullRedbookCatalog> {
  if (manifest.schemaVersion !== 2 || manifest.count !== 6529 || !manifest.chunkCount) {
    throw new Error("公开完整词库清单不正确。");
  }
  const chunks: FullRedbookWord[][] = new Array(manifest.chunkCount);
  const batchSize = 9;
  const hashQuery = manifest.catalogHash ? `?v=${encodeURIComponent(manifest.catalogHash.slice(0, 12))}` : "";
  let completed = 0;
  for (let start = 0; start < manifest.chunkCount; start += batchSize) {
    const count = Math.min(batchSize, manifest.chunkCount - start);
    await Promise.all(
      Array.from({ length: count }, async (_, offset) => {
        const idx = start + offset;
        const response = await fetch(`${BASE}/public-catalog/chunks/${idx}.json${hashQuery}`);
        if (!response.ok) throw new Error(`公开词库分块 ${idx} 加载失败（${response.status}）`);
        chunks[idx] = ((await response.json()) as { words: FullRedbookWord[] }).words;
        completed += 1;
        onChunkDone?.(completed, manifest.chunkCount);
      }),
    );
  }
  return { ...manifest, words: chunks.flat() };
}

/** Revalidate public catalog in the background after an instant IndexedDB boot. */
function revalidatePublicCatalogInBackground(
  cached: FullRedbookCatalog,
  onCatalogUpdated?: (info: { version: number; hash?: string }) => void,
): void {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  void (async () => {
    try {
      const manifest = await fetchPublicManifest();
      const versionChanged = manifest.catalogVersion !== cached.catalogVersion;
      const hashChanged = Boolean(manifest.catalogHash && manifest.catalogHash !== cached.catalogHash);
      if (!versionChanged && !hashChanged) return;
      const fresh = await fetchPublicCatalogChunks(manifest);
      validateFullRedbookCatalog(fresh);
      await writeFullCatalogCache(fresh);
      onCatalogUpdated?.({ version: fresh.catalogVersion, hash: fresh.catalogHash });
    } catch {
      // Transient offline or network failure never disturbs the active session.
    }
  })();
}

/** 加载完整 6,529 词词库：DEV 读 .local，公开静态站读同源 public-catalog/（复访秒开 + 后台更新），AppDeploy 生产走登录受保护分块 API。 */
export async function loadFullRedbookAtlas(
  authenticated: boolean,
  opts?: LoadFullAtlasOptions,
): Promise<Atlas> {
  const isDev = Boolean(import.meta.env?.DEV);
  const isPublicFull = IS_PUBLIC_FULL_SITE && !isDev;
  const emit = (progress: BootProgress) => opts?.onProgress?.(progress);

  let verifiedOffline = false;
  if (!isDev && !isPublicFull) {
    if (!authenticated && !opts?.offlineFallback) {
      if (typeof navigator === "undefined" || navigator.onLine !== false) clearOfflineEntitlement();
      throw new FullCatalogAuthRequiredError();
    }
    const checkOfflineFallback = () => {
      const ent = readOfflineEntitlement();
      if (ent && (!opts?.userId || ent.uid === opts.userId)) {
        verifiedOffline = true;
        return true;
      }
      return false;
    };
    if (opts?.offlineFallback && typeof navigator !== "undefined" && navigator.onLine === false) {
      if (!checkOfflineFallback()) throw new FullCatalogAuthRequiredError();
    } else {
      try {
        await api.post("/api/join", {});
        if (opts?.userId) writeOfflineEntitlement(opts.userId);
      } catch (error) {
        if (isFullCatalogCapacityError(error)) {
          clearOfflineEntitlement();
          throw new FullCatalogCapacityError();
        }
        if (isAuthDeniedError(error)) {
          clearOfflineEntitlement();
          throw new FullCatalogAuthRequiredError();
        }
        if (isNetworkTransportError(error) && checkOfflineFallback()) {
          // Allow cached full book during transport outages for previously admitted accounts.
        } else {
          throw error;
        }
      }
    }
  }

  emit({ stage: "cache", percent: 8, detail: "正在检查本机词库缓存…" });
  let catalog = isDev ? null : await readFullCatalogCache();
  let prefetchedManifest: PublicCatalogManifest | null = null;

  // Fast repeat-visit path for open public site: serve valid IndexedDB immediately and check updates in background.
  if (catalog && isPublicFull) {
    validateFullRedbookCatalog(catalog);
    emit({ stage: "media", percent: 72, detail: "已命中本机 6,529 词缓存，正在唤醒媒体…" });
    await loadMediaPack((frac) => {
      emit({ stage: "media", percent: Math.round(72 + frac * 26), detail: "已命中本机缓存，准备界面中…" });
    }).catch(() => undefined);
    revalidatePublicCatalogInBackground(catalog, opts?.onCatalogUpdated);
    emit({ stage: "ready", percent: 100, detail: "准备就绪" });
    return buildFullRedbookAtlas(catalog);
  }

  if (catalog && !isDev && !verifiedOffline && (typeof navigator === "undefined" || navigator.onLine !== false)) {
    try {
      const manifest = (await api.get("/api/vocab/catalog")).data as PublicCatalogManifest;
      const versionChanged = manifest.catalogVersion !== catalog.catalogVersion;
      const hashChanged = Boolean(manifest.catalogHash && manifest.catalogHash !== catalog.catalogHash);
      if (versionChanged || hashChanged) {
        prefetchedManifest = manifest;
        catalog = null;
      }
    } catch {
      // Keep valid cached catalog if manifest revalidation fails transiently.
    }
  }

  let mediaReadyPromise: Promise<void> | null = null;

  if (!catalog) {
    if (isDev) {
      emit({ stage: "chunks", percent: 25, detail: "正在加载本机开发词库…" });
      const localCatalogUrl = new URL("/local/redbook/full-catalog.json", window.location.origin);
      const [response] = await Promise.all([
        fetch(localCatalogUrl, { cache: "no-store" }),
        loadMediaPack().catch(() => undefined),
      ]);
      if (!response.ok) throw new Error("本机完整词库加载失败（" + response.status + "），请先运行 build:redbook-full-catalog。");
      catalog = (await response.json()) as FullRedbookCatalog;
      mediaReadyPromise = Promise.resolve();
    } else if (isPublicFull) {
      let chunkFrac = 0;
      let mediaFrac = 0;
      let lastDetail = "正在连接公开词库…";
      const reportParallel = (stage: BootProgress["stage"], detail: string) => {
        lastDetail = detail;
        emit({ stage, percent: combineBootProgress(chunkFrac, mediaFrac), detail });
      };
      // Overlap the 9.5 MB media pack download with the 27 catalog JSON chunks to cut cold-start wait.
      mediaReadyPromise = loadMediaPack((frac, detail) => {
        mediaFrac = frac;
        reportParallel("media", chunkFrac < 1 ? lastDetail : detail);
      }).catch(() => undefined);

      reportParallel("manifest", "正在读取词库清单…");
      const manifest = prefetchedManifest ?? (await fetchPublicManifest());
      reportParallel("chunks", `正在下载完整词库 (0/${manifest.chunkCount})…`);
      catalog = await fetchPublicCatalogChunks(manifest, (done, total) => {
        chunkFrac = done / Math.max(1, total);
        reportParallel("chunks", `正在下载完整词库 (${done}/${total})…`);
      });
    } else if (verifiedOffline) {
      throw new FullCatalogAuthRequiredError();
    } else {
      const manifest =
        prefetchedManifest ??
        ((await api.get("/api/vocab/catalog")).data as PublicCatalogManifest);
      if (manifest.schemaVersion !== 2 || manifest.count !== 6529 || !manifest.chunkCount) {
        throw new Error("云端完整词库清单不正确。");
      }
      mediaReadyPromise = loadMediaPack().catch(() => undefined);
      const chunks: FullRedbookWord[][] = [];
      const batchSize = 5;
      let done = 0;
      for (let start = 0; start < manifest.chunkCount; start += batchSize) {
        const batch = await Promise.all(
          Array.from(
            { length: Math.min(batchSize, manifest.chunkCount - start) },
            async (_, offset) => {
              const response = await api.get("/api/vocab/catalog/" + (start + offset));
              done += 1;
              emit({
                stage: "chunks",
                percent: combineBootProgress(done / manifest.chunkCount, 0.4),
                detail: `正在同步云端词库 (${done}/${manifest.chunkCount})…`,
              });
              return (response.data as { words: FullRedbookWord[] }).words;
            },
          ),
        );
        chunks.push(...batch);
      }
      catalog = { ...manifest, words: chunks.flat() };
    }
    validateFullRedbookCatalog(catalog);
    // Persist to IndexedDB asynchronously so structured-clone serialization never blocks first paint.
    if (!isDev) void writeFullCatalogCache(catalog);
  }
  validateFullRedbookCatalog(catalog);
  if (mediaReadyPromise) {
    await mediaReadyPromise;
  } else {
    emit({ stage: "media", percent: 82, detail: "正在准备媒体资源…" });
    await loadMediaPack().catch(() => undefined);
  }
  emit({ stage: "ready", percent: 100, detail: "准备就绪" });
  return buildFullRedbookAtlas(catalog);
}
