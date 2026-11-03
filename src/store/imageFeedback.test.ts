import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyProgress, sanitizeProgress, withImageFeedback, type ImageFeedback } from "./store";

const card = { due: 1, s: 2, d: 5, el: 0, sd: 1, ls: 0, reps: 1, lapses: 0, st: 2, seen: 1 } as const;

test("stores valid per-word image feedback without mutating FSRS or mistakes", () => {
  const progress = { ...emptyProgress("redbook"), cards: { a: card }, mistakes: ["b"] };
  const updated = withImageFeedback(progress, "a", "misleading");
  assert.deepEqual(updated.imageFeedback, { a: "misleading" });
  assert.deepEqual(updated.cards, progress.cards);
  assert.deepEqual(updated.mistakes, progress.mistakes);
  assert.deepEqual(progress.imageFeedback, {});
});

test("sanitizes supported feedback values and drops malformed records", () => {
  const p = sanitizeProgress({
    version: 2,
    imageFeedback: { a: "clear", b: "unclear", c: "misleading", d: "wrong", e: 2 },
  }, "redbook");
  assert.deepEqual(p.imageFeedback, { a: "clear", b: "unclear", c: "misleading" });
});

test("legacy progress without image feedback hydrates to an empty map", () => {
  const p = sanitizeProgress({ version: 2, cards: { a: card } }, "redbook");
  assert.deepEqual(p.imageFeedback, {});
});

test("image feedback type admits only the three QA labels", () => {
  const values: ImageFeedback[] = ["clear", "unclear", "misleading"];
  assert.equal(values.length, 3);
});
