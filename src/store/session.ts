import type { Atlas, WordRef } from "../atlas/types";
import { MEDIA } from "../atlas/types";
import { confusablePartner } from "../lib/confusables";
import { hashSeed, normalize, shuffle } from "../lib/text";
import { buildReviewLog, isMastered, MASTERED_STABILITY, Rating, retrievability, review, type CardState, type Grade } from "./srs";
import { bumpDay, dayKey, store, type ActiveSession, type IntroRating, type Progress, type QuizKind, type SessionMode, type Settings, type Step } from "./store";

export function dueIds(p: Progress, now = Date.now()) {
  return Object.entries(p.cards)
    .filter(([, c]) => c.due <= now)
    .sort((a, b) => a[1].due - b[1].due)
    .map(([id]) => id);
}

export function newToday(p: Progress) {
  return p.days[dayKey()]?.n ?? 0;
}

/** Reverse-calculate recommended daily new words from a target exam date (leaving buffer days for review). */
export function recommendedDailyNew(
  remainingWords: number,
  examDate: string,
  now = Date.now(),
  bufferDays = 45,
): { daily: number; daysUntilExam: number; studyDays: number } | null {
  if (!examDate || !/^\d{4}-\d{2}-\d{2}$/.test(examDate)) return null;
  const [y, m, d] = examDate.split("-").map(Number);
  const target = new Date(y, m - 1, d, 23, 59, 59).getTime();
  if (!Number.isFinite(target)) return null;
  const daysUntilExam = Math.ceil((target - now) / 86_400_000);
  if (daysUntilExam <= 0) return null;
  const studyDays = Math.max(7, daysUntilExam - bufferDays);
  const daily = remainingWords <= 0 ? 0 : Math.min(200, Math.max(10, Math.ceil(remainingWords / studyDays)));
  return { daily, daysUntilExam, studyDays };
}

/** Next unseen words along the learning path: exam-sectioned catalogs prioritize Required words first without CEFR hiding. */
export function nextNew(atlas: Atlas, p: Progress, settings: Settings, count: number) {
  const out: string[] = [];
  const added = new Set<string>();
  const push = (id: string) => {
    if (out.length >= count || p.cards[id] || added.has(id)) return;
    added.add(id);
    out.push(id);
  };
  const isSectionedExam = atlas.topics[0]?.[0] === "required";
  if (isSectionedExam) {
    // Pass 1: all unseen Required words (topic 0) first regardless of CEFR, preserving high-yield polysemy coverage.
    for (const w of atlas.words) {
      if (out.length >= count) return out;
      if (w.topic === 0) push(w.id);
    }
    // Pass 2: remaining sections starting at learner's CEFR preference, then backfill lower CEFR so no word is hidden.
    for (let t = 1; t < Math.max(atlas.topics.length, 2); t++) {
      for (const w of atlas.words) {
        if (out.length >= count) return out;
        if (w.topic === t && w.cefr >= settings.startLevel) push(w.id);
      }
      for (const w of atlas.words) {
        if (out.length >= count) return out;
        if (w.topic === t && w.cefr < settings.startLevel) push(w.id);
      }
    }
    for (const w of atlas.words) {
      if (out.length >= count) return out;
      push(w.id);
    }
    return out;
  }

  const pass = (from: number) => {
    for (const w of atlas.words) {
      if (out.length >= count) return;
      if (w.cefr < from) continue;
      push(w.id);
    }
  };
  pass(settings.startLevel);
  if (out.length < count) pass(0);
  return out;
}

const DAY_MS = 86_400_000;

/**
 * Retrievability-guided backlog ordering during overdue surges:
 * prioritizes cards in the high-ROI salvageable window (0.35 <= R <= 0.92) and fragile
 * short-stability cards so learners stabilize recoverable memory instead of drowning in collapsed cards.
 */
