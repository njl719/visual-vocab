import { useSyncExternalStore } from "react";
import type { Accent } from "../atlas/types";
import { normalize } from "../lib/text";
import { createCustomWord, sanitizeCustomWords, type CustomWord, type CustomWordDraft } from "./customWords";
import { sanitizeFsrsWeights, type CardState, type Grade, type ReviewLogEntry } from "./srs";

export type QuizKind = "meaning" | "picture" | "listen" | "spell" | "recall";
export type Step = { id: string; kind: "intro" } | { id: string; kind: QuizKind; retry?: boolean; options?: string[] };

export type IntroRating = "known" | "forgot";
export type ImageFeedback = "clear" | "unclear" | "misleading";
export type SessionMode = "normal" | "drill-leech" | "drill-confusable" | "drill-polysemy" | "drill-combined" | "drill-custom";

export interface ActiveSession {
  id: string;
  started: number;
  steps: Step[];
  index: number;
  /** First-attempt grade per word; retries never change it. */
  graded: Record<string, Grade>;
  /** Learner self-assessment during first exposure; intentionally separate from FSRS grades. */
  selfRated?: Record<string, IntroRating>;
  newIds: string[];
  reviewIds: string[];
  /** Optional drill/custom session tag for runner banner & summary context. */
  mode?: SessionMode;
  label?: string;
  /** Answer shown but not yet continued; survives reload without double counting. */
  pending?: { correct: boolean; value: string };
  finished?: number;
}

export interface DayStat {
  n: number; // new words met
  r: number; // graded reviews (first attempts)
  c: number; // correct first attempts
  t: number; // active seconds
}

export interface TypingRound {
  at: number;
  mode: "word" | "sentence" | "dictation";
  items: number;
  wpm: number;
  accuracy: number;
}

export interface Progress {
  version: 2;
  datasetId: string;
  cards: Record<string, CardState>;
  bookmarks: string[];
  days: Record<string, DayStat>;
  typing: TypingRound[];
  session: ActiveSession | null;
  /** Per-word subjective image-quality feedback; independent of learning grades. */
  imageFeedback: Record<string, ImageFeedback>;
  /** Rolling list of recent mistakes, newest first. */
  mistakes: string[];
  /** Timestamp for the last progress mutation; used for cross-device reconciliation. */
  updatedAt: number;
  /** Per-word mutation timestamps (legacy combined fallback). */
  wordUpdatedAt: Record<string, number>;
  /** Independent timestamps so bookmark/feedback edits never clobber FSRS cards. */
  cardUpdatedAt?: Record<string, number>;
  bookmarkUpdatedAt?: Record<string, number>;
  feedbackUpdatedAt?: Record<string, number>;
  /** Per-word latest mistake timestamps for deterministic newest-first merging. */
  mistakeUpdatedAt?: Record<string, number>;
  /** Chronological compact review history used for personal FSRS parameter calibration. */
  reviewLogs?: ReviewLogEntry[];
  /** User-imported reading vocabulary integrated into FSRS review & Atlas. */
  customWords?: CustomWord[];
  /** Per-custom-word mutation/deletion timestamps for deterministic cross-device merging. */
  customWordUpdatedAt?: Record<string, number>;
  /** Monotonic epoch bumped on explicit replace-restore or progress reset. */
  resetEpoch?: number;
}

