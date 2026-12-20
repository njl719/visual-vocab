import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addBookmarksBatch,
  defaultSettings,
  exportBackup,
  importBackup,
  progressStorageKey,
  pruneSessionMissingWords,
  removeCustomWord,
  resetProgress,
  sanitizeProgress,
  sanitizeSettings,
  store,
  toggleBookmark,
  upsertCustomWord,
} from "./store";

const card = { due: 1, s: 2, d: 5, el: 0, sd: 1, ls: 0, reps: 1, lapses: 0, st: 2 as const, seen: 1 };

test("keeps valid progress and drops malformed records", () => {
  const p = sanitizeProgress(
    {
      version: 2,
      cards: { ok: card, bad: { ...card, d: 99 }, worse: "x" },
      bookmarks: ["ok", 3],
      days: { "2026-10-25": { n: 1, r: 2, c: 1, t: 30 }, nope: { n: 1, r: 1, c: 1, t: 1 } },
      typing: [{ at: 1, mode: "word", items: 10, wpm: 40, accuracy: 98 }, { at: 1, mode: "hack", items: 1, wpm: 1, accuracy: 1 }],
    },
    "word-atlas-open",
  );
  assert.deepEqual(Object.keys(p.cards), ["ok"]);
  assert.deepEqual(p.bookmarks, ["ok"]);
  assert.deepEqual(Object.keys(p.days), ["2026-10-25"]);
  assert.equal(p.typing.length, 1);
});

test("rejects other versions and unknown settings", () => {
  assert.deepEqual(sanitizeProgress({ version: 1, cards: { ok: card } }, "x").cards, {});
  const s = sanitizeSettings({ accent: "fr", dailyNew: 1e9, theme: "dark", retention: 0.5, speechRate: 9 });
  assert.equal(s.accent, "uk");
  assert.equal(s.dailyNew, 10);
  assert.equal(s.theme, "dark");
  assert.equal(s.retention, 0.9);
  assert.equal(s.speechRate, 1);
  assert.equal(sanitizeSettings({ speechRate: 0.75 }).speechRate, 0.75);
  assert.equal(sanitizeSettings({ speechRate: 0.2 }).speechRate, 1);
  assert.equal(sanitizeSettings({}).speechRate, 1);
});

test("sanitizes persisted intro self-ratings while keeping legacy sessions compatible", () => {
  const p = sanitizeProgress({
    version: 2,
    session: {
      id: "s1",
      started: 1,
      steps: [{ id: "a", kind: "intro" }],
      index: 0,
      graded: {},
      newIds: ["a"],
      reviewIds: [],
      selfRated: { a: "known", b: "forgot", c: "unknown", d: 1 },
    },
  }, "x");
  assert.deepEqual(p.session?.selfRated, { a: "known", b: "forgot" });

  const legacy = sanitizeProgress({
    version: 2,
    session: { id: "s2", started: 1, steps: [], index: 0, graded: {}, newIds: [], reviewIds: [] },
  }, "x");
  assert.equal(legacy.session?.selfRated, undefined);

  const invalidOnly = sanitizeProgress({
    version: 2,
    session: {
      id: "s3",
      started: 1,
      steps: [],
      index: 0,
      graded: {},
      newIds: [],
      reviewIds: [],
      selfRated: { c: "unknown", d: 1 },
    },
  }, "x");
  assert.equal(invalidOnly.session?.selfRated, undefined);
});

function installMemoryLocalStorage(failNextSet = false) {
  const backing = new Map<string, string>();
  let failSet = failNextSet;
  const mock: Storage = {
    get length() { return backing.size; },
    clear() { backing.clear(); },
    key(i: number) { return [...backing.keys()][i] ?? null; },
    getItem(k: string) { return backing.has(k) ? backing.get(k)! : null; },
    setItem(k: string, v: string) {
      if (failSet) throw new DOMException("Quota exceeded", "QuotaExceededError");
      backing.set(k, String(v));
    },
    removeItem(k: string) { backing.delete(k); },
  };
  Object.defineProperty(globalThis, "localStorage", { value: mock, configurable: true, writable: true });
  return { backing, setFail: (v: boolean) => { failSet = v; } };
}

test("defaults spell to false for new users while preserving explicit true setting", () => {
  assert.equal(defaultSettings.spell, false);
  assert.equal(sanitizeSettings({}).spell, false);
  assert.equal(sanitizeSettings({ spell: true }).spell, true);
  assert.equal(sanitizeSettings({ spell: false }).spell, false);
});

test("isolates progress storage keys by account UID and prevents cross-account leakage", () => {
  installMemoryLocalStorage();
  assert.equal(progressStorageKey("ds"), "word-atlas:v2:ds");
  assert.equal(progressStorageKey("ds", "user-a"), "word-atlas:v2:ds:u:user-a");
  assert.equal(progressStorageKey("ds", "user-b"), "word-atlas:v2:ds:u:user-b");

  store.useDataset("ds-iso", "user-a");
  toggleBookmark("secret-word-a");
  store.useDataset("ds-iso", "user-a"); // flushes user-a

  store.clearActiveMemory("ds-iso");
  store.useDataset("ds-iso", "user-b");
  assert.deepEqual(store.get().progress.bookmarks, []);
  assert.deepEqual(store.get().progress.cards, {});
});

