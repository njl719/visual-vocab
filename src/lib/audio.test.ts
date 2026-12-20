import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  buildCandidateAudioUrls,
  clearAudioCache,
  getAudioPreferences,
  getOrderedJsDelivrAudioHosts,
  getPlaybackState,
  isPlayingId,
  loadVoices,
  play,
  playDetailed,
  playSequence,
  playSlow,
  preloadAudio,
  rankEnglishVoice,
  recordAudioHostFailure,
  recordAudioHostSuccess,
  registerDuckHandler,
  resetAudioHostHealth,
  resetAudioPreferences,
  resolvePlaybackCandidates,
  selectBestVoice,
  setAudioPreferences,
  SLOW_RATE,
  stopAudio,
  subscribeAudioPreferences,
  subscribePlayback,
  unlockAudio,
  wireGestureUnlockOnce,
  type PlaybackState,
  type VoiceLike,
} from "./audio";
import { Speak } from "../ui/Speak";

/* ---------- minimal browser audio & Web Speech fakes ---------- */

class FakeAudio {
  static instances: FakeAudio[] = [];
  static behavior: (inst: FakeAudio) => void = (inst) => {
    setTimeout(() => inst.emit("ended"), 10);
  };

  src: string;
  preload = "";
  playbackRate = 1;
  preservesPitch = false;
  currentTime = 0;
  duration = 1.2;
  paused = true;
  ended = false;
  error: unknown = null;
  playCalls = 0;
  pauseCalls = 0;
  loadCalls = 0;
  private listeners = new Map<string, Set<() => void>>();

  constructor(src = "") {
    this.src = src;
    FakeAudio.instances.push(this);
  }

  addEventListener(type: string, fn: () => void) {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn);
  }

  removeEventListener(type: string, fn: () => void) {
    this.listeners.get(type)?.delete(fn);
  }

  emit(type: string) {
    if (type === "ended") {
      this.paused = true;
      this.ended = true;
    } else if (type === "pause") {
      this.paused = true;
    } else if (type === "error") {
      this.error = { code: 4 };
    }
    for (const fn of [...(this.listeners.get(type) ?? [])]) fn();
  }

  load() {
    this.loadCalls++;
  }

  play(): Promise<void> {
    this.playCalls++;
    this.paused = false;
    this.ended = false;
    return new Promise<void>((resolve, reject) => {
      const result = (this as unknown as { __playOverride?: () => Promise<void> | void }).__playOverride?.();
      if (result && typeof (result as Promise<void>).then === "function") {
        (result as Promise<void>).then(resolve, reject);
        return;
      }
      resolve();
      FakeAudio.behavior(this);
    });
  }

  pause() {
    this.pauseCalls++;
    if (!this.paused) {
      this.paused = true;
      this.emit("pause");
    }
  }
}

class FakeUtterance {
  text: string;
  lang = "";
  rate = 1;
  voice: VoiceLike | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((ev: { error: string }) => void) | null = null;
  constructor(text = "") {
    this.text = text;
  }
}

class FakeSpeechSynthesis {
  voices: VoiceLike[] = [];
  speaking = false;
  pending = false;
  paused = false;
  cancelCalls = 0;
  resumeCalls = 0;
  speakTimestamps: number[] = [];
  cancelTimestamps: number[] = [];
  spoken: FakeUtterance[] = [];
  private listeners = new Map<string, Set<() => void>>();
  onSpeak: (u: FakeUtterance, synth: FakeSpeechSynthesis) => void = (u, synth) => {
    synth.speaking = true;
    setTimeout(() => u.onstart?.(), 5);
    setTimeout(() => {
      synth.speaking = false;
      u.onend?.();
    }, 15);
  };

  getVoices() {
    return this.voices;
  }

  addEventListener(type: string, fn: () => void) {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn);
  }

  removeEventListener(type: string, fn: () => void) {
    this.listeners.get(type)?.delete(fn);
  }

  emitVoicesChanged(nextVoices: VoiceLike[]) {
    this.voices = nextVoices;
    for (const fn of [...(this.listeners.get("voiceschanged") ?? [])]) fn();
  }

  speak(u: FakeUtterance) {
    this.speakTimestamps.push(Date.now());
    this.spoken.push(u);
    this.onSpeak(u, this);
  }

  cancel() {
    this.cancelCalls++;
    this.cancelTimestamps.push(Date.now());
    this.speaking = false;
    this.pending = false;
  }

  resume() {
    this.resumeCalls++;
    this.paused = false;
  }
}

const g = globalThis as Record<string, unknown>;
const savedAudio = g.Audio;
const savedSynth = g.speechSynthesis;
const savedUtt = g.SpeechSynthesisUtterance;

function installMocks(opts?: { audio?: boolean; speech?: boolean }) {
  FakeAudio.instances = [];
  FakeAudio.behavior = (inst) => {
    setTimeout(() => inst.emit("ended"), 10);
  };
  const synth = new FakeSpeechSynthesis();
  g.Audio = opts?.audio === false ? undefined : FakeAudio;
  g.speechSynthesis = opts?.speech === false ? undefined : synth;
  g.SpeechSynthesisUtterance = opts?.speech === false ? undefined : FakeUtterance;
  return { synth };
}

afterEach(() => {
  stopAudio();
  clearAudioCache();
  resetAudioPreferences();
  registerDuckHandler(null);
  g.Audio = savedAudio;
  g.speechSynthesis = savedSynth;
  g.SpeechSynthesisUtterance = savedUtt;
});

/* ---------- voice selection tests ---------- */

test("selectBestVoice prefers Neural/Natural/Google English voices and never picks non-English voices", () => {
  const mixedVoices: VoiceLike[] = [
    { name: "Microsoft Xiaoxiao Online (Natural) - Chinese", lang: "zh-CN", default: true, localService: false },
    { name: "Google 日本語", lang: "ja-JP", localService: false },
    { name: "eSpeak English (UK)", lang: "en-GB", localService: true },
    { name: "Google UK English Female", lang: "en-GB", localService: false },
    { name: "Microsoft Sonia Online (Natural) - English (United Kingdom)", lang: "en_GB", localService: false },
    { name: "Microsoft Aria Online (Natural) - English (United States)", lang: "en-US", localService: false },
    { name: "Samantha", lang: "en-US", localService: true },
  ];

  const uk = selectBestVoice(mixedVoices, "uk");
  assert.equal(uk?.name, "Microsoft Sonia Online (Natural) - English (United Kingdom)");

  const us = selectBestVoice(mixedVoices, "us");
  assert.equal(us?.name, "Microsoft Aria Online (Natural) - English (United States)");

  // Offline mode prefers local English voice over cloud-only Online voice.
  const usOffline = selectBestVoice(mixedVoices, "us", { offline: true });
  assert.equal(usOffline?.name, "Samantha");

  // Non-English voices are strictly rejected.
  const onlyNonEnglish: VoiceLike[] = [
    { name: "Microsoft Xiaoxiao Online (Natural)", lang: "zh-CN", default: true },
    { name: "Thomas", lang: "fr-FR" },
  ];
  assert.equal(rankEnglishVoice(onlyNonEnglish[0], "uk"), -Infinity);
  assert.equal(selectBestVoice(onlyNonEnglish, "uk"), null);
});

test("loadVoices waits for async voiceschanged and respects timeout without hanging", async () => {
  const { synth } = installMocks();
  const promise = loadVoices(500);
  setTimeout(() => {
    synth.emitVoicesChanged([{ name: "Google UK English Female", lang: "en-GB" }]);
  }, 20);
  const loaded = await promise;
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].name, "Google UK English Female");

  // Empty voices resolve after timeout cleanly.
  synth.voices = [];
  const empty = await loadVoices(30);
  assert.deepEqual(empty, []);
});

/* ---------- URL candidate & mirror tests ---------- */

test("buildCandidateAudioUrls expands Atlas CDN URLs with local mirror and custom fallbackTtsUrl", () => {
  const cdn = "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/apple.mp3";
  const devOrder = buildCandidateAudioUrls(cdn, ["/backup/apple.mp3", cdn], "apple", "uk", {
    preferLocalMirror: true,
    baseUrl: "/",
  });
  assert.deepEqual(devOrder, ["/atlas/audio/uk/apple.mp3", cdn, "/backup/apple.mp3"]);

  setAudioPreferences({
    fallbackTtsUrl: (word, acc) => `https://tts.example.test/${acc}/${encodeURIComponent(word)}.mp3`,
  });
  const prodOrder = buildCandidateAudioUrls(cdn, [null, ""], "apple", "us", {
    preferLocalMirror: false,
    baseUrl: "/words/",
  });
  assert.deepEqual(prodOrder, [
    cdn,
    "/words/atlas/audio/uk/apple.mp3",
    "https://tts.example.test/us/apple.mp3",
  ]);
});

/* ---------- recorded playback, caching, failover & slow mode ---------- */

test("play plays recorded MP3 with preservesPitch, manages ducking, and supports playSlow", async () => {
  installMocks();
  const ducks: boolean[] = [];
  registerDuckHandler((on) => ducks.push(on));

  const states: PlaybackState[] = [];
  const unsub = subscribePlayback((s) => states.push(s));

  const source = await playSlow("/audio/apple.mp3", "apple", "uk", { id: "word-apple" });
  unsub();

  assert.equal(source, "recorded");
  assert.equal(FakeAudio.instances.length, 1);
  assert.equal(FakeAudio.instances[0].playbackRate, SLOW_RATE);
  assert.equal(FakeAudio.instances[0].preservesPitch, true);
  assert.deepEqual(ducks, [true, false]);
  assert.equal(states.some((s) => s.playing && s.id === "word-apple" && s.slow && s.source === "recorded"), true);
  assert.equal(getPlaybackState().playing, false);
});

