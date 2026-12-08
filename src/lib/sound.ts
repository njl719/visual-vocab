/**
 * Sound design: short UI cues and looping ambience, played through Web Audio so
 * loops are gapless and the ambience can duck under pronunciations.
 */
import { registerDuckHandler } from "./audio";
import { mediaUrl } from "./media";

export type Cue = "correct" | "wrong" | "flip" | "page" | "complete" | "streak" | "start" | "tap" | "key" | "twinkle" | "fly" | "ignite";
export const AMBIENCE = [
  { id: "stars", label: "星空音乐" },
  { id: "rain", label: "雨天图书馆" },
  { id: "sea", label: "清晨海岸" },
  { id: "forest", label: "林间早晨" },
  { id: "fire", label: "夜晚壁炉" },
  { id: "voyage", label: "远航船舱" },
  { id: "cafe", label: "安静咖啡馆" },
] as const;
export type AmbienceId = (typeof AMBIENCE)[number]["id"];

const CUE_GAIN: Record<Cue, number> = {
  correct: 0.55,
  wrong: 0.5,
  flip: 0.45,
  page: 0.4,
  complete: 0.6,
  streak: 0.5,
  start: 0.5,
  tap: 0.3,
  key: 0.18,
  twinkle: 0.22,
  fly: 0.4,
  ignite: 0.45,
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  return ctx;
}

const BASE = (import.meta.env?.BASE_URL ?? "/").replace(/\/$/, "") + "/";

function load(file: string) {
  let p = buffers.get(file);
  if (!p) {
    const c = audio();
    const source = mediaUrl("sfx/" + file) ?? `${BASE}sfx/${file}`;
    p = c && source
      ? fetch(source)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
          .then((b) => c.decodeAudioData(b))
          .catch(() => null)
      : Promise.resolve(null);
    buffers.set(file, p);
  }
  return p;
}

/** Warm the cue buffers after the first user gesture so the first answer isn't silent. */
export function primeCues() {
  (Object.keys(CUE_GAIN) as Cue[]).forEach((c) => void load(`${c}.mp3`));
}

/** Fetch and decode files ahead of time (decoding works before the first user gesture). */
export function preloadFiles(files: string[]) {
  files.forEach((f) => void load(f));
}

/** Play any file from the sound folder; call from a user gesture so audio is allowed. */
export async function playFile(file: string, gain = 0.6, delay = 0) {
  const c = audio();
  if (!c || !master) return;
  const buf = await load(file);
  if (!buf) return;
  const src = c.createBufferSource();
  const g = c.createGain();
  g.gain.value = gain;
  src.buffer = buf;
  src.connect(g).connect(master);
  src.start(c.currentTime + delay);
}

export async function cue(name: Cue) {
  const c = audio();
  if (!c || !master) return;
  const buf = await load(`${name}.mp3`);
  if (!buf) return;
  const src = c.createBufferSource();
  const g = c.createGain();
  g.gain.value = CUE_GAIN[name];
  src.buffer = buf;
  src.connect(g).connect(master);
  src.start();
}

/* ---------- ambience ---------- */

let amb: { id: AmbienceId; src: AudioBufferSourceNode; gain: GainNode } | null = null;
let ambToken = 0;
let ambVolume = 0.5;
let ducked = false;
const level = () => ambVolume * (ducked ? 0.35 : 1) * 0.9;

function fadeTo(g: GainNode, v: number, seconds: number) {
  const c = ctx;
  if (!c) return;
  g.gain.cancelScheduledValues(c.currentTime);
  g.gain.setValueAtTime(g.gain.value, c.currentTime);
  g.gain.linearRampToValueAtTime(v, c.currentTime + seconds);
}

export async function setAmbience(id: AmbienceId | null, volume = ambVolume) {
  ambVolume = volume;
  if (amb && amb.id === id) {
    fadeTo(amb.gain, level(), 0.4);
    return;
  }
  const mine = ++ambToken;
  const old = amb;
  amb = null;
  if (old) {
    fadeTo(old.gain, 0, 1.2);
    try {
      old.src.stop((ctx?.currentTime ?? 0) + 1.3);
    } catch {
      // Already stopped or context closed.
    }
  }
  if (!id) return;
  const c = audio();
  if (!c || !master) return;
  const buf = await load(`amb-${id}.mp3`);
  if (!buf || amb || mine !== ambToken) return;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  // Skip the decoder's padding at both ends so the loop is seamless.
  const pad = buf.duration > 0.24 ? 0.06 : 0;
  src.loopStart = pad;
  src.loopEnd = Math.max(pad, buf.duration - pad);
  const gain = c.createGain();
  gain.gain.value = 0;
  src.connect(gain).connect(master);
  src.start(0, pad);
  amb = { id, src, gain };
  fadeTo(gain, level(), 2);
}

/** Lower the ambience while a word or sentence is being spoken. */
export function duck(on: boolean) {
  ducked = on;
  if (amb) fadeTo(amb.gain, level(), on ? 0.15 : 0.6);
}

let bgPaused = false;
let bgSuspendTimer: number | undefined;

/** Pause ambient Web Audio when the tab/app is backgrounded to avoid battery drain & audio-focus hijacking. */
export function setAmbienceBackgroundPaused(paused: boolean) {
  if (bgPaused === paused) return;
  bgPaused = paused;
  if (typeof window !== "undefined") window.clearTimeout(bgSuspendTimer);
  if (!ctx) return;
  if (paused) {
    if (amb) fadeTo(amb.gain, 0, 0.2);
    bgSuspendTimer = window.setTimeout(() => {
      if (bgPaused && ctx && ctx.state === "running") {
        void ctx.suspend().catch(() => undefined);
      }
    }, 240);
  } else {
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }
    if (amb) fadeTo(amb.gain, level(), 0.4);
  }
}

export const isDucked = () => ducked;

export const ambienceId = () => amb?.id ?? null;

registerDuckHandler(duck);
