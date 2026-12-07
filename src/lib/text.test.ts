import assert from "node:assert/strict";
import { test } from "node:test";
import { gap, normalize, splitHighlight, splitPair } from "./text";

test("highlights the headword and common inflections", () => {
  assert.deepEqual(splitHighlight("Training with a friend motivates me.", "motivate")?.[1], "motivates");
  assert.deepEqual(splitHighlight("She studied hard.", "study")?.[1], "studied");
  assert.deepEqual(splitHighlight("We got a day off today.", "day off")?.[1], "day off");
  assert.deepEqual(splitHighlight("She finally overcame her fear.", "overcome")?.[1], "overcame");
  assert.deepEqual(splitHighlight("Discourage spitting in shared spaces.", "spit")?.[1], "spitting");
  assert.deepEqual(splitHighlight("Wild geese migrate south.", "goose")?.[1], "geese");
  assert.deepEqual(splitHighlight("Snacks placed on shelves.", "shelf")?.[1], "shelves");
  assert.equal(splitHighlight("Nothing here.", "salt"), null);
});

test("matches UK/US spelling variants, hyphenations, and slash headwords", () => {
  assert.equal(splitHighlight("I am sceptical about the claim.", "skeptical")?.[1], "sceptical");
  assert.equal(splitHighlight("Bold patterns characterize her bags.", "characterise")?.[1], "characterize");
  assert.equal(splitHighlight("A medical specialty requires focus.", "speciality")?.[1], "specialty");
  assert.equal(splitHighlight("We spent a cosy evening indoors.", "cozy")?.[1], "cosy");
  assert.equal(splitHighlight("Small boats returned to the harbour.", "harbor")?.[1], "harbour");
  assert.equal(splitHighlight("The shelf is one metre long.", "meter")?.[1], "metre");
  assert.equal(splitHighlight("Please email me the photos.", "e-mail")?.[1], "email");
  assert.equal(splitHighlight("The board issued its formal OK.", "okay/OK")?.[1], "OK");
  assert.equal(splitHighlight("Grab an extra pen.", "a/an")?.[1], "an");
  assert.equal(splitHighlight("A strange odour came from the kitchen.", "odor")?.[1], "odour");
  assert.equal(splitHighlight("Farmers relied on oxen to plough.", "ox")?.[1], "oxen");
});

test("does not match inside longer unrelated words", () => {
  assert.equal(splitHighlight("The cartoon was funny.", "art"), null);
});

test("gaps the sentence for cloze questions", () => {
  const g = gap("I refused the extra money as a matter of principle.", "principle");
  assert.equal(g?.hidden, "principle");
  assert.equal(g?.after, ".");
});

test("normalizes typography from mobile keyboards", () => {
  assert.equal(normalize("  Don’t  "), "don't");
  assert.deepEqual(splitPair("in principle｜原则上"), { en: "in principle", zh: "原则上" });
});
