import type { Entry, WordRef } from "./types";
import { MEDIA } from "./types";

/** 扩充批次清单（/local/qa-expansion/index.json）中的单条词条。 */
export interface ExpansionItem {
  id: string;
  headword?: string;
  pos?: string;
  target_sense?: string;
  memory_cue?: string;
  group?: string;
  image?: string | null;
  uk?: string | null;
  us?: string | null;
}

export interface ExpansionBatch {
  batch: string;
  default_learning_enabled?: boolean;
  items: ExpansionItem[];
}

/** 通过人工 QA 的批次（default_learning_enabled=true）词条映射为词库条目。 */
export function expansionToWords(
  batches: ExpansionBatch[] | null | undefined,
): { ref: WordRef; entry: Entry }[] {
  const out: { ref: WordRef; entry: Entry }[] = [];
  for (const b of batches ?? []) {
    if (b.default_learning_enabled !== true) continue;
    for (const it of b.items ?? []) {
      if (!it.id || !it.headword) continue;
      const pos = (it.pos ?? "").trim();
      const zh = (it.target_sense ?? "").trim();
      const entry: Entry = {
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
        m: (it.image ? MEDIA.img : 0) | (it.uk ? MEDIA.uk : 0) | (it.us ? MEDIA.us : 0),
        media: { img: it.image ?? null, uk: it.uk ?? null, us: it.us ?? null },
      };
      const ref: WordRef = {
        id: it.id,
        word: it.headword,
        zh: `${pos} ${zh}`.trim(),
        ipa: "",
        cefr: 2,
        topic: 16,
        media: entry.m,
        order: 0,
      };
      out.push({ ref, entry });
    }
  }
  return out;
}
