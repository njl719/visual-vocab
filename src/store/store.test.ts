import assert from "node:assert/strict";
import { test } from "node:test";
import {
  defaultSettings,
  exportBackup,
  importBackup,
  progressStorageKey,
  resetProgress,
  sanitizeProgress,
  sanitizeSettings,
  store,
  toggleBookmark,
} from "./store";

const card = { due: 1, s: 2, d: 5, el: 0, sd: 1, ls: 0, reps: 1, lapses: 0, st: 2, seen: 1 };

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
