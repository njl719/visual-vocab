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
  design_source?: string;
}

export interface ExpansionBatch {
  batch: string;
  default_learning_enabled?: boolean;
  items: ExpansionItem[];
}

/**
 * 学习准入（2026-11-04 用户仲裁「命中层直接开放」）：
 * - 命中层/批次手工设计（design_source 非 fallback_template）自动可学，
 *   质量靠应用内图片反馈做事后筛除与重做；
 * - 回退层（fallback_template）保持门禁，重设计后自动进入；
 * - 批次翻转 default_learning_enabled 仍可整批放开（含回退层）。 */
function learningAdmitted(it: ExpansionItem, batchEnabled: boolean): boolean {
  if (batchEnabled) return true;
  const ds = it.design_source ?? "";
  return ds !== "" && !ds.startsWith("fallback_template");
}

export function expansionToWords(
  batches: ExpansionBatch[] | null | undefined,
): { ref: WordRef; entry: Entry }[] {
  const out: { ref: WordRef; entry: Entry }[] = [];
  for (const b of batches ?? []) {
    const batchEnabled = b.default_learning_enabled === true;
    for (const it of b.items ?? []) {
      if (!it.id || !it.headword) continue;
      if (!learningAdmitted(it, batchEnabled)) continue;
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
