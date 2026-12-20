import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeProgress } from "./cloud";
import { createCustomWord } from "./customWords";
import { emptyProgress, type Progress } from "./store";
import type { CardState } from "./srs";

function makeCard(reps: number, last: number): CardState {
  return { due: last + 86_400_000, s: reps * 3, d: 5, el: 1, sd: reps * 3, ls: 0, reps, lapses: 0, st: 2, last, seen: 100 };
}

test("bookmarking on a stale device never overwrites a newer FSRS card from another device", () => {
  const local: Progress = {
    ...emptyProgress("redbook-2027-sample-100"),
    cards: { w1: makeCard(4, 2000) },
    cardUpdatedAt: { w1: 2000 },
    wordUpdatedAt: { w1: 2000 },
    updatedAt: 2000,
  };
  const remote: Progress = {
    ...emptyProgress("redbook-2027-sample-100"),
    cards: { w1: makeCard(1, 1000) },
    bookmarks: ["w1"],
    cardUpdatedAt: { w1: 1000 },
    bookmarkUpdatedAt: { w1: 3000 },
    wordUpdatedAt: { w1: 3000 },
    updatedAt: 3000,
  };

  const merged = mergeProgress(local, remote);
  assert.equal(merged.cards.w1.reps, 4);
  assert.equal(merged.cards.w1.last, 2000);
  assert.ok(merged.bookmarks.includes("w1"));
});

test("mistake merge keeps the newest mistake at 301 items and is strictly commutative", () => {
  const old = Array.from({ length: 300 }, (_, i) => `old-${String(i).padStart(3, "0")}`);
  const localTimes: Record<string, number> = { "brand-new": 999_999 };
  const remoteTimes: Record<string, number> = {};
  old.forEach((id, i) => {
    const t = 500_000 - i;
    if (i < 299) localTimes[id] = t;
    remoteTimes[id] = t;
  });

  const local: Progress = {
    ...emptyProgress("ds"),
    mistakes: ["brand-new", ...old.slice(0, 299)],
    mistakeUpdatedAt: localTimes,
    updatedAt: 999_999,
  };
  const remote: Progress = {
    ...emptyProgress("ds"),
    mistakes: [...old],
    mistakeUpdatedAt: remoteTimes,
    updatedAt: 500_000,
  };

  const ab = mergeProgress(local, remote);
  const ba = mergeProgress(remote, local);

  assert.equal(ab.mistakes.length, 300);
  assert.equal(ab.mistakes[0], "brand-new");
  assert.ok(!ab.mistakes.includes("old-299"));
  assert.deepEqual(ab.mistakes, ba.mistakes);
});

test("resetEpoch prevents stale remote cards/bookmarks/mistakes from resurrecting after reset", () => {
  const localReset: Progress = {
    ...emptyProgress("ds"),
    resetEpoch: 5000,
    updatedAt: 5000,
  };
  const staleRemote: Progress = {
    ...emptyProgress("ds"),
    cards: { old1: makeCard(2, 4000), postReset: makeCard(1, 6000) },
    cardUpdatedAt: { old1: 4000, postReset: 6000 },
    bookmarks: ["old1"],
    bookmarkUpdatedAt: { old1: 4000 },
    mistakes: ["old1"],
    mistakeUpdatedAt: { old1: 4000 },
    resetEpoch: 0,
    updatedAt: 6000,
  };

  const merged = mergeProgress(localReset, staleRemote);
  assert.equal(merged.cards.old1, undefined);
  assert.equal(merged.cards.postReset?.reps, 1);
  assert.deepEqual(merged.bookmarks, []);
  assert.deepEqual(merged.mistakes, []);
  assert.equal(merged.resetEpoch, 5000);
});

test("mergeProgress honors customWordUpdatedAt deletion tombstones and scrubs deleted custom words from sessions", () => {
  const cw = createCustomWord({ word: "paradigm", pos: "n.", zh: "范式" }, 1000)!;
  const deviceWithWord: Progress = {
    ...emptyProgress("ds"),
    customWords: [cw],
    customWordUpdatedAt: { [cw.id]: 1000 },
    cards: { [cw.id]: makeCard(2, 1200), keep1: makeCard(1, 1200) },
    cardUpdatedAt: { [cw.id]: 1200, keep1: 1200 },
    bookmarks: [cw.id, "keep1"],
    bookmarkUpdatedAt: { [cw.id]: 1100, keep1: 1100 },
    mistakes: [cw.id, "keep1"],
    mistakeUpdatedAt: { [cw.id]: 1200, keep1: 1200 },
    session: {
      id: "s-cw",
      started: 1500,
      steps: [
        { id: cw.id, kind: "intro" },
        { id: "keep1", kind: "meaning", options: ["keep1", cw.id, "keep2"] },
      ],
      index: 0,
      graded: {},
      newIds: [cw.id],
      reviewIds: ["keep1"],
    },
    updatedAt: 1500,
  };
  const deviceDeletedWord: Progress = {
    ...emptyProgress("ds"),
    customWords: [],
    customWordUpdatedAt: { [cw.id]: 3000 },
    updatedAt: 3000,
  };

  for (const merged of [
    mergeProgress(deviceWithWord, deviceDeletedWord),
    mergeProgress(deviceDeletedWord, deviceWithWord),
  ]) {
    assert.deepEqual(merged.customWords, []);
    assert.equal(merged.customWordUpdatedAt?.[cw.id], 3000);
    assert.equal(merged.cards[cw.id], undefined);
    assert.ok(merged.cards.keep1);
    assert.ok(!merged.bookmarks.includes(cw.id));
    assert.ok(!merged.mistakes.includes(cw.id));
    assert.ok(merged.session);
    assert.deepEqual(merged.session.steps, [{ id: "keep1", kind: "meaning", options: ["keep1", "keep2"] }]);
    assert.equal(merged.session.index, 0);
  }
});