export interface Settings {
  accent: Accent;
  speechRate: number;
  autoplay: boolean;
  dailyNew: number;
  /** Max daily due reviews queued per day (0 = unlimited) for anti-avalanche backlog protection. */
  dailyReviewCap: number;
  /** When enabled, smooths overdue backlog surges and throttles new words automatically. */
  backlogProtection: boolean;
  retention: number;
  /** Optional calibrated 21-parameter FSRS-6 weight vector from historical review logs. */
  fsrsWeights?: number[];
  /** Timestamp when personal FSRS parameters were last calibrated. */
  fsrsCalibratedAt?: number;
  /** Daily study reminder toggle & HH:MM wall-clock time (used by Capacitor local notifications & ICS export). */
  reminderEnabled: boolean;
  reminderTime: string;
  theme: "system" | "light" | "dark";
  sfx: boolean;
  spell: boolean;
  muteMode: boolean;
  examDate: string;
  startLevel: number;
  onboarded: boolean;
  dataset: "open" | "private";
  ambience: "off" | "stars" | "rain" | "sea" | "forest" | "fire" | "voyage" | "cafe";
  ambienceVolume: number;
  splash: boolean;
}

export const defaultSettings: Settings = {
  accent: "uk",
  speechRate: 1,
  autoplay: true,
  dailyNew: 10,
  dailyReviewCap: 80,
  backlogProtection: true,
  retention: 0.9,
  reminderEnabled: false,
  reminderTime: "21:00",
  theme: "dark",
  sfx: true,
  spell: false,
  muteMode: false,
  examDate: "",
  startLevel: 0,
  onboarded: false,
  dataset: "private",
  ambience: "stars",
  ambienceVolume: 0.45,
  splash: true,
};

export const emptyProgress = (datasetId: string): Progress => ({
  version: 2,
  datasetId,
  cards: {},
  bookmarks: [],
  days: {},
  typing: [],
  session: null,
  imageFeedback: {},
  mistakes: [],
  updatedAt: 0,
  wordUpdatedAt: {},
  cardUpdatedAt: {},
  bookmarkUpdatedAt: {},
  feedbackUpdatedAt: {},
  mistakeUpdatedAt: {},
  reviewLogs: [],
  customWords: [],
  customWordUpdatedAt: {},
  resetEpoch: 0,
});

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const SETTINGS_KEY = "word-atlas:settings";
const SETTINGS_UPDATED_KEY = "word-atlas:settings-updated-at";
const LAST_UID_KEY = "word-atlas:last-uid";
const GUEST_SCOPE = "guest";
let activeScope = GUEST_SCOPE;

export function progressStorageKey(id: string, uid?: string | null): string {
  const scope = uid && uid.trim() ? uid.trim() : GUEST_SCOPE;
  return scope === GUEST_SCOPE ? `word-atlas:v2:${id}` : `word-atlas:v2:${id}:u:${scope}`;
}

const progressKey = (id: string) => progressStorageKey(id, activeScope === GUEST_SCOPE ? null : activeScope);

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/* ---------- validation (backups and stored data are untrusted) ---------- */

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown, lo = -Infinity, hi = Infinity) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;

function validCard(v: unknown): v is CardState {
  return (
    isObj(v) &&
    num(v.due, 0) &&
    num(v.s, 0) &&
    num(v.d, 0, 11) &&
    num(v.el, 0) &&
    num(v.sd, 0) &&
    num(v.ls, 0) &&
    num(v.reps, 0) &&
    num(v.lapses, 0) &&
    [0, 1, 2, 3].includes(v.st as number) &&
    (v.last === undefined || num(v.last, 0)) &&
    num(v.seen, 0)
  );
}

