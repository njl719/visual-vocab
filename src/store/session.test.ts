import assert from "node:assert/strict";
import { test } from "node:test";
import { MEDIA, type Atlas, type WordRef } from "../atlas/types";
import {
  answer,
  convertSessionForPreferences,
  convertSessionToNoSpell,
  nextNew,
  prioritizeForgottenQuizBlock,
  quizKind,
  recommendedDailyNew,
  setIntroRating,
  smoothBacklogProgress,
  todayPlan,
} from "./session";
import { Rating } from "./srs";
import { defaultSettings, emptyProgress, store, type ActiveSession } from "./store";

function makeAtlas(): Atlas {
  const words: WordRef[] = Array.from({ length: 12 }, (_, idx) => ({
    id: `w-${idx}`,
    word: `word${idx}`,
    zh: `n. 释义${idx}`,
    ipa: "",
    cefr: 1,
    topic: 0,
    media: idx % 2 === 0 ? MEDIA.img | MEDIA.uk : MEDIA.uk,
    order: idx,
  }));
  const byId = new Map(words.map((w) => [w.id, w]));
  const byWord = new Map(words.map((w) => [w.word.toLowerCase(), w]));
  return {
    id: "test",
    name: "Test",
    kind: "private",
    count: words.length,
    examples: 0,
    illustrated: 6,
    topics: [["required", "必考词"]],
    cefr: ["A2", "B1"],
    words,
    byId,
    byWord,
    peek: () => undefined,
    entry: async () => {
      throw new Error("unused");
    },
    img: () => null,
    audio: () => null,
  };
}

const session: ActiveSession = {
  id: "s1",
  started: 100,
  steps: [{ id: "word-1", kind: "intro" }],
  index: 0,
  graded: {},
  newIds: ["word-1"],
  reviewIds: [],
};

test("no-spelling mode never schedules spell or recall quizzes across new and mature cards", () => {
  const atlas = makeAtlas();
  const progress = emptyProgress("test");
  progress.cards["w-0"] = { due: 1, s: 14, d: 5, el: 0, sd: 14, ls: 0, reps: 5, lapses: 0, st: 2, seen: 1 };
  const settings = { ...defaultSettings, spell: false };

  for (const ref of [atlas.words[0], atlas.words[1], atlas.words[2], atlas.words[3]]) {
    for (let salt = 0; salt < 250; salt++) {
      const kind = quizKind(ref, progress, settings, salt);
      assert.notEqual(kind, "spell");
      assert.notEqual(kind, "recall");
    }
  }
});

test("spelling mode gates image-only recall to mature cards (s >= 7) and blocks it for brand-new words", () => {
  const atlas = makeAtlas();
  const progress = emptyProgress("test");
  progress.cards["w-2"] = { due: 1, s: 1.2, d: 5, el: 0, sd: 1, ls: 0, reps: 1, lapses: 0, st: 1, seen: 1 };
  progress.cards["w-4"] = { due: 1, s: 12, d: 5, el: 0, sd: 12, ls: 0, reps: 4, lapses: 0, st: 2, seen: 1 };
  const settings = { ...defaultSettings, spell: true };

  for (let salt = 0; salt < 200; salt++) {
    assert.notEqual(quizKind(atlas.words[0], progress, settings, salt), "recall");
    assert.notEqual(quizKind(atlas.words[2], progress, settings, salt), "recall");
  }
  const matureKinds = new Set<string>();
  for (let salt = 0; salt < 200; salt++) {
    matureKinds.add(quizKind(atlas.words[4], progress, settings, salt));
  }
  assert.ok(matureKinds.has("spell"));
  assert.ok(matureKinds.has("recall"));
});

