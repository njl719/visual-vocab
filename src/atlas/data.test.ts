import assert from "node:assert/strict";
import { test } from "node:test";
import { MEDIA } from "./types";
import { expansionToWords } from "./expansion";

const batches = [
  {
    batch: "b001-0001-0100",
    default_learning_enabled: true,
    items: [
      { id: "rb27-radiate-1", headword: "radiate", pos: "v.", target_sense: "显出，流露", memory_cue: "太阳发光", image: "/local/qa-expansion/batch/b001-0001-0100/0001-radiate.svg", uk: "/local/audio/rb27-radiate-1/uk", us: "/local/audio/rb27-radiate-1/us" },
      { id: "rb27-rank-2", headword: "rank", pos: "n.", target_sense: "等级", memory_cue: "军衔", image: null },
    ],
  },
  {
    batch: "b002-0101-0200",
    default_learning_enabled: false,
    items: [{ id: "rb27-rash-3", headword: "rash", pos: "adj.", target_sense: "轻率的", memory_cue: "冲动", image: "/x.svg" }],
  },
];

test("expansionToWords maps enabled batches only", () => {
  const out = expansionToWords(batches);
  assert.equal(out.length, 2);
  const [radiate, rank] = out.map((x) => x.ref);
  assert.equal(radiate.id, "rb27-radiate-1");
  assert.equal(radiate.word, "radiate");
  assert.equal(radiate.zh, "v. 显出，流露");
  assert.equal(radiate.cefr, 2);
  assert.equal(radiate.media & MEDIA.img, MEDIA.img);
  assert.equal(rank.media & MEDIA.img, 0);
});

test("expansionToWords builds entries with cue as tip", () => {
  const out = expansionToWords(batches);
  const e = out[0].entry;
  assert.equal(e.w, "radiate");
  assert.deepEqual(e.senses, [{ pos: "v.", zh: "显出，流露", en: "" }]);
  assert.equal(e.tip, "太阳发光");
  assert.deepEqual(e.ex, []);
  assert.deepEqual(e.media, { img: "/local/qa-expansion/batch/b001-0001-0100/0001-radiate.svg", uk: "/local/audio/rb27-radiate-1/uk", us: "/local/audio/rb27-radiate-1/us" });
  assert.equal(e.m & MEDIA.uk, MEDIA.uk);
});

test("expansionToWords skips malformed items and disabled batches", () => {
  const out = expansionToWords([
    { batch: "bX", default_learning_enabled: true, items: [{ id: "", headword: "ghost" }, { id: "ok-1" }] },
    { batch: "bY", items: [{ id: "y-1", headword: "off" }] },
  ]);
  assert.deepEqual(out, []);
});

test("hit-layer and batch-design admitted by user arbitration; fallback gated", () => {
  const out = expansionToWords([
    {
      batch: "bZ",
      default_learning_enabled: false,
      items: [
        { id: "hit-1", headword: "alpha", pos: "n.", target_sense: "gloss", design_source: "keyword_engine:research" },
        { id: "batch-1", headword: "gamma", pos: "n.", target_sense: "gloss", design_source: "batch_design" },
        { id: "fallback-1", headword: "beta", pos: "n.", target_sense: "gloss", design_source: "fallback_template:n." },
        { id: "unknown-1", headword: "delta", pos: "n.", target_sense: "gloss" },
      ],
    },
    {
      batch: "b-approved",
      default_learning_enabled: true,
      items: [{ id: "approved-1", headword: "approved", pos: "n.", target_sense: "approved gloss" }],
    },
  ]);
  assert.deepEqual(out.map((x) => x.ref.id), ["hit-1", "batch-1", "approved-1"]);
});