test("preloadAudio populates cache and play reuses preloaded Audio element", async () => {
  installMocks();
  const count = preloadAudio(["/audio/one.mp3", "/audio/two.mp3", "/audio/one.mp3", null]);
  assert.equal(count, 2);
  assert.equal(FakeAudio.instances.length, 2);
  assert.equal(FakeAudio.instances[0].preload, "auto");
  assert.equal(FakeAudio.instances[0].loadCalls, 1);

  const src = await play("/audio/one.mp3", "one", "uk");
  assert.equal(src, "recorded");
  // Reused cached instance instead of constructing a 3rd Audio object.
  assert.equal(FakeAudio.instances.length, 2);
  assert.equal(FakeAudio.instances[0].playCalls, 1);
});

test("playDetailed fails over across broken/timed-out URLs to fallback URL and then Web Speech", async () => {
  const { synth } = installMocks();
  synth.voices = [{ name: "Google US English", lang: "en-US" }];

  // Primary stalls forever, fallback succeeds.
  FakeAudio.behavior = (inst) => {
    if (inst.src === "/stall.mp3") {
      (inst as unknown as { __playOverride?: () => Promise<void> }).__playOverride = () => new Promise<void>(() => {});
    } else if (inst.src === "/good.mp3") {
      setTimeout(() => inst.emit("ended"), 10);
    }
  };
  // Use custom Audio subclass to intercept play() before resolve on /stall.mp3.
  class StallableAudio extends FakeAudio {
    override play(): Promise<void> {
      this.playCalls++;
      if (this.src === "/stall.mp3") return new Promise<void>(() => {});
      if (this.src === "/broken.mp3") return Promise.reject(new Error("404"));
      return super.play();
    }
  }
  g.Audio = StallableAudio;

  const res1 = await playDetailed({
    url: "/stall.mp3",
    fallbackUrls: ["/broken.mp3", "/good.mp3"],
    text: "hello",
    accent: "us",
    loadTimeoutMs: 25,
  });
  assert.equal(res1.source, "recorded");
  assert.equal(res1.url, "/good.mp3");

  // When all URLs fail, falls back to Web Speech with ranked English voice.
  const res2 = await playDetailed({
    url: "/broken.mp3",
    text: "hello",
    accent: "us",
    loadTimeoutMs: 25,
  });
  assert.equal(res2.source, "device");
  assert.equal(res2.voiceName, "Google US English");
  assert.equal(synth.spoken[0].lang, "en-US");
});

test("NotAllowedError reports autoplayBlocked without falling through to Web Speech", async () => {
  const { synth } = installMocks();
  const ducks: boolean[] = [];
  registerDuckHandler((on) => ducks.push(on));

  class BlockedAudio extends FakeAudio {
    override play(): Promise<void> {
      const err = new Error("user gesture required");
      err.name = "NotAllowedError";
      return Promise.reject(err);
    }
  }
  g.Audio = BlockedAudio;

  const res = await playDetailed({ url: "/audio/a.mp3", text: "apple", accent: "uk", isAutoplay: true });
  assert.equal(res.source, "stopped");
  assert.equal(res.autoplayBlocked, true);
  assert.equal(synth.spoken.length, 0);
  assert.equal(getPlaybackState().autoplayBlocked, true);
  assert.deepEqual(ducks, [true, false]);
});

/* ---------- concurrency, Chrome cancel race & safety watchdogs ---------- */

test("overlapping play calls immediately clear prior button state and keep ambience ducked until final end", async () => {
  installMocks();
  const ducks: boolean[] = [];
  registerDuckHandler((on) => ducks.push(on));

  FakeAudio.behavior = (inst) => {
    setTimeout(() => inst.emit("ended"), inst.src === "/first.mp3" ? 120 : 25);
  };

  const p1 = play("/first.mp3", "first", "uk", 1, { id: "btn-1" });
  await new Promise((r) => setTimeout(r, 8));
  assert.equal(isPlayingId("btn-1"), true);

  const p2 = play("/second.mp3", "second", "uk", 1, { id: "btn-2" });
  assert.equal(isPlayingId("btn-1"), false);
  assert.equal(await p1, "stopped");
  // Ambience must stay ducked continuously across the handoff (no premature duck(false)).
  assert.deepEqual(ducks, [true]);

  assert.equal(await p2, "recorded");
  assert.equal(isPlayingId("btn-2"), false);
  assert.deepEqual(ducks, [true, false]);
});

test("stopAudio immediately settles active Web Speech and restores ducking", async () => {
  const { synth } = installMocks({ audio: false });
  const ducks: boolean[] = [];
  registerDuckHandler((on) => ducks.push(on));
  synth.voices = [{ name: "Daniel", lang: "en-GB" }];
  // Simulate browser that does not fire onerror/onend on cancel().
  synth.onSpeak = (_u, s) => {
    s.speaking = true;
  };

  const p = play(null, "persistence", "uk", 1, { id: "btn-speech" });
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(isPlayingId("btn-speech"), true);

  stopAudio();
  assert.equal(await p, "stopped");
  assert.equal(isPlayingId("btn-speech"), false);
  assert.deepEqual(ducks, [true, false]);
  assert.equal(synth.cancelCalls, 1);
});

test("Web Speech waits after cancel() before speak(), resumes paused synth, and guards dropped utterances", async () => {
  const { synth } = installMocks({ audio: false });
  synth.voices = [{ name: "Google UK English Male", lang: "en-GB" }];
  synth.speaking = true;
  synth.paused = true;

  const r1 = await playDetailed({
    text: "radiant",
    accent: "uk",
    cancelDelayMs: 25,
  });
  assert.equal(r1.source, "device");
  assert.equal(synth.cancelCalls, 1);
  assert.equal(synth.resumeCalls, 1);
  assert.ok(synth.speakTimestamps[0] - synth.cancelTimestamps[0] >= 18);

  // Dropped utterance (neither onstart nor onend fires) recovers cleanly via startTimeoutMs.
  const ducks: boolean[] = [];
  registerDuckHandler((on) => ducks.push(on));
  synth.onSpeak = () => {
    // Silent drop: speaking stays false, no callbacks invoked.
  };
  const r2 = await playDetailed({
    text: "silent",
    accent: "uk",
    startTimeoutMs: 25,
    maxDurationMs: 100,
  });
  assert.equal(r2.source, "unsupported");
  assert.deepEqual(ducks, [true, false]);
});

test("returns unsupported safely when both Audio and speechSynthesis are absent", async () => {
  installMocks({ audio: false, speech: false });
  const src = await play("/x.mp3", "offline", "uk");
  assert.equal(src, "unsupported");
  assert.equal(getPlaybackState().playing, false);
});

/* ---------- preferences & Speak component SSR ---------- */

test("audio preferences clamp rates, notify listeners, and apply defaults to play()", async () => {
  installMocks();
  const seen: number[] = [];
  const unsub = subscribeAudioPreferences((p) => seen.push(p.rate));

  setAudioPreferences({ accent: "us", rate: 99, slowRate: 0.1, autoplay: false });
  unsub();

  const prefs = getAudioPreferences();
  assert.equal(prefs.accent, "us");
  assert.equal(prefs.rate, 1.5);
  assert.equal(prefs.slowRate, 0.5);
  assert.equal(prefs.autoplay, false);
  assert.deepEqual(seen, [1.5]);

  await play("/rate.mp3", "rate");
  assert.equal(FakeAudio.instances[0].playbackRate, 1.5);
});

test("Speak renders backward-compatible single button by default and inline slow button with showSlow", () => {
  const single = renderToStaticMarkup(
    React.createElement(Speak, { url: "/a.mp3", text: "apple", accent: "uk", label: "英", size: "sm" }),
  );
  assert.match(single, /^<button[^>]*class="speak speak-sm\s+has-label"/);
  assert.doesNotMatch(single, /speak-group/);

  const withSlow = renderToStaticMarkup(
    React.createElement(Speak, { url: "/a.mp3", text: "apple", accent: "us", showSlow: true }),
  );
  assert.match(withSlow, /class="speak-group speak-group-md"/);
  assert.match(withSlow, /class="speak-slow speak-slow-md"/);
  assert.match(withSlow, /慢速/);
});

/* ---------- playSequence (continuous word -> example playback) tests ---------- */