export function sanitizeProgress(v: unknown, datasetId: string): Progress {
  const out = emptyProgress(datasetId);
  if (!isObj(v) || v.version !== 2) return out;
  if (isObj(v.cards)) for (const [k, c] of Object.entries(v.cards)) if (validCard(c)) out.cards[k] = c;
  if (Array.isArray(v.bookmarks)) out.bookmarks = v.bookmarks.filter((x): x is string => typeof x === "string").slice(0, 20000);
  if (Array.isArray(v.mistakes)) out.mistakes = v.mistakes.filter((x): x is string => typeof x === "string").slice(0, 300);
  if (num(v.updatedAt, 0)) out.updatedAt = v.updatedAt as number;
  if (isObj(v.wordUpdatedAt)) {
    for (const [id, at] of Object.entries(v.wordUpdatedAt)) if (num(at, 0)) out.wordUpdatedAt[id] = at as number;
  }
  const sanitizeMap = (raw: unknown): Record<string, number> => {
    const map: Record<string, number> = {};
    if (isObj(raw)) {
      for (const [id, at] of Object.entries(raw)) if (num(at, 0)) map[id] = at as number;
    }
    return map;
  };
  out.cardUpdatedAt = sanitizeMap(v.cardUpdatedAt);
  out.bookmarkUpdatedAt = sanitizeMap(v.bookmarkUpdatedAt);
  out.feedbackUpdatedAt = sanitizeMap(v.feedbackUpdatedAt);
  out.mistakeUpdatedAt = sanitizeMap(v.mistakeUpdatedAt);
  out.customWordUpdatedAt = sanitizeMap(v.customWordUpdatedAt);
  if (Array.isArray(v.reviewLogs)) {
    out.reviewLogs = v.reviewLogs
      .filter(
        (item): item is ReviewLogEntry =>
          isObj(item) &&
          typeof item.id === "string" &&
          item.id.length > 0 &&
          num(item.at, 0) &&
          [1, 2, 3, 4].includes(item.g as number) &&
          [0, 1, 2, 3].includes(item.st as number) &&
          num(item.s, 0) &&
          num(item.d, 0, 11) &&
          num(item.el, 0),
      )
      .slice(-5000);
  }
  out.customWords = sanitizeCustomWords(v.customWords);
  if (num(v.resetEpoch, 0)) out.resetEpoch = v.resetEpoch as number;
  if (isObj(v.imageFeedback)) {
    for (const [id, rating] of Object.entries(v.imageFeedback)) {
      if (rating === "clear" || rating === "unclear" || rating === "misleading") out.imageFeedback[id] = rating;
    }
  }
  if (isObj(v.days))
    for (const [k, d] of Object.entries(v.days))
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && isObj(d) && num(d.n, 0) && num(d.r, 0) && num(d.c, 0) && num(d.t, 0))
        out.days[k] = { n: d.n as number, r: d.r as number, c: d.c as number, t: d.t as number };
  if (Array.isArray(v.typing))
    out.typing = v.typing
      .filter(
        (t): t is TypingRound =>
          isObj(t) && num(t.at, 0) && ["word", "sentence", "dictation"].includes(t.mode as string) && num(t.items, 0) && num(t.wpm, 0, 400) && num(t.accuracy, 0, 100),
      )
      .slice(-500);
  const s = v.session;
  if (isObj(s) && typeof s.id === "string" && Array.isArray(s.steps) && num(s.index, 0) && isObj(s.graded)) {
    const selfRated: Record<string, IntroRating> = {};
    if (isObj(s.selfRated)) {
      for (const [id, rating] of Object.entries(s.selfRated)) {
        if (rating === "known" || rating === "forgot") selfRated[id] = rating;
      }
    }
    const safeSession = { ...s };
    delete safeSession.selfRated;
    out.session = {
      ...safeSession,
      ...(Object.keys(selfRated).length ? { selfRated } : {}),
    } as unknown as ActiveSession;
  }
  return out;
}

export function withImageFeedback(progress: Progress, id: string, rating: ImageFeedback): Progress {
  if (!id || !["clear", "unclear", "misleading"].includes(rating)) return progress;
  return { ...progress, imageFeedback: { ...progress.imageFeedback, [id]: rating } };
}