test("convertSessionToNoSpell rewrites remaining unanswered spell/recall steps in place", () => {
  const atlas = makeAtlas();
  const active: ActiveSession = {
    id: "s-live",
    started: 100,
    index: 1,
    graded: { "w-0": 3 },
    newIds: [],
    reviewIds: ["w-0", "w-1", "w-2", "w-3"],
    steps: [
      { id: "w-0", kind: "spell" },
      { id: "w-2", kind: "recall" },
      { id: "w-1", kind: "spell" },
      { id: "w-3", kind: "meaning", options: ["w-3", "w-4", "w-5", "w-6"] },
    ],
  };

  const rewritten = convertSessionToNoSpell(atlas, active, 42);
  assert.equal(rewritten.steps[0].kind, "spell"); // already completed before index
  assert.equal(rewritten.steps[1].kind, "picture"); // w-2 has image -> picture
  assert.equal(rewritten.steps[1].options?.length, 4);
  assert.ok(rewritten.steps[1].options?.includes("w-2"));
  assert.equal(rewritten.steps[2].kind, "meaning"); // w-1 has no image -> meaning
  assert.equal(rewritten.steps[2].options?.length, 4);
  assert.equal(rewritten.steps[3], active.steps[3]); // unchanged non-typing step

  // If current step is already pending feedback, leave index untouched and rewrite only subsequent steps.
  const withPending: ActiveSession = { ...active, pending: { correct: true, value: "word2" } };
  const rewrittenPending = convertSessionToNoSpell(atlas, withPending, 42);
  assert.equal(rewrittenPending.steps[1].kind, "recall");
  assert.equal(rewrittenPending.steps[2].kind, "meaning");
});

test("muteMode eliminates listen quizzes across quizKind and live session conversion", () => {
  const atlas = makeAtlas();
  const progress = emptyProgress("test");
  const mutedNoSpell = { ...defaultSettings, spell: false, muteMode: true };
  for (const ref of atlas.words.slice(0, 4)) {
    for (let salt = 0; salt < 200; salt++) {
      const k = quizKind(ref, progress, mutedNoSpell, salt);
      assert.notEqual(k, "listen");
      assert.notEqual(k, "spell");
      assert.notEqual(k, "recall");
    }
  }
  const active: ActiveSession = {
    id: "s-mute",
    started: 100,
    index: 0,
    graded: {},
    newIds: [],
    reviewIds: ["w-0", "w-1"],
    steps: [
      { id: "w-0", kind: "listen", options: ["w-0", "w-1", "w-2", "w-3"] },
      { id: "w-1", kind: "listen", options: ["w-1", "w-2", "w-3", "w-4"] },
    ],
  };
  const converted = convertSessionForPreferences(atlas, active, { spell: false, muteMode: true }, 99);
  assert.equal(converted.steps[0].kind, "picture");
  assert.equal(converted.steps[1].kind, "meaning");
});

test("sectioned exam atlas prioritizes Required words regardless of CEFR and calculates exam countdown pacing", () => {
  const words: WordRef[] = [
    { id: "basic-c1", word: "basicword", zh: "n. 基础词", ipa: "", cefr: 3, topic: 1, media: 0, order: 0 },
    { id: "req-a2", word: "reqword", zh: "v. 必考词", ipa: "", cefr: 0, topic: 0, media: 0, order: 1 },
  ];
  const atlas: Atlas = {
    ...makeAtlas(),
    topics: [["required", "必考词"], ["basic", "基础词"]],
    words,
    byId: new Map(words.map((w) => [w.id, w])),
    byWord: new Map(words.map((w) => [w.word, w])),
  };
  const picked = nextNew(atlas, emptyProgress("test"), { ...defaultSettings, startLevel: 2 }, 2);
  assert.deepEqual(picked, ["req-a2", "basic-c1"]);

  const plan = recommendedDailyNew(4500, "2027-12-20", Date.UTC(2027, 7, 1), 45);
  assert.ok(plan && plan.daily >= 45 && plan.daily <= 55);
  assert.equal(recommendedDailyNew(100, "2020-01-01", Date.UTC(2027, 0, 1)), null);
});

