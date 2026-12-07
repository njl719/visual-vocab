import assert from "node:assert/strict";
import { test } from "node:test";
import { MEDIA, type Atlas, type WordRef } from "../atlas/types";
import {
  convertSessionForPreferences,
  convertSessionToNoSpell,
  nextNew,
  prioritizeForgottenQuizBlock,
  quizKind,
  recommendedDailyNew,
  setIntroRating,
} from "./session";
import { defaultSettings, emptyProgress, type ActiveSession } from "./store";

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