export function sanitizeSettings(v: unknown): Settings {
  const s = { ...defaultSettings };
  if (!isObj(v)) return s;
  if (v.accent === "uk" || v.accent === "us") s.accent = v.accent;
  if (num(v.speechRate, 0.5, 1.5)) s.speechRate = Math.round((v.speechRate as number) * 100) / 100;
  if (typeof v.autoplay === "boolean") s.autoplay = v.autoplay;
  if (num(v.dailyNew, 0, 200)) s.dailyNew = Math.round(v.dailyNew as number);
  if (v.dailyReviewCap === 0 || num(v.dailyReviewCap, 20, 300)) s.dailyReviewCap = Math.round(v.dailyReviewCap as number);
  if (typeof v.backlogProtection === "boolean") s.backlogProtection = v.backlogProtection;
  if (num(v.retention, 0.7, 0.97)) s.retention = v.retention as number;
  const fsrsW = sanitizeFsrsWeights(v.fsrsWeights);
  if (fsrsW) s.fsrsWeights = fsrsW;
  if (num(v.fsrsCalibratedAt, 1)) s.fsrsCalibratedAt = v.fsrsCalibratedAt as number;
  if (typeof v.reminderEnabled === "boolean") s.reminderEnabled = v.reminderEnabled;
  if (typeof v.reminderTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.reminderTime)) s.reminderTime = v.reminderTime;
  if (v.theme === "system" || v.theme === "light" || v.theme === "dark") s.theme = v.theme;
  if (typeof v.sfx === "boolean") s.sfx = v.sfx;
  if (typeof v.spell === "boolean") s.spell = v.spell;
  if (typeof v.muteMode === "boolean") s.muteMode = v.muteMode;
  if (typeof v.examDate === "string" && (v.examDate === "" || /^\d{4}-\d{2}-\d{2}$/.test(v.examDate))) s.examDate = v.examDate;
  if (num(v.startLevel, 0, 5)) s.startLevel = Math.round(v.startLevel as number);
  if (typeof v.onboarded === "boolean") s.onboarded = v.onboarded;
  if (v.dataset === "open" || v.dataset === "private") s.dataset = v.dataset;
  if (["off", "stars", "rain", "sea", "forest", "fire", "voyage", "cafe"].includes(v.ambience as string)) s.ambience = v.ambience as Settings["ambience"];
  if (num(v.ambienceVolume, 0, 1)) s.ambienceVolume = v.ambienceVolume as number;
  if (typeof v.splash === "boolean") s.splash = v.splash;
  return s;
}

/* ---------- store ---------- */

interface State {
  progress: Progress;
  settings: Settings;
  saveError: boolean;
  settingsUpdatedAt: number;
}

let state: State = {
  progress: emptyProgress("word-atlas-open"),
  settings: sanitizeSettings(read(SETTINGS_KEY)),
  saveError: false,
  settingsUpdatedAt: read<number>(SETTINGS_UPDATED_KEY) ?? 0,
};
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;
/** Only write when this tab changed something, so idle tabs never clobber newer data. */
let dirty = false;
/** Progress is written only after it has been read from storage for this dataset. */
let loadedId: string | null = null;

function emit() {
  listeners.forEach((l) => l());
}

function scheduleSave() {
  dirty = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 250);
}

