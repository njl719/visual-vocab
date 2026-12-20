import assert from "node:assert/strict";
import { test } from "node:test";
import type { Atlas, WordRef } from "../atlas/types";
import { mergeProgress } from "./cloud";
import {
  createCustomWord,
  isCustomWordId,
  mergeCustomWordsIntoAtlas,
  parseCustomWordsInput,
  sanitizeCustomWords,
} from "./customWords";
import { emptyProgress, type Progress } from "./store";

function makeBaseAtlas(): Atlas {
  const words: WordRef[] = [
    { id: "rb27-address-1", word: "address", zh: "v. 处理；n. 地址", ipa: "/əˈdres/", cefr: 1, topic: 0, media: 0, order: 0 },
    { id: "rb27-yield-2", word: "yield", zh: "v. 产生；屈服", ipa: "/jiːld/", cefr: 2, topic: 0, media: 0, order: 1 },
  ];
  return {
    id: "test",
    name: "Test",
    kind: "private",
    count: words.length,
    examples: 0,
    illustrated: 0,
    topics: [["required", "必考词"]],
    cefr: ["A2", "B1", "B2"],
    words,
    byId: new Map(words.map((w) => [w.id, w])),
    byWord: new Map(words.map((w) => [w.word.toLowerCase(), w])),
    peek: () => undefined,
    entry: async () => {
      throw new Error("missing");
    },
    img: () => null,
    audio: () => null,
  };
}

test("parseCustomWordsInput handles TSV, dash, colon, CSV, catalog matches, and malformed lines", () => {
  const atlas = makeBaseAtlas();
  const input = [
    "# 2024 英语一 Text 2",
    "address",
    "yield - 产生回报",
    "ubiquitous - adj. 无处不在的 [2023 英语一 Text 3]",
    "status quo：现状",
    "ephemeral\tadj.\t短暂的\t2022 英语一\tEphemeral trends rarely reshape institutions.",
    "ubiquitous - 重复项",
    "unknownbareword",
    "12345",
  ].join("\n");

  const parsed = parseCustomWordsInput(input, atlas);
  assert.equal(parsed.matchedCatalog.length, 2);
  assert.deepEqual(
    parsed.matchedCatalog.map((m) => m.catalogId),
    ["rb27-address-1", "rb27-yield-2"],
  );
  assert.equal(parsed.newWords.length, 3);
  assert.equal(parsed.newWords[0].word, "ubiquitous");
  assert.equal(parsed.newWords[0].pos, "adj.");
  assert.equal(parsed.newWords[0].zh, "无处不在的");
  assert.equal(parsed.newWords[0].source, "2023 英语一 Text 3");
  assert.equal(parsed.newWords[1].word, "status quo");
  assert.equal(parsed.newWords[1].zh, "现状");
  assert.equal(parsed.newWords[2].word, "ephemeral");
  assert.equal(parsed.newWords[2].exampleEn, "Ephemeral trends rarely reshape institutions.");
  assert.equal(parsed.skipped.length, 3);

  // Compound POS like "v./n." or "n. / v." must be preserved intact
  const compound = parseCustomWordsInput("compromise - v./n. 妥协，折中\nfoo - n. / v. 示例", atlas);
  assert.equal(compound.newWords.length, 2);
  assert.equal(compound.newWords[0].pos, "v./n.");
  assert.equal(compound.newWords[0].zh, "妥协，折中");
  assert.equal(compound.newWords[1].pos, "n./v.");
  assert.equal(compound.newWords[1].zh, "示例");
});

test("mergeCustomWordsIntoAtlas exposes custom words seamlessly via byId, byWord, entry, and peek", async () => {
  const base = makeBaseAtlas();
  const cw = createCustomWord(
    {
      word: "paradigm shift",
      pos: "n.",
      zh: "范式转移",
      source: "2024 英语一 Text 1",
      exampleEn: "This discovery sparked a paradigm shift in climate modeling.",
      exampleZh: "这一发现引发了气候建模领域的范式转移。",
    },
    1000,
  )!;
  assert.ok(isCustomWordId(cw.id));
  const merged = mergeCustomWordsIntoAtlas(base, [cw]);
  assert.equal(merged.count, 3);
  assert.equal(merged.examples, 1);
  assert.equal(merged.byId.get(cw.id)?.word, "paradigm shift");
  assert.equal(merged.byWord.get("paradigm shift")?.id, cw.id);
  const entry = await merged.entry(cw.id);
  assert.equal(entry.w, "paradigm shift");
  assert.equal(entry.unit, "2024 英语一 Text 1");
  assert.equal(entry.ex.length, 1);
  assert.equal(merged.img(entry), null);
  assert.equal(merged.audio(entry, "uk"), null);

  // Re-importing an existing custom word (either bare or with meaning) classifies it into existingCustom
  const reimport = parseCustomWordsInput(
    ["address", "paradigm shift", "ephemeral - adj. 短暂的"].join("\n"),
    merged,
  );
  assert.equal(reimport.matchedCatalog.length, 1);
  assert.equal(reimport.existingCustom.length, 1);
  assert.equal(reimport.existingCustom[0].customId, cw.id);
  assert.equal(reimport.newWords.length, 1);
  assert.equal(reimport.skipped.length, 0);
});

test("sanitizeCustomWords strips HTML and mergeProgress propagates custom word deletions cleanly", () => {
  const clean = sanitizeCustomWords([
    { id: "cw-safe-1", word: "<b>verisimilitude</b>", pos: "n.", zh: "<script>逼真</script>", createdAt: 100, updatedAt: 100 },
    { id: "bad-prefix", word: "nope", pos: "n.", zh: "无", createdAt: 100, updatedAt: 100 },
  ]);
  assert.equal(clean.length, 1);
  assert.equal(clean[0].word, "verisimilitude");
  assert.equal(clean[0].zh, "逼真");

  const cw = createCustomWord({ word: "nuance", pos: "n.", zh: "细微差别" }, 1000)!;
  const deviceA: Progress = {
    ...emptyProgress("ds"),
    customWords: [cw],
    customWordUpdatedAt: { [cw.id]: 1000 },
    updatedAt: 1000,
  };
  // Device B deleted the custom word at t=2000
  const deviceB: Progress = {
    ...emptyProgress("ds"),
    customWords: [],
    customWordUpdatedAt: { [cw.id]: 2000 },
    updatedAt: 2000,
  };
  const mergedAB = mergeProgress(deviceA, deviceB);
  const mergedBA = mergeProgress(deviceB, deviceA);
  assert.deepEqual(mergedAB.customWords, []);
  assert.deepEqual(mergedBA.customWords, []);
});
