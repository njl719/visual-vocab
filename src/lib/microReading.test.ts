import assert from "node:assert/strict";
import { test } from "node:test";
import type { Entry } from "../atlas/types";
import { conciseGloss, countEnglishWords, generateMicroReading, lowerLeadingCapital, tokenizePassage } from "./microReading";

function makeEntry(id: string, w: string, pos: string, zh: string, ex: Entry["ex"] = []): Entry {
  return {
    id,
    w,
    uk: "",
    us: "",
    senses: [{ pos, zh, en: "" }],
    ex,
    col: [],
    fam: [],
    syn: [],
    ant: [],
    tip: "",
    cefr: "B2",
    topic: "required",
    m: 0,
  };
}

test("generateMicroReading composes a cohesive ~150-word 3-paragraph Kaoyan passage for a 15-word session", () => {
  const words = [
    ["w1", "address", "v.", "处理，解决"],
    ["w2", "compromise", "v.", "危及，损害"],
    ["w3", "account", "v.", "解释，占比例"],
    ["w4", "maintain", "v.", "坚持认为"],
    ["w5", "observe", "v.", "遵守"],
    ["w6", "discount", "v.", "低估，忽视"],
    ["w7", "sanction", "v.", "批准；制裁"],
    ["w8", "warrant", "v.", "值得，证明有必要"],
    ["w9", "yield", "v.", "产生，产出"],
    ["w10", "fabric", "n.", "社会结构"],
    ["w11", "curb", "v.", "遏制"],
    ["w12", "inform", "v.", "为…提供依据"],
    ["w13", "merit", "n.", "实质价值"],
    ["w14", "render", "v.", "致使，使成为"],
    ["w15", "stem", "v.", "源于"],
  ].map(([id, w, pos, zh]) => makeEntry(id, w, pos, zh));

  const passage = generateMicroReading(words, {
    seed: 101,
    priorityIds: ["w2", "w6"],
    targetWords: 150,
  });
  assert.ok(passage);
  assert.ok(passage.wordCount >= 115 && passage.wordCount <= 210, `unexpected wordCount ${passage.wordCount}`);
  assert.equal(passage.paragraphs.length, 3);
  assert.ok(passage.coveredWords.some((w) => w.id === "w2"), "priority word w2 must be included");
  assert.ok(passage.coveredWords.some((w) => w.id === "w6"), "priority word w6 must be included");
  assert.equal(passage.totalCandidates, 15);
  assert.equal(passage.questions.length, 2);

  for (const q of passage.questions) {
    assert.equal(q.options.length, 4);
    assert.ok(q.answerIndex >= 0 && q.answerIndex < 4);
    assert.equal(new Set(q.options).size, 4, "question options must be distinct");
  }

  for (const p of passage.paragraphs) {
    assert.ok(p.en.trim().length > 20);
    assert.ok(p.zh.trim().length > 10);
    const segs = tokenizePassage(p.en, passage.coveredWords);
    assert.equal(segs.map((s) => s.text).join(""), p.en, "tokenized segments must reconstruct paragraph losslessly");
    assert.ok(segs.some((s) => s.wordId), "each paragraph must highlight at least one covered target word");
  }
});

test("generateMicroReading handles empty inputs, single custom word without examples, and seed rotation", () => {
  assert.equal(generateMicroReading([]), null);

  const customOnly = [makeEntry("cw-1", "ubiquitous", "adj.", "无处不在的", [])];
  const single = generateMicroReading(customOnly, { seed: 5 });
  assert.ok(single);
  assert.equal(single.paragraphs.length, 1);
  assert.equal(single.coveredWords.length, 1);
  assert.equal(single.questions.length, 1);
  const segs = tokenizePassage(single.paragraphs[0].en, single.coveredWords);
  assert.ok(segs.some((s) => s.wordId === "cw-1" && s.text.toLowerCase() === "ubiquitous"));

  const p0 = generateMicroReading(customOnly, { seed: 0 })!;
  const p1 = generateMicroReading(customOnly, { seed: 1 })!;
  assert.notEqual(p0.title, p1.title);
  assert.ok(countEnglishWords(p0.paragraphs[0].en) > 20);
});