export function flush() {
  clearTimeout(saveTimer);
  if (!dirty) return;
  dirty = false;
  const progressOk = loadedId !== state.progress.datasetId || write(progressKey(state.progress.datasetId), state.progress);
  const ok = progressOk && write(SETTINGS_KEY, state.settings) && write(SETTINGS_UPDATED_KEY, state.settingsUpdatedAt);
  if (ok === state.saveError) {
    state = { ...state, saveError: !ok };
    emit();
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
  // Another tab saved: adopt its data instead of keeping a stale copy.
  window.addEventListener("storage", (e) => {
    if (!e.newValue) return;
    try {
      if (e.key === SETTINGS_KEY) state = { ...state, settings: sanitizeSettings(JSON.parse(e.newValue)) };
      else if (e.key === progressKey(state.progress.datasetId))
        state = { ...state, progress: sanitizeProgress(JSON.parse(e.newValue), state.progress.datasetId) };
      else return;
      emit();
    } catch {
      /* ignore malformed writes */
    }
  });
}

export const store = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  useDataset(datasetId: string, uid?: string | null) {
    flush();
    const nextScope = uid && uid.trim() ? uid.trim() : GUEST_SCOPE;
    activeScope = nextScope;
    const key = progressStorageKey(datasetId, nextScope === GUEST_SCOPE ? null : nextScope);
    let raw = read<unknown>(key);
    if (nextScope !== GUEST_SCOPE) {
      const lastUid = read<string>(LAST_UID_KEY);
      if (!raw && (!lastUid || lastUid === nextScope)) {
        const guestKey = progressStorageKey(datasetId, null);
        const legacy = read<unknown>(guestKey);
        if (legacy) {
          raw = legacy;
          write(key, legacy);
          try {
            localStorage.removeItem(guestKey);
          } catch {
            // Ignore storage removal errors in restricted modes.
          }
        }
      }
      write(LAST_UID_KEY, nextScope);
    }
    state = { ...state, progress: sanitizeProgress(raw, datasetId) };
    loadedId = datasetId;
    emit();
  },
  clearActiveMemory(datasetId = state.progress.datasetId) {
    clearTimeout(saveTimer);
    dirty = false;
    activeScope = GUEST_SCOPE;
    loadedId = null;
    state = { ...state, progress: emptyProgress(datasetId), saveError: false };
    emit();
  },
  getActiveScope: () => activeScope,
  restore(progress: unknown, settings: unknown, settingsUpdatedAt = Date.now()) {
    const datasetId = state.progress.datasetId;
    state = {
      ...state,
      progress: sanitizeProgress(progress, datasetId),
      settings: sanitizeSettings(settings),
      settingsUpdatedAt,
      saveError: false,
    };
    loadedId = datasetId;
    markDirty();
    flush();
    emit();
  },
  progress(fn: (p: Progress) => Progress) {
    const previous = state.progress;
    const next = fn(previous);
    const now = Date.now();
    const wordUpdatedAt = { ...next.wordUpdatedAt };
    const cardUpdatedAt = { ...(next.cardUpdatedAt ?? {}) };
    const bookmarkUpdatedAt = { ...(next.bookmarkUpdatedAt ?? {}) };
    const feedbackUpdatedAt = { ...(next.feedbackUpdatedAt ?? {}) };
    const mistakeUpdatedAt = { ...(next.mistakeUpdatedAt ?? {}) };
    const customWordUpdatedAt = { ...(next.customWordUpdatedAt ?? {}) };

    if (next.customWords !== previous.customWords) {
      const prevMap = new Map((previous.customWords ?? []).map((w) => [w.id, w]));
      const nextMap = new Map((next.customWords ?? []).map((w) => [w.id, w]));
      for (const [id, item] of nextMap) {
        if (prevMap.get(id) !== item) customWordUpdatedAt[id] = now;
      }
      for (const id of prevMap.keys()) {
        if (!nextMap.has(id)) customWordUpdatedAt[id] = now;
      }
    }

    if (next.cards !== previous.cards) {
      for (const id of Object.keys(next.cards)) {
        if (previous.cards[id] !== next.cards[id]) {
          cardUpdatedAt[id] = now;
          wordUpdatedAt[id] = now;
        }
      }
      for (const id of Object.keys(previous.cards)) {
        if (!(id in next.cards)) {
          cardUpdatedAt[id] = now;
          wordUpdatedAt[id] = now;
        }
      }
    }

    if (next.bookmarks !== previous.bookmarks) {
      const prevBm = new Set(previous.bookmarks);
      const nextBm = new Set(next.bookmarks);
      for (const id of nextBm) {
        if (!prevBm.has(id)) {
          bookmarkUpdatedAt[id] = now;
          wordUpdatedAt[id] = now;
        }
      }
      for (const id of prevBm) {
        if (!nextBm.has(id)) {
          bookmarkUpdatedAt[id] = now;
          wordUpdatedAt[id] = now;
        }
      }
    }

    if (next.imageFeedback !== previous.imageFeedback) {
      for (const id of Object.keys(next.imageFeedback)) {
        if (previous.imageFeedback[id] !== next.imageFeedback[id]) {
          feedbackUpdatedAt[id] = now;
          wordUpdatedAt[id] = now;
        }
      }
      for (const id of Object.keys(previous.imageFeedback)) {
        if (!(id in next.imageFeedback)) {
          feedbackUpdatedAt[id] = now;
          wordUpdatedAt[id] = now;
        }
      }
    }

    if (next.mistakes !== previous.mistakes) {
      const prevMistakes = new Set(previous.mistakes);
      if (next.mistakes[0] && next.mistakes[0] !== previous.mistakes[0]) {
        mistakeUpdatedAt[next.mistakes[0]] = now;
      }
      for (const id of next.mistakes) {
        if (!prevMistakes.has(id)) mistakeUpdatedAt[id] = now;
      }
    }

    state = {
      ...state,
      progress: {
        ...next,
        updatedAt: now,
        wordUpdatedAt,
        cardUpdatedAt,
        bookmarkUpdatedAt,
        feedbackUpdatedAt,
        mistakeUpdatedAt,
        customWordUpdatedAt,
      },
    };
    emit();
    scheduleSave();
  },
  settings(patch: Partial<Settings>) {
    state = { ...state, settings: { ...state.settings, ...patch }, settingsUpdatedAt: Date.now() };
    emit();
    scheduleSave();
  },
};