export function prioritizeOverdueIds(
  ids: readonly string[],
  cards: Record<string, CardState>,
  s: Settings,
  now = Date.now(),
): string[] {
  return [...ids].sort((a, b) => {
    const ca = cards[a];
    const cb = cards[b];
    if (!ca || !cb) return 0;
    const ra = retrievability(ca, now, s.retention, s.fsrsWeights);
    const rb = retrievability(cb, now, s.retention, s.fsrsWeights);
    const score = (c: CardState, r: number) => {
      const salvageable = r >= 0.35 && r <= 0.92 ? 200 : 0;
      const fragile = c.s < 5 ? 60 : 0;
      // Closer to target retention gets slightly higher priority inside the salvageable band
      const proximity = 50 - Math.min(50, Math.abs(r - s.retention) * 80);
      return salvageable + fragile + proximity;
    };
    return score(cb, rb) - score(ca, ra) || ca.due - cb.due;
  });
}

export interface TodayPlan {
  due: string[];
  allDueCount: number;
  backlogOverflow: number;
  backlogLevel: "none" | "moderate" | "heavy";
  throttledNew: number;
  fresh: string[];
  minutes: number;
}

export function todayPlan(atlas: Atlas, p: Progress, s: Settings, now = Date.now()): TodayPlan {
  const allDue = dueIds(p, now).filter((id) => atlas.byId.has(id));
  const cap = s.dailyReviewCap > 0 ? s.dailyReviewCap : Infinity;
  const backlogOverflow = Number.isFinite(cap) ? Math.max(0, allDue.length - cap) : 0;
  const backlogLevel: TodayPlan["backlogLevel"] =
    backlogOverflow === 0 ? "none" : allDue.length >= cap * 1.5 ? "heavy" : "moderate";

  const orderedDue =
    s.backlogProtection && backlogOverflow > 0 ? prioritizeOverdueIds(allDue, p.cards, s, now) : allDue;
  const due = Number.isFinite(cap) ? orderedDue.slice(0, cap) : orderedDue;

  const rawNewLeft = Math.max(0, s.dailyNew - newToday(p));
  let effectiveNewLeft = rawNewLeft;
  if (s.backlogProtection && backlogOverflow > 0) {
    effectiveNewLeft = backlogLevel === "heavy" ? 0 : Math.floor(rawNewLeft / 2);
  }
  const throttledNew = Math.max(0, rawNewLeft - effectiveNewLeft);
  const fresh = nextNew(atlas, p, s, effectiveNewLeft);
  return {
    due,
    allDueCount: allDue.length,
    backlogOverflow,
    backlogLevel,
    throttledNew,
    fresh,
    minutes: Math.max(1, Math.round(due.length * 0.25 + fresh.length * 0.9)),
  };
}

/**
 * FSRS-safe anti-avalanche backlog smoothing:
 * keeps today's capped priority reviews due now, and spreads only excess overdue cards'
 * `due` timestamps across the next 2–7 days without mutating stability `s`, difficulty `d`,
 * `reps`, `lapses`, or `last` (so true elapsed time is still respected by FSRS on review).
 */
export function smoothBacklogProgress(
  p: Progress,
  s: Settings,
  now = Date.now(),
  atlas?: Pick<Atlas, "byId">,
): { progress: Progress; moved: number; spreadDays: number } {
  const rawDue = dueIds(p, now);
  const allDue = atlas ? rawDue.filter((id) => atlas.byId.has(id)) : rawDue;
  const cap = s.dailyReviewCap > 0 ? s.dailyReviewCap : 80;
  if (allDue.length <= cap) return { progress: p, moved: 0, spreadDays: 0 };

  const ordered = prioritizeOverdueIds(allDue, p.cards, s, now);
  const overflow = ordered.slice(cap);
  const dailyBudget = Math.max(20, Math.floor(cap * 0.6));
  const spreadDays = Math.min(7, Math.max(2, Math.ceil(overflow.length / dailyBudget)));

  // Schedule excess cards starting tomorrow morning (next calendar day 09:00 local) with small deterministic jitter
  const tomorrowBase = new Date(now);
  tomorrowBase.setDate(tomorrowBase.getDate() + 1);
  tomorrowBase.setHours(9, 0, 0, 0);
  const baseMs = tomorrowBase.getTime();

  const nextCards: Record<string, CardState> = { ...p.cards };
  overflow.forEach((id, idx) => {
    const prev = p.cards[id];
    if (!prev) return;
    const dayOffset = idx % spreadDays;
    const minuteJitter = (hashSeed(id) % 180) * 60_000;
    nextCards[id] = {
      ...prev,
      due: baseMs + dayOffset * DAY_MS + minuteJitter,
    };
  });

  return {
    progress: { ...p, cards: nextCards },
    moved: overflow.length,
    spreadDays,
  };
}

