import assert from "node:assert/strict";
import { test } from "node:test";
import { prioritizeForgottenQuizBlock, setIntroRating } from "./session";
import type { ActiveSession } from "./store";

const session: ActiveSession = {
  id: "s1",
  started: 100,
  steps: [{ id: "word-1", kind: "intro" }],
  index: 0,
  graded: {},
  newIds: ["word-1"],
  reviewIds: [],
};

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