test("intro self-rating is recorded without changing the FSRS grade", () => {
  const rated = setIntroRating(session, "word-1", "known");
  assert.deepEqual(rated.selfRated, { "word-1": "known" });
  assert.deepEqual(rated.graded, {});
  assert.equal(session.selfRated, undefined);
});

test("forgotten intro rating is distinct from an objectively wrong quiz answer", () => {
  const rated = setIntroRating(session, "word-1", "forgot");
  assert.deepEqual(rated.selfRated, { "word-1": "forgot" });
  assert.deepEqual(rated.graded, {});
});

test("intro self-rating preserves previous ratings for other words", () => {
  const first = setIntroRating(session, "word-1", "forgot");
  const second = setIntroRating({ ...first, steps: [...first.steps, { id: "word-2", kind: "intro" }] }, "word-2", "known");
  assert.deepEqual(second.selfRated, { "word-1": "forgot", "word-2": "known" });
});

test("prioritizes self-reported forgotten words at the start of their quiz batch", () => {
  const sessionWithBatch: ActiveSession = {
    ...session,
    steps: [
      { id: "word-1", kind: "intro" },
      { id: "word-2", kind: "intro" },
      { id: "word-1", kind: "meaning" },
      { id: "word-2", kind: "picture" },
      { id: "word-3", kind: "listen" },
      { id: "word-4", kind: "intro" },
    ],
    selfRated: { "word-1": "known", "word-2": "forgot" },
  };
  const ordered = prioritizeForgottenQuizBlock(sessionWithBatch, 1);
  assert.deepEqual(ordered.steps.slice(2, 5).map((step) => step.id), ["word-2", "word-1", "word-3"]);
  assert.deepEqual(ordered.steps[5], { id: "word-4", kind: "intro" });
});

test("does not reorder a quiz block before its intro group is complete", () => {
  const sessionWithBatch: ActiveSession = {
    ...session,
    steps: [
      { id: "word-1", kind: "intro" },
      { id: "word-2", kind: "intro" },
      { id: "word-1", kind: "meaning" },
      { id: "word-2", kind: "picture" },
    ],
    selfRated: { "word-1": "known", "word-2": "forgot" },
  };
  const ordered = prioritizeForgottenQuizBlock(sessionWithBatch, 0);
  assert.deepEqual(ordered.steps, sessionWithBatch.steps);
});

