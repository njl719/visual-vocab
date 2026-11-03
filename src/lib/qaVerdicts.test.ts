import assert from "node:assert/strict";
import { test } from "node:test";
import { exportPayload, sanitizeVerdicts } from "./qaVerdicts";

test("sanitizes qa verdicts and drops malformed entries", () => {
  const out = sanitizeVerdicts({
    a: { v: "pass", t: 1 },
    b: { v: "reject", r: "mismatch", t: 2 },
    c: { v: "nope" },
    d: "junk",
    e: { v: "reject", r: "not-a-reason", t: 3 },
  });
  assert.deepEqual(out, {
    a: { v: "pass", t: 1 },
    b: { v: "reject", r: "mismatch", t: 2 },
    e: { v: "reject", t: 3 },
  });
});

test("exportPayload counts verdicts", () => {
  const p = exportPayload({ a: { v: "pass", t: 0 }, b: { v: "reject", r: "unclear", t: 0 } }, "tester");
  assert.equal(p.counts.total, 2);
  assert.equal(p.counts.pass, 1);
  assert.equal(p.counts.reject, 1);
  assert.equal(p.reviewer, "tester");
});