test("playSequence plays word and example continuously with single duck lifecycle and step state", async () => {
  const { synth } = installMocks();
  synth.voices = [{ name: "Microsoft Sonia Online (Natural) - English (United Kingdom)", lang: "en-GB" }];
  const ducks: boolean[] = [];
  registerDuckHandler((on) => ducks.push(on));

  const seenStates: PlaybackState[] = [];
  const unsub = subscribePlayback((s) => seenStates.push(s));
  const steps: number[] = [];

  const res = await playSequence(
    [
      { url: "/audio/apple.mp3", text: "apple", kind: "word" },
      { url: null, text: "She ate a crisp red apple.", kind: "example" },
    ],
    {
      id: "seq-apple",
      accent: "uk",
      slow: true,
      gapMs: 15,
      onStep: (idx) => steps.push(idx),
    },
  );
  unsub();

  assert.equal(res.completed, true);
  assert.equal(res.playedCount, 2);
  assert.equal(res.source, "device");
  assert.equal(res.results.length, 2);
  assert.equal(res.results[0].source, "recorded");
  assert.equal(res.results[1].source, "device");
  assert.deepEqual(steps, [0, 1]);
  assert.equal(FakeAudio.instances[0].playbackRate, SLOW_RATE);
  assert.equal(synth.spoken.length, 1);
  assert.equal(synth.spoken[0].lang, "en-GB");
  // Single continuous duck(true) -> duck(false) across the entire sequence + gap.
  assert.deepEqual(ducks, [true, false]);
  assert.equal(seenStates.some((s) => s.playing && s.id === "seq-apple" && s.stepIndex === 0 && s.stepCount === 2), true);
  assert.equal(seenStates.some((s) => s.playing && s.id === "seq-apple" && s.stepIndex === 1 && s.stepCount === 2), true);
  assert.equal(getPlaybackState().playing, false);
});

test("playSequence halts immediately when stopAudio() interrupts during inter-item gap", async () => {
  installMocks();
  const ducks: boolean[] = [];
  registerDuckHandler((on) => ducks.push(on));

  FakeAudio.behavior = (inst) => {
    setTimeout(() => inst.emit("ended"), 8);
  };

  const startedAt = Date.now();
  const seqPromise = playSequence(
    [
      { url: "/audio/first.mp3", text: "first", kind: "word" },
      { url: "/audio/second.mp3", text: "second sentence", kind: "example" },
    ],
    { id: "seq-gap", gapMs: 400 },
  );

  // Stop while sitting inside the 400ms inter-item gap.
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(isPlayingId("seq-gap"), true);
  stopAudio();

  const res = await seqPromise;
  const elapsed = Date.now() - startedAt;

  assert.equal(res.completed, false);
  assert.equal(res.source, "stopped");
  assert.equal(res.playedCount, 1);
  assert.equal(FakeAudio.instances.length, 1);
  assert.ok(elapsed < 250, `Expected immediate gap cancellation, took ${elapsed}ms`);
  assert.equal(isPlayingId("seq-gap"), false);
  assert.deepEqual(ducks, [true, false]);
});

test("playSequence yields cleanly to overlapping play() without premature unducking", async () => {
  installMocks();
  const ducks: boolean[] = [];
  registerDuckHandler((on) => ducks.push(on));

  FakeAudio.behavior = (inst) => {
    setTimeout(() => inst.emit("ended"), inst.src === "/audio/w1.mp3" ? 120 : 20);
  };

  const seqPromise = playSequence(
    [
      { url: "/audio/w1.mp3", text: "word one", kind: "word" },
      { url: "/audio/ex1.mp3", text: "example one", kind: "example" },
    ],
    { id: "seq-overlap", gapMs: 30 },
  );

  await new Promise((r) => setTimeout(r, 10));
  assert.equal(isPlayingId("seq-overlap"), true);

  const otherPromise = play("/audio/other.mp3", "other", "uk", 1, { id: "btn-other" });
  assert.equal(isPlayingId("seq-overlap"), false);
  assert.equal(isPlayingId("btn-other"), true);

  const seqRes = await seqPromise;
  assert.equal(seqRes.completed, false);
  assert.equal(seqRes.source, "stopped");
  assert.equal(seqRes.playedCount, 0);
  // Ambience remains ducked while btn-other finishes playing.
  assert.deepEqual(ducks, [true]);

  assert.equal(await otherPromise, "recorded");
  assert.equal(isPlayingId("btn-other"), false);
  assert.deepEqual(ducks, [true, false]);
});

test("playSequence handles empty inputs and autoplay blocks cleanly", async () => {
  installMocks();
  const ducks: boolean[] = [];
  registerDuckHandler((on) => ducks.push(on));

  const emptyRes = await playSequence([]);
  assert.deepEqual(emptyRes, { source: "unsupported", completed: false, playedCount: 0, results: [] });
  assert.deepEqual(ducks, []);

  class BlockedAudio extends FakeAudio {
    override play(): Promise<void> {
      const err = new Error("user gesture required");
      err.name = "NotAllowedError";
      return Promise.reject(err);
    }
  }
  g.Audio = BlockedAudio;

  const blockedRes = await playSequence([
    { url: "/a.mp3", text: "apple" },
    { url: "/ex.mp3", text: "An apple a day." },
  ]);
  assert.equal(blockedRes.completed, false);
  assert.equal(blockedRes.source, "stopped");
  assert.equal(blockedRes.autoplayBlocked, true);
  assert.equal(blockedRes.playedCount, 0);
  assert.equal(blockedRes.results.length, 1);
  assert.deepEqual(ducks, [true, false]);
});

/* ---------- adaptive jsDelivr mirrors, packed timeouts, cloud TTS & unlocked AudioContext ---------- */

test("resolvePlaybackCandidates expands jsDelivr mirrors, skips public-site 404 local mirror, and ranks hosts by health", () => {
  resetAudioHostHealth();
  const cdnUk = "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/radiant.mp3";
  const cdnUs = "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/us/radiant.mp3";
  const rawProd = buildCandidateAudioUrls(cdnUk, [cdnUs], "radiant", "uk", {
    preferLocalMirror: false,
    baseUrl: "/visual-vocab/",
  });

  // Public full site omits synthetic /visual-vocab/atlas/audio/ 404 mirrors and expands jsDelivr mirrors.
  const expandedPublic = resolvePlaybackCandidates(rawProd, {
    isPublicFullSite: true,
    preferLocalMirror: false,
    baseUrl: "/visual-vocab/",
    now: 1000,
  });
  assert.deepEqual(expandedPublic, [
    "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/radiant.mp3",
    "https://gcore.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/radiant.mp3",
    "https://fastly.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/radiant.mp3",
    "https://raw.githubusercontent.com/designfuchen/word-atlas/abc123/public/atlas/audio/uk/radiant.mp3",
    "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/us/radiant.mp3",
    "https://gcore.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/us/radiant.mp3",
    "https://fastly.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/us/radiant.mp3",
    "https://raw.githubusercontent.com/designfuchen/word-atlas/abc123/public/atlas/audio/us/radiant.mp3",
  ]);

  // DEV preserves local /atlas/audio/ mirror first.
  const rawDev = buildCandidateAudioUrls(cdnUk, [], "radiant", "uk", {
    preferLocalMirror: true,
    baseUrl: "/",
  });
  const expandedDev = resolvePlaybackCandidates(rawDev, {
    isPublicFullSite: false,
    preferLocalMirror: true,
    baseUrl: "/",
    now: 1000,
  });
  assert.equal(expandedDev[0], "/atlas/audio/uk/radiant.mp3");
  assert.equal(expandedDev[1], cdnUk);
  assert.equal(
    expandedDev[2],
    "https://gcore.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/radiant.mp3",
  );

  // Failing cdn and succeeding gcore promotes gcore to #1 and demotes cdn until cooldown expires.
  recordAudioHostFailure(cdnUk, 2000);
  recordAudioHostSuccess(
    "https://gcore.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/radiant.mp3",
    2100,
  );
  assert.deepEqual(getOrderedJsDelivrAudioHosts(2500), [
    "gcore.jsdelivr.net",
    "fastly.jsdelivr.net",
    "cdn.jsdelivr.net",
  ]);
  // After 5-minute cooldown expires, gcore stays preferred (#1) while cdn recovers ahead of fastly.
  assert.deepEqual(getOrderedJsDelivrAudioHosts(2000 + 6 * 60_000), [
    "gcore.jsdelivr.net",
    "cdn.jsdelivr.net",
    "fastly.jsdelivr.net",
  ]);
});

test("playDetailed fails over from stalled cdn.jsdelivr.net to gcore.jsdelivr.net and promotes gcore for the next word", async () => {
  installMocks();
  const attempted: string[] = [];

  class MirrorAudio extends FakeAudio {
    override play(): Promise<void> {
      this.playCalls++;
      attempted.push(this.src);
      if (this.src.startsWith("https://cdn.jsdelivr.net/")) {
        return new Promise<void>(() => {}); // Simulate network hang on cdn.jsdelivr.net
      }
      if (this.src.startsWith("https://fastly.jsdelivr.net/")) {
        return Promise.reject(new Error("fastly timeout"));
      }
      return super.play();
    }
  }
  g.Audio = MirrorAudio;

  const r1 = await playDetailed({
    url: "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/radiant.mp3",
    fallbackUrls: ["https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/us/radiant.mp3"],
    text: "radiant",
    accent: "uk",
    loadTimeoutMs: 25,
  });
  assert.equal(r1.source, "recorded");
  assert.equal(
    r1.url,
    "https://gcore.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/radiant.mp3",
  );

  // Next word hits gcore.jsdelivr.net FIRST without ever retrying stalled cdn.jsdelivr.net.
  attempted.length = 0;
  const r2 = await playDetailed({
    url: "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/radical.mp3",
    fallbackUrls: ["https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/us/radical.mp3"],
    text: "radical",
    accent: "uk",
    loadTimeoutMs: 25,
  });
  assert.equal(r2.source, "recorded");
  assert.equal(
    r2.url,
    "https://gcore.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/radical.mp3",
  );
  assert.deepEqual(attempted, [
    "https://gcore.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/radical.mp3",
  ]);
});