export function applySmoothBacklog(atlas?: Pick<Atlas, "byId">): { moved: number; spreadDays: number } {
  const { settings } = store.get();
  let result = { moved: 0, spreadDays: 0 };
  store.progress((p) => {
    const out = smoothBacklogProgress(p, settings, Date.now(), atlas);
    result = { moved: out.moved, spreadDays: out.spreadDays };
    return out.moved > 0 ? out.progress : p;
  });
  return result;
}

export function quizKind(ref: WordRef, p: Progress, s: Settings, salt: number): QuizKind {
  const c = p.cards[ref.id];
  const hasImg = !!(ref.media & MEDIA.img);
  const mute = !!s.muteMode;
  const roll = hashSeed(ref.id + salt) % 100;
  const pickNonListen = (picWeight: number): QuizKind =>
    hasImg && roll < picWeight ? "picture" : "meaning";

  // 免拼写模式：全程 0% 拼写与看图默写，仅保留认义、看图选词（及非静音时的听辨）。
  if (!s.spell) {
    if (mute) return pickNonListen(!c || c.s < 2 ? 45 : 50);
    if (!c || c.s < 2) {
      if (hasImg && roll < 35) return "picture";
      return roll < 80 ? "meaning" : "listen";
    }
    if (hasImg && roll < 40) return "picture";
    return roll < 70 ? "meaning" : "listen";
  }
  // 含拼写模式：新词阶段禁用纯图无提示盲拼（recall），待记忆稳定度 >= 7 天后再启用。
  if (!c || c.s < 2) {
    if (mute) return pickNonListen(45);
    if (hasImg && roll < 35) return "picture";
    return roll < 80 ? "meaning" : "listen";
  }
  if (c.s >= 7) {
    if (roll < 45) return "spell";
    if (hasImg && roll < 80) return "recall";
    return hasImg ? "picture" : mute ? "meaning" : "listen";
  }
  if (c.s >= 4 || roll < 35) {
    if (roll < 65) return "spell";
    return hasImg ? "picture" : mute ? "meaning" : "listen";
  }
  if (mute) return pickNonListen(50);
  return roll < 55 ? "listen" : hasImg ? "picture" : "meaning";
}

/** Rewrite remaining unanswered steps in an active session to honor no-spelling and mute-mode preferences. */
export function convertSessionForPreferences(
  atlas: Atlas,
  session: ActiveSession,
  prefs: { spell: boolean; muteMode: boolean },
  seed = Date.now(),
): ActiveSession {
  const startIdx = session.pending ? session.index + 1 : session.index;
  let changed = false;
  const steps = session.steps.map((step, i) => {
    if (i < startIdx) return step;
    const banTyping = !prefs.spell && (step.kind === "spell" || step.kind === "recall");
    const banListen = prefs.muteMode && step.kind === "listen";
    if (!banTyping && !banListen) return step;
    const ref = atlas.byId.get(step.id);
    if (!ref) return step;
    changed = true;
    const kind: QuizKind = ref.media & MEDIA.img ? "picture" : "meaning";
    return {
      id: step.id,
      kind,
      ...(step.retry ? { retry: true } : {}),
      options: distractors(atlas, ref, kind, seed + i),
    };
  });
  return changed ? { ...session, steps } : session;
}

/** Rewrite remaining unanswered spell/recall steps in an active session to non-typing choices. */
export function convertSessionToNoSpell(atlas: Atlas, session: ActiveSession, seed = Date.now()): ActiveSession {
  return convertSessionForPreferences(atlas, session, { spell: false, muteMode: false }, seed);
}

/** Update spelling preference and immediately convert remaining typing steps when turning spelling off. */
export function applySpellPreference(atlas: Atlas, enabled: boolean): boolean {
  store.settings({ spell: enabled });
  let converted = false;
  if (!enabled) {
    const muteMode = store.get().settings.muteMode;
    store.progress((p) => {
      if (!p.session || p.session.finished) return p;
      const nextSession = convertSessionForPreferences(atlas, p.session, { spell: false, muteMode });
      if (nextSession === p.session) return p;
      converted = true;
      return { ...p, session: nextSession };
    });
  }
  return converted;
}

