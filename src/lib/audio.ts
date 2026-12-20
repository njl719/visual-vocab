import { IS_PUBLIC_FULL_SITE } from "../config";
import { parsePackedMediaUrl, peekPackedMediaUrl, resolvePackedMediaUrl } from "./media";

export type Accent = "uk" | "us";
export type PlaybackSource = "recorded" | "device" | "stopped" | "unsupported";
export type PlaybackKind = "word" | "example" | "other";

export const SLOW_RATE = 0.72;
export const NORMAL_RATE = 1;
export const MIN_RATE = 0.5;
export const MAX_RATE = 1.5;

const DEFAULT_LOAD_TIMEOUT_MS = 6000;
const DEFAULT_CDN_MIRROR_TIMEOUT_MS = 2800;
const DEFAULT_UNVERIFIED_CDN_TIMEOUT_MS = 1600;
const PRELOAD_HEDGE_DELAY_MS = 850;
const PRELOAD_PROBE_TIMEOUT_MS = 2800;
const AUDIO_CONTEXT_RESUME_TIMEOUT_MS = 500;
const HOST_FAILURE_COOLDOWN_MS = 5 * 60_000;
const HOST_SUCCESS_TTL_MS = 24 * 60 * 60_000;
const HOST_HEALTH_STORAGE_KEY = "word-atlas:audio-host-health:v1";
const CLOUD_SPEECH_COOLDOWN_MS = 5 * 60_000;
const DEFAULT_START_TIMEOUT_MS = 3500;
const DEFAULT_CANCEL_DELAY_MS = 35;
const DEFAULT_SEQUENCE_GAP_MS = 320;
const MAX_AUDIO_CACHE = 48;