export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(store.subscribe, () => select(state), () => select(state));
}

export function bumpDay(p: Progress, patch: Partial<DayStat>): Progress {
  const k = dayKey();
  const d = p.days[k] ?? { n: 0, r: 0, c: 0, t: 0 };
  return {
    ...p,
    days: {
      ...p.days,
      [k]: { n: d.n + (patch.n ?? 0), r: d.r + (patch.r ?? 0), c: d.c + (patch.c ?? 0), t: d.t + (patch.t ?? 0) },
    },
  };
}

export function toggleBookmark(id: string) {
  store.progress((p) => ({
    ...p,
    bookmarks: p.bookmarks.includes(id) ? p.bookmarks.filter((x) => x !== id) : [id, ...p.bookmarks],
  }));
}

export function addBookmarksBatch(ids: readonly string[]) {
  if (!ids.length) return;
  store.progress((p) => {
    const existing = new Set(p.bookmarks);
    const fresh: string[] = [];
    for (const id of ids) {
      if (id && !existing.has(id)) {
        existing.add(id);
        fresh.push(id);
      }
    }
    if (!fresh.length) return p;
    return { ...p, bookmarks: [...fresh, ...p.bookmarks].slice(0, 20000) };
  });
}

export function upsertCustomWord(draft: CustomWordDraft, existingId?: string): CustomWord | null {
  const now = Date.now();
  const listNow = store.get().progress.customWords ?? [];
  const normWord = normalize(draft.word);
  const lowerWord = draft.word.trim().toLowerCase();
  const existing = existingId
    ? listNow.find((w) => w.id === existingId)
    : listNow.find((w) => w.word.toLowerCase() === lowerWord || (normWord && normalize(w.word) === normWord));
  const created = createCustomWord(draft, now, existing?.id);
  if (!created) return null;
  const record: CustomWord = existing ? { ...created, createdAt: existing.createdAt, updatedAt: now } : created;
  store.progress((p) => {
    const list = p.customWords ?? [];
    const nextList = existing
      ? list.map((w) => (w.id === existing.id ? record : w))
      : [record, ...list].slice(0, 2000);
    return { ...p, customWords: nextList };
  });
  return record;
}

