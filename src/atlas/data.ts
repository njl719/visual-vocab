import type { Atlas, Entry, IndexRow, WordRef } from "./types";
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
