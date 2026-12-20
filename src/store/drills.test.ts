import assert from "node:assert/strict";
import { test } from "node:test";
import { MEDIA, type Atlas, type Entry, type WordRef } from "../atlas/types";
import { analyzeDrills, buildDrillSession } from "./drills";
import { Rating } from "./srs";
import { defaultSettings, emptyProgress } from "./store";

function makeDrillAtlas(): Atlas {
  const raw: [string, string, string, string | undefined][] = [
    ["w-adapt", "adapt", "v. 适应", undefined],
    ["w-adopt", "adopt", "v. 采用", undefined],
    ["w-address", "address", "v. 处理；n. 地址", undefined],
    ["w-sanction", "sanction", "v. 批准；制裁", undefined],
    ["w-lodge", "lodge", "n. 小屋；v. 提出", "熟词僻义：常考 lodge a complaint 提出投诉。"],
    ["w-ordinary", "ordinary", "adj. 普通的", undefined],
    ["w-stubborn", "stubborn", "adj. 顽固的", undefined],
  ];
  const entries = new Map<string, Entry>();
  const words: WordRef[] = raw.map(([id, word, zh, note], order) => {
    entries.set(id, {
      id,
      w: word,
      uk: "",
      us: "",
      senses: [{ pos: "", zh, en: "" }],
      ex: [],
      col: [],
      fam: [],
      syn: [],
      ant: [],
      tip: "",
      note,
      cefr: "B2",
      topic: "required",
      m: MEDIA.uk,
    });
    return { id, word, zh, ipa: "", cefr: 2, topic: 0, media: MEDIA.uk, order };
  });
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
    peek: (id) => entries.get(id),
    entry: async (id) => entries.get(id)!,
    img: () => null,
    audio: () => null,
  };
}

test("analyzeDrills detects leeches, confusable pairs, and curated + note polysemy words", () => {
  const atlas = makeDrillAtlas();
  const progress = emptyProgress("test");
  progress.cards["w-stubborn"] = { due: 1, s: 1.5, d: 8.2, el: 1, sd: 1, ls: 0, reps: 4, lapses: 3, st: 3, seen: 1 };
  progress.cards["w-ordinary"] = { due: 9999999, s: 25, d: 3.0, el: 10, sd: 25, ls: 0, reps: 6, lapses: 0, st: 2, seen: 1 };
  progress.cards["w-adapt"] = { due: 1, s: 1.0, d: 7.0, el: 1, sd: 1, ls: 0, reps: 2, lapses: 1, st: 3, seen: 1 };
  progress.mistakes = ["w-stubborn", "w-adapt"];
  progress.reviewLogs = [
    { id: "w-stubborn", at: 100, g: Rating.Again, st: 2, s: 2, d: 7, el: 2 },
    { id: "w-stubborn", at: 200, g: Rating.Again, st: 3, s: 1, d: 8, el: 1 },
  ];

  const profile = analyzeDrills(atlas, progress);
  assert.equal(profile.leechIds[0], "w-stubborn");
  assert.ok(profile.leechIds.includes("w-adapt"));
  assert.ok(!profile.leechIds.includes("w-ordinary"), "mastered zero-lapse word must not be flagged as leech");

  // Confusable pair adapt <-> adopt both present and emitted adjacently
  assert.deepEqual(profile.confusableIds, ["w-adapt", "w-adopt"]);
  assert.equal(profile.activeConfusablePairs, 1);

  // Polysemy detects both curated (address, sanction) and entry.note (lodge)
  assert.ok(profile.polysemyIds.includes("w-address"));
  assert.ok(profile.polysemyIds.includes("w-sanction"));
  assert.ok(profile.polysemyIds.includes("w-lodge"));
  assert.ok(!profile.polysemyIds.includes("w-ordinary"));

  // Combined drill weaves all categories cleanly without duplicates
  assert.equal(new Set(profile.combinedIds).size, profile.combinedIds.length);
  assert.ok(profile.combinedIds.includes("w-stubborn"));
  assert.ok(profile.combinedIds.includes("w-adapt"));
  assert.ok(profile.combinedIds.includes("w-adopt"));
});

test("buildDrillSession sets drill mode/label and returns null when leech pool is empty", () => {
  const atlas = makeDrillAtlas();
  const empty = emptyProgress("test");
  assert.equal(buildDrillSession(atlas, empty, defaultSettings, "leech"), null);

  const confSession = buildDrillSession(atlas, empty, defaultSettings, "confusable", 6);
  assert.ok(confSession);
  assert.equal(confSession.mode, "drill-confusable");
  assert.ok(confSession.label?.includes("易混词"));
  assert.equal(confSession.newIds.length, 2);
});