export function pruneSessionMissingWords(
  session: ActiveSession | null,
  hasWord: (id: string) => boolean,
): ActiveSession | null {
  if (!session) return null;
  const nextSteps: Step[] = [];
  let removedBeforeIndex = 0;
  let currentStepRemoved = false;
  let currentPendingInvalid = false;

  session.steps.forEach((step, idx) => {
    if (!step || typeof step.id !== "string" || !hasWord(step.id)) {
      if (idx < session.index) removedBeforeIndex++;
      if (idx === session.index) currentStepRemoved = true;
      return;
    }
    const isChoice = step.kind === "meaning" || step.kind === "picture" || step.kind === "listen";
    if (isChoice || ("options" in step && Array.isArray(step.options))) {
      const rawOptions = "options" in step && Array.isArray(step.options) ? step.options : null;
      const filteredOptions = rawOptions ? rawOptions.filter(hasWord) : [];
      if (!rawOptions || filteredOptions.length < 2 || !filteredOptions.includes(step.id)) {
        if (idx < session.index) removedBeforeIndex++;
        if (idx === session.index) currentStepRemoved = true;
        return;
      }
      if (
        idx === session.index &&
        session.pending &&
        step.kind !== "spell" &&
        step.kind !== "recall" &&
        !hasWord(session.pending.value)
      ) {
        currentPendingInvalid = true;
      }
      nextSteps.push(
        filteredOptions.length === rawOptions.length ? step : { ...step, options: filteredOptions },
      );
      return;
    }
    nextSteps.push(step);
  });

  if (nextSteps.length === 0) return null;

  const nextIndex = Math.max(0, Math.min(nextSteps.length, session.index - removedBeforeIndex));
  const nextNewIds = session.newIds.filter(hasWord);
  const nextReviewIds = session.reviewIds.filter(hasWord);
  const nextGraded: Record<string, Grade> = {};
  for (const [k, v] of Object.entries(session.graded)) {
    if (hasWord(k)) nextGraded[k] = v;
  }
  let nextSelfRated: Record<string, IntroRating> | undefined;
  if (session.selfRated) {
    const filtered: Record<string, IntroRating> = {};
    for (const [k, v] of Object.entries(session.selfRated)) {
      if (hasWord(k)) filtered[k] = v;
    }
    if (Object.keys(filtered).length) nextSelfRated = filtered;
  }
  const atEnd = nextIndex >= nextSteps.length;
  const nextPending = currentStepRemoved || currentPendingInvalid || atEnd ? undefined : session.pending;
  const nextFinished = session.finished ?? (atEnd ? Date.now() : undefined);

  const unchanged =
    nextSteps.length === session.steps.length &&
    nextSteps.every((s, i) => s === session.steps[i]) &&
    nextIndex === session.index &&
    nextNewIds.length === session.newIds.length &&
    nextReviewIds.length === session.reviewIds.length &&
    Object.keys(nextGraded).length === Object.keys(session.graded).length &&
    nextPending === session.pending &&
    nextFinished === session.finished &&
    (nextSelfRated ? Object.keys(nextSelfRated).length : 0) ===
      (session.selfRated ? Object.keys(session.selfRated).length : 0);
  if (unchanged) return session;

  const next: ActiveSession = {
    ...session,
    steps: nextSteps,
    index: nextIndex,
    graded: nextGraded,
    newIds: nextNewIds,
    reviewIds: nextReviewIds,
    pending: nextPending,
    finished: nextFinished,
  };
  if (nextSelfRated) next.selfRated = nextSelfRated;
  else delete next.selfRated;
  return next;
}