/** Update mute/library mode and immediately convert remaining listen steps when turning mute mode on. */
export function applyMutePreference(atlas: Atlas, muted: boolean): boolean {
  store.settings({ muteMode: muted });
  let converted = false;
  if (muted) {
    const spell = store.get().settings.spell;
    store.progress((p) => {
      if (!p.session || p.session.finished) return p;
      const nextSession = convertSessionForPreferences(atlas, p.session, { spell, muteMode: true });
      if (nextSession === p.session) return p;
      converted = true;
      return { ...p, session: nextSession };
    });
  }
  return converted;
}

/** Distractors that look plausible: same level, similar spelling or length, different meaning.
 *  选义/看图题保留一个干扰项槽位给易混词对里的配对词，形成可解释的强干扰。 */
export function distractors(atlas: Atlas, ref: WordRef, kind: QuizKind, seed: number) {
  const target = normalize(ref.word);
  const zhCore = ref.zh.replace(/^[a-z.]+\s*/, "").split(/[；;，,]/)[0];
  const scored: [number, WordRef][] = [];
  const pool = atlas.words;
  const start = Math.max(0, ref.order - 400);
  for (let i = start; i < Math.min(pool.length, ref.order + 400); i++) {
    const w = pool[i];
    if (w.id === ref.id || normalize(w.word) === target) continue;
    if (zhCore && w.zh.includes(zhCore)) continue;
    let score = hashSeed(w.id + seed) % 100;
    if (kind === "listen" || kind === "picture") {
      if (w.word[0]?.toLowerCase() === target[0]) score += 120;
      score += Math.max(0, 60 - Math.abs(w.word.length - target.length) * 20);
    } else {
      if (w.cefr === ref.cefr) score += 40;
      if (w.zh.split(" ")[0] === ref.zh.split(" ")[0]) score += 60; // same part of speech
    }
    scored.push([score, w]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  const seen = new Set<string>();
  const picks: string[] = [];
  const push = (w: WordRef) => {
    const key = kind === "meaning" ? w.zh : normalize(w.word);
    if (seen.has(key)) return false;
    seen.add(key);
    picks.push(w.id);
    return true;
  };
  const partnerWord = kind === "meaning" || kind === "picture" ? confusablePartner(ref.word) : null;
  const partner = partnerWord ? (atlas.byWord?.get(partnerWord) ?? pool.find((w) => normalize(w.word) === partnerWord)) : undefined;
  if (partner) push(partner);
  for (const [, w] of scored) {
    if (picks.length === 3) break;
    push(w);
  }
  return shuffle([ref.id, ...picks], seed);
}

export function buildSession(
  atlas: Atlas,
  p: Progress,
  s: Settings,
  opts?: { ids?: string[]; reviewOnly?: boolean; mode?: SessionMode; label?: string; preserveOrder?: boolean },
): ActiveSession {
  const seed = Date.now();
  const plan = todayPlan(atlas, p, s, seed);
  const validIds = opts?.ids ? [...new Set(opts.ids)].filter((id) => atlas.byId.has(id)) : undefined;
  const maxReviews = s.dailyReviewCap > 0 ? s.dailyReviewCap : 200;
  const reviewIds = validIds ? validIds.filter((id) => p.cards[id]) : plan.due.slice(0, maxReviews);
  const newIds = validIds ? validIds.filter((id) => !p.cards[id]) : opts?.reviewOnly ? [] : plan.fresh;
  const steps: Step[] = [];
  const quiz = (id: string, salt: number): Step => {
    const ref = atlas.byId.get(id)!;
    const kind = quizKind(ref, p, s, seed + salt);
    return { id, kind, options: kind === "spell" || kind === "recall" ? undefined : distractors(atlas, ref, kind, seed + salt) };
  };
  // Reviews first while attention is fresh, then new words in small groups:
  // meet five, then recall those five in a different order.
  reviewIds.forEach((id, i) => steps.push(quiz(id, i)));
  for (let g = 0; g < newIds.length; g += 5) {
    const group = newIds.slice(g, g + 5);
    group.forEach((id) => steps.push({ id, kind: "intro" }));
    const quizOrder = opts?.preserveOrder ? group : shuffle(group, seed + g);
    quizOrder.forEach((id, i) => steps.push(quiz(id, 1000 + g + i)));
  }
  return {
    id: `s${seed}`,
    started: seed,
    steps,
    index: 0,
    graded: {},
    newIds,
    reviewIds,
    ...(opts?.mode ? { mode: opts.mode } : {}),
    ...(opts?.label ? { label: opts.label } : {}),
  };
}

/** Store a learner's first-exposure self-assessment without treating it as an FSRS review. */
export function setIntroRating(session: ActiveSession, id: string, rating: IntroRating): ActiveSession {
  return { ...session, selfRated: { ...(session.selfRated ?? {}), [id]: rating } };
}

export function rateIntro(id: string, rating: IntroRating) {
  store.progress((p) => {
    const session = p.session;
    const current = session?.steps[session.index];
    if (!session || current?.kind !== "intro" || current.id !== id) return p;
    return { ...p, session: setIntroRating(session, id, rating) };
  });
}

/** When an intro group ends, put self-reported forgotten words first in that group's quiz block. */
export function prioritizeForgottenQuizBlock(session: ActiveSession, currentIndex: number): ActiveSession {
  const current = session.steps[currentIndex];
  const start = currentIndex + 1;
  if (current?.kind !== "intro" || !session.steps[start] || session.steps[start].kind === "intro") return session;

  let end = start;
  while (end < session.steps.length && session.steps[end].kind !== "intro") end++;
  const ordered = session.steps
    .slice(start, end)
    .map((step, order) => ({ step, order }))
    .sort((a, b) => {
      const aForgot = session.selfRated?.[a.step.id] === "forgot" ? 1 : 0;
      const bForgot = session.selfRated?.[b.step.id] === "forgot" ? 1 : 0;
      return bForgot - aForgot || a.order - b.order;
    })
    .map(({ step }) => step);

  return {
    ...session,
    steps: [...session.steps.slice(0, start), ...ordered, ...session.steps.slice(end)],
  };
}

export function gradeFor(kind: QuizKind, correct: boolean, ms: number, hinted: boolean): Grade {
  if (!correct) return Rating.Again;
  if (hinted) return Rating.Hard;
  const typed = kind === "spell" || kind === "recall";
  const slow = typed ? 25000 : 15000;
  if (ms > slow) return Rating.Hard;
  return Rating.Good;
}

/** Fast-track an already-known word during Intro: initialize mastered stability and drop its upcoming quiz in this batch. */
export function skipIntroAsMastered(id: string) {
  const { settings } = store.get();
  const now = Date.now();
  store.progress((p) => {
    const sess = p.session;
    if (!sess) return p;
    const current = sess.steps[sess.index];
    if (!current || current.kind !== "intro" || current.id !== id) return p;
    const base = review(p.cards[id], Rating.Easy, now, settings.retention, settings.fsrsWeights);
    const minDue = now + MASTERED_STABILITY * 86_400_000;
    const masteredCard = {
      ...base,
      st: 2 as const,
      s: Math.max(base.s, MASTERED_STABILITY),
      sd: Math.max(base.sd, MASTERED_STABILITY),
      due: Math.max(base.due, minDue),
    };
    const steps = sess.steps.filter((step, idx) => idx <= sess.index || step.id !== id);
    const log = buildReviewLog(id, p.cards[id], Rating.Easy, now);
    const next: Progress = {
      ...p,
      cards: { ...p.cards, [id]: masteredCard },
      reviewLogs: [...(p.reviewLogs ?? []), log].slice(-5000),
      session: {
        ...sess,
        steps,
        graded: { ...sess.graded, [id]: Rating.Easy },
        selfRated: { ...(sess.selfRated ?? {}), [id]: "known" },
      },
    };
    return bumpDay(next, { r: 1, c: 1, n: sess.newIds.includes(id) ? 1 : 0 });
  });
}

/** Optional explicit learner override on a correct answer to mark a word Easy and extend its interval. */
export function markFeedbackEasy(id: string) {
  const { settings } = store.get();
  const now = Date.now();
  store.progress((p) => {
    const sess = p.session;
    if (!sess || !sess.pending?.correct || sess.graded[id] === Rating.Easy) return p;
    const upgraded = review(p.cards[id], Rating.Easy, now, settings.retention, settings.fsrsWeights);
    const logs = [...(p.reviewLogs ?? [])];
    // Update the just-recorded review log grade instead of duplicating an entry milliseconds apart.
    if (logs.length > 0 && logs[logs.length - 1].id === id && now - logs[logs.length - 1].at < 120_000) {
      logs[logs.length - 1] = { ...logs[logs.length - 1], g: Rating.Easy };
    }
    return {
      ...p,
      cards: { ...p.cards, [id]: upgraded },
      reviewLogs: logs,
      session: {
        ...sess,
        graded: { ...sess.graded, [id]: Rating.Easy },
      },
    };
  });
}

/** Apply an answer. Only the first attempt for a word in a session updates memory and stats. */
export function answer(atlas: Atlas, step: Step & { kind: QuizKind }, correct: boolean, grade: Grade, value: string) {
  const { settings } = store.get();
  store.progress((p) => {
    const sess = p.session;
    if (!sess) return p;
    let next: Progress = { ...p, session: { ...sess, pending: { correct, value } } };
    const first = !(step.id in sess.graded) && !step.retry;
    if (first) {
      const now = Date.now();
      const log = buildReviewLog(step.id, p.cards[step.id], grade, now);
      next = {
        ...next,
        cards: { ...next.cards, [step.id]: review(p.cards[step.id], grade, now, settings.retention, settings.fsrsWeights) },
        reviewLogs: [...(p.reviewLogs ?? []), log].slice(-5000),
        session: { ...next.session!, graded: { ...sess.graded, [step.id]: grade } },
        mistakes: correct ? next.mistakes : [step.id, ...next.mistakes.filter((x) => x !== step.id)].slice(0, 300),
      };
      next = bumpDay(next, { r: 1, c: correct ? 1 : 0, n: sess.newIds.includes(step.id) ? 1 : 0 });
    }
    if (!correct) {
      // Practise it again a few steps later in another format; never re-graded.
      const steps = [...next.session!.steps];
      const retries = steps.filter((x) => x.id === step.id && "retry" in x && x.retry).length;
      if (retries < 2) {
        const ref = atlas.byId.get(step.id);
        if (ref) {
          const kind: QuizKind =
            step.kind === "meaning" || step.kind === "recall"
              ? ref.media & MEDIA.img
                ? "picture"
                : settings.muteMode
                  ? settings.spell
                    ? "spell"
                    : "meaning"
                  : "listen"
              : "meaning";
          const at = Math.min(steps.length, sess.index + 4);
          const retryStep: Step =
            kind === "spell"
              ? { id: step.id, kind, retry: true }
              : { id: step.id, kind, retry: true, options: distractors(atlas, ref, kind, Date.now()) };
          steps.splice(at, 0, retryStep);
          next = { ...next, session: { ...next.session!, steps } };
        }
      }
    }
    return next;
  });
}

/** Move to the next step; `seconds` is time spent on this step, capped so idle tabs don't inflate stats. */
export function advance(seconds: number) {
  store.progress((p) => {
    const s = p.session;
    if (!s) return p;
    const ordered = prioritizeForgottenQuizBlock(s, s.index);
    const index = ordered.index + 1;
    const finished = index >= ordered.steps.length ? Date.now() : undefined;
    const next = bumpDay(p, { t: Math.max(0, Math.min(90, Math.round(seconds))) });
    return { ...next, session: { ...ordered, index, pending: undefined, finished } };
  });
}

export function sessionStats(s: ActiveSession) {
  const graded = Object.values(s.graded);
  const correct = graded.filter((g) => g !== Rating.Again).length;
  return { total: graded.length, correct, accuracy: graded.length ? Math.round((correct / graded.length) * 100) : 0 };
}

export const masteredCount = (p: Progress) => Object.values(p.cards).filter(isMastered).length;
