import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { MEDIA } from "./types";
import {
  buildRedbookSenses,
  buildWordMap,
  clearOfflineEntitlement,
  combineBootProgress,
  FULL_CATALOG_CACHE_KEY,
  isAuthDeniedError,
  isNetworkTransportError,
  readOfflineEntitlement,
  writeOfflineEntitlement,
} from "./data";
import { expansionToWords } from "./expansion";
import {
  resolveFullCatalogAudioUrl,
  resolveFullCatalogImageUrl,
  resolveLocalApprovedImageUrl,
  resolveSampleImageUrl,
  toAtlasThumbUrl,
} from "../lib/media";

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

test("resolveSampleImageUrl prefers upgraded .webp and falls back to legacy .svg", () => {
  const both = new Map([
    ["redbook/images/004.webp", "blob:webp-4"],
    ["redbook/images/004.svg", "blob:svg-4"],
  ]);
  assert.equal(resolveSampleImageUrl(4, (p) => both.get(p) ?? null), "blob:webp-4");

  const svgOnly = new Map([["redbook/images/012.svg", "blob:svg-12"]]);
  assert.equal(resolveSampleImageUrl(12, (p) => svgOnly.get(p) ?? null), "blob:svg-12");
  assert.equal(resolveSampleImageUrl(99, () => null), null);
});

test("toAtlasThumbUrl rewrites local and CDN Word Atlas image URLs to thumb without touching blobs or local approved art", () => {
  assert.equal(toAtlasThumbUrl("/atlas/img/balloon.webp"), "/atlas/thumb/balloon.webp");
  assert.equal(
    toAtlasThumbUrl("https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc/public/atlas/img/bridge.webp"),
    "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc/public/atlas/thumb/bridge.webp",
  );
  assert.equal(toAtlasThumbUrl("/local/visual-approved/rb27-jurisdiction-29.webp"), "/local/visual-approved/rb27-jurisdiction-29.webp");
  assert.equal(toAtlasThumbUrl("blob:http://localhost/sample-1"), "blob:http://localhost/sample-1");
  assert.equal(toAtlasThumbUrl(null), null);
});

test("resolveFullCatalogImageUrl uses local /atlas/ in DEV and preserves jsDelivr CDN in production", () => {
  const cdn = "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@c70d57d2b697f4de6ad512c62ba9495c4e5dc61c/public/atlas/img/radiant.webp";
  assert.equal(resolveFullCatalogImageUrl(cdn, true, "/"), "/atlas/img/radiant.webp");
  assert.equal(resolveFullCatalogImageUrl(cdn, true, "/words/"), "/words/atlas/img/radiant.webp");
  assert.equal(resolveFullCatalogImageUrl(cdn, false, "/"), cdn);
  assert.equal(resolveFullCatalogImageUrl("/local/visual-approved/rb27-foo-1.webp", true, "/"), "/local/visual-approved/rb27-foo-1.webp");
  assert.equal(resolveFullCatalogImageUrl(null, true, "/"), null);
});

test("resolveFullCatalogAudioUrl routes DEV to local /atlas/audio/, public-full-site to /public-media/audio/, and keeps legacy prod safe", () => {
  const cdnUk = "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@c70d57d2b697f4de6ad512c62ba9495c4e5dc61c/public/atlas/audio/uk/radiant.mp3";
  assert.equal(resolveFullCatalogAudioUrl(cdnUk, null, "uk", true, "/"), "/atlas/audio/uk/radiant.mp3");
  assert.equal(resolveFullCatalogAudioUrl(cdnUk, null, "uk", false, "/"), cdnUk);
  assert.equal(resolveFullCatalogAudioUrl(null, "/local/audio/rb27-radiate-1/uk", "uk", true, "/"), "/local/audio/rb27-radiate-1/uk");
  assert.equal(resolveFullCatalogAudioUrl(null, "/local/audio/rb27-radiate-1/us", "us", false, "/"), null);
  assert.equal(resolveFullCatalogAudioUrl(null, "/local/audio/rb27-radiate-1/uk", "ex", true, "/"), null);
  assert.equal(
    resolveFullCatalogAudioUrl(null, "/local/audio/rb27-radiate-1/uk", "uk", false, "/visual-vocab/", true),
    "/visual-vocab/public-media/audio/rb27-radiate-1-uk.mp3",
  );
  assert.equal(
    resolveFullCatalogAudioUrl(null, "/local/audio/rb27-radiate-1/us", "us", false, "/", true),
    "/public-media/audio/rb27-radiate-1-us.mp3",
  );
});