const ATLAS_CDN_AUDIO_RE =
  /^https?:\/\/cdn\.jsdelivr\.net\/gh\/designfuchen\/word-atlas@[^/]+\/public\/(atlas\/audio\/(?:uk|us|ex|ex2)\/[^?#]+)$/i;

const JSDELIVR_AUDIO_HOSTS = [
  "cdn.jsdelivr.net",
  "gcore.jsdelivr.net",
  "fastly.jsdelivr.net",
] as const;

const JSDELIVR_AUDIO_HOST_RE =
  /^https?:\/\/(cdn|gcore|fastly)\.jsdelivr\.net\/(gh\/designfuchen\/word-atlas@[^/]+\/public\/(atlas\/audio\/(?:uk|us|ex|ex2)\/[^?#]+))$/i;

const RETRYABLE_SPEECH_ERRORS = new Set([
  "network",
  "synthesis-failed",
  "synthesis-unavailable",
  "voice-unavailable",
  "audio-busy",
  "language-unavailable",
]);

export interface AudioPreferences {
  accent: Accent;
  rate: number;
  slowRate: number;
  autoplay: boolean;
  /** Optional custom dictionary/TTS URL builder tried after recorded URLs and before Web Speech. */
  fallbackTtsUrl?: ((text: string, accent: Accent) => string | null) | null;
}

export interface PlayOptions {
  /** Primary recorded audio URL (MP3, blob:, or local dev route). */
  url?: string | null;
  /** Ordered fallback URLs tried before falling back to Web Speech API. */
  fallbackUrls?: (string | null | undefined)[];
  /** Spoken text used for Web Speech fallback, timeouts, and playback state. */
  text: string;
  /** Target English accent ("uk" -> en-GB, "us" -> en-US). Defaults to preferences.accent. */
  accent?: Accent;
  /** Playback rate multiplier clamped to [0.5, 1.5]. Defaults to preferences.rate (or slowRate when slow=true). */
  rate?: number;
  /** Play at slow speed (defaults to preferences.slowRate = 0.72). */
  slow?: boolean;
  /** Optional caller/component ID for active playback subscription (e.g., <Speak />). */
  id?: string;
  /** Semantic classification of the spoken content. */
  kind?: PlaybackKind;
  /** Per-URL load/start timeout before failing over to the next candidate (ms). */
  loadTimeoutMs?: number;
  /** Maximum total playback duration guard so promises never hang forever (ms). */
  maxDurationMs?: number;
  /** Watchdog for Web Speech engines that silently drop speak() without firing events (ms). */
  startTimeoutMs?: number;
  /** Settle delay after speechSynthesis.cancel() before speak() to avoid Chrome/Edge race (ms). */
  cancelDelayMs?: number;
  /** Marks automatic playback (e.g., on card entry) for diagnostics. */
  isAutoplay?: boolean;
}

export interface PlayResult {
  source: PlaybackSource;
  /** URL that played when source === "recorded". */
  url?: string;
  /** Selected English voice name when source === "device". */
  voiceName?: string;
  /** True when the browser blocked playback due to autoplay policy (NotAllowedError / not-allowed). */
  autoplayBlocked?: boolean;
}

export interface PlaybackState {
  playing: boolean;
  token: number;
  id: string | null;
  text: string | null;
  accent: Accent | null;
  rate: number;
  slow: boolean;
  source: "recorded" | "device" | null;
  autoplayBlocked: boolean;
  /** Zero-based index of the active item when playing a sequence via playSequence(). */
  stepIndex?: number;
  /** Total item count when playing a sequence via playSequence(). */
  stepCount?: number;
}

export interface PlaySequenceItem {
  /** Primary recorded audio URL (MP3, blob:, or local dev route). */
  url?: string | null;
  /** Ordered fallback URLs tried before falling back to Web Speech API. */
  fallbackUrls?: (string | null | undefined)[];
  /** Spoken text used for Web Speech fallback, timeouts, and playback state. */
  text: string;
  /** Per-item accent override; defaults to sequence options.accent or preferences.accent. */
  accent?: Accent;
  /** Per-item playback rate override; defaults to sequence rate. */
  rate?: number;
  /** Per-item slow override; defaults to sequence slow flag. */
  slow?: boolean;
  /** Semantic classification of the spoken content. */
  kind?: PlaybackKind;
}

export interface PlaySequenceOptions {
  /** Silent pause between consecutive items in milliseconds (default: 320). */
  gapMs?: number;
  /** Shared caller/component ID so a single "连读" control stays active across the full sequence. */
  id?: string;
  /** Default accent for items without an explicit accent. */
  accent?: Accent;
  /** Default playback rate multiplier for items without an explicit rate. */
  rate?: number;
  /** Play the sequence in slow mode (defaults to preferences.slowRate = 0.72). */
  slow?: boolean;
  /** Per-URL load/start timeout before failing over to the next candidate (ms). */
  loadTimeoutMs?: number;
  /** Maximum playback duration guard per item (ms). */
  maxDurationMs?: number;
  /** Watchdog for Web Speech engines that silently drop speak() (ms). */
  startTimeoutMs?: number;
  /** Settle delay after speechSynthesis.cancel() before speak() (ms). */
  cancelDelayMs?: number;
  /** Optional callback fired immediately before each item starts. */
  onStep?: (index: number, item: PlaySequenceItem) => void;
}

export interface PlaySequenceResult {
  source: PlaybackSource;
  completed: boolean;
  playedCount: number;
  results: PlayResult[];
  autoplayBlocked?: boolean;
}

export type VoiceLike = Pick<SpeechSynthesisVoice, "name" | "lang"> & {
  localService?: boolean;
  default?: boolean;
};

type AudioElementLike = HTMLAudioElement & {
  preservesPitch?: boolean;
  mozPreservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
};

interface AudioGlobal {
  Audio?: new (src?: string) => AudioElementLike;
  AudioContext?: new () => AudioContext;
  webkitAudioContext?: new () => AudioContext;
  speechSynthesis?: SpeechSynthesis;
  SpeechSynthesisUtterance?: new (text?: string) => SpeechSynthesisUtterance;
  navigator?: Navigator;
  location?: Location;
  document?: Document;
}

type DuckHandler = (on: boolean) => void;
type PlaybackListener = (state: PlaybackState) => void;
type PrefsListener = (prefs: Readonly<AudioPreferences>) => void;

const defaultPreferences: AudioPreferences = {
  accent: "uk",
  rate: NORMAL_RATE,
  slowRate: SLOW_RATE,
  autoplay: true,
  fallbackTtsUrl: null,
};

let preferences: AudioPreferences = { ...defaultPreferences };
let duckHandler: DuckHandler | null = null;
let isDucked = false;

let token = 0;
let currentAudio: AudioElementLike | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeStop: (() => void) | null = null;
let pendingVoicesPromise: Promise<SpeechSynthesisVoice[]> | null = null;
let fallbackAudioCtx: AudioContext | null = null;
let gestureUnlocked = false;
const gestureUnlockTargets = new WeakSet<Document>();
let hostHealthHydrated = false;
let cloudSpeechUnhealthyUntil = 0;

interface HostHealth {
  lastSuccessAt: number;
  failedUntil: number;
}

interface PreloadHandle {
  cancel: () => void;
  onPlaybackEnd: () => void;
}

const audioCache = new Map<string, AudioElementLike>();
const hostHealth = new Map<string, HostHealth>();
const activeUnverifiedHostProbes = new Map<string, AudioElementLike>();
const activePreloadCleanups = new Set<() => void>();
const preloadHandles = new WeakMap<AudioElementLike, PreloadHandle>();
const playbackListeners = new Set<PlaybackListener>();
const prefsListeners = new Set<PrefsListener>();

let playbackState: PlaybackState = {
  playing: false,
  token: 0,
  id: null,
  text: null,
  accent: null,
  rate: NORMAL_RATE,
  slow: false,
  source: null,
  autoplayBlocked: false,
};

function getGlobal(): AudioGlobal {
  return globalThis as unknown as AudioGlobal;
}

function getBaseUrl(): string {
  const env = (import.meta as { env?: { BASE_URL?: string } }).env;
  const raw = env?.BASE_URL || "/";
  return raw.endsWith("/") ? raw : `${raw}/`;
}

function isLocalEnvironment(): boolean {
  const env = (import.meta as { env?: { DEV?: boolean } }).env;
  if (env?.DEV) return true;
  // Public full-site bundles (GitHub Pages & Android APK localhost WebView) exclude public/atlas/.
  if (IS_PUBLIC_FULL_SITE) return false;
  const host = getGlobal().location?.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

function isOffline(): boolean {
  const nav = getGlobal().navigator;
  return typeof nav?.onLine === "boolean" && !nav.onLine;
}

function emitPlayback(next: PlaybackState): void {
  playbackState = next;
  for (const listener of playbackListeners) {
    try {
      listener(playbackState);
    } catch {
      // Never let a UI subscriber break audio teardown.
    }
  }
}

function emitPreferences(): void {
  const snapshot: Readonly<AudioPreferences> = { ...preferences };
  for (const listener of prefsListeners) {
    try {
      listener(snapshot);
    } catch {
      // Keep preference notifications isolated.
    }
  }
}

function setDuck(on: boolean): void {
  if (isDucked === on) return;
  isDucked = on;
  try {
    duckHandler?.(on);
  } catch {
    // Ducking is optional ambience polish.
  }
}

/** Register the ambience ducking callback (called by sound.ts on module init). */
export function registerDuckHandler(handler: DuckHandler | null): void {
  duckHandler = handler;
}

export function clampRate(rate: number | undefined, fallback = NORMAL_RATE): number {
  if (typeof rate !== "number" || !Number.isFinite(rate)) return fallback;
  return Math.max(MIN_RATE, Math.min(MAX_RATE, Number(rate.toFixed(2))));
}

export function computeSpeechRate(rate: number): number {
  const clamped = clampRate(rate, NORMAL_RATE);
  return Math.max(MIN_RATE, Math.min(MAX_RATE, Number((clamped * 0.96).toFixed(2))));
}

export function estimateMaxSpeechMs(text: string, rate: number): number {
  const clamped = clampRate(rate, NORMAL_RATE);
  const chars = Math.max(1, text.trim().length);
  return Math.max(12000, Math.ceil((chars * 145) / clamped) + 5000);
}

/* ---------- preferences & playback state subscriptions ---------- */

export function getAudioPreferences(): Readonly<AudioPreferences> {
  return { ...preferences };
}

export function setAudioPreferences(patch: Partial<AudioPreferences>): AudioPreferences {
  const next: AudioPreferences = { ...preferences };
  if (patch.accent === "uk" || patch.accent === "us") next.accent = patch.accent;
  if (patch.rate !== undefined) next.rate = clampRate(patch.rate, next.rate);
  if (patch.slowRate !== undefined) next.slowRate = clampRate(patch.slowRate, next.slowRate);
  if (typeof patch.autoplay === "boolean") next.autoplay = patch.autoplay;
  if ("fallbackTtsUrl" in patch) next.fallbackTtsUrl = patch.fallbackTtsUrl ?? null;
  preferences = next;
  emitPreferences();
  return { ...preferences };
}

export function resetAudioPreferences(): AudioPreferences {
  preferences = { ...defaultPreferences };
  emitPreferences();
  return { ...preferences };
}

export function subscribeAudioPreferences(listener: PrefsListener): () => void {
  prefsListeners.add(listener);
  return () => {
    prefsListeners.delete(listener);
  };
}

export function getPlaybackState(): PlaybackState {
  return playbackState;
}

export function subscribePlayback(listener: PlaybackListener): () => void {
  playbackListeners.add(listener);
  return () => {
    playbackListeners.delete(listener);
  };
}

export function isPlayingId(id: string | null | undefined): boolean {
  return Boolean(id) && playbackState.playing && playbackState.id === id;
}

/* ---------- adaptive CDN host health & gesture unlock ---------- */

function extractJsDelivrAudioHost(url: string): string | null {
  const match = url.match(JSDELIVR_AUDIO_HOST_RE);
  return match ? `${match[1].toLowerCase()}.jsdelivr.net` : null;
}

function hydrateHostHealthOnce(now = Date.now()): void {
  if (hostHealthHydrated) return;
  hostHealthHydrated = true;
  if (typeof localStorage === "undefined") return;
  try {
    const raw = localStorage.getItem(HOST_HEALTH_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, Partial<HostHealth>>;
    if (!parsed || typeof parsed !== "object") return;
    for (const host of JSDELIVR_AUDIO_HOSTS) {
      const entry = parsed[host];
      if (!entry || typeof entry !== "object") continue;
      const lastSuccessAt =
        typeof entry.lastSuccessAt === "number" && Number.isFinite(entry.lastSuccessAt) && now - entry.lastSuccessAt < HOST_SUCCESS_TTL_MS
          ? entry.lastSuccessAt
          : 0;
      const failedUntil =
        typeof entry.failedUntil === "number" && Number.isFinite(entry.failedUntil) && entry.failedUntil > now
          ? entry.failedUntil
          : 0;
      if (lastSuccessAt > 0 || failedUntil > 0) {
        hostHealth.set(host, { lastSuccessAt, failedUntil });
      }
    }
  } catch {
    // Ignore storage read errors in restricted environments.
  }
}

function persistHostHealth(): void {
  if (typeof localStorage === "undefined") return;
  try {
    const payload: Record<string, HostHealth> = {};
    for (const [host, health] of hostHealth.entries()) {
      payload[host] = health;
    }
    localStorage.setItem(HOST_HEALTH_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage write errors in private mode or Node tests.
  }
}

function isHostVerifiedHealthy(host: string, now = Date.now()): boolean {
  const h = hostHealth.get(host);
  return Boolean(
    h && h.lastSuccessAt > 0 && now - h.lastSuccessAt < HOST_SUCCESS_TTL_MS && h.failedUntil <= now,
  );
}

/** Reset adaptive CDN host ranking and cloud Web Speech cooldown (primarily for tests). */
export function resetAudioHostHealth(opts?: { keepStorage?: boolean }): void {
  hostHealth.clear();
  hostHealthHydrated = false;
  for (const cancel of [...activePreloadCleanups]) {
    cancel();
  }
  activePreloadCleanups.clear();
  activeUnverifiedHostProbes.clear();
  cloudSpeechUnhealthyUntil = 0;
  fallbackAudioCtx = null;
  gestureUnlocked = false;
  if (!opts?.keepStorage && typeof localStorage !== "undefined") {
    try {
      localStorage.removeItem(HOST_HEALTH_STORAGE_KEY);
    } catch {
      // Ignore storage removal errors.
    }
  }
}

/** Promote a jsDelivr audio CDN host after confirmed playback or successful preload. */
export function recordAudioHostSuccess(url: string, now = Date.now()): void {
  const host = extractJsDelivrAudioHost(url);
  if (!host) return;
  hydrateHostHealthOnce(now);
  hostHealth.set(host, { lastSuccessAt: now, failedUntil: 0 });
  activeUnverifiedHostProbes.delete(host);
  persistHostHealth();
}

/** Demote a jsDelivr audio CDN host after timeout or network error so subsequent words skip it. */
export function recordAudioHostFailure(url: string, now = Date.now()): void {
  const host = extractJsDelivrAudioHost(url);
  if (!host) return;
  hydrateHostHealthOnce(now);
  const prev = hostHealth.get(host);
  hostHealth.set(host, {
    lastSuccessAt: prev?.lastSuccessAt ?? 0,
    failedUntil: now + HOST_FAILURE_COOLDOWN_MS,
  });
  persistHostHealth();
}

/** Return jsDelivr audio mirrors ordered by live session health (healthy > untested > cooling down). */
export function getOrderedJsDelivrAudioHosts(now = Date.now()): string[] {
  hydrateHostHealthOnce(now);
  const ranked = JSDELIVR_AUDIO_HOSTS.map((host, index) => {
    const h = hostHealth.get(host);
    const cooling = Boolean(h && h.failedUntil > now);
    const freshSuccess = Boolean(h && h.lastSuccessAt > 0 && now - h.lastSuccessAt < HOST_SUCCESS_TTL_MS);
    const tier = cooling ? 2 : freshSuccess ? 0 : 1;
    return { host, index, tier, lastSuccessAt: freshSuccess ? (h?.lastSuccessAt ?? 0) : 0 };
  });
  ranked.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.tier === 0 && a.lastSuccessAt !== b.lastSuccessAt) return b.lastSuccessAt - a.lastSuccessAt;
    return a.index - b.index;
  });
  return ranked.map((entry) => entry.host);
}

/**
 * Expand canonical candidate audio URLs across healthy jsDelivr CDN mirrors and omit
 * non-existent same-origin `/atlas/audio/` mirrors on deployed public-full-site builds.
 */
export function resolvePlaybackCandidates(
  rawCandidates: readonly string[],
  opts?: {
    isPublicFullSite?: boolean;
    preferLocalMirror?: boolean;
    baseUrl?: string;
    now?: number;
  },
): string[] {
  const isPublicFull = opts?.isPublicFullSite ?? IS_PUBLIC_FULL_SITE;
  const preferLocal = opts?.preferLocalMirror ?? isLocalEnvironment();
  const baseUrl = opts?.baseUrl ?? getBaseUrl();
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const localAtlasPrefix = `${normalizedBase}atlas/audio/`;
  const orderedHosts = getOrderedJsDelivrAudioHosts(opts?.now);
  const hasJsDelivr = rawCandidates.some((u) => JSDELIVR_AUDIO_HOST_RE.test(u));

  const out: string[] = [];
  const seen = new Set<string>();
  const add = (candidate: string) => {
    if (!candidate || seen.has(candidate)) return;
    seen.add(candidate);
    out.push(candidate);
  };

  for (const candidate of rawCandidates) {
    // Public static site bundles exclude public/atlas/, so synthetic local mirrors always 404 there.
    if (isPublicFull && !preferLocal && hasJsDelivr && candidate.startsWith(localAtlasPrefix)) {
      continue;
    }
    const match = candidate.match(JSDELIVR_AUDIO_HOST_RE);
    if (match) {
      const rest = match[2];
      for (const host of orderedHosts) {
        add(`https://${host}/${rest}`);
      }
      // Fallback beyond jsDelivr mirrors when the 50 MB package cap returns HTTP 403 on uncached MP3s.
      const rawMatch = rest.match(/^gh\/designfuchen\/word-atlas@([^/]+)\/public\/(atlas\/audio\/.+)$/i);
      if (rawMatch) {
        add(`https://raw.githubusercontent.com/designfuchen/word-atlas/${rawMatch[1]}/public/${rawMatch[2]}`);
      }
    } else {
      add(candidate);
    }
  }
  return out;
}

/**
 * Unlock a shared Web Audio context during a user gesture so mobile Safari/WebView playback
 * never drops with NotAllowedError when advancing words asynchronously via React effects.
 */
export function unlockAudio(): void {
  gestureUnlocked = true;
  const g = getGlobal();
  const Ctor = g.AudioContext || g.webkitAudioContext;
  if (!Ctor) return;
  try {
    if (!fallbackAudioCtx || fallbackAudioCtx.state === "closed") {
      fallbackAudioCtx = new Ctor();
    }
    if (fallbackAudioCtx.state !== "running") {
      if (typeof fallbackAudioCtx.resume === "function") {
        void Promise.resolve(fallbackAudioCtx.resume()).catch(() => undefined);
      }
      // Play a 1-sample silent buffer inside the gesture to fully unlock iOS WebKit audio sessions.
      if (typeof fallbackAudioCtx.createBuffer === "function" && typeof fallbackAudioCtx.createBufferSource === "function") {
        try {
          const silent = fallbackAudioCtx.createBuffer(1, 1, 22050);
          const src = fallbackAudioCtx.createBufferSource();
          src.buffer = silent;
          src.connect(fallbackAudioCtx.destination);
          src.start(0);
        } catch {
          // Ignore silent-prime errors on synthetic or restricted contexts.
        }
      }
    }
  } catch {
    // AudioContext unlock is best-effort enhancement.
  }
}

/** Wire document-level capture listeners once so touch/click/key gestures unlock Web Audio on iOS Safari. */
export function wireGestureUnlockOnce(): void {
  const doc = getGlobal().document;
  if (!doc || typeof doc.addEventListener !== "function") return;
  if (gestureUnlockTargets.has(doc)) return;
  gestureUnlockTargets.add(doc);
  const onGesture = () => unlockAudio();
  const opts: AddEventListenerOptions = { capture: true, passive: true };
  doc.addEventListener("pointerdown", onGesture, opts);
  doc.addEventListener("touchend", onGesture, opts);
  doc.addEventListener("click", onGesture, opts);
  doc.addEventListener("keydown", onGesture, opts);
}

wireGestureUnlockOnce();

/* ---------- URL candidate resolution & preload cache ---------- */

/**
 * Build the ordered list of unique audio URLs to attempt before Web Speech API.
 * Automatically pairs jsDelivr Word Atlas URLs with the local `/atlas/audio/...` mirror
 * (local-first in DEV/localhost to avoid blocked CDN hangs; CDN-first in production).
 */
export function buildCandidateAudioUrls(
  url?: string | null,
  fallbackUrls?: readonly (string | null | undefined)[],
  text?: string,
  accent: Accent = preferences.accent,
  opts?: { preferLocalMirror?: boolean; baseUrl?: string },
): string[] {
  const baseUrl = opts?.baseUrl ?? getBaseUrl();
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const preferLocal = opts?.preferLocalMirror ?? isLocalEnvironment();

  const out: string[] = [];
  const seen = new Set<string>();
  const add = (candidate: string | null | undefined) => {
    const trimmed = typeof candidate === "string" ? candidate.trim() : "";
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    out.push(trimmed);
  };

  const addWithMirror = (candidate: string | null | undefined) => {
    const trimmed = typeof candidate === "string" ? candidate.trim() : "";
    if (!trimmed) return;
    const match = trimmed.match(ATLAS_CDN_AUDIO_RE);
    if (match) {
      const localMirror = `${normalizedBase}${match[1]}`;
      if (preferLocal) {
        add(localMirror);
        add(trimmed);
      } else {
        add(trimmed);
        add(localMirror);
      }
    } else {
      add(trimmed);
    }
  };

  addWithMirror(url);
  if (fallbackUrls) {
    for (const fallback of fallbackUrls) addWithMirror(fallback);
  }
  if (text?.trim() && preferences.fallbackTtsUrl) {
    try {
      add(preferences.fallbackTtsUrl(text.trim(), accent));
    } catch {
      // Ignore custom URL builder failures.
    }
  }
  return out;
}

function touchCache(url: string, el: AudioElementLike): void {
  audioCache.delete(url);
  audioCache.set(url, el);
  while (audioCache.size > MAX_AUDIO_CACHE) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey === undefined) break;
    const evicted = audioCache.get(oldestKey);
    audioCache.delete(oldestKey);
    if (evicted && evicted !== currentAudio) {
      preloadHandles.get(evicted)?.cancel();
      try {
        evicted.pause();
      } catch {
        // Ignore cleanup errors.
      }
    }
  }
}

function abortAudioElement(el: AudioElementLike): void {
  try {
    el.pause();
  } catch {
    // Ignore pause errors on stalled elements.
  }
  // Release hung TCP sockets & WebMediaPlayer slots on real DOM HTMLAudioElements.
  if (typeof (el as HTMLAudioElement).removeAttribute === "function") {
    try {
      (el as HTMLAudioElement).removeAttribute("src");
      el.load?.();
    } catch {
      // Ignore teardown errors.
    }
  }
}

function warmSingleAudioUrl(
  AudioCtor: new (src?: string) => AudioElementLike,
  primary: string,
  fallbackMirror?: string,
  opts?: { hedgeUnverified?: boolean; now?: number },
): boolean {
  const existing = audioCache.get(primary);
  if (existing && !existing.error && existing.networkState !== 3) {
    touchCache(primary, existing);
    return false;
  }
  const host = extractJsDelivrAudioHost(primary);
  const trackUnverifiedProbe = Boolean(host && !isHostVerifiedHealthy(host, opts?.now));
  if (trackUnverifiedProbe && host && activeUnverifiedHostProbes.has(host)) {
    return false;
  }

  let el: AudioElementLike | null = null;
  let cancelPreload = () => {};
  let warmed = true;
  try {
    el = new AudioCtor(primary);
    el.preload = "auto";
    touchCache(primary, el);
    const createdEl = el;
    let settled = false;
    let probeTimedOutWhileActive = false;
    let hedgeTimer: ReturnType<typeof setTimeout> | null = null;
    let probeTimer: ReturnType<typeof setTimeout> | null = null;
    const isJsDelivr = host !== null;

    const clearTimers = () => {
      if (hedgeTimer) {
        clearTimeout(hedgeTimer);
        hedgeTimer = null;
      }
      if (probeTimer) {
        clearTimeout(probeTimer);
        probeTimer = null;
      }
    };

    const releaseProbe = () => {
      if (host && activeUnverifiedHostProbes.get(host) === createdEl) {
        activeUnverifiedHostProbes.delete(host);
      }
    };

    let detachListeners = () => {};

    cancelPreload = () => {
      settled = true;
      detachListeners();
      clearTimers();
      releaseProbe();
      activePreloadCleanups.delete(cancelPreload);
      if (preloadHandles.get(createdEl)?.cancel === cancelPreload) {
        preloadHandles.delete(createdEl);
      }
    };

    if (typeof createdEl.addEventListener === "function") {
      if (trackUnverifiedProbe && host) {
        activeUnverifiedHostProbes.set(host, createdEl);
      }
      const onReady = () => {
        if (settled) return;
        cancelPreload();
        recordAudioHostSuccess(primary);
      };
      const onFail = () => {
        if (settled) return;
        cancelPreload();
        if (audioCache.get(primary) === createdEl) audioCache.delete(primary);
        // If playRecordedUrl currently owns this element, its own onError handler records
        // host failure and advances to the next mirror without double-probing.
        if (createdEl === currentAudio) {
          warmed = false;
          return;
        }
        recordAudioHostFailure(primary);
        const fallbackWarmed = Boolean(
          fallbackMirror && !audioCache.has(fallbackMirror) && warmSingleAudioUrl(AudioCtor, fallbackMirror),
        );
        warmed = fallbackWarmed;
      };
      detachListeners = () => {
        if (typeof createdEl.removeEventListener === "function") {
          createdEl.removeEventListener("loadeddata", onReady);
          createdEl.removeEventListener("canplay", onReady);
          createdEl.removeEventListener("error", onFail);
        }
      };

      activePreloadCleanups.add(cancelPreload);
      preloadHandles.set(createdEl, {
        cancel: cancelPreload,
        onPlaybackEnd: () => {
          if (settled || !probeTimedOutWhileActive) return;
          const hasNoData = typeof createdEl.readyState === "number" && createdEl.readyState === 0;
          if (hasNoData && !createdEl.error) {
            cancelPreload();
            if (audioCache.get(primary) === createdEl) audioCache.delete(primary);
            abortAudioElement(createdEl);
          } else {
            releaseProbe();
          }
        },
      });

      createdEl.addEventListener("loadeddata", onReady, { once: true });
      createdEl.addEventListener("canplay", onReady, { once: true });
      createdEl.addEventListener("error", onFail, { once: true });

      const hasNumericReadyState = typeof createdEl.readyState === "number";
      if (isJsDelivr && (hasNumericReadyState || trackUnverifiedProbe)) {
        // Happy-Eyeballs hedge: if an unverified CDN mirror hasn't delivered audio headers
        // quickly, probe the secondary mirror in parallel so the next word plays with 0ms wait.
        if (hasNumericReadyState && opts?.hedgeUnverified && fallbackMirror) {
          hedgeTimer = setTimeout(() => {
            hedgeTimer = null;
            if (!settled && createdEl.readyState === 0 && !createdEl.error && !audioCache.has(fallbackMirror)) {
              warmSingleAudioUrl(AudioCtor, fallbackMirror);
            }
          }, PRELOAD_HEDGE_DELAY_MS);
        }
        probeTimer = setTimeout(() => {
          probeTimer = null;
          clearTimers();
          if (settled) return;
          if (createdEl === currentAudio) {
            // Keep the unverified probe slot occupied while playRecordedUrl actively loads this
            // element; onPlaybackEnd() / cancel() releases it when playback settles or stops.
            probeTimedOutWhileActive = true;
            return;
          }
          releaseProbe();
          if (hasNumericReadyState && createdEl.readyState === 0 && !createdEl.error) {
            cancelPreload();
            if (audioCache.get(primary) === createdEl) audioCache.delete(primary);
            recordAudioHostFailure(primary);
            abortAudioElement(createdEl);
            if (fallbackMirror && !audioCache.has(fallbackMirror)) {
              warmSingleAudioUrl(AudioCtor, fallbackMirror);
            }
          }
        }, PRELOAD_PROBE_TIMEOUT_MS);
      }
    }
    createdEl.load?.();
    return warmed;
  } catch {
    cancelPreload();
    if (el && audioCache.get(primary) === el) {
      audioCache.delete(primary);
    }
    return false;
  }
}

/** Preload recorded audio URLs into a bounded LRU cache for instant playback. */
export function preloadAudio(urls: readonly (string | null | undefined)[], opts?: { max?: number }): number {
  const AudioCtor = getGlobal().Audio;
  if (!AudioCtor) return 0;
  const cap = Math.min(opts?.max ?? MAX_AUDIO_CACHE, MAX_AUDIO_CACHE);
  let loaded = 0;
  const now = Date.now();
  hydrateHostHealthOnce(now);
  for (const raw of urls) {
    if (loaded >= cap) break;
    if (raw && parsePackedMediaUrl(raw)) {
      if (!peekPackedMediaUrl(raw)) {
        void resolvePackedMediaUrl(raw);
      }
      continue;
    }
    const candidates = resolvePlaybackCandidates(buildCandidateAudioUrls(raw), { now });
    const primary = candidates[0];
    if (!primary) continue;
    // Avoid flooding an unverified jsDelivr mirror with parallel hung TCP sockets before it proves healthy.
    const host = extractJsDelivrAudioHost(primary);
    let hedgeUnverified = false;
    if (host && !isHostVerifiedHealthy(host, now)) {
      if (activeUnverifiedHostProbes.has(host)) continue;
      hedgeUnverified = true;
    }
    const secondary = candidates.find((c, idx) => idx > 0 && extractJsDelivrAudioHost(c) !== null);
    if (warmSingleAudioUrl(AudioCtor, primary, secondary, { hedgeUnverified, now })) {
      loaded++;
    }
  }
  return loaded;
}

export function clearAudioCache(): void {
  for (const el of audioCache.values()) {
    if (el !== currentAudio) {
      try {
        el.pause();
      } catch {
        // Ignore cleanup errors.
      }
    }
  }
  audioCache.clear();
  resetAudioHostHealth();
}

/* ---------- async voice loading & ranked English voice selection ---------- */

export function normalizeLang(lang: string | null | undefined): string {
  return String(lang ?? "")
    .trim()
    .replace(/_/g, "-")
    .toLowerCase();
}

export function isEnglishLang(lang: string | null | undefined): boolean {
  const n = normalizeLang(lang);
  return n === "en" || n.startsWith("en-");
}

const UK_PREFERRED_NAMES = /\b(sonia|libby|ryan|maisie|daniel|serena|martha|arthur|kate|oliver|george|hazel|susan)\b/i;
const US_PREFERRED_NAMES = /\b(aria|jenny|guy|ana|samantha|alex|ava|allison|nicky|aaron|zira|david|mark)\b/i;
const NOVELTY_VOICE_RE =
  /\b(espeak|compact|whisper|zarvox|trinoids|bells|boing|bubbles|cellos|bad news|good news|albert|bahh|fred|junior|kathy|princess|ralph|hysterical|organ|superstar|wobble|jester|eloquence)\b/i;

/**
 * Score a candidate voice for English pronunciation.
 * Returns -Infinity for non-English voices so we never fall back to e.g. zh-CN voices.
 */
export function rankEnglishVoice(
  voice: VoiceLike,
  accent: Accent,
  opts?: { offline?: boolean },
): number {
  const lang = normalizeLang(voice.lang);
  if (!isEnglishLang(lang)) return -Infinity;

  const target = accent === "uk" ? "en-gb" : "en-us";
  let score = 0;

  if (lang === target) {
    score += 120;
  } else if (accent === "uk") {
    if (lang === "en-au" || lang === "en-ie" || lang === "en-nz" || lang === "en-za") score += 60;
    else if (lang === "en-us" || lang === "en-ca") score += 35;
    else if (lang === "en") score += 25;
    else score += 20;
  } else {
    if (lang === "en-ca") score += 65;
    else if (lang === "en-gb" || lang === "en-au" || lang === "en-ie" || lang === "en-nz") score += 35;
    else if (lang === "en") score += 25;
    else score += 20;
  }

  const name = voice.name || "";
  if (/\bonline\b.*\bnatural\b|\bnatural\b.*\bonline\b|\bneural\b/i.test(name)) {
    score += 65;
  } else if (/^google\b/i.test(name)) {
    score += 50;
  } else if (/\b(premium|enhanced|siri)\b/i.test(name)) {
    score += 48;
  } else if (/\bnatural\b/i.test(name)) {
    score += 42;
  }

  if (accent === "uk" && UK_PREFERRED_NAMES.test(name)) score += 24;
  else if (accent === "us" && US_PREFERRED_NAMES.test(name)) score += 24;
  else if (UK_PREFERRED_NAMES.test(name) || US_PREFERRED_NAMES.test(name)) score += 10;

  if (NOVELTY_VOICE_RE.test(name)) score -= 70;

  if (opts?.offline) {
    // Strictly prefer local device voices over cloud voices even across UK/US accents
    // (e.g., default Windows zh-CN installs have local en-US Zira without local en-GB).
    score += voice.localService === false ? -250 : 250;
  }

  if (voice.default && lang === target) score += 4;

  return score;
}

/** Pick the highest-ranked English voice for the requested accent, or null if none exist. */
export function selectBestVoice<T extends VoiceLike>(
  voices: readonly T[],
  accent: Accent,
  opts?: { offline?: boolean },
): T | null {
  let best: T | null = null;
  let bestScore = -Infinity;
  for (const voice of voices) {
    const score = rankEnglishVoice(voice, accent, opts);
    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }
  return best;
}

/** Load available SpeechSynthesis voices asynchronously with voiceschanged + timeout guard. */
export function loadVoices(timeoutMs = 1000): Promise<SpeechSynthesisVoice[]> {
  const synth = getGlobal().speechSynthesis;
  if (!synth || typeof synth.getVoices !== "function") return Promise.resolve([]);

  const immediate = synth.getVoices();
  if (immediate && immediate.length > 0) return Promise.resolve(immediate);

  if (pendingVoicesPromise) return pendingVoicesPromise;

  const p = new Promise<SpeechSynthesisVoice[]>((resolve) => {
    let settled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const finish = () => {
      if (settled) return;
      settled = true;
      for (const t of timers) clearTimeout(t);
      if (typeof synth.removeEventListener === "function") {
        synth.removeEventListener("voiceschanged", onChanged);
      } else if (synth.onvoiceschanged === onChanged) {
        synth.onvoiceschanged = null;
      }
      pendingVoicesPromise = null;
      try {
        resolve(synth.getVoices() || []);
      } catch {
        resolve([]);
      }
    };

    const onChanged = () => {
      const list = synth.getVoices();
      if (list && list.length > 0) finish();
    };

    if (typeof synth.addEventListener === "function") {
      synth.addEventListener("voiceschanged", onChanged);
    } else {
      synth.onvoiceschanged = onChanged;
    }

    // Some browsers populate getVoices() shortly after first query without emitting voiceschanged.
    if (timeoutMs > 120) {
      timers.push(setTimeout(onChanged, 120));
    }
    if (timeoutMs > 350) {
      timers.push(setTimeout(onChanged, 350));
    }
    timers.push(setTimeout(finish, Math.max(0, timeoutMs)));
  });

  pendingVoicesPromise = p;
  return p;
}

/** Pre-warm SpeechSynthesis voice list without blocking UI. */
export function warmVoices(): void {
  void loadVoices(1500);
}

/* ---------- low-level playback engines ---------- */

function isAutoplayBlockedError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = (error as { name?: unknown }).name;
  return name === "NotAllowedError";
}

function stopCurrentInternal(keepDuck: boolean): boolean {
  const prevStop = activeStop;
  activeStop = null;
  if (prevStop) {
    try {
      prevStop();
    } catch {
      // Ensure stop never throws.
    }
  }

  if (currentAudio) {
    try {
      currentAudio.pause();
    } catch {
      // Ignore pause errors on detached elements.
    }
    currentAudio = null;
  }

  let hadActiveSpeech = false;
  const synth = getGlobal().speechSynthesis;
  if (synth && (synth.speaking || synth.pending || activeUtterance !== null)) {
    hadActiveSpeech = true;
    try {
      synth.cancel();
    } catch {
      // Ignore cancel errors.
    }
  }
  activeUtterance = null;

  if (!keepDuck) {
    setDuck(false);
  }
  return hadActiveSpeech;
}

/** Immediately stop any active recorded audio or device speech and restore ambience volume. */
export function stopAudio(): void {
  token++;
  stopCurrentInternal(false);
  if (playbackState.playing || playbackState.autoplayBlocked) {
    emitPlayback({
      playing: false,
      token,
      id: null,
      text: null,
      accent: null,
      rate: preferences.rate,
      slow: false,
      source: null,
      autoplayBlocked: false,
    });
  }
}

type RecordedOutcome =
  | { status: "played" }
  | { status: "stopped" }
  | { status: "autoplay-blocked" }
  | { status: "failed"; timedOut?: boolean };

function resolvePackedUrlBounded(
  url: string,
  mine: number,
  timeoutMs: number,
): Promise<{ status: "ok"; url: string } | { status: "stopped" } | { status: "timeout" } | { status: "failed" }> {
  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const finish = (
      outcome: { status: "ok"; url: string } | { status: "stopped" } | { status: "timeout" } | { status: "failed" },
    ) => {
      if (settled) return;
      settled = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (activeStop === stopSelf) activeStop = null;
      resolve(outcome);
    };

    const stopSelf = () => finish({ status: "stopped" });
    activeStop = stopSelf;

    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        finish(mine === token ? { status: "timeout" } : { status: "stopped" });
      }, timeoutMs);
    }

    resolvePackedMediaUrl(url).then(
      (resolved) => {
        if (mine !== token) {
          finish({ status: "stopped" });
        } else if (resolved) {
          finish({ status: "ok", url: resolved });
        } else {
          finish({ status: "failed" });
        }
      },
      () => {
        finish(mine === token ? { status: "failed" } : { status: "stopped" });
      },
    );
  });
}

