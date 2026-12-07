import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  buildCandidateAudioUrls,
  clearAudioCache,
  getAudioPreferences,
  getPlaybackState,
  isPlayingId,
  loadVoices,
  play,
  playDetailed,
  playSequence,
  playSlow,
  preloadAudio,
  rankEnglishVoice,
  registerDuckHandler,
  resetAudioPreferences,
  selectBestVoice,
  setAudioPreferences,
  SLOW_RATE,
  stopAudio,
  subscribeAudioPreferences,
  subscribePlayback,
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