test("resolveLocalApprovedImageUrl maps self-curated art cleanly across DEV, public full site, and legacy prod", () => {
  assert.equal(
    resolveLocalApprovedImageUrl("/local/visual-approved/rb27-jurisdiction-29.webp", true, false, "/"),
    "/local/visual-approved/rb27-jurisdiction-29.webp",
  );
  assert.equal(
    resolveLocalApprovedImageUrl("/local/visual-approved/rb27-jurisdiction-29.webp", false, false, "/"),
    null,
  );
  assert.equal(
    resolveLocalApprovedImageUrl("/local/visual-approved/rb27-jurisdiction-29.webp", false, true, "/visual-vocab/"),
    "/visual-vocab/public-media/img/rb27-jurisdiction-29.webp",
  );
  assert.equal(
    resolveLocalApprovedImageUrl("/public-media/img-packs/0.zip#rb27-jurisdiction-29.webp", false, true, "/visual-vocab/"),
    "/visual-vocab/public-media/img-packs/0.zip#rb27-jurisdiction-29.webp",
  );
  assert.equal(resolveLocalApprovedImageUrl(null, false, true, "/visual-vocab/"), null);
});

test("full local Redbook catalog keeps sample audioEx null and zero held Word Atlas images promoted", () => {
  const fullPath = path.join(process.cwd(), ".local", "redbook-2027", "app-catalog-6529.json");
  if (!fs.existsSync(fullPath)) return;
  const catalog = JSON.parse(fs.readFileSync(fullPath, "utf8")) as {
    count: number;
    words: { sampleSeq: number | null; audioEx: string | null; audioEx2: string | null; visualStatus: string; imageUrl: string | null }[];
  };
  assert.equal(catalog.count, 6529);
  const samples = catalog.words.filter((w) => w.sampleSeq !== null);
  assert.equal(samples.length, 100);
  assert.ok(samples.every((w) => w.audioEx === null && w.audioEx2 === null), "sample words must not inherit mismatched Open Atlas sentence audio");
  assert.ok(
    catalog.words.filter((w) => w.visualStatus === "hold").every((w) => w.imageUrl === null),
    "held Word Atlas images must remain excluded from imageUrl",
  );
});

test("buildRedbookSenses assigns per-sense POS, strips stray inline POS leaks, and falls back to defaultPos", () => {
  const obj = buildRedbookSenses(
    ["目标；目的", "（望远镜或显微镜的）物镜", "客观的；就事论事的；不带个人感情的"],
    "n.",
    ["n.", "n.", "adj."],
  );
  assert.deepEqual(
    obj.map((s) => [s.pos, s.zh]),
    [
      ["n.", "目标；目的"],
      ["n.", "（望远镜或显微镜的）物镜"],
      ["adj.", "客观的；就事论事的；不带个人感情的"],
    ],
  );

  const cleaned = buildRedbookSenses(
    [", v. 为…作证，证明，证实", ", adv. 每一百中", "义：气候 n. 气候区", "义：嫌疑犯 adj. 不可信的", "熊"],
    "n.",
  );
  assert.deepEqual(
    cleaned.map((s) => [s.pos, s.zh]),
    [
      ["v.", "为…作证，证明，证实"],
      ["adv.", "每一百中"],
      ["n.", "气候区"],
      ["adj.", "不可信的"],
      ["n.", "熊"],
    ],
  );
});