function resumeAudioContextBounded(
  ctx: AudioContext,
  mine: number,
  timeoutMs: number,
): Promise<"running" | "stopped" | "blocked"> {
  if (mine !== token) {
    return Promise.resolve("stopped");
  }
  if (typeof ctx.resume !== "function") {
    return Promise.resolve((ctx.state as AudioContextState) === "running" ? "running" : "blocked");
  }
  const boundMs =
    Number.isFinite(timeoutMs) && timeoutMs > 0
      ? Math.min(timeoutMs, AUDIO_CONTEXT_RESUME_TIMEOUT_MS)
      : AUDIO_CONTEXT_RESUME_TIMEOUT_MS;
  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const finish = (outcome: "running" | "stopped" | "blocked") => {
      if (settled) return;
      settled = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (activeStop === stopSelf) activeStop = null;
      resolve(outcome);
    };

    const stopSelf = () => finish("stopped");
    activeStop = stopSelf;

    timer = setTimeout(() => {
      finish(mine === token ? "blocked" : "stopped");
    }, boundMs);

    try {
      Promise.resolve(ctx.resume()).then(
        () => {
          if (mine !== token) {
            finish("stopped");
          } else if ((ctx.state as AudioContextState) === "running") {
            finish("running");
          } else {
            finish("blocked");
          }
        },
        () => {
          finish(mine === token ? "blocked" : "stopped");
        },
      );
    } catch {
      finish(mine === token ? "blocked" : "stopped");
    }
  });
}