test("lowerLeadingCapital preserves proper names and titles while lowercasing common sentence openers", () => {
  assert.equal(lowerLeadingCapital("Sarah left early."), "Sarah left early.");
  assert.equal(lowerLeadingCapital("Tom reviewed the draft."), "Tom reviewed the draft.");
  assert.equal(lowerLeadingCapital("John disagreed with the board."), "John disagreed with the board.");
  assert.equal(lowerLeadingCapital("Harvard released a longitudinal report."), "Harvard released a longitudinal report.");
  assert.equal(lowerLeadingCapital("Dr. Smith cited the data."), "Dr. Smith cited the data.");
  assert.equal(lowerLeadingCapital("Mr. Chen led the inquiry."), "Mr. Chen led the inquiry.");
  assert.equal(lowerLeadingCapital("Prof. Lin proposed an alternative."), "Prof. Lin proposed an alternative.");
  assert.equal(lowerLeadingCapital("New York expanded commuter rail."), "New York expanded commuter rail.");

  assert.equal(lowerLeadingCapital("The committee voted."), "the committee voted.");
  assert.equal(lowerLeadingCapital("Policymakers must address structural risks."), "policymakers must address structural risks.");
  assert.equal(lowerLeadingCapital("In China, transit investment grew rapidly."), "in China, transit investment grew rapidly.");
  assert.equal(lowerLeadingCapital("Modern cities face rising energy costs."), "modern cities face rising energy costs.");
  assert.equal(lowerLeadingCapital("Investment in agricultural research can yield gains."), "investment in agricultural research can yield gains.");
  assert.equal(lowerLeadingCapital("Behavioral economists observe systematic bias."), "behavioral economists observe systematic bias.");
});

test("vowel-initial adjective fallback never emits 'a <vowel>' and conciseGloss trims multi-sense distractors", () => {
  const vowelAdj = [makeEntry("cw-emp", "empirical", "adj.", "实证的；经验主义的", [])];
  const passage = generateMicroReading(vowelAdj, { seed: 3 });
  assert.ok(passage);
  const fullEn = passage.paragraphs.map((p) => p.en).join(" ");
  assert.ok(!/\ba empirical\b/i.test(fullEn), `Expected grammatical phrasing without 'a empirical', got: ${fullEn}`);
  assert.ok(/empirical perspectives/i.test(fullEn));

  const trimmed = conciseGloss("n. 计划；项目；工程；课题；方案 v. 投射；放映；预计；规划", 20);
  assert.ok(trimmed.length <= 20, `Expected concise gloss <= 20 chars, got (${trimmed.length}): ${trimmed}`);
  assert.ok(!trimmed.includes("投射"), "Secondary POS clause should be trimmed");

  const slashTrimmed = conciseGloss("n. 描述，报道；理由 / v. (for) 解释；占（比例）", 20);
  assert.ok(!/[\/｜|]$/.test(slashTrimmed), `conciseGloss must not leave dangling slash: "${slashTrimmed}"`);

  // Regression: word-boundary POS splitting must never truncate "adv." -> "ad", "pron." -> "pro", or compound POS like "v./n." -> "v."
  assert.equal(conciseGloss("adv. 在国外；到国外", 20), "adv. 在国外；到国外");
  assert.equal(conciseGloss("pron. 我们；咱们", 20), "pron. 我们；咱们");
  assert.equal(conciseGloss("v./n. 妥协，折中", 20), "v./n. 妥协，折中");
  assert.equal(conciseGloss("vt./vi. 解决；处理", 20), "vt./vi. 解决；处理");
  assert.equal(conciseGloss("interj., n. 再见；告别", 20), "interj., n. 再见；告别");
  assert.equal(conciseGloss("adj. / n. 具体的；混凝土", 20), "adj./n. 具体的；混凝土");
  assert.equal(conciseGloss("v. rely on/upon somebody/something：依赖；依靠", 20), "v. 依赖；依靠");
});

test("generateMicroReading strictly prefers exam-register sentences over everyday ex[0] across all seeds", () => {
  const fabric = makeEntry("w-fabric", "fabric", "n.", "社会结构；织物", [
    {
      en: "This cotton fabric feels soft and breathable against the skin.",
      zh: "这种纯棉面料贴身柔软透气。",
    },
    {
      en: "Hard economic times often reshape our shared social fabric.",
      zh: "艰难的经济时期往往会重塑我们共同的社会结构。",
    },
  ]);
  for (let seed = 0; seed < 12; seed++) {
    const passage = generateMicroReading([fabric], { seed });
    assert.ok(passage);
    const fullEn = passage.paragraphs.map((p) => p.en).join(" ");
    assert.ok(!/cotton fabric/i.test(fullEn), `Seed ${seed} leaked everyday ex[0] into Kaoyan micro-reading: ${fullEn}`);
    assert.ok(/social fabric/i.test(fullEn), `Seed ${seed} should use exam-register ex[1]: ${fullEn}`);
  }
});