test("playDetailed skips a timed-out CDN host on fallback accent within the same step", async () => {
  const { synth } = installMocks();
  synth.voices = [{ name: "Microsoft Hazel", lang: "en-GB", localService: true }];
  const attempted: string[] = [];

  class AllBrokenCdnAudio extends FakeAudio {
    override play(): Promise<void> {
      this.playCalls++;
      attempted.push(this.src);
      if (this.src.startsWith("https://cdn.jsdelivr.net/")) {
        return new Promise<void>(() => {}); // timeout
      }
      return Promise.reject(new Error("unavailable"));
    }
  }
  g.Audio = AllBrokenCdnAudio;

  const res = await playDetailed({
    url: "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/obscure.mp3",
    fallbackUrls: ["https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/us/obscure.mp3"],
    text: "obscure",
    accent: "uk",
    loadTimeoutMs: 20,
  });
  assert.equal(res.source, "device");
  assert.equal(res.voiceName, "Microsoft Hazel");
  // cdn.jsdelivr.net timed out on uk and must NOT be retried again on us in the same step.
  const cdnAttempts = attempted.filter((u) => u.startsWith("https://cdn.jsdelivr.net/"));
  assert.equal(cdnAttempts.length, 1);
});

test("playDetailed bounds stalled packed archive fetches and falls back cleanly to Web Speech", async () => {
  const { synth } = installMocks();
  synth.voices = [{ name: "Daniel", lang: "en-GB", localService: true }];
  const savedFetch = g.fetch;
  try {
    g.fetch = () => new Promise(() => {}); // Hung ZIP archive download
    const startedAt = Date.now();
    const res = await playDetailed({
      url: "/public-media/audio-packs/test-hang-pack.zip#rb27-radiate-1-uk.mp3",
      text: "radiate",
      accent: "uk",
      loadTimeoutMs: 30,
    });
    const elapsed = Date.now() - startedAt;
    assert.equal(res.source, "device");
    assert.equal(res.voiceName, "Daniel");
    assert.ok(elapsed < 400, `Expected bounded packed timeout fallback, took ${elapsed}ms`);

    // Interrupting stopAudio() while awaiting a hung pack resolves stopped immediately.
    const t0 = Date.now();
    const pStop = playDetailed({
      url: "/public-media/audio-packs/test-hang-pack.zip#rb27-obsession-12-uk.mp3",
      text: "obsession",
      accent: "uk",
      loadTimeoutMs: 500,
    });
    setTimeout(() => stopAudio(), 15);
    const rStop = await pStop;
    assert.equal(rStop.source, "stopped");
    assert.ok(Date.now() - t0 < 250, "Expected immediate cancellation while awaiting packed archive");
  } finally {
    g.fetch = savedFetch;
  }
});

test("playWebSpeech retries automatically with a local voice when a cloud voice fails or hangs silently", async () => {
  const { synth } = installMocks({ audio: false });
  synth.voices = [
    { name: "Microsoft Sonia Online (Natural) - English (United Kingdom)", lang: "en-GB", localService: false },
    { name: "Microsoft Hazel - English (United Kingdom)", lang: "en-GB", localService: true },
  ];

  // Case 1: Cloud voice emits network error -> immediately retries local voice and succeeds.
  synth.onSpeak = (u, s) => {
    if (u.voice?.localService === false) {
      setTimeout(() => u.onerror?.({ error: "network" }), 5);
      return;
    }
    s.speaking = true;
    setTimeout(() => u.onstart?.(), 5);
    setTimeout(() => {
      s.speaking = false;
      u.onend?.();
    }, 15);
  };

  const r1 = await playDetailed({ text: "abide", accent: "uk", cancelDelayMs: 5 });
  assert.equal(r1.source, "device");
  assert.equal(r1.voiceName, "Microsoft Hazel - English (United Kingdom)");
  assert.equal(synth.spoken.length, 2);

  // Subsequent play prefers local voice directly during cooldown without touching broken cloud voice.
  const r2 = await playDetailed({ text: "radiant", accent: "uk", cancelDelayMs: 5 });
  assert.equal(r2.source, "device");
  assert.equal(r2.voiceName, "Microsoft Hazel - English (United Kingdom)");
  assert.equal(synth.spoken.length, 3);

  // Case 2: Reset health -> cloud voice hangs with speaking=true & no onstart -> watchdog catches & retries local voice.
  resetAudioHostHealth();
  synth.spoken = [];
  synth.onSpeak = (u, s) => {
    if (u.voice?.localService === false) {
      s.speaking = true; // Stuck in Chrome cloud TTS queue, never fires onstart
      return;
    }
    s.speaking = true;
    setTimeout(() => u.onstart?.(), 5);
    setTimeout(() => {
      s.speaking = false;
      u.onend?.();
    }, 15);
  };
  const r3 = await playDetailed({
    text: "vessel",
    accent: "uk",
    startTimeoutMs: 25,
    cancelDelayMs: 5,
    maxDurationMs: 500,
  });
  assert.equal(r3.source, "device");
  assert.equal(r3.voiceName, "Microsoft Hazel - English (United Kingdom)");
  assert.equal(synth.spoken.length, 2);
});

test("NotAllowedError recovers via unlocked AudioContext when user already interacted, while staying blocked pre-gesture", async () => {
  installMocks();
  const savedCtx = g.AudioContext;
  const savedFetch = g.fetch;
  let startedRate = 0;

  class BlockedAudio extends FakeAudio {
    override play(): Promise<void> {
      const err = new Error("user gesture expired");
      err.name = "NotAllowedError";
      return Promise.reject(err);
    }
  }
  class FakeAudioContext {
    state: "suspended" | "running" = "suspended";
    destination = {};
    async resume() {
      this.state = "running";
    }
    async decodeAudioData() {
      return { duration: 0.8 };
    }
    createBufferSource() {
      const node = {
        buffer: null as unknown,
        playbackRate: { value: 1 },
        onended: null as (() => void) | null,
        connect() {
          return this;
        },
        start() {
          startedRate = this.playbackRate.value;
          setTimeout(() => this.onended?.(), 10);
        },
        stop() {
          this.onended = null;
        },
      };
      return node;
    }
  }

  try {
    g.Audio = BlockedAudio;
    g.AudioContext = FakeAudioContext;
    g.fetch = async () =>
      ({
        ok: true,
        async arrayBuffer() {
          return new ArrayBuffer(16);
        },
      }) as Response;

    // Pre-gesture (AudioContext still suspended / not unlocked): stays autoplayBlocked.
    const preGesture = await playDetailed({
      url: "blob:https://example.test/word-0",
      text: "radiate",
      accent: "uk",
      isAutoplay: true,
    });
    assert.equal(preGesture.source, "stopped");
    assert.equal(preGesture.autoplayBlocked, true);

    // Post-gesture (after unlockAudio() resumes AudioContext): recovers cleanly via Web Audio.
    unlockAudio();
    await new Promise((r) => setTimeout(r, 5));

    const res = await playDetailed({
      url: "blob:https://example.test/word-1",
      text: "radiate",
      accent: "uk",
      rate: 0.72,
      isAutoplay: true,
    });
    assert.equal(res.source, "recorded");
    assert.equal(res.autoplayBlocked, undefined);
    assert.equal(startedRate, 0.72);
  } finally {
    g.AudioContext = savedCtx;
    g.fetch = savedFetch;
  }
});

test("onPause ignores stale queued pause events while a reused Audio element is actively playing", async () => {
  installMocks();
  class StalePauseAudio extends FakeAudio {
    private pauseFns = new Set<() => void>();
    override addEventListener(type: string, fn: () => void) {
      if (type === "pause") this.pauseFns.add(fn);
      super.addEventListener(type, fn);
    }
    override removeEventListener(type: string, fn: () => void) {
      if (type === "pause") this.pauseFns.delete(fn);
      super.removeEventListener(type, fn);
    }
    dispatchStalePauseWhilePlaying() {
      // Simulate Chromium firing a queued pause event after play() has already set paused=false.
      this.paused = false;
      for (const fn of [...this.pauseFns]) fn();
    }
  }
  g.Audio = StalePauseAudio;
  FakeAudio.behavior = (inst) => {
    setTimeout(() => (inst as StalePauseAudio).dispatchStalePauseWhilePlaying(), 5);
    setTimeout(() => inst.emit("ended"), 45);
  };
  const startedAt = Date.now();
  const res = await playDetailed({ url: "/audio/reused.mp3", text: "reused", accent: "uk" });
  const elapsed = Date.now() - startedAt;
  assert.equal(res.source, "recorded");
  assert.ok(elapsed >= 30, `Expected stale pause to be ignored until ended, resolved in ${elapsed}ms`);
});

