import assert from "node:assert/strict";
import { test } from "node:test";
import { CONFUSABLE_PAIRS, confusablePartner } from "./confusables";

test("confusable pairs are well-formed", () => {
  assert.ok(CONFUSABLE_PAIRS.length >= 250, `expected >= 250 curated Kaoyan confusable pairs, got ${CONFUSABLE_PAIRS.length}`);
  const seen = new Set<string>();
  for (const [a, b] of CONFUSABLE_PAIRS) {
    assert.notEqual(a, b);
    assert.equal(a, a.toLowerCase(), `pair word ${a} must be casefolded`);
    assert.equal(b, b.toLowerCase(), `pair word ${b} must be casefolded`);
    assert.ok(!seen.has(a) && !seen.has(b), `word appears in multiple pairs: ${a}/${b}`);
    seen.add(a);
    seen.add(b);
  }
});

test("confusablePartner resolves both directions", () => {
  assert.equal(confusablePartner("object"), "subject");
  assert.equal(confusablePartner("Subject"), "object");
  assert.equal(confusablePartner("maintain"), "reserve");
  assert.equal(confusablePartner("reserve"), "maintain");
  assert.equal(confusablePartner("adapt"), "adopt");
  assert.equal(confusablePartner("affect"), "effect");
  assert.equal(confusablePartner("principal"), "principle");
  assert.equal(confusablePartner("economic"), "economical");
  assert.equal(confusablePartner("complement"), "compliment");
});

test("confusablePartner returns null for unpaired words", () => {
  assert.equal(confusablePartner("artifact"), null);
  assert.equal(confusablePartner(""), null);
  assert.equal(confusablePartner("objects"), null); // 派生词不参与配对
});