async function playViaUnlockedAudioContext(
  playbackUrl: string,
  sourceUrl: string,
  rate: number,
  mine: number,
  text: string,
  accent: Accent,
  slow: boolean,
  id: string | null,
  loadTimeoutMs: number,
  maxDurationMs: number,
  sequenceMeta?: { stepIndex: number; stepCount: number },
): Promise<RecordedOutcome> {
  const ctx = fallbackAudioCtx;
  if (!ctx || ctx.state === "closed" || typeof fetch !== "function") {
    return { status: "autoplay-blocked" };
  }
  if (ctx.state !== "running") {
    if (!gestureUnlocked) return { status: "autoplay-blocked" };
    const resumed = await resumeAudioContextBounded(ctx, mine, loadTimeoutMs);
    if (resumed === "stopped" || mine !== token) return { status: "stopped" };
    if (resumed !== "running" || (ctx.state as AudioContextState) !== "running") {
      return { status: "autoplay-blocked" };
    }
  }

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  let aborted = false;
  let timedOut = false;
  const abortFetch = () => {
    aborted = true;
    controller?.abort();
  };
  activeStop = abortFetch;
  const loadTimer =
    loadTimeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller?.abort();
        }, loadTimeoutMs)
      : null;

  let decoded: AudioBuffer;
  try {
    const isCrossOrigin = /^https?:\/\//i.test(playbackUrl);
    const fetchInit: RequestInit = {
      ...(controller ? { signal: controller.signal } : {}),
      ...(isCrossOrigin ? { mode: "cors", credentials: "omit" } : {}),
    };
    const res = await fetch(playbackUrl, fetchInit);
    if (aborted || mine !== token) return { status: "stopped" };
    if (!res.ok) {
      recordAudioHostFailure(sourceUrl);
      return { status: "failed" };
    }
    const raw = await res.arrayBuffer();
    if (aborted || mine !== token) return { status: "stopped" };
    decoded = await ctx.decodeAudioData(raw.slice(0));
    if (aborted || mine !== token) return { status: "stopped" };
  } catch {
    if (aborted || mine !== token) return { status: "stopped" };
    recordAudioHostFailure(sourceUrl);
    return timedOut ? { status: "failed", timedOut: true } : { status: "failed" };
  } finally {
    if (loadTimer) clearTimeout(loadTimer);
    if (activeStop === abortFetch) activeStop = null;
  }

  return await new Promise<RecordedOutcome>((resolve) => {
    let settled = false;
    let durationTimer: ReturnType<typeof setTimeout> | null = null;
    const src = ctx.createBufferSource();
    src.buffer = decoded;
    src.playbackRate.value = rate;
    src.connect(ctx.destination);

    const cleanup = () => {
      if (durationTimer) {
        clearTimeout(durationTimer);
        durationTimer = null;
      }
      src.onended = null;
      if (activeStop === stopSelf) activeStop = null;
    };

    const settle = (outcome: RecordedOutcome) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(outcome);
    };

    const stopSelf = () => {
      try {
        src.stop();
      } catch {
        // Already stopped.
      }
      settle({ status: "stopped" });
    };

    activeStop = stopSelf;
    src.onended = () => {
      settle(mine === token ? { status: "played" } : { status: "stopped" });
    };

    recordAudioHostSuccess(sourceUrl);
    emitPlayback({
      playing: true,
      token: mine,
      id,
      text,
      accent,
      rate,
      slow,
      source: "recorded",
      autoplayBlocked: false,
      ...(sequenceMeta ? sequenceMeta : {}),
    });

    const finiteDurationMs =
      decoded.duration > 0
        ? Math.max(4000, Math.ceil((decoded.duration / rate) * 1000) + 3000)
        : maxDurationMs;
    const guardMs = Math.min(maxDurationMs, finiteDurationMs);
    durationTimer = setTimeout(() => {
      try {
        src.stop();
      } catch {
        // Ignore stop errors.
      }
      settle({ status: "played" });
    }, guardMs);

    try {
      src.start(0);
    } catch {
      settle({ status: "autoplay-blocked" });
    }
  });
}