test("mobile NotAllowedError with unlocked AudioContext still fails over across broken/stalled CDN mirrors with loadTimeoutMs", async () => {
  installMocks();
  const savedCtx = g.AudioContext;
  const savedFetch = g.fetch;
  const fetched: string[] = [];

  class BlockedAudio extends FakeAudio {
    override play(): Promise<void> {
      const err = new Error("user gesture lost");
      err.name = "NotAllowedError";
      return Promise.reject(err);
    }
  }
  class SuspendedThenRunningCtx {
    state: "suspended" | "running" = "suspended";
    destination = {};
    async resume() {
      this.state = "running";
    }
    async decodeAudioData() {
      return { duration: 0.6 };
    }
    createBufferSource() {
      return {
        buffer: null as unknown,
        playbackRate: { value: 1 },
        onended: null as (() => void) | null,
        connect() {
          return this;
        },
        start() {
          setTimeout(() => this.onended?.(), 8);
        },
        stop() {
          this.onended = null;
        },
      };
    }
  }

  try {
    g.Audio = BlockedAudio;
    g.AudioContext = SuspendedThenRunningCtx;
    g.fetch = (input: unknown, init?: { signal?: AbortSignal }) => {
      const url = String(input);
      fetched.push(url);
      if (url.startsWith("https://cdn.jsdelivr.net/")) {
        // Simulate hung CDN aborted by loadTimeoutMs
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        });
      }
      return Promise.resolve({
        ok: true,
        async arrayBuffer() {
          return new ArrayBuffer(16);
        },
      } as Response);
    };

    unlockAudio();
    const res = await playDetailed({
      url: "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/radiant.mp3",
      text: "radiant",
      accent: "uk",
      loadTimeoutMs: 30,
      isAutoplay: true,
    });
    assert.equal(res.source, "recorded");
    assert.equal(res.autoplayBlocked, undefined);
    assert.equal(
      res.url,
      "https://gcore.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/radiant.mp3",
    );
    assert.equal(fetched.length, 2);
    assert.equal(getOrderedJsDelivrAudioHosts()[0], "gcore.jsdelivr.net");
  } finally {
    g.AudioContext = savedCtx;
    g.fetch = savedFetch;
  }
});

test("Chinese Windows UK accent falls back to local en-US voice (Zira) when en-GB cloud voices fail or offline", async () => {
  const { synth } = installMocks({ audio: false });
  synth.voices = [
    { name: "Microsoft Sonia Online (Natural) - English (United Kingdom)", lang: "en-GB", localService: false },
    { name: "Microsoft Libby Online (Natural) - English (United Kingdom)", lang: "en-GB", localService: false },
    { name: "Microsoft Zira - English (United States)", lang: "en-US", localService: true },
  ];

  // Offline UK selection must strictly prefer local Zira over cloud Sonia Online.
  const offlinePick = selectBestVoice(synth.voices, "uk", { offline: true });
  assert.equal(offlinePick?.name, "Microsoft Zira - English (United States)");

  synth.onSpeak = (u, s) => {
    if (u.voice?.localService === false) {
      setTimeout(() => u.onerror?.({ error: "network" }), 5);
      return;
    }
    s.speaking = true;
    setTimeout(() => u.onstart?.(), 5);
    setTimeout(() => {
      s.speaking = false;
      u.onend?.();
    }, 10);
  };

  const r1 = await playDetailed({ text: "radiant", accent: "uk", cancelDelayMs: 5 });
  assert.equal(r1.source, "device");
  assert.equal(r1.voiceName, "Microsoft Zira - English (United States)");

  // Next word during cooldown picks local Zira directly without retrying broken cloud Sonia.
  const r2 = await playDetailed({ text: "radical", accent: "uk", cancelDelayMs: 5 });
  assert.equal(r2.source, "device");
  assert.equal(r2.voiceName, "Microsoft Zira - English (United States)");
  assert.equal(synth.spoken.length, 3);
});

test("jsDelivr host health persists across reloads via localStorage and expires cleanly", () => {
  const savedStorage = g.localStorage;
  const mem = new Map<string, string>();
  g.localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
    removeItem: (k: string) => {
      mem.delete(k);
    },
  };
  try {
    resetAudioHostHealth();
    const now = 1_700_000_000_000;
    recordAudioHostFailure("https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc/public/atlas/audio/uk/a.mp3", now);
    recordAudioHostSuccess("https://gcore.jsdelivr.net/gh/designfuchen/word-atlas@abc/public/atlas/audio/uk/a.mp3", now + 100);

    // Simulate page reload (clears in-memory map, keeps localStorage).
    resetAudioHostHealth({ keepStorage: true });
    assert.deepEqual(getOrderedJsDelivrAudioHosts(now + 1000), [
      "gcore.jsdelivr.net",
      "fastly.jsdelivr.net",
      "cdn.jsdelivr.net",
    ]);
  } finally {
    resetAudioHostHealth();
    g.localStorage = savedStorage;
  }
});

test("rapid stopAudio() or next-word play() aborts uncached loading Audio without mis-marking host failure or corrupting cache", async () => {
  installMocks();
  resetAudioHostHealth();

  class AbortTrackingAudio extends FakeAudio {
    removedAttrs: string[] = [];
    rejectPlay: ((err: Error) => void) | null = null;
    hangLoad = false;

    removeAttribute(name: string) {
      this.removedAttrs.push(name);
      if (name === "src") {
        this.src = "";
      }
    }

    override load() {
      super.load();
      // Real browsers emit an error event and reject pending play() with AbortError after src removal + load().
      if (!this.src) {
        this.emit("error");
        const rej = this.rejectPlay;
        this.rejectPlay = null;
        if (rej) {
          const err = new Error("The play() request was interrupted by a new load request.");
          err.name = "AbortError";
          queueMicrotask(() => rej(err));
        }
      }
    }

    override play(): Promise<void> {
      this.playCalls++;
      this.paused = false;
      this.ended = false;
      if (this.hangLoad || this.src.includes("slow-")) {
        return new Promise<void>((_resolve, reject) => {
          this.rejectPlay = reject;
        });
      }
      return super.play();
    }
  }

  g.Audio = AbortTrackingAudio;

  // Case 1: Uncached slow CDN audio interrupted by stopAudio() before starting (!started) -> aborted cleanly, host stays healthy.
  const slowUrl1 = "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/slow-one.mp3";
  const p1 = playDetailed({ url: slowUrl1, text: "slow one", accent: "uk", loadTimeoutMs: 500 });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(FakeAudio.instances.length, 1);
  const el1 = FakeAudio.instances[0] as AbortTrackingAudio;

  stopAudio();
  const res1 = await p1;
  await new Promise((r) => setTimeout(r, 5));

  assert.equal(res1.source, "stopped");
  assert.deepEqual(el1.removedAttrs, ["src"]);
  assert.equal(el1.src, "");
  assert.equal(el1.loadCalls, 1);
  assert.equal(el1.pauseCalls, 1);
  assert.equal(getOrderedJsDelivrAudioHosts()[0], "cdn.jsdelivr.net");

  // Case 2: Rapid burst of 6 next-word clicks on uncached slow CDN URLs -> every skipped socket aborts once, final word plays cleanly.
  const burstPromises: ReturnType<typeof playDetailed>[] = [];
  const burstElements: AbortTrackingAudio[] = [];
  for (let i = 0; i < 6; i++) {
    const slowUrl = `https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/slow-burst-${i}.mp3`;
    burstPromises.push(playDetailed({ url: slowUrl, text: `slow burst ${i}`, accent: "uk", loadTimeoutMs: 500 }));
    await new Promise((r) => setTimeout(r, 4));
    burstElements.push(FakeAudio.instances[FakeAudio.instances.length - 1] as AbortTrackingAudio);
  }

  const fastUrl = "/audio/fast-next.mp3";
  const pNext = playDetailed({ url: fastUrl, text: "fast next", accent: "uk" });
  const [burstResults, resNext] = await Promise.all([Promise.all(burstPromises), pNext]);

  for (let i = 0; i < 6; i++) {
    assert.equal(burstResults[i].source, "stopped");
    assert.deepEqual(burstElements[i].removedAttrs, ["src"]);
    assert.equal(burstElements[i].src, "");
    assert.equal(burstElements[i].loadCalls, 1);
    assert.equal(burstElements[i].pauseCalls, 1);
  }
  assert.equal(resNext.source, "recorded");
  assert.equal(getOrderedJsDelivrAudioHosts()[0], "cdn.jsdelivr.net");

  // Case 3: Cached (preloaded) element interrupted before starting must NOT have its src stripped.
  const cachedUrl = "/audio/preloaded-slow.mp3";
  assert.equal(preloadAudio([cachedUrl]), 1);
  const cachedEl = FakeAudio.instances[FakeAudio.instances.length - 1] as AbortTrackingAudio;
  cachedEl.hangLoad = true;
  const loadCallsBefore = cachedEl.loadCalls;

  const pCached = playDetailed({ url: cachedUrl, text: "cached", accent: "uk", loadTimeoutMs: 500 });
  await new Promise((r) => setTimeout(r, 10));
  stopAudio();
  const resCached = await pCached;

  assert.equal(resCached.source, "stopped");
  assert.deepEqual(cachedEl.removedAttrs, []);
  assert.equal(cachedEl.src, cachedUrl);
  assert.equal(cachedEl.loadCalls, loadCallsBefore);
  assert.equal(cachedEl.pauseCalls, 1);

  // Case 4: Started element interrupted by stopAudio() pauses exactly once without stripping src.
  FakeAudio.behavior = () => {
    // Keep playing until explicitly stopped.
  };
  const startedUrl = "/audio/already-started.mp3";
  const pStarted = playDetailed({ url: startedUrl, text: "already started", accent: "uk" });
  await new Promise((r) => setTimeout(r, 10));
  const startedEl = FakeAudio.instances[FakeAudio.instances.length - 1] as AbortTrackingAudio;
  stopAudio();
  const resStarted = await pStarted;

  assert.equal(resStarted.source, "stopped");
  assert.deepEqual(startedEl.removedAttrs, []);
  assert.equal(startedEl.src, startedUrl);
  assert.equal(startedEl.pauseCalls, 1);
});