test("importBackup rolls back atomically on storage quota failure and resetProgress bumps resetEpoch", () => {
  const env = installMemoryLocalStorage();
  store.useDataset("ds-backup", "user-quota");
  toggleBookmark("keep-me");
  const backupJson = exportBackup();

  env.setFail(true);
  const failed = importBackup(backupJson);
  assert.equal(failed.ok, false);
  assert.deepEqual(store.get().progress.bookmarks, ["keep-me"]);

  env.setFail(false);
  const prevEpoch = store.get().progress.resetEpoch ?? 0;
  resetProgress();
  assert.deepEqual(store.get().progress.bookmarks, []);
  assert.ok((store.get().progress.resetEpoch ?? 0) > prevEpoch);
});

test("removeCustomWord scrubs active session steps, drops <2-option quizzes, adjusts index, and nulls empty sessions", () => {
  installMemoryLocalStorage();
  store.useDataset("ds-cw-sess", "u-sess");
  const cw = upsertCustomWord({ word: "ephemeral", pos: "adj.", zh: "短暂的" })!;
  toggleBookmark(cw.id);

  // Case 1: Mixed session where cw appears before current index, at current index, as a 2-option distractor, and as a 3-option distractor
  store.progress((p) => ({
    ...p,
    cards: { ...p.cards, [cw.id]: card },
    mistakes: [cw.id, "w2"],
    imageFeedback: { [cw.id]: "clear", w2: "clear" },
    session: {
      id: "s-mix",
      started: 1000,
      steps: [
        { id: cw.id, kind: "intro" },
        { id: "w2", kind: "intro" },
        { id: cw.id, kind: "meaning", options: [cw.id, "w2", "w3"] },
        { id: "w2", kind: "meaning", options: ["w2", cw.id] }, // becomes <2 options -> must drop
        { id: "w3", kind: "meaning", options: ["w3", cw.id, "w2"] }, // keeps [w3, w2]
      ],
      index: 2,
      graded: { [cw.id]: 3, w2: 3 },
      selfRated: { [cw.id]: "known", w2: "forgot" },
      newIds: [cw.id, "w2"],
      reviewIds: ["w3"],
      pending: { correct: true, value: cw.id },
    },
  }));

  removeCustomWord(cw.id);
  const p1 = store.get().progress;
  assert.equal((p1.customWords ?? []).length, 0);
  assert.equal(p1.cards[cw.id], undefined);
  assert.equal(p1.imageFeedback[cw.id], undefined);
  assert.ok(!p1.bookmarks.includes(cw.id));
  assert.ok(!p1.mistakes.includes(cw.id));
  assert.ok(p1.session);
  assert.deepEqual(
    p1.session.steps,
    [
      { id: "w2", kind: "intro" },
      { id: "w3", kind: "meaning", options: ["w3", "w2"] },
    ],
  );
  // One step before index 2 was removed (index 0), so index shifts from 2 -> 1 (pointing to w3, not out-of-bounds).
  assert.equal(p1.session.index, 1);
  assert.equal(p1.session.pending, undefined);
  assert.deepEqual(p1.session.newIds, ["w2"]);
  assert.equal(p1.session.graded[cw.id], undefined);
  assert.deepEqual(p1.session.selfRated, { w2: "forgot" });

  // Case 2: Custom-only session becomes null when the only custom word is deleted
  const cw2 = upsertCustomWord({ word: "ubiquitous", pos: "adj.", zh: "无处不在的" })!;
  store.progress((p) => ({
    ...p,
    session: {
      id: "s-only",
      started: 2000,
      steps: [{ id: cw2.id, kind: "intro" }],
      index: 0,
      graded: {},
      newIds: [cw2.id],
      reviewIds: [],
    },
  }));
  removeCustomWord(cw2.id);
  assert.equal(store.get().progress.session, null);

  // Case 3: Deleting all remaining unvisited steps marks the session finished instead of 0-steps-left active
  const finished = pruneSessionMissingWords(
    {
      id: "s-tail",
      started: 3000,
      steps: [
        { id: "w1", kind: "intro" },
        { id: "cw-gone", kind: "intro" },
      ],
      index: 1,
      graded: { w1: 3 },
      newIds: ["w1", "cw-gone"],
      reviewIds: [],
    },
    (id) => id !== "cw-gone",
  );
  assert.ok(finished);
  assert.equal(finished.steps.length, 1);
  assert.equal(finished.index, 1);
  assert.ok(typeof finished.finished === "number");

  // Case 4: Choice step with missing/undefined options must be dropped so Quiz never deadlocks on a spinner
  const malformedOnly = pruneSessionMissingWords(
    {
      id: "s-bad-opts",
      started: 4000,
      steps: [{ id: "w1", kind: "meaning" }],
      index: 0,
      graded: {},
      newIds: ["w1"],
      reviewIds: [],
    },
    () => true,
  );
  assert.equal(malformedOnly, null);
});

test("upsertCustomWord deduplicates case-insensitively in place and addBookmarksBatch batches unique IDs", () => {
  installMemoryLocalStorage();
  store.useDataset("ds-cw-dedup", "u-dedup");
  const first = upsertCustomWord({ word: "ephemeral", pos: "adj.", zh: "短暂的" })!;
  const second = upsertCustomWord({ word: "Ephemeral", pos: "adj.", zh: "转瞬即逝的" })!;
  assert.equal(second.id, first.id);
  assert.equal(second.createdAt, first.createdAt);
  assert.equal(second.zh, "转瞬即逝的");
  assert.equal((store.get().progress.customWords ?? []).length, 1);

  addBookmarksBatch(["w1", "w2", "w1", "w3"]);
  addBookmarksBatch(["w2", "w4"]);
  assert.deepEqual(store.get().progress.bookmarks, ["w4", "w1", "w2", "w3"]);
});