export function addCustomWordsBatch(drafts: readonly CustomWordDraft[]): CustomWord[] {
  const now = Date.now();
  const added: CustomWord[] = [];
  store.progress((p) => {
    const existing = p.customWords ?? [];
    const existingByWord = new Set<string>();
    for (const w of existing) {
      existingByWord.add(w.word.toLowerCase());
      const norm = normalize(w.word);
      if (norm) existingByWord.add(norm);
    }
    const fresh: CustomWord[] = [];
    drafts.forEach((d, idx) => {
      const cw = createCustomWord(d, now + idx);
      if (!cw) return;
      const lower = cw.word.toLowerCase();
      const norm = normalize(cw.word);
      if (existingByWord.has(lower) || (norm && existingByWord.has(norm))) return;
      existingByWord.add(lower);
      if (norm) existingByWord.add(norm);
      fresh.push(cw);
      added.push(cw);
    });
    if (!fresh.length) return p;
    return { ...p, customWords: [...fresh, ...existing].slice(0, 2000) };
  });
  return added;
}

export function removeCustomWord(id: string) {
  store.progress((p) => {
    const nextCustom = (p.customWords ?? []).filter((w) => w.id !== id);
    const nextCards = { ...p.cards };
    delete nextCards[id];
    const nextFeedback = { ...p.imageFeedback };
    delete nextFeedback[id];
    const nextSession = pruneSessionMissingWords(p.session, (wid) => wid !== id);
    return {
      ...p,
      customWords: nextCustom,
      cards: nextCards,
      imageFeedback: nextFeedback,
      bookmarks: p.bookmarks.filter((x) => x !== id),
      mistakes: p.mistakes.filter((x) => x !== id),
      session: nextSession,
    };
  });
}

/* ---------- backup ---------- */

export function exportBackup() {
  flush();
  const { progress, settings } = state;
  return JSON.stringify({ app: "word-atlas", version: 2, exported: new Date().toISOString(), progress: { ...progress, session: null }, settings }, null, 1);
}

function markDirty() {
  dirty = true;
}

export function importBackup(text: string): { ok: true; cards: number } | { ok: false; error: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "文件不是有效的 JSON。" };
  }
  if (!isObj(data) || data.app !== "word-atlas" || data.version !== 2 || !isObj(data.progress))
    return { ok: false, error: "这不是词光的学习备份。" };
  const id = state.progress.datasetId;
  if (data.progress.datasetId !== id) return { ok: false, error: "备份来自另一个词库，请先切换到对应词库。" };
  const progress = sanitizeProgress({ ...data.progress, session: null }, id);
  const epoch = Math.max(Date.now(), (state.progress.resetEpoch ?? 0) + 1);
  const nextProgress: Progress = { ...progress, updatedAt: epoch, resetEpoch: epoch };
  const nextSettings: Settings = { ...sanitizeSettings(data.settings), onboarded: true };

  // Persist first so quota/storage failures roll back cleanly without mutating live memory.
  const key = progressKey(id);
  const prevRawProgress = (() => {
    try { return localStorage.getItem(key); } catch { return null; }
  })();
  const progressOk = write(key, nextProgress);
  const settingsOk = progressOk && write(SETTINGS_KEY, nextSettings) && write(SETTINGS_UPDATED_KEY, epoch);
  if (!settingsOk) {
    if (progressOk && prevRawProgress !== null) {
      try { localStorage.setItem(key, prevRawProgress); } catch { /* ignore */ }
    }
    state = { ...state, saveError: true };
    emit();
    return { ok: false, error: "浏览器存储空间不足或拒绝写入，备份未生效，原有记录保持不变。" };
  }

  clearTimeout(saveTimer);
  dirty = false;
  loadedId = id;
  state = { ...state, progress: nextProgress, settings: nextSettings, settingsUpdatedAt: epoch, saveError: false };
  emit();
  return { ok: true, cards: Object.keys(progress.cards).length };
}

export function resetProgress() {
  const epoch = Math.max(Date.now(), (state.progress.resetEpoch ?? 0) + 1);
  state = { ...state, progress: { ...emptyProgress(state.progress.datasetId), updatedAt: epoch, resetEpoch: epoch } };
  emit();
  markDirty();
  flush();
}