test("wireGestureUnlockOnce registers capture+passive touchend/click/pointerdown/keydown once and unlocks audio via touchend and click", async () => {
  installMocks();
  const savedDocument = g.document;
  const savedCtx = g.AudioContext;
  const savedFetch = g.fetch;

  type RecordedListener = { type: string; fn: () => void; opts: unknown };
  const makeFakeDoc = () => {
    const recorded: RecordedListener[] = [];
    return {
      recorded,
      addEventListener(type: string, fn: () => void, opts?: unknown) {
        recorded.push({ type, fn, opts });
      },
      dispatch(type: string) {
        for (const entry of recorded) {
          if (entry.type === type) entry.fn();
        }
      },
    };
  };
  const fakeDoc = makeFakeDoc();
  const otherDoc = makeFakeDoc();

  class BlockedAudio extends FakeAudio {
    override play(): Promise<void> {
      const err = new Error("user gesture required");
      err.name = "NotAllowedError";
      return Promise.reject(err);
    }
  }

  let ctxCreated = 0;
  let resumeCalls = 0;
  let silentPrimes = 0;
  let allowResumeUnlock = true;
  let returnUndefinedFromResume = false;

  class FakeAudioContext {
    state: "suspended" | "running" = "suspended";
    destination = {};
    constructor() {
      ctxCreated++;
    }
    resume() {
      resumeCalls++;
      if (returnUndefinedFromResume) {
        return undefined as unknown as Promise<void>;
      }
      if (allowResumeUnlock) {
        this.state = "running";
      }
      return Promise.resolve();
    }
    createBuffer() {
      return { duration: 0.001 };
    }
    async decodeAudioData() {
      return { duration: 0.5 };
    }
    createBufferSource() {
      return {
        buffer: null as { duration: number } | null,
        playbackRate: { value: 1 },
        onended: null as (() => void) | null,
        connect() {
          return this;
        },
        start() {
          if (this.buffer && this.buffer.duration <= 0.01) {
            silentPrimes++;
            return;
          }
          setTimeout(() => this.onended?.(), 8);
        },
        stop() {
          this.onended = null;
        },
      };
    }
  }

  try {
    g.document = fakeDoc;
    g.Audio = BlockedAudio;
    g.AudioContext = FakeAudioContext;
    g.fetch = async () =>
      ({
        ok: true,
        async arrayBuffer() {
          return new ArrayBuffer(16);
        },
      }) as Response;

    resetAudioHostHealth();
    // Calling twice on the same document or swapping away and back must wire each document exactly once.
    wireGestureUnlockOnce();
    wireGestureUnlockOnce();
    g.document = otherDoc;
    wireGestureUnlockOnce();
    g.document = fakeDoc;
    wireGestureUnlockOnce();

    assert.deepEqual(
      fakeDoc.recorded.map((r) => r.type),
      ["pointerdown", "touchend", "click", "keydown"],
    );
    for (const r of fakeDoc.recorded) {
      assert.deepEqual(r.opts, { capture: true, passive: true });
    }

    // Pre-gesture: NotAllowedError stays autoplayBlocked.
    const blocked = await playDetailed({
      url: "blob:https://example.test/ios-pre",
      text: "pre",
      accent: "uk",
      isAutoplay: true,
    });
    assert.equal(blocked.source, "stopped");
    assert.equal(blocked.autoplayBlocked, true);

    // Real iOS Safari sequence: pointerdown fires first and fails to unlock AudioContext,
    // then touchend fires on the same tap and succeeds in unlocking it.
    allowResumeUnlock = false;
    fakeDoc.dispatch("pointerdown");
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(ctxCreated, 1);
    assert.equal(resumeCalls, 1);
    assert.equal(silentPrimes, 1);

    allowResumeUnlock = true;
    fakeDoc.dispatch("touchend");
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(ctxCreated, 1);
    assert.equal(resumeCalls, 2);
    assert.equal(silentPrimes, 2);

    const afterTouchEnd = await playDetailed({
      url: "blob:https://example.test/ios-touchend",
      text: "touchend",
      accent: "uk",
      isAutoplay: true,
    });
    assert.equal(afterTouchEnd.source, "recorded");
    assert.equal(afterTouchEnd.autoplayBlocked, undefined);

    // Re-lock and verify unlock via click gesture as well.
    resetAudioHostHealth();
    const blockedAgain = await playDetailed({
      url: "blob:https://example.test/ios-relocked",
      text: "relocked",
      accent: "uk",
      isAutoplay: true,
    });
    assert.equal(blockedAgain.source, "stopped");
    assert.equal(blockedAgain.autoplayBlocked, true);

    fakeDoc.dispatch("click");
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(ctxCreated, 2);
    assert.equal(resumeCalls, 3);
    assert.equal(silentPrimes, 3);

    const afterClick = await playDetailed({
      url: "blob:https://example.test/ios-click",
      text: "click",
      accent: "uk",
      isAutoplay: true,
    });
    assert.equal(afterClick.source, "recorded");
    assert.equal(afterClick.autoplayBlocked, undefined);

    // Legacy webkitAudioContext where resume() returns undefined must still run silent buffer prime.
    resetAudioHostHealth();
    returnUndefinedFromResume = true;
    fakeDoc.dispatch("touchend");
    assert.equal(ctxCreated, 3);
    assert.equal(resumeCalls, 4);
    assert.equal(silentPrimes, 4);
  } finally {
    resetAudioHostHealth();
    g.document = savedDocument;
    g.AudioContext = savedCtx;
    g.fetch = savedFetch;
  }
});

function installFakeTimers() {
  const savedSetTimeout = globalThis.setTimeout;
  const savedClearTimeout = globalThis.clearTimeout;
  let now = 0;
  let nextId = 1;
  const queue = new Map<number, { at: number; fn: () => void }>();

  globalThis.setTimeout = ((fn: () => void, ms = 0) => {
    const id = nextId++;
    queue.set(id, { at: now + Math.max(0, Number(ms) || 0), fn });
    return id as unknown as ReturnType<typeof setTimeout>;
  }) as typeof setTimeout;

  globalThis.clearTimeout = ((id: ReturnType<typeof setTimeout> | undefined) => {
    queue.delete(id as unknown as number);
  }) as typeof clearTimeout;

  return {
    tick(ms: number) {
      const target = now + ms;
      while (true) {
        let earliestId: number | null = null;
        let earliestAt = Infinity;
        for (const [id, entry] of queue.entries()) {
          if (entry.at <= target && entry.at < earliestAt) {
            earliestAt = entry.at;
            earliestId = id;
          }
        }
        if (earliestId === null) break;
        const entry = queue.get(earliestId);
        queue.delete(earliestId);
        now = earliestAt;
        entry?.fn();
      }
      now = target;
    },
    restore() {
      queue.clear();
      globalThis.setTimeout = savedSetTimeout;
      globalThis.clearTimeout = savedClearTimeout;
    },
  };
}