test("anti-avalanche backlog protection caps daily reviews, throttles new words, and smooths excess without corrupting FSRS stability", () => {
  const words: WordRef[] = Array.from({ length: 120 }, (_, idx) => ({
    id: `w-${idx}`,
    word: `word${idx}`,
    zh: `n. 释义${idx}`,
    ipa: "",
    cefr: 1,
    topic: 0,
    media: MEDIA.uk,
    order: idx,
  }));
  const atlas: Atlas = {
    ...makeAtlas(),
    count: words.length,
    words,
    byId: new Map(words.map((w) => [w.id, w])),
    byWord: new Map(words.map((w) => [w.word, w])),
  };
  const now = Date.UTC(2026, 10, 15, 10, 0, 0);
  const progress = emptyProgress("test");
  // Simulate 90 overdue cards after a missed-streak break
  for (let i = 0; i < 90; i++) {
    progress.cards[`w-${i}`] = {
      due: now - (i + 1) * 86_400_000,
      s: 4 + (i % 6),
      d: 5,
      el: 2,
      sd: 4,
      ls: 0,
      reps: 3,
      lapses: 0,
      st: 2,
      last: now - (i + 5) * 86_400_000,
      seen: now - 30 * 86_400_000,
    };
  }

  const cappedSettings = { ...defaultSettings, dailyNew: 20, dailyReviewCap: 50, backlogProtection: true };
  const plan = todayPlan(atlas, progress, cappedSettings, now);
  assert.equal(plan.allDueCount, 90);
  assert.equal(plan.due.length, 50);
  assert.equal(plan.backlogOverflow, 40);
  assert.equal(plan.backlogLevel, "heavy");
  assert.equal(plan.fresh.length, 0, "heavy backlog (>= 1.5x cap) should pause new words automatically");
  assert.equal(plan.throttledNew, 20);

  // Smoothing excess overdue cards preserves s/d/reps/lapses/last while spreading excess due dates into future days
  const smoothed = smoothBacklogProgress(progress, cappedSettings, now);
  assert.equal(smoothed.moved, 40);
  assert.ok(smoothed.spreadDays >= 2 && smoothed.spreadDays <= 7);
  const planAfter = todayPlan(atlas, smoothed.progress, cappedSettings, now);
  assert.equal(planAfter.allDueCount, 50);
  assert.equal(planAfter.backlogOverflow, 0);
  for (let i = 0; i < 90; i++) {
    const before = progress.cards[`w-${i}`];
    const after = smoothed.progress.cards[`w-${i}`];
    assert.equal(after.s, before.s);
    assert.equal(after.d, before.d);
    assert.equal(after.reps, before.reps);
    assert.equal(after.lapses, before.lapses);
    assert.equal(after.last, before.last);
  }

  // Late-night study (01:30 local) must still schedule overflow starting tomorrow (next calendar day), not later the same day
  const lateNight = new Date(2026, 10, 15, 1, 30, 0).getTime();
  const lateProg = emptyProgress("test");
  for (let i = 0; i < 65; i++) {
    lateProg.cards[`w-${i}`] = {
      due: lateNight - (i + 1) * 86_400_000,
      s: 4,
      d: 5,
      el: 2,
      sd: 4,
      ls: 0,
      reps: 2,
      lapses: 0,
      st: 2,
      last: lateNight - 5 * 86_400_000,
      seen: lateNight - 20 * 86_400_000,
    };
  }
  const lateSmoothed = smoothBacklogProgress(lateProg, cappedSettings, lateNight, atlas);
  assert.equal(lateSmoothed.moved, 15);
  for (const [id, c] of Object.entries(lateSmoothed.progress.cards)) {
    if (c.due !== lateProg.cards[id].due) {
      const dueDate = new Date(c.due);
      assert.ok(
        dueDate.getDate() !== new Date(lateNight).getDate(),
        `Expected overflow card ${id} rescheduled to a future calendar day, got ${dueDate.toISOString()}`,
      );
    }
  }
});

test("answer retry in muteMode never inserts a listen step for imageless custom words", () => {
  const atlas = makeAtlas();
  const backing = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    value: {
      get length() { return backing.size; },
      clear() { backing.clear(); },
      key(i: number) { return [...backing.keys()][i] ?? null; },
      getItem(k: string) { return backing.get(k) ?? null; },
      setItem(k: string, v: string) { backing.set(k, String(v)); },
      removeItem(k: string) { backing.delete(k); },
    },
    configurable: true,
    writable: true,
  });
  store.useDataset("test", "u-mute-retry");
  store.settings({ muteMode: true, spell: false });
  // w-1 has no image (MEDIA.uk only)
  const step = { id: "w-1", kind: "meaning" as const, options: ["w-1", "w-2", "w-3", "w-4"] };
  store.progress((p) => ({
    ...p,
    session: {
      id: "s-mute-retry",
      started: Date.now(),
      steps: [step],
      index: 0,
      graded: {},
      newIds: ["w-1"],
      reviewIds: [],
    },
  }));
  answer(atlas, step, false, Rating.Again, "w-2");
  const steps = store.get().progress.session?.steps ?? [];
  assert.equal(steps.length, 2);
  assert.notEqual(steps[1].kind, "listen", "muteMode retry must never schedule a silent listen step");
  assert.equal(steps[1].kind, "meaning");
});