async function playRecordedUrl(
  url: string,
  rate: number,
  mine: number,
  text: string,
  accent: Accent,
  slow: boolean,
  id: string | null,
  loadTimeoutMs: number,
  maxDurationMs: number,
  sequenceMeta?: { stepIndex: number; stepCount: number },
): Promise<RecordedOutcome> {
  const AudioCtor = getGlobal().Audio;
  if (!AudioCtor) return { status: "failed" };

  // Synchronously resolve already-extracted packed media so HTMLAudioElement.play() stays inside
  // the user-gesture turn with zero unnecessary microtask yield.
  let playbackUrl = url;
  if (parsePackedMediaUrl(url)) {
    const peeked = peekPackedMediaUrl(url);
    if (peeked) {
      playbackUrl = peeked;
    } else {
      const resolved = await resolvePackedUrlBounded(url, mine, loadTimeoutMs);
      if (resolved.status === "stopped" || mine !== token) return { status: "stopped" };
      if (resolved.status === "timeout") return { status: "failed", timedOut: true };
      if (resolved.status === "failed") return { status: "failed" };
      playbackUrl = resolved.url;
    }
  }

  const cached = audioCache.get(playbackUrl);
  const canReuse = Boolean(
    cached && !cached.error && cached.networkState !== 3 && (cached.paused || cached.ended) && cached !== currentAudio,
  );
  const el = canReuse && cached ? cached : new AudioCtor(playbackUrl);
  if (canReuse) touchCache(playbackUrl, el);

  el.playbackRate = rate;
  try {
    if ("preservesPitch" in el) el.preservesPitch = true;
    if ("mozPreservesPitch" in el) el.mozPreservesPitch = true;
    if ("webkitPreservesPitch" in el) el.webkitPreservesPitch = true;
  } catch {
    // Optional pitch preservation.
  }
  try {
    el.currentTime = 0;
  } catch {
    // Some streams disallow setting currentTime before metadata loads.
  }

  currentAudio = el;

  const outcome = await new Promise<RecordedOutcome>((resolve) => {
    let settled = false;
    let started = false;
    let loadTimer: ReturnType<typeof setTimeout> | null = null;
    let durationTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (loadTimer) {
        clearTimeout(loadTimer);
        loadTimer = null;
      }
      if (durationTimer) {
        clearTimeout(durationTimer);
        durationTimer = null;
      }
      if (typeof el.removeEventListener === "function") {
        el.removeEventListener("ended", onEnded);
        el.removeEventListener("error", onError);
        el.removeEventListener("pause", onPause);
        el.removeEventListener("playing", onPlaying);
      } else {
        if (el.onended === onEnded) el.onended = null;
        if (el.onerror === onError) el.onerror = null;
        if (el.onpause === onPause) el.onpause = null;
      }
      if (currentAudio === el) currentAudio = null;
      if (activeStop === stopSelf) activeStop = null;
      preloadHandles.get(el)?.onPlaybackEnd();
    };

    const settle = (result: RecordedOutcome) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const stopSelf = () => {
      const shouldAbort = !settled && !started && audioCache.get(playbackUrl) !== el;
      settle({ status: "stopped" });
      if (shouldAbort) {
        abortAudioElement(el);
      } else {
        try {
          el.pause();
        } catch {
          // Ignore pause errors.
        }
      }
    };

    const markStarted = () => {
      if (settled || started) return;
      started = true;
      if (loadTimer) {
        clearTimeout(loadTimer);
        loadTimer = null;
      }
      preloadHandles.get(el)?.cancel();
      recordAudioHostSuccess(url);
      touchCache(playbackUrl, el);
      emitPlayback({
        playing: true,
        token: mine,
        id,
        text,
        accent,
        rate,
        slow,
        source: "recorded",
        autoplayBlocked: false,
        ...(sequenceMeta ? sequenceMeta : {}),
      });
      const finiteDurationMs =
        typeof el.duration === "number" && Number.isFinite(el.duration) && el.duration > 0
          ? Math.max(4000, Math.ceil((el.duration / rate) * 1000) + 3000)
          : maxDurationMs;
      const guardMs = Math.min(maxDurationMs, finiteDurationMs);
      durationTimer = setTimeout(() => {
        try {
          el.pause();
        } catch {
          // Ignore pause errors.
        }
        settle({ status: "played" });
      }, guardMs);
    };

    const onPlaying = () => {
      if (mine !== token) {
        stopSelf();
        return;
      }
      markStarted();
    };

    const onEnded = () => {
      settle(mine === token ? { status: "played" } : { status: "stopped" });
    };

    const onPause = () => {
      if (!started || !el.paused) return;
      settle(mine === token ? { status: "played" } : { status: "stopped" });
    };

    const onError = () => {
      preloadHandles.get(el)?.cancel();
      audioCache.delete(playbackUrl);
      if (mine === token) recordAudioHostFailure(url);
      settle(mine === token ? { status: "failed" } : { status: "stopped" });
    };

    activeStop = stopSelf;

    if (typeof el.addEventListener === "function") {
      el.addEventListener("ended", onEnded);
      el.addEventListener("error", onError);
      el.addEventListener("pause", onPause);
      el.addEventListener("playing", onPlaying);
    } else {
      el.onended = onEnded;
      el.onerror = onError;
      el.onpause = onPause;
    }

    if (loadTimeoutMs > 0) {
      loadTimer = setTimeout(() => {
        preloadHandles.get(el)?.cancel();
        audioCache.delete(playbackUrl);
        if (mine === token) recordAudioHostFailure(url);
        settle(mine === token ? { status: "failed", timedOut: true } : { status: "stopped" });
        // Abort hung HTTP connection AFTER cleanup() detached listeners so synthetic error is ignored.
        abortAudioElement(el);
      }, loadTimeoutMs);
    }

    try {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise.then(
          () => {
            if (settled) return;
            if (mine !== token) {
              stopSelf();
              return;
            }
            markStarted();
          },
          (err: unknown) => {
            if (settled) return;
            if (mine !== token) {
              settle({ status: "stopped" });
              return;
            }
            if (isAutoplayBlockedError(err)) {
              settle({ status: "autoplay-blocked" });
              return;
            }
            preloadHandles.get(el)?.cancel();
            audioCache.delete(playbackUrl);
            recordAudioHostFailure(url);
            settle({ status: "failed" });
          },
        );
      } else {
        if (mine !== token) {
          stopSelf();
        } else {
          markStarted();
        }
      }
    } catch (err) {
      if (mine !== token) {
        settle({ status: "stopped" });
      } else if (isAutoplayBlockedError(err)) {
        settle({ status: "autoplay-blocked" });
      } else {
        preloadHandles.get(el)?.cancel();
        audioCache.delete(playbackUrl);
        recordAudioHostFailure(url);
        settle({ status: "failed" });
      }
    }
  });

  if (
    outcome.status === "autoplay-blocked" &&
    mine === token &&
    fallbackAudioCtx &&
    (fallbackAudioCtx.state === "running" || (gestureUnlocked && fallbackAudioCtx.state !== "closed"))
  ) {
    return await playViaUnlockedAudioContext(
      playbackUrl,
      url,
      rate,
      mine,
      text,
      accent,
      slow,
      id,
      loadTimeoutMs,
      maxDurationMs,
      sequenceMeta,
    );
  }
  return outcome;
}