test("preloadAudio caps unverified jsDelivr host to 1 in-flight probe across rapid calls until ready, error, timeout, or reset", () => {
  installMocks();
  resetAudioHostHealth();

  let throwOnNextLoad = false;

  class ProbeAudio extends FakeAudio {
    readyState = 0;
    removedAttrs: string[] = [];

    removeAttribute(name: string) {
      this.removedAttrs.push(name);
      if (name === "src") {
        this.src = "";
      }
    }

    override load() {
      super.load();
      if (throwOnNextLoad) {
        throwOnNextLoad = false;
        throw new Error("synthetic load failure");
      }
    }
  }

  const cdnUrl = (name: string) =>
    `https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/${name}.mp3`;

  g.Audio = ProbeAudio;
  const timers = installFakeTimers();

  try {
    // Case A: 6+ rapid preloadAudio calls (<500ms) on a cold unverified CDN open only 1 probe until loadeddata fires.
    assert.equal(preloadAudio([cdnUrl("a1"), cdnUrl("a2")]), 1);
    assert.equal(FakeAudio.instances.length, 1);
    assert.equal(FakeAudio.instances[0].src, cdnUrl("a1"));

    for (let i = 3; i <= 8; i++) {
      timers.tick(50);
      assert.equal(preloadAudio([cdnUrl(`a${i}`)]), 0);
    }
    assert.equal(FakeAudio.instances.length, 1);

    // Once the single probe emits loadeddata, the host is verified and parallel preloads proceed.
    FakeAudio.instances[0].emit("loadeddata");
    assert.equal(preloadAudio([cdnUrl("a3"), cdnUrl("a4"), cdnUrl("a5")]), 3);
    assert.equal(FakeAudio.instances.length, 4);

    // Case B: onFail releases the failed host and single-probe-gates the secondary unverified mirror too.
    clearAudioCache();
    FakeAudio.instances = [];
    assert.equal(preloadAudio([cdnUrl("b1")]), 1);
    assert.equal(preloadAudio([cdnUrl("b2")]), 0);
    assert.equal(FakeAudio.instances.length, 1);

    FakeAudio.instances[0].emit("error");
    assert.equal(FakeAudio.instances.length, 2);
    assert.ok(FakeAudio.instances[1].src.startsWith("https://gcore.jsdelivr.net/"));

    // While gcore probe is still unverified and in-flight, rapid calls must not stack extra gcore sockets.
    assert.equal(preloadAudio([cdnUrl("b3")]), 0);
    assert.equal(FakeAudio.instances.length, 2);

    FakeAudio.instances[1].emit("canplay");
    assert.equal(preloadAudio([cdnUrl("b3"), cdnUrl("b4")]), 2);
    assert.equal(FakeAudio.instances.length, 4);

    // Case C: probeTimer releases hung unverified CDN probes after timeout and advances across mirrors.
    clearAudioCache();
    FakeAudio.instances = [];
    assert.equal(preloadAudio([cdnUrl("c1")]), 1);
    for (let i = 2; i <= 7; i++) {
      timers.tick(60);
      assert.equal(preloadAudio([cdnUrl(`c${i}`)]), 0);
    }
    assert.equal(FakeAudio.instances.length, 1);

    // Hedge fires past 850ms and opens 1 secondary probe on gcore.
    timers.tick(540); // total 900ms
    assert.equal(FakeAudio.instances.length, 2);
    assert.ok(FakeAudio.instances[1].src.startsWith("https://gcore.jsdelivr.net/"));

    // Primary cdn probe times out past 2800ms: aborted & demoted, while gcore probe stays single-socket gated.
    timers.tick(1950); // total 2850ms
    assert.deepEqual((FakeAudio.instances[0] as ProbeAudio).removedAttrs, ["src"]);
    assert.equal(getOrderedJsDelivrAudioHosts()[0], "gcore.jsdelivr.net");
    assert.equal(preloadAudio([cdnUrl("c8")]), 0);
    assert.equal(FakeAudio.instances.length, 2);

    // Secondary gcore probe times out past 850 + 2800 = 3650ms -> fastly becomes available for probing.
    timers.tick(900); // total 3750ms
    assert.deepEqual((FakeAudio.instances[1] as ProbeAudio).removedAttrs, ["src"]);
    assert.equal(getOrderedJsDelivrAudioHosts()[0], "fastly.jsdelivr.net");
    assert.equal(preloadAudio([cdnUrl("c9")]), 1);
    assert.equal(FakeAudio.instances.length, 3);
    assert.ok(FakeAudio.instances[2].src.startsWith("https://fastly.jsdelivr.net/"));

    // Case D: resetAudioHostHealth() clears active probes & cancels stale timers; load() throws never wedge probe state.
    clearAudioCache();
    FakeAudio.instances = [];
    assert.equal(preloadAudio([cdnUrl("d1")]), 1);
    assert.equal(preloadAudio([cdnUrl("d2")]), 0);
    resetAudioHostHealth();
    assert.equal(preloadAudio([cdnUrl("d2")]), 1);
    assert.equal(FakeAudio.instances.length, 2);

    timers.tick(3000);
    assert.deepEqual((FakeAudio.instances[0] as ProbeAudio).removedAttrs, []);
    assert.deepEqual((FakeAudio.instances[1] as ProbeAudio).removedAttrs, ["src"]);

    clearAudioCache();
    FakeAudio.instances = [];
    throwOnNextLoad = true;
    assert.equal(preloadAudio([cdnUrl("e1")]), 0);
    assert.equal(preloadAudio([cdnUrl("e2")]), 1);
    assert.equal(FakeAudio.instances.length, 2);

    // Case E: Stale pre-reset loadeddata/error events after resetAudioHostHealth() must be ignored.
    clearAudioCache();
    FakeAudio.instances = [];
    assert.equal(preloadAudio([cdnUrl("f1")]), 1);
    const staleReadyEl = FakeAudio.instances[0];
    resetAudioHostHealth();
    assert.equal(preloadAudio([cdnUrl("f2")]), 1);
    assert.equal(FakeAudio.instances.length, 2);
    // Late loadeddata on pre-reset element must NOT verify the host or break f2's active probe cap.
    staleReadyEl.emit("loadeddata");
    assert.equal(preloadAudio([cdnUrl("f3")]), 0);
    assert.equal(FakeAudio.instances.length, 2);

    clearAudioCache();
    FakeAudio.instances = [];
    assert.equal(preloadAudio([cdnUrl("f4")]), 1);
    const staleFailEl = FakeAudio.instances[0];
    resetAudioHostHealth();
    assert.equal(preloadAudio([cdnUrl("f5")]), 1);
    assert.equal(FakeAudio.instances.length, 2);
    // Late error on pre-reset element must NOT demote cdn or spawn a rogue gcore fallback preload.
    staleFailEl.emit("error");
    assert.equal(getOrderedJsDelivrAudioHosts()[0], "cdn.jsdelivr.net");
    assert.equal(FakeAudio.instances.length, 2);
    assert.equal(preloadAudio([cdnUrl("f6")]), 0);

    // Case F: Minimal Audio shims without numeric readyState still release their probe slot after timeout.
    clearAudioCache();
    FakeAudio.instances = [];
    g.Audio = FakeAudio;
    assert.equal(preloadAudio([cdnUrl("g1")]), 1);
    assert.equal(preloadAudio([cdnUrl("g2")]), 0);
    assert.equal(FakeAudio.instances.length, 1);
    timers.tick(2800);
    assert.equal(getOrderedJsDelivrAudioHosts()[0], "cdn.jsdelivr.net");
    assert.equal(preloadAudio([cdnUrl("g2")]), 1);
    assert.equal(FakeAudio.instances.length, 2);
  } finally {
    clearAudioCache();
    timers.restore();
  }
});

test("preloadAudio keeps probe slot held across currentAudio overlap and cancels preload timers on playback teardown", async () => {
  installMocks();
  resetAudioHostHealth();

  class HangableProbeAudio extends FakeAudio {
    readyState = 0;
    removedAttrs: string[] = [];
    hangPlay = false;

    removeAttribute(name: string) {
      this.removedAttrs.push(name);
      if (name === "src") {
        this.src = "";
      }
    }

    override play(): Promise<void> {
      this.playCalls++;
      this.paused = false;
      this.ended = false;
      if (this.hangPlay) {
        return new Promise<void>(() => {});
      }
      return super.play();
    }
  }

  const cdnUrl = (name: string) =>
    `https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/audio/uk/${name}.mp3`;

  g.Audio = HangableProbeAudio;
  const timers = installFakeTimers();

  try {
    // Subcase 1: Preloaded unverified probe promoted to currentAudio right before 2800ms probeTimer
    // must keep blocking duplicate preloads until playback stops, then release and abort cleanly.
    assert.equal(preloadAudio([cdnUrl("h1")]), 1);
    const el1 = FakeAudio.instances[0] as HangableProbeAudio;
    el1.hangPlay = true;

    timers.tick(2500);
    const p1 = playDetailed({ url: cdnUrl("h1"), text: "h1", accent: "uk", loadTimeoutMs: 2000 });
    await Promise.resolve();

    // Advance past 2800ms while el1 === currentAudio: slot stays occupied, zero extra cdn sockets open.
    timers.tick(400);
    assert.deepEqual(el1.removedAttrs, []);
    const countBeforeExtraPreload = FakeAudio.instances.length;
    assert.equal(preloadAudio([cdnUrl("h2")]), 0);
    assert.equal(FakeAudio.instances.length, countBeforeExtraPreload);

    // Stopping active playback releases the expired hung probe slot and aborts the 0-byte element.
    stopAudio();
    const r1 = await p1;
    assert.equal(r1.source, "stopped");
    assert.deepEqual(el1.removedAttrs, ["src"]);
    assert.equal(getOrderedJsDelivrAudioHosts()[0], "cdn.jsdelivr.net");
    assert.equal(preloadAudio([cdnUrl("h2")]), 1);

    // Subcase 2: When playRecordedUrl times out a reused preloaded probe before hedge/probe timers,
    // its preload timers are cancelled so no ghost hedge preload or second abort fires later.
    clearAudioCache();
    FakeAudio.instances = [];
    assert.equal(preloadAudio([cdnUrl("j1")]), 1);
    const el2 = FakeAudio.instances[0] as HangableProbeAudio;
    el2.hangPlay = true;

    const p2 = playDetailed({ url: cdnUrl("j1"), text: "j1", accent: "uk", loadTimeoutMs: 100 });
    await Promise.resolve();
    timers.tick(100);
    await Promise.resolve();
    await Promise.resolve();
    // Flush gcore playback completion (FakeAudio emits ended at +10ms)
    timers.tick(15);
    const r2 = await p2;
    assert.equal(r2.source, "recorded");
    assert.ok(r2.url?.startsWith("https://gcore.jsdelivr.net/"));
    assert.deepEqual(el2.removedAttrs, ["src"]);
    const instancesAfterFailover = FakeAudio.instances.length;

    // Advance well past 850ms hedgeTimer and 2800ms probeTimer: el2 must NOT be aborted again or spawn extra probes.
    timers.tick(3000);
    assert.deepEqual(el2.removedAttrs, ["src"]);
    assert.equal(FakeAudio.instances.length, instancesAfterFailover);
  } finally {
    stopAudio();
    clearAudioCache();
    timers.restore();
  }
});

