import type { Atlas } from "../atlas/types";
import { CONFUSABLE_PAIRS } from "../lib/confusables";
import { isPolysemyWord } from "../lib/kaoyanExam";
import { normalize } from "../lib/text";
import { buildSession } from "./session";
import { Rating } from "./srs";
import type { ActiveSession, Progress, SessionMode, Settings } from "./store";

export type DrillKind = "leech" | "confusable" | "polysemy" | "combined";

export interface DrillProfile {
  /** Stubborn/repeatedly missed word IDs ranked by severity. */
  leechIds: string[];
  /** Confusable pair word IDs (emitted in [A, B] adjacent pairs). */
  confusableIds: string[];
  /** Number of confusable pairs involving words the learner has already studied or missed. */
  activeConfusablePairs: number;
  /** Polysemy ("熟词僻义") word IDs ranked by mistakes -> learned -> required priority. */
  polysemyIds: string[];
  /** Count of seen/missed polysemy words vs total detected in atlas. */
  activePolysemyCount: number;
  /** Balanced mix of all three categories for one-click comprehensive reinforcement. */
  combinedIds: string[];
}

export const DRILL_META: Record<DrillKind, { title: string; subtitle: string; mode: SessionMode; label: string }> = {
  leech: {
    title: "反复记错",
    subtitle: "高遗忘次数与高难度顽固词精准回炉",
    mode: "drill-leech",
    label: "顽固词特训 · 反复记错",
  },
  confusable: {
    title: "易混词辨析",
    subtitle: "形近/义近词成对同轮出击，打破混淆",
    mode: "drill-confusable",
    label: "顽固词特训 · 易混词辨析",
  },
  polysemy: {
    title: "熟词僻义",
    subtitle: "专攻考研阅读高频多义与反直觉考义",
    mode: "drill-polysemy",
    label: "顽固词特训 · 熟词僻义",
  },
  combined: {
    title: "综合强化轮",
    subtitle: "智能混编错词、易混对与熟词僻义",
    mode: "drill-combined",
    label: "顽固词特训 · 综合强化",
  },
};

/**
 * Automatically diagnose stubborn words ("反复记错"), confusable pairs ("易混词"),
 * and Kaoyan secondary-meaning traps ("熟词僻义") from the active Atlas and FSRS history.
 */