function sleepInterruptible(ms: number, mine: number): Promise<boolean> {
  if (ms <= 0) return Promise.resolve(mine === token);
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (activeStop === cancel) activeStop = null;
      resolve(ok);
    };
    const cancel = () => finish(false);
    activeStop = cancel;
    const timer = setTimeout(() => finish(mine === token), ms);
  });
}

async function playWebSpeech(
  text: string,
  accent: Accent,
  rate: number,
  slow: boolean,
  id: string | null,
  mine: number,
  hadActiveSpeech: boolean,
  startTimeoutMs: number,
  maxDurationMs: number,
  cancelDelayMs: number,
  sequenceMeta?: { stepIndex: number; stepCount: number },
): Promise<PlayResult> {
  const g = getGlobal();
  const synth = g.speechSynthesis;
  const UtteranceCtor = g.SpeechSynthesisUtterance;
  const trimmed = text.trim();
  if (!synth || !UtteranceCtor || !trimmed) {
    return { source: "unsupported" };
  }

  const voices = await loadVoices(1000);
  if (mine !== token) return { source: "stopped" };

  if (hadActiveSpeech && cancelDelayMs > 0) {
    const stillActive = await sleepInterruptible(cancelDelayMs, mine);
    if (!stillActive || mine !== token) return { source: "stopped" };
  }

  const speakOnce = (
    voice: SpeechSynthesisVoice | null,
  ): Promise<{ result: PlayResult; retryable?: boolean }> => {
    const isCloudVoice = Boolean(voice && voice.localService === false);
    try {
      if (synth.paused && typeof synth.resume === "function") {
        synth.resume();
      }
    } catch {
      // Resume is defensive for Chrome's stuck-paused speechSynthesis bug.
    }

    const u = new UtteranceCtor(trimmed);
    u.lang = accent === "uk" ? "en-GB" : "en-US";
    u.rate = computeSpeechRate(rate);
    if (voice) u.voice = voice;

    activeUtterance = u;
    emitPlayback({
      playing: true,
      token: mine,
      id,
      text: trimmed,
      accent,
      rate,
      slow,
      source: "device",
      autoplayBlocked: false,
      ...(sequenceMeta ? sequenceMeta : {}),
    });

    return new Promise<{ result: PlayResult; retryable?: boolean }>((resolve) => {
      let settled = false;
      let started = false;
      let startTimer: ReturnType<typeof setTimeout> | null = null;
      let maxTimer: ReturnType<typeof setTimeout> | null = null;

      const cleanup = () => {
        if (startTimer) {
          clearTimeout(startTimer);
          startTimer = null;
        }
        if (maxTimer) {
          clearTimeout(maxTimer);
          maxTimer = null;
        }
        u.onstart = null;
        u.onend = null;
        u.onerror = null;
        if (activeUtterance === u) activeUtterance = null;
        if (activeStop === stopSelf) activeStop = null;
      };

      const settle = (outcome: { result: PlayResult; retryable?: boolean }) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(outcome);
      };

      const stopSelf = () => {
        settle({ result: { source: "stopped" } });
      };

      activeStop = stopSelf;

      u.onstart = () => {
        started = true;
        if (startTimer) {
          clearTimeout(startTimer);
          startTimer = null;
        }
      };

      u.onend = () => {
        if (mine !== token) {
          settle({ result: { source: "stopped" } });
          return;
        }
        settle({ result: { source: "device", voiceName: voice?.name } });
      };

      u.onerror = (ev: SpeechSynthesisErrorEvent) => {
        if (mine !== token) {
          settle({ result: { source: "stopped" } });
          return;
        }
        const code = ev?.error;
        if (code === "not-allowed") {
          settle({ result: { source: "stopped", autoplayBlocked: true } });
        } else if (code === "canceled" || code === "interrupted") {
          settle({ result: { source: "stopped" } });
        } else {
          settle({
            result: { source: "unsupported" },
            retryable: isCloudVoice && (!code || RETRYABLE_SPEECH_ERRORS.has(code)),
          });
        }
      };

      if (startTimeoutMs > 0) {
        startTimer = setTimeout(() => {
          // Cloud voices (e.g. Google/Edge Online TTS) can hang in speaking/pending=true without ever firing onstart.
          if (!started && (isCloudVoice || (!synth.speaking && !synth.pending))) {
            try {
              synth.cancel();
            } catch {
              // Ignore cancel errors.
            }
            settle({ result: { source: "unsupported" }, retryable: isCloudVoice });
          }
        }, Math.min(startTimeoutMs, maxDurationMs));
      }

      if (maxDurationMs > 0) {
        maxTimer = setTimeout(() => {
          try {
            synth.cancel();
          } catch {
            // Ignore cancel errors.
          }
          settle({
            result: mine === token ? { source: "device", voiceName: voice?.name } : { source: "stopped" },
          });
        }, maxDurationMs);
      }

      try {
        synth.speak(u);
      } catch {
        settle({ result: { source: "unsupported" }, retryable: isCloudVoice });
      }
    });
  };

  const preferOffline = isOffline() || Date.now() < cloudSpeechUnhealthyUntil;
  const primaryVoice = selectBestVoice(voices, accent, { offline: preferOffline });
  const first = await speakOnce(primaryVoice);
  if (!first.retryable || mine !== token || !primaryVoice || primaryVoice.localService !== false) {
    return first.result;
  }

  // Cloud voice failed or hung silently -> demote cloud TTS and retry immediately with local device voice.
  cloudSpeechUnhealthyUntil = Date.now() + CLOUD_SPEECH_COOLDOWN_MS;
  try {
    synth.cancel();
  } catch {
    // Ignore cancel errors before local retry.
  }
  if (cancelDelayMs > 0) {
    const stillActive = await sleepInterruptible(cancelDelayMs, mine);
    if (!stillActive || mine !== token) return { source: "stopped" };
  }

  const localVoices = voices.filter((v) => v.localService !== false);
  const localCandidate = selectBestVoice(localVoices, accent, { offline: true });
  const fallbackVoice =
    localCandidate && localCandidate !== primaryVoice ? localCandidate : null;
  const second = await speakOnce(fallbackVoice);
  return second.result;
}