test("playViaUnlockedAudioContext bounds hung ctx.resume() timeout and handles stopAudio() / late rejection cleanly", async () => {
  installMocks();
  const savedCtx = g.AudioContext;
  const savedFetch = g.fetch;
  const ducks: boolean[] = [];
  registerDuckHandler((on) => ducks.push(on));

  let fetchCalls = 0;
  let allowUnlock = false;
  const pendingResumeRejects: Array<(err: Error) => void> = [];

  class BlockedAudio extends FakeAudio {
    override play(): Promise<void> {
      const err = new Error("user gesture required");
      err.name = "NotAllowedError";
      return Promise.reject(err);
    }
  }

  class HungResumeAudioContext {
    state: "suspended" | "running" = "suspended";
    destination = {};
    resume(): Promise<void> {
      if (allowUnlock) {
        this.state = "running";
        return Promise.resolve();
      }
      return new Promise<void>((_resolve, reject) => {
        pendingResumeRejects.push(reject);
      });
    }
    createBuffer() {
      return { duration: 0.001 };
    }
    async decodeAudioData() {
      return { duration: 0.5 };
    }
    createBufferSource() {
      return {
        buffer: null as { duration: number } | null,
        playbackRate: { value: 1 },
        onended: null as (() => void) | null,
        connect() {
          return this;
        },
        start() {
          if (this.buffer && this.buffer.duration <= 0.01) return;
          setTimeout(() => this.onended?.(), 8);
        },
        stop() {
          this.onended = null;
        },
      };
    }
  }

  let fakeTimers: ReturnType<typeof installFakeTimers> | null = null;
  try {
    g.Audio = BlockedAudio;
    g.AudioContext = HungResumeAudioContext;
    g.fetch = async () => {
      fetchCalls++;
      return {
        ok: true,
        async arrayBuffer() {
          return new ArrayBuffer(16);
        },
      } as Response;
    };

    // Simulate iOS pointerdown on scroll: gestureUnlocked becomes true, but AudioContext stays suspended and resume() hangs.
    unlockAudio();

    // Case A: Tight loadTimeoutMs (35ms) bounds hung ctx.resume() and returns autoplayBlocked cleanly.
    const t0 = Date.now();
    const resTight = await playDetailed({
      url: "blob:https://example.test/hung-resume-tight",
      text: "scroll",
      accent: "uk",
      loadTimeoutMs: 35,
      isAutoplay: true,
    });
    const tightElapsed = Date.now() - t0;
    assert.equal(resTight.source, "stopped");
    assert.equal(resTight.autoplayBlocked, true);
    assert.ok(tightElapsed < 250, `Expected tight ctx.resume() timeout, took ${tightElapsed}ms`);
    assert.equal(fetchCalls, 0);
    assert.equal(getPlaybackState().playing, false);
    assert.equal(getPlaybackState().autoplayBlocked, true);
    assert.deepEqual(ducks, [true, false]);

    // Case B: Large loadTimeoutMs (6000ms) is still capped at 500ms so hung resume() never stalls for 6s.
    const t1 = Date.now();
    const resCapped = await playDetailed({
      url: "blob:https://example.test/hung-resume-capped",
      text: "capped",
      accent: "uk",
      loadTimeoutMs: 6000,
      isAutoplay: true,
    });
    const cappedElapsed = Date.now() - t1;
    assert.equal(resCapped.source, "stopped");
    assert.equal(resCapped.autoplayBlocked, true);
    assert.ok(
      cappedElapsed >= 420 && cappedElapsed < 1500,
      `Expected ~500ms capped ctx.resume() timeout, took ${cappedElapsed}ms`,
    );
    assert.equal(fetchCalls, 0);

    // Case C: stopAudio() immediately cancels a pending hung ctx.resume() without waiting for the 500ms timeout.
    const t2 = Date.now();
    const pStop = playDetailed({
      url: "blob:https://example.test/hung-resume-stop",
      text: "stop",
      accent: "uk",
      loadTimeoutMs: 5000,
      isAutoplay: true,
    });
    setTimeout(() => stopAudio(), 20);
    const resStop = await pStop;
    const stopElapsed = Date.now() - t2;
    assert.equal(resStop.source, "stopped");
    assert.equal(resStop.autoplayBlocked, undefined);
    assert.ok(stopElapsed < 250, `Expected immediate stopAudio() cancellation, took ${stopElapsed}ms`);

    // Case D: Late rejection of earlier hung resume() promises causes zero unhandled rejection,
    // and a real tap unlockAudio() recovers playback cleanly.
    while (pendingResumeRejects.length > 0) {
      pendingResumeRejects.pop()?.(new Error("late suspended rejection"));
    }
    await new Promise((r) => setTimeout(r, 10));

    allowUnlock = true;
    unlockAudio();
    const resRecovered = await playDetailed({
      url: "blob:https://example.test/hung-resume-recovered",
      text: "recovered",
      accent: "uk",
      loadTimeoutMs: 500,
      isAutoplay: true,
    });
    assert.equal(resRecovered.source, "recorded");
    assert.equal(resRecovered.autoplayBlocked, undefined);
    assert.equal(fetchCalls, 1);

    // Case E: Non-positive / NaN loadTimeoutMs (0, -50, NaN) still enforce the 500ms bound on hung ctx.resume().
    for (const badTimeout of [0, -50, Number.NaN]) {
      resetAudioHostHealth();
      allowUnlock = false;
      unlockAudio();
      fakeTimers = installFakeTimers();
      let done = false;
      const pBound = playDetailed({
        url: `blob:https://example.test/hung-resume-${String(badTimeout)}`,
        text: "bound",
        accent: "uk",
        loadTimeoutMs: badTimeout,
        isAutoplay: true,
      }).then((r) => {
        done = true;
        return r;
      });
      // Flush BlockedAudio.play() rejection microtask so resumeAudioContextBounded schedules its 500ms timer.
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      fakeTimers.tick(499);
      await Promise.resolve();
      assert.equal(done, false);
      fakeTimers.tick(1);
      const resBound = await pBound;
      assert.equal(resBound.source, "stopped");
      assert.equal(resBound.autoplayBlocked, true);
      fakeTimers.restore();
      fakeTimers = null;
    }

    // Case F: Overlapping playDetailed() (scroll then tap next word) immediately cancels hung ctx.resume()
    // without premature unducking or autoplayBlocked flicker.
    resetAudioHostHealth();
    allowUnlock = false;
    unlockAudio();
    ducks.length = 0;
    const fetchBeforeOverlap = fetchCalls;
    const pFirst = playDetailed({
      url: "blob:https://example.test/hung-resume-overlap-1",
      text: "first",
      accent: "uk",
      loadTimeoutMs: 5000,
      isAutoplay: true,
    });
    await new Promise((r) => setTimeout(r, 15));
    allowUnlock = true;
    unlockAudio();
    const pSecond = playDetailed({
      url: "blob:https://example.test/hung-resume-overlap-2",
      text: "second",
      accent: "uk",
      loadTimeoutMs: 500,
    });
    const [resFirst, resSecond] = await Promise.all([pFirst, pSecond]);
    assert.equal(resFirst.source, "stopped");
    assert.equal(resFirst.autoplayBlocked, undefined);
    assert.equal(resSecond.source, "recorded");
    assert.equal(resSecond.autoplayBlocked, undefined);
    assert.equal(fetchCalls, fetchBeforeOverlap + 1);
    assert.deepEqual(ducks, [true, false]);

    // Case G: Non-running resolved resume() (iOS "interrupted"), sync throw, and delayed async resume() (<500ms).
    let resumeMode: "interrupted" | "throw" | "delayed-run" = "interrupted";
    class EdgeResumeAudioContext extends HungResumeAudioContext {
      override state: "suspended" | "running" = "suspended";
      override resume(): Promise<void> {
        if (resumeMode === "interrupted") {
          (this as unknown as { state: string }).state = "interrupted";
          return Promise.resolve();
        }
        if (resumeMode === "throw") {
          throw new Error("InvalidStateError");
        }
        return new Promise<void>((resolve) => {
          setTimeout(() => {
            this.state = "running";
            resolve();
          }, 20);
        });
      }
    }
    g.AudioContext = EdgeResumeAudioContext;

    resetAudioHostHealth();
    resumeMode = "interrupted";
    unlockAudio();
    const fetchBeforeEdge = fetchCalls;
    const tInt = Date.now();
    const resInt = await playDetailed({
      url: "blob:https://example.test/resume-interrupted",
      text: "interrupted",
      accent: "uk",
      loadTimeoutMs: 500,
      isAutoplay: true,
    });
    assert.equal(resInt.source, "stopped");
    assert.equal(resInt.autoplayBlocked, true);
    assert.ok(Date.now() - tInt < 200, "Resolved non-running resume() must fail fast without waiting 500ms");
    assert.equal(fetchCalls, fetchBeforeEdge);

    resetAudioHostHealth();
    resumeMode = "throw";
    unlockAudio();
    const resThrow = await playDetailed({
      url: "blob:https://example.test/resume-throw",
      text: "throw",
      accent: "uk",
      loadTimeoutMs: 500,
      isAutoplay: true,
    });
    assert.equal(resThrow.source, "stopped");
    assert.equal(resThrow.autoplayBlocked, true);
    assert.equal(fetchCalls, fetchBeforeEdge);

    resetAudioHostHealth();
    resumeMode = "delayed-run";
    unlockAudio();
    // Simulate scroll leaving state suspended, then resume() completing asynchronously in 20ms.
    const resDelayed = await playDetailed({
      url: "blob:https://example.test/resume-delayed",
      text: "delayed",
      accent: "uk",
      loadTimeoutMs: 500,
      isAutoplay: true,
    });
    assert.equal(resDelayed.source, "recorded");
    assert.equal(resDelayed.autoplayBlocked, undefined);
    assert.equal(fetchCalls, fetchBeforeEdge + 1);
  } finally {
    fakeTimers?.restore();
    resetAudioHostHealth();
    g.AudioContext = savedCtx;
    g.fetch = savedFetch;
  }
});