export function analyzeDrills(atlas: Atlas, progress: Progress): DrillProfile {
  const mistakeRank = new Map<string, number>();
  progress.mistakes.forEach((id, idx) => mistakeRank.set(id, idx));

  const againCount = new Map<string, number>();
  for (const log of progress.reviewLogs ?? []) {
    if (log.g === Rating.Again) againCount.set(log.id, (againCount.get(log.id) ?? 0) + 1);
  }

  // 1) Stubborn / repeatedly missed words (leeches)
  const leechScored: { id: string; score: number }[] = [];
  const candidateIds = new Set<string>([
    ...Object.keys(progress.cards),
    ...progress.mistakes,
    ...againCount.keys(),
  ]);
  for (const id of candidateIds) {
    if (!atlas.byId.has(id)) continue;
    const card = progress.cards[id];
    const mIdx = mistakeRank.get(id);
    const agains = againCount.get(id) ?? 0;
    const lapses = card?.lapses ?? 0;
    const difficulty = card?.d ?? 0;
    const stability = card?.s ?? 0;

    const isLeech =
      lapses >= 2 ||
      agains >= 2 ||
      (lapses >= 1 && difficulty >= 6.5) ||
      (mIdx !== undefined && (!card || lapses >= 1 || stability < 3));
    if (!isLeech) continue;

    const recencyBoost = mIdx !== undefined ? Math.max(5, 45 - mIdx) : 0;
    const fragileBoost = card && stability < 3 ? 18 : 0;
    const score = lapses * 35 + agains * 22 + difficulty * 5 + recencyBoost + fragileBoost;
    leechScored.push({ id, score });
  }
  leechScored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const leechIds = leechScored.map((x) => x.id);

  // 2) Confusable pairs present in the active Atlas
  const pairScored: { a: string; b: string; score: number; active: boolean }[] = [];
  for (const [wa, wb] of CONFUSABLE_PAIRS) {
    const refA = atlas.byWord.get(wa) ?? atlas.byWord.get(normalize(wa));
    const refB = atlas.byWord.get(wb) ?? atlas.byWord.get(normalize(wb));
    if (!refA || !refB || refA.id === refB.id) continue;
    const cA = progress.cards[refA.id];
    const cB = progress.cards[refB.id];
    const missed =
      mistakeRank.has(refA.id) ||
      mistakeRank.has(refB.id) ||
      (cA?.lapses ?? 0) > 0 ||
      (cB?.lapses ?? 0) > 0;
    const seen = Boolean(cA || cB);
    const reqBonus = (refA.topic === 0 ? 10 : 0) + (refB.topic === 0 ? 10 : 0);
    const score = (missed ? 200 : 0) + (seen ? 60 : 0) + reqBonus - Math.min(refA.order, refB.order) * 0.001;
    pairScored.push({ a: refA.id, b: refB.id, score, active: seen || missed });
  }
  pairScored.sort((x, y) => y.score - x.score);
  const confusableIds: string[] = [];
  const seenConf = new Set<string>();
  let activeConfusablePairs = 0;
  for (const pair of pairScored) {
    if (pair.active) activeConfusablePairs++;
    if (!seenConf.has(pair.a) && !seenConf.has(pair.b)) {
      seenConf.add(pair.a);
      seenConf.add(pair.b);
      confusableIds.push(pair.a, pair.b);
    }
  }

  // 3) Polysemy ("熟词僻义") targets combining curated Kaoyan exam table + catalog notes
  const polyScored: { id: string; score: number; active: boolean }[] = [];
  let activePolysemyCount = 0;
  for (const ref of atlas.words) {
    const entry = atlas.peek(ref.id);
    if (!isPolysemyWord(ref.word, entry)) continue;
    const card = progress.cards[ref.id];
    const missed = mistakeRank.has(ref.id) || (card?.lapses ?? 0) > 0;
    const seen = Boolean(card);
    if (seen || missed) activePolysemyCount++;
    const score =
      (missed ? 220 : 0) +
      (seen ? 70 : 0) +
      (ref.topic === 0 ? 30 : 0) -
      ref.order * 0.0005;
    polyScored.push({ id: ref.id, score, active: seen || missed });
  }
  polyScored.sort((a, b) => b.score - a.score);
  const polysemyIds = polyScored.map((x) => x.id);

  // 4) Balanced combined reinforcement queue (prioritizes leeches, then confusable pairs, then polysemy)
  const combinedIds: string[] = [];
  const seenCombined = new Set<string>();
  const pushUnique = (id: string) => {
    if (seenCombined.has(id)) return false;
    seenCombined.add(id);
    combinedIds.push(id);
    return true;
  };
  let li = 0;
  let ci = 0;
  let pi = 0;
  while (combinedIds.length < 30 && (li < leechIds.length || ci + 1 < confusableIds.length || pi < polysemyIds.length)) {
    for (let k = 0; k < 2 && li < leechIds.length && combinedIds.length < 30; k++, li++) pushUnique(leechIds[li]);
    if (ci + 1 < confusableIds.length && combinedIds.length < 29) {
      pushUnique(confusableIds[ci]);
      pushUnique(confusableIds[ci + 1]);
      ci += 2;
    }
    for (let k = 0; k < 2 && pi < polysemyIds.length && combinedIds.length < 30; k++, pi++) pushUnique(polysemyIds[pi]);
  }

  return {
    leechIds,
    confusableIds,
    activeConfusablePairs,
    polysemyIds,
    activePolysemyCount,
    combinedIds,
  };
}

/** Build an ActiveSession for a targeted reinforcement round ("顽固词特训"). */
export function buildDrillSession(
  atlas: Atlas,
  progress: Progress,
  settings: Settings,
  kind: DrillKind,
  limit = 16,
): ActiveSession | null {
  const profile = analyzeDrills(atlas, progress);
  const meta = DRILL_META[kind];
  let sourceIds: string[];
  if (kind === "leech") sourceIds = profile.leechIds;
  else if (kind === "confusable") sourceIds = profile.confusableIds;
  else if (kind === "polysemy") sourceIds = profile.polysemyIds;
  else sourceIds = profile.combinedIds;

  // Keep confusable pair count even so every partner appears together in the drill.
  const effectiveLimit = kind === "confusable" ? Math.max(2, limit - (limit % 2)) : Math.max(1, limit);
  const ids = sourceIds.slice(0, effectiveLimit);
  if (!ids.length) return null;

  return buildSession(atlas, progress, settings, {
    ids,
    mode: meta.mode,
    label: meta.label,
    preserveOrder: kind === "confusable",
  });
}