test("full local Redbook catalog preserves distinct per-sense POS on multi-POS entries like objective", () => {
  const fullPath = path.join(process.cwd(), ".local", "redbook-2027", "app-catalog-6529.json");
  if (!fs.existsSync(fullPath)) return;
  const catalog = JSON.parse(fs.readFileSync(fullPath, "utf8")) as {
    words: {
      id: string;
      word: string;
      pos: string;
      section: string;
      senses: string[];
      sensePos?: string[];
      memoryCue: string;
      note: string;
      col: string[];
      examples?: { en: string; zh: string }[];
    }[];
  };
  const objective = catalog.words.find((w) => w.id === "rb27-objective-5");
  assert.ok(objective, "rb27-objective-5 must exist");
  assert.deepEqual(objective.sensePos, ["n.", "n.", "adj.", "adj.", "adj."]);

  const objectEntry = catalog.words.find((w) => w.id === "rb27-object-4");
  assert.ok(objectEntry, "rb27-object-4 must exist");
  assert.equal(objectEntry.senses.length, 6);
  assert.deepEqual(objectEntry.sensePos, ["n.", "n.", "n.", "n.", "v.", "v."]);

  const climate = catalog.words.find((w) => w.id === "rb27-climate-2277");
  assert.ok(climate, "rb27-climate-2277 must exist");
  assert.deepEqual(climate.senses, ["气候", "气候区", "倾向；思潮；风气；环境气氛"]);

  const oclock = catalog.words.find((w) => w.id === "rb27-o-x27-clock-5285");
  assert.ok(oclock, "rb27-o-x27-clock-5285 must exist");
  assert.equal(oclock.word, "o'clock");

  const htmlLeaks = catalog.words.filter((w) => /&#?[a-zA-Z0-9]+;/.test(w.word));
  assert.equal(htmlLeaks.length, 0, `unexpected HTML entity leaks in headwords: ${htmlLeaks.map((w) => w.word).join(", ")}`);

  const pendingPos = catalog.words.filter((w) => w.pos === "待核");
  assert.equal(pendingPos.length, 0, `unexpected 待核 POS entries: ${pendingPos.map((w) => w.word).join(", ")}`);

  const senseLeaks = catalog.words.filter((w) => w.senses.some((s) => s.includes("义：") || s.includes("➫")));
  assert.equal(senseLeaks.length, 0, `unexpected sense parser leaks: ${senseLeaks.map((w) => w.word).join(", ")}`);

  const staleCues = catalog.words.filter((w) => /视觉类别：|第一轮记忆图标/.test(w.memoryCue));
  assert.equal(staleCues.length, 0, `unexpected stale debug memoryCue: ${staleCues.map((w) => w.word).join(", ")}`);

  const arrowExamples = catalog.words.filter((w) => (w.examples ?? []).some((ex) => ex.zh.includes("➫")));
  assert.equal(arrowExamples.length, 0, `unexpected ➫ breadcrumb leaks in examples`);

  const underTwoExamples = catalog.words.filter((w) => !Array.isArray(w.examples) || w.examples.length < 2);
  assert.equal(underTwoExamples.length, 0, `expected >=2 bilingual examples per word, found ${underTwoExamples.length} under 2`);

  const required = catalog.words.filter((w) => w.section === "必考词");
  assert.equal(required.length, 1853);
  assert.equal(required.filter((w) => !w.col.length).length, 0, "all 1,853 Required words must have collocations");
  assert.equal(required.filter((w) => !w.memoryCue.trim()).length, 0, "all 1,853 Required words must have memoryCue");
  assert.equal(required.filter((w) => !w.note.trim()).length, 0, "all 1,853 Required words must have exam note");
  if (fs.existsSync(path.join(process.cwd(), ".local", "redbook-2027", "full-enrichment-6529.json"))) {
    assert.equal(catalog.words.filter((w) => !w.col.length).length, 0, "all 6,529 words must have collocations");
    assert.equal(catalog.words.filter((w) => !w.memoryCue.trim()).length, 0, "all 6,529 words must have memoryCue");
    assert.equal(catalog.words.filter((w) => !w.note.trim()).length, 0, "all 6,529 words must have exam note");
  }

  const ledgerPath = path.join(process.cwd(), ".local", "image-audit", "semantic-promo-20261201", "approved-matches.json");
  if (fs.existsSync(ledgerPath)) {
    const ledger = JSON.parse(fs.readFileSync(ledgerPath, "utf8")) as { approved: { source?: string }[] };
    const legacyFirefly = ledger.approved.filter((it) => String(it.source ?? "").includes("firefly"));
    assert.equal(legacyFirefly.length, 0, "legacy firefly-v44 artworks must be fully upgraded");
  }

  const despite = catalog.words.find((w) => w.id === "rb27-despite-677");
  assert.ok(despite, "rb27-despite-677 must exist");
  assert.ok(despite.memoryCue.includes("spect（看）"), "despite cue must use spect（看） root");
});

test("buildWordMap provides O(1) case-insensitive lookup and IDB cache key is bumped to v3", () => {
  assert.equal(FULL_CATALOG_CACHE_KEY, "redbook-2027-full-6529-v3");
  const map = buildWordMap([
    { id: "id-1", word: "Adopt", zh: "v. 采用", ipa: "", cefr: 1, topic: 0, media: 0, order: 0 },
    { id: "id-2", word: "o'clock", zh: "adv. 点钟", ipa: "", cefr: 0, topic: 0, media: 0, order: 1 },
  ]);
  assert.equal(map.get("adopt")?.id, "id-1");
  assert.equal(map.get("o'clock")?.id, "id-2");
});

test("offline entitlement validates UID/TTL and error classifiers separate auth denial from transport outage", () => {
  const backing = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    value: {
      getItem: (k: string) => backing.get(k) ?? null,
      setItem: (k: string, v: string) => backing.set(k, String(v)),
      removeItem: (k: string) => backing.delete(k),
    },
    configurable: true,
    writable: true,
  });

  writeOfflineEntitlement("uid-42", 1_000_000);
  assert.equal(readOfflineEntitlement(1_000_000 + 60_000)?.uid, "uid-42");
  assert.equal(readOfflineEntitlement(1_000_000 + 15 * 86_400_000), null);
  clearOfflineEntitlement();
  assert.equal(readOfflineEntitlement(1_000_000 + 60_000), null);

  assert.equal(isAuthDeniedError({ response: { status: 401 } }), true);
  assert.equal(isNetworkTransportError({ response: { status: 401 } }), false);
  assert.equal(isNetworkTransportError(new TypeError("Failed to fetch")), true);
  assert.equal(isAuthDeniedError(new TypeError("Failed to fetch")), false);
});

test("combineBootProgress clamps cleanly and stays monotonic from 5% to 99%", () => {
  assert.equal(combineBootProgress(0, 0), 5);
  assert.equal(combineBootProgress(0.5, 0), 34);
  assert.equal(combineBootProgress(0.5, 0.5), 52);
  assert.equal(combineBootProgress(1, 1), 99);
  assert.equal(combineBootProgress(Number.NaN, -0.5), 5);
  assert.equal(combineBootProgress(2, 3), 99);
});
