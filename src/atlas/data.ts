import { api } from "@appdeploy/client";
import type { Atlas, AtlasSourceStats, Entry, IndexRow, WordRef } from "./types";
import { MEDIA } from "./types";
import { loadMediaPack, mediaUrl } from "../lib/media";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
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
  ipa_uk: string;
  ipa_us: string;
  sentence: string;
  translation: string;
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
  if (!response.ok) throw new Error("红宝书样板加载失败（" + response.status + "）");
  const catalog = (await response.json()) as RedbookCatalog;
  if (catalog.schemaVersion !== 1 || catalog.id !== "redbook-2027-sample-100" || catalog.words.length < 100) {
    throw new Error("线上词库不是经过核验的样板。");
  }

  const entries = new Map<string, Entry>();
  const seen = new Set<string>();
  const words: WordRef[] = catalog.words.map((word, order) => {
    if (!word.id || !word.word || seen.has(word.id)) throw new Error("样板词条 ID 缺失或重复。");
    seen.add(word.id);
    const image = mediaUrl("redbook/images/" + String(word.seq).padStart(3, "0") + ".svg");
    const uk = mediaUrl("redbook/audio/" + word.seq + "-uk.mp3");
    const us = mediaUrl("redbook/audio/" + word.seq + "-us.mp3");
    if (!image || !uk || !us) throw new Error("词条 " + word.word + " 的插画或发音资源不完整。");

    const media = MEDIA.img | MEDIA.uk | MEDIA.us;
    const topicName = catalog.topics[word.topic]?.[0] ?? "thinking";
    entries.set(word.id, {
      id: word.id,
      w: word.word,
      uk: word.ipa_uk,
      us: word.ipa_us,
      senses: [{ pos: word.pos, zh: word.meaning, en: "" }],
      ex: word.sentence ? [{ en: word.sentence, zh: word.translation }] : [],
      col: [],
      fam: [],
      syn: [],
      ant: [],
      tip: word.hint,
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
  audioUk: string | null;
  audioUs: string | null;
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

const FULL_CATALOG_CACHE_DB = "visual-vocab-private-catalog";
const FULL_CATALOG_CACHE_STORE = "catalogs";
const FULL_CATALOG_CACHE_KEY = "redbook-2027-full-6529-v1";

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
      tx.objectStore(FULL_CATALOG_CACHE_STORE).put(catalog, FULL_CATALOG_CACHE_KEY);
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
    throw new Error("完整红宝书词库版本或数据集身份不匹配。");
  }
  if (catalog.count !== 6529 || catalog.words?.length !== 6529) {
    throw new Error("完整红宝书词库数量不正确，拒绝加载不完整数据。");
  }
  const ids = new Set<string>();
  for (let i = 0; i < catalog.words.length; i += 1) {
    const word = catalog.words[i];
    if (!word.id || !word.word || !word.senses?.length || ids.has(word.id) || word.bookOrder !== i + 1) {
      throw new Error("完整红宝书词库在第 " + (i + 1) + " 条存在缺失、重复或顺序错误。");
    }
    ids.add(word.id);
  }
}

function buildFullRedbookAtlas(catalog: FullRedbookCatalog): Atlas {
  const entries = new Map<string, Entry>();
  const words: WordRef[] = catalog.words.map((word) => {
    const sampleImage = word.sampleSeq
      ? mediaUrl("redbook/images/" + String(word.sampleSeq).padStart(3, "0") + ".svg")
      : null;
    const sampleUk = word.sampleSeq
      ? mediaUrl("redbook/audio/" + word.sampleSeq + "-uk.mp3")
      : null;
    const sampleUs = word.sampleSeq
      ? mediaUrl("redbook/audio/" + word.sampleSeq + "-us.mp3")
      : null;
    const img = sampleImage || word.imageUrl;
    const uk = sampleUk || word.audioUk;
    const us = sampleUs || word.audioUs;
    const media = (img ? MEDIA.img : 0)
      | (uk ? MEDIA.uk : 0)
      | (us ? MEDIA.us : 0)
      | (word.audioEx ? MEDIA.ex : 0)
      | (word.audioEx2 ? MEDIA.ex2 : 0);
    const topicKey = catalog.topics[word.topicIndex]?.[0] ?? "required";
    entries.set(word.id, {
      id: word.id,
      w: word.word,
      uk: word.ipaUk,
      us: word.ipaUs,
      senses: word.senses.map((zh) => ({ pos: word.pos, zh, en: "" })),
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
      visualStatus: word.visualStatus,
      m: media,
      media: { img, uk, us, ex: word.audioEx, ex2: word.audioEx2 },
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
  return {
    id: catalog.id,
    name: catalog.name,
    kind: "private",
    count: catalog.count,
    examples: catalog.examples,
    illustrated: catalog.illustrated,
    topics: catalog.topics,
    cefr: catalog.cefr,
    sourceStats: catalog.stats,
    words,
    byId,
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

/** 登录后通过受保护的分块 API 加载完整 6,529 词；本机开发模式读取 .local 生成目录。 */
export async function loadFullRedbookAtlas(authenticated: boolean): Promise<Atlas> {
  if (!import.meta.env.DEV) {
    if (!authenticated) throw new FullCatalogAuthRequiredError();
    // Check the live 30-member admission gate before consulting the shared device cache.
    // A previously cached catalogue must never bypass current account authorization.
    try {
      await api.post("/api/join", {});
    } catch (error) {
      if (isFullCatalogCapacityError(error)) throw new FullCatalogCapacityError();
      throw error;
    }
  }

  let catalog = await readFullCatalogCache();
  if (!catalog) {
    if (import.meta.env.DEV) {
      const localCatalogUrl = new URL("/local/redbook/full-catalog.json", window.location.origin);
      const response = await fetch(localCatalogUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("本机完整词库加载失败（" + response.status + "），请先运行 build:redbook-full-catalog。");
      catalog = (await response.json()) as FullRedbookCatalog;
    } else {
      const manifestResponse = await api.get("/api/vocab/catalog");
      const manifest = manifestResponse.data as Omit<FullRedbookCatalog, "words"> & { chunkSize: number; chunkCount: number };
      if (manifest.schemaVersion !== 2 || manifest.count !== 6529 || !manifest.chunkCount) {
        throw new Error("云端完整词库清单不正确。");
      }
      const chunks: FullRedbookWord[][] = [];
      const batchSize = 5;
      for (let start = 0; start < manifest.chunkCount; start += batchSize) {
        const batch = await Promise.all(
          Array.from(
            { length: Math.min(batchSize, manifest.chunkCount - start) },
            async (_, offset) => {
              const response = await api.get("/api/vocab/catalog/" + (start + offset));
              return (response.data as { words: FullRedbookWord[] }).words;
            },
          ),
        );
        chunks.push(...batch);
      }
      catalog = { ...manifest, words: chunks.flat() };
    }
    validateFullRedbookCatalog(catalog);
    await writeFullCatalogCache(catalog);
  }
  validateFullRedbookCatalog(catalog);
  await loadMediaPack().catch(() => undefined);
  return buildFullRedbookAtlas(catalog);
}
