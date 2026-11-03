/** 扩充批次图片 QA 审核判定：独立于学习进度的本地记录。 */

export type QaVerdict = "pass" | "reject";
export type QaRejectReason = "mismatch" | "confusable" | "unclear";

export interface QaEntry {
  v: QaVerdict;
  r?: QaRejectReason;
  t: number;
}

export interface QaVerdicts {
  [wordId: string]: QaEntry;
}

const KEY = "visual-vocab:qa-verdicts";
const REASONS: QaRejectReason[] = ["mismatch", "confusable", "unclear"];

export function loadVerdicts(): QaVerdicts {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? sanitizeVerdicts(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

export function sanitizeVerdicts(v: unknown): QaVerdicts {
  const out: QaVerdicts = {};
  if (!v || typeof v !== "object") return out;
  for (const [id, e] of Object.entries(v as Record<string, unknown>)) {
    if (!e || typeof e !== "object") continue;
    const entry = e as Record<string, unknown>;
    if (entry.v !== "pass" && entry.v !== "reject") continue;
    const item: QaEntry = { v: entry.v, t: typeof entry.t === "number" ? entry.t : 0 };
    if (typeof entry.r === "string" && (REASONS as string[]).includes(entry.r)) item.r = entry.r as QaRejectReason;
    out[id] = item;
  }
  return out;
}

export function saveVerdicts(v: QaVerdicts) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    // 存储不可用时静默：审核记录可随时重做。
  }
}

/** 同步给扩充管线的载荷：管线侧 scripts/qa_apply.py 消费。 */
export function exportPayload(v: QaVerdicts, reviewer = "app") {
  return {
    exportedAt: new Date().toISOString(),
    reviewer,
    counts: {
      total: Object.keys(v).length,
      pass: Object.values(v).filter((e) => e.v === "pass").length,
      reject: Object.values(v).filter((e) => e.v === "reject").length,
    },
    verdicts: v,
  };
}