/* ---------- public playback API ---------- */

interface ResolvedStep {
  url: string | null | undefined;
  fallbackUrls: (string | null | undefined)[] | undefined;
  text: string;
  accent: Accent;
  rate: number;
  slow: boolean;
  id: string | null;
  loadTimeoutMs: number;
  hasCustomLoadTimeout: boolean;
  startTimeoutMs: number;
  cancelDelayMs: number;
  maxDurationMs: number;
}

function resolveStepOptions(options: PlayOptions): ResolvedStep {
  const accent = options.accent ?? preferences.accent;
  const slow = Boolean(options.slow) || (typeof options.rate === "number" && options.rate < 0.85);
  const rate = clampRate(
    options.rate !== undefined ? options.rate : options.slow ? preferences.slowRate : preferences.rate,
    options.slow ? preferences.slowRate : preferences.rate,
  );
  const text = String(options.text ?? "");
  return {
    url: options.url,
    fallbackUrls: options.fallbackUrls,
    text,
    accent,
    rate,
    slow,
    id: options.id ?? null,
    loadTimeoutMs: options.loadTimeoutMs ?? DEFAULT_LOAD_TIMEOUT_MS,
    hasCustomLoadTimeout: options.loadTimeoutMs !== undefined,
    startTimeoutMs: options.startTimeoutMs ?? DEFAULT_START_TIMEOUT_MS,
    cancelDelayMs: options.cancelDelayMs ?? DEFAULT_CANCEL_DELAY_MS,
    maxDurationMs: options.maxDurationMs ?? estimateMaxSpeechMs(text, rate),
  };
}

