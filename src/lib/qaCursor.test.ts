import assert from "node:assert/strict";
import { test } from "node:test";
import { nextQaCursor } from "./qaCursor";

test("todo filter keeps the cursor because the judged card disappears", () => {
  assert.equal(nextQaCursor(0, 3, true), 0);
  assert.equal(nextQaCursor(1, 3, true), 1);
  assert.equal(nextQaCursor(2, 3, true), 1);
});

test("todo filter remains valid when the final card is judged", () => {
  assert.equal(nextQaCursor(0, 1, true), 0);
});

test("non-removing filters advance to the next card", () => {
  assert.equal(nextQaCursor(0, 3, false), 1);
  assert.equal(nextQaCursor(1, 3, false), 2);
  assert.equal(nextQaCursor(2, 3, false), 2);
});