async function executeSingleStep(
  step: ResolvedStep,
  mine: number,
  hadActiveSpeech: boolean,
  sequenceMeta?: { stepIndex: number; stepCount: number },
): Promise<PlayResult> {
  const candidates = resolvePlaybackCandidates(
    buildCandidateAudioUrls(step.url, step.fallbackUrls, step.text, step.accent),
  );
  const timedOutHosts = new Set<string>();

  for (let i = 0; i < candidates.length; i++) {
    if (mine !== token) return { source: "stopped" };
    const candidateUrl = candidates[i];
    const host = extractJsDelivrAudioHost(candidateUrl);
    if (host && timedOutHosts.has(host)) {
      continue;
    }
    const hasMoreCandidates = i < candidates.length - 1;
    const verifiedHealthy = Boolean(host && isHostVerifiedHealthy(host));
    const cdnCapMs = verifiedHealthy ? DEFAULT_CDN_MIRROR_TIMEOUT_MS : DEFAULT_UNVERIFIED_CDN_TIMEOUT_MS;
    const attemptTimeoutMs =
      !step.hasCustomLoadTimeout && host && hasMoreCandidates
        ? Math.min(step.loadTimeoutMs, cdnCapMs)
        : step.loadTimeoutMs;
    const outcome = await playRecordedUrl(
      candidateUrl,
      step.rate,
      mine,
      step.text,
      step.accent,
      step.slow,
      step.id,
      attemptTimeoutMs,
      step.maxDurationMs,
      sequenceMeta,
    );
    if (outcome.status === "played") {
      return { source: "recorded", url: candidateUrl };
    }
    if (outcome.status === "stopped") {
      return { source: "stopped" };
    }
    if (outcome.status === "autoplay-blocked") {
      return { source: "stopped", autoplayBlocked: true };
    }
    if (outcome.timedOut && host) {
      timedOutHosts.add(host);
    }
    // outcome.status === "failed" -> continue to next candidate URL or Web Speech fallback.
  }

  if (mine !== token) return { source: "stopped" };

  return await playWebSpeech(
    step.text,
    step.accent,
    step.rate,
    step.slow,
    step.id,
    mine,
    hadActiveSpeech,
    step.startTimeoutMs,
    step.maxDurationMs,
    step.cancelDelayMs,
    sequenceMeta,
  );
}

/**
 * Play a recording with automatic mirror/fallback failover and high-quality Web Speech API fallback.
 * Returns structured playback metadata (`source`, `url`, `voiceName`, `autoplayBlocked`).
 */
export async function playDetailed(options: PlayOptions): Promise<PlayResult> {
  const step = resolveStepOptions(options);
  const mine = ++token;
  const hadActiveSpeech = stopCurrentInternal(true);
  setDuck(true);
  emitPlayback({
    playing: true,
    token: mine,
    id: step.id,
    text: step.text,
    accent: step.accent,
    rate: step.rate,
    slow: step.slow,
    source: null,
    autoplayBlocked: false,
  });

  let result: PlayResult = { source: "unsupported" };
  try {
    result = await executeSingleStep(step, mine, hadActiveSpeech);
    return result;
  } finally {
    if (mine === token) {
      currentAudio = null;
      activeUtterance = null;
      activeStop = null;
      setDuck(false);
      emitPlayback({
        playing: false,
        token: mine,
        id: null,
        text: null,
        accent: null,
        rate: preferences.rate,
        slow: false,
        source: null,
        autoplayBlocked: Boolean(result.autoplayBlocked),
      });
    }
  }
}

/**
 * Play a sequence of items (e.g., headword -> example sentence) continuously under a single
 * token, ambience-ducking lifecycle, and shared playback state ID.
 * Immediately halts without hanging or double-ducking when interrupted by stopAudio() or play().
 */
export async function playSequence(
  items: readonly PlaySequenceItem[],
  options: PlaySequenceOptions = {},
): Promise<PlaySequenceResult> {
  const validItems = items.filter((item) => Boolean(item && (item.url?.trim() || item.text?.trim())));
  if (validItems.length === 0) {
    return { source: "unsupported", completed: false, playedCount: 0, results: [] };
  }

  const gapMs = Math.max(0, options.gapMs ?? DEFAULT_SEQUENCE_GAP_MS);
  const id = options.id ?? null;
  const defaultAccent = options.accent ?? preferences.accent;
  const defaultSlow = Boolean(options.slow) || (typeof options.rate === "number" && options.rate < 0.85);
  const firstStep = resolveStepOptions({
    ...validItems[0],
    accent: validItems[0].accent ?? defaultAccent,
    rate: validItems[0].rate ?? options.rate,
    slow: validItems[0].slow ?? options.slow,
    id: id ?? undefined,
    loadTimeoutMs: options.loadTimeoutMs,
    startTimeoutMs: options.startTimeoutMs,
    cancelDelayMs: options.cancelDelayMs,
    maxDurationMs: options.maxDurationMs,
  });

  const mine = ++token;
  let hadActiveSpeech = stopCurrentInternal(true);
  setDuck(true);
  emitPlayback({
    playing: true,
    token: mine,
    id,
    text: firstStep.text,
    accent: firstStep.accent,
    rate: firstStep.rate,
    slow: defaultSlow || firstStep.slow,
    source: null,
    autoplayBlocked: false,
    stepIndex: 0,
    stepCount: validItems.length,
  });

  const results: PlayResult[] = [];
  let playedCount = 0;
  let lastPlayedSource: "recorded" | "device" | null = null;
  let interrupted = false;
  let autoplayBlocked = false;

  try {
    for (let i = 0; i < validItems.length; i++) {
      if (mine !== token) {
        interrupted = true;
        break;
      }
      const item = validItems[i];
      const step =
        i === 0
          ? firstStep
          : resolveStepOptions({
              ...item,
              accent: item.accent ?? defaultAccent,
              rate: item.rate ?? options.rate,
              slow: item.slow ?? options.slow,
              id: id ?? undefined,
              loadTimeoutMs: options.loadTimeoutMs,
              startTimeoutMs: options.startTimeoutMs,
              cancelDelayMs: options.cancelDelayMs,
              maxDurationMs: options.maxDurationMs,
            });

      if (i > 0) {
        emitPlayback({
          playing: true,
          token: mine,
          id,
          text: step.text,
          accent: step.accent,
          rate: step.rate,
          slow: step.slow,
          source: null,
          autoplayBlocked: false,
          stepIndex: i,
          stepCount: validItems.length,
        });
      }

      try {
        options.onStep?.(i, item);
      } catch {
        // Never let UI callbacks interrupt sequence execution.
      }

      const stepResult = await executeSingleStep(step, mine, hadActiveSpeech, {
        stepIndex: i,
        stepCount: validItems.length,
      });
      hadActiveSpeech = false;
      results.push(stepResult);

      if (stepResult.autoplayBlocked) {
        autoplayBlocked = true;
        interrupted = true;
        break;
      }
      if (stepResult.source === "stopped" || mine !== token) {
        interrupted = true;
        break;
      }
      if (stepResult.source === "recorded" || stepResult.source === "device") {
        playedCount++;
        lastPlayedSource = stepResult.source;
      }

      if (i < validItems.length - 1 && gapMs > 0) {
        const stillActive = await sleepInterruptible(gapMs, mine);
        if (!stillActive || mine !== token) {
          interrupted = true;
          break;
        }
      }
    }

    const completed = !interrupted && !autoplayBlocked && playedCount === validItems.length;
    const source: PlaybackSource = interrupted
      ? "stopped"
      : lastPlayedSource ?? "unsupported";

    return {
      source,
      completed,
      playedCount,
      results,
      ...(autoplayBlocked ? { autoplayBlocked: true } : {}),
    };
  } finally {
    if (mine === token) {
      currentAudio = null;
      activeUtterance = null;
      activeStop = null;
      setDuck(false);
      emitPlayback({
        playing: false,
        token: mine,
        id: null,
        text: null,
        accent: null,
        rate: preferences.rate,
        slow: false,
        source: null,
        autoplayBlocked,
      });
    }
  }
}

/** Play a recording, falling back to the device voice. Resolves with playback source when ended. */
export function play(
  url: string | null | undefined,
  text: string,
  accent?: Accent,
  rate?: number,
  options?: Omit<PlayOptions, "url" | "text" | "accent" | "rate">,
): Promise<PlaybackSource>;
export function play(options: PlayOptions): Promise<PlaybackSource>;
export async function play(
  urlOrOptions: string | null | undefined | PlayOptions,
  text?: string,
  accent?: Accent,
  rate?: number,
  options?: Omit<PlayOptions, "url" | "text" | "accent" | "rate">,
): Promise<PlaybackSource> {
  const resolved: PlayOptions =
    typeof urlOrOptions === "object" && urlOrOptions !== null
      ? urlOrOptions
      : {
          ...options,
          url: urlOrOptions,
          text: text ?? "",
          accent,
          rate,
        };
  const result = await playDetailed(resolved);
  return result.source;
}

/** Convenience helper to play a word or example sentence at slow speed (default 0.72x). */
export function playSlow(
  url: string | null | undefined,
  text: string,
  accent?: Accent,
  options?: Omit<PlayOptions, "url" | "text" | "accent" | "slow">,
): Promise<PlaybackSource> {
  return play({
    ...options,
    url,
    text,
    accent,
    slow: true,
    rate: options?.rate ?? preferences.slowRate,
  });
}
