import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { zipSync } from "fflate";
import {
  BRAND_ASSETS,
  BRAND_TOPICS,
  SFX_AMBIENCE,
  SFX_CUES,
  WORD_ATLAS_SOURCE,
  isAntonymAffixMismatch,
  isPureFunctionPos,
  isValidMp3Header,
  normalizeSentenceText,
  normalizeStyleTag,
  parseWebpDimensions,
  runSemanticEngineeringGate,
  validateAudioExampleBinding,
  validateBestOfNSelectionEntry,
  validateBlindQuizSourceCode,
  validateFalseFriend,
  validateGitignoreRules,
  validateHoldImmutability,
  validateIpaFields,
  validateJuryCritiqueGenEntry,
  validateLedgerEntry,
  validateProdVsLocalUrlBoundary,
  validateSampleMediaPackBuffer,
  validateTrackedFilesBoundary,
} from "../../scripts/check_semantic_engineering_spec.mjs";

const PINNED_BASE =
  "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@c70d57d2b697f4de6ad512c62ba9495c4e5dc61c/public/atlas";

function makeSyntheticVp8Webp(width: number, height: number, totalBytes = 2048): Uint8Array {
  const buf = new Uint8Array(Math.max(32, totalBytes));
  // RIFF....WEBP
  buf.set([0x52, 0x49, 0x46, 0x46], 0);
  buf.set([0x57, 0x45, 0x42, 0x50], 8);
  // "VP8 "
  buf.set([0x56, 0x50, 0x38, 0x20], 12);
  // VP8 keyframe start code at bytes 23..25
  buf.set([0x9d, 0x01, 0x2a], 23);
  buf[26] = width & 0xff;
  buf[27] = (width >> 8) & 0x3f;
  buf[28] = height & 0xff;
  buf[29] = (height >> 8) & 0x3f;
  return buf;
}

function makeSyntheticVp8lWebp(width: number, height: number): Uint8Array {
  const buf = new Uint8Array(32);
  buf.set([0x52, 0x49, 0x46, 0x46], 0);
  buf.set([0x57, 0x45, 0x42, 0x50], 8);
  buf.set([0x56, 0x50, 0x38, 0x4c], 12);
  buf[20] = 0x2f;
  const bits = ((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14);
  buf[21] = bits & 0xff;
  buf[22] = (bits >> 8) & 0xff;
  buf[23] = (bits >> 16) & 0xff;
  buf[24] = (bits >>> 24) & 0xff;
  return buf;
}

function makeSyntheticVp8xWebp(width: number, height: number): Uint8Array {
  const buf = new Uint8Array(32);
  buf.set([0x52, 0x49, 0x46, 0x46], 0);
  buf.set([0x57, 0x45, 0x42, 0x50], 8);
  buf.set([0x56, 0x50, 0x38, 0x58], 12);
  const wMinus1 = width - 1;
  const hMinus1 = height - 1;
  buf[24] = wMinus1 & 0xff;
  buf[25] = (wMinus1 >> 8) & 0xff;
  buf[26] = (wMinus1 >> 16) & 0xff;
  buf[27] = hMinus1 & 0xff;
  buf[28] = (hMinus1 >> 8) & 0xff;
  buf[29] = (hMinus1 >> 16) & 0xff;
  return buf;
}

function makeSyntheticMp3(): Uint8Array {
  const buf = new Uint8Array(64);
  buf.set([0x49, 0x44, 0x33, 0x03], 0); // ID3v2.3
  return buf;
}

function buildSyntheticSamplePackFiles(): Record<string, Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  const manifest = {
    packVersion: 1,
    datasetId: "redbook-2027-sample-100",
    wordCount: 100,
    imageCount: 100,
    imageFormat: "webp",
    webpImageCount: 100,
    svgImageCount: 0,
    pronunciationCount: 200,
    brandAssetCount: BRAND_ASSETS.length + BRAND_TOPICS.length,
    soundEffectCount: SFX_CUES.length + SFX_AMBIENCE.length,
  };
  files["media-manifest.json"] = new TextEncoder().encode(JSON.stringify(manifest));

  const validWebp = makeSyntheticVp8Webp(512, 512, 4096);
  const validMp3 = makeSyntheticMp3();

  for (let seq = 1; seq <= 100; seq += 1) {
    files[`redbook/images/${String(seq).padStart(3, "0")}.webp`] = validWebp;
    files[`redbook/audio/${seq}-uk.mp3`] = validMp3;
    files[`redbook/audio/${seq}-us.mp3`] = validMp3;
  }
  for (const b of BRAND_ASSETS) files[b] = validWebp;
  for (const t of BRAND_TOPICS) files[`brand/topic-${t}.webp`] = validWebp;
  for (const c of SFX_CUES) files[`sfx/${c}.mp3`] = validMp3;
  for (const a of SFX_AMBIENCE) files[`sfx/amb-${a}.mp3`] = validMp3;
  return files;
}

test("rejects explicit false friends from Word Atlas while permitting project-original custom art", () => {
  for (const word of ["china", "China", "gram", "sake", "several"]) {
    const res = validateFalseFriend(word, WORD_ATLAS_SOURCE);
    assert.equal(res.ok, false, `expected false-friend rejection for ${word}`);
  }
  assert.equal(validateFalseFriend("china", "project-custom-sample-gouache-20261201").ok, true);
  assert.equal(validateFalseFriend("balloon", WORD_ATLAS_SOURCE).ok, true);

  const ledgerFail = validateLedgerEntry({
    id: "rb27-china-100",
    word: "china",
    redbookPos: "n.",
    matchTier: "tier1_primary_sense_pos_exact",
    source: WORD_ATLAS_SOURCE,
    license: "CC BY 4.0",
    atlasSlug: "china",
    localPath: "public/atlas/img/china.webp",
  });
  assert.equal(ledgerFail.ok, false);
  assert.ok(ledgerFail.violations.some((v) => v.includes("false-friend")));
});

test("rejects antonym-prefix and negation-suffix traps in both directions while allowing safe variants", () => {
  const traps: [string, string][] = [
    ["unknown", "known"],
    ["unemployment", "employment"],
    ["invisible", "visible"],
    ["impossible", "possible"],
    ["illegal", "legal"],
    ["irregular", "regular"],
    ["disagree", "agree"],
    ["dishonor", "honor"],
    ["nonsense", "sense"],
    ["non-profit", "profit"],
    ["antisocial", "social"],
    ["mislead", "lead"],
    ["deactivate", "activate"],
    ["counteract", "act"],
    ["childless", "child"],
    ["penniless", "penny"],
    ["useless", "useful"],
    ["careful", "careless"],
  ];
  for (const [a, b] of traps) {
    assert.equal(isAntonymAffixMismatch(a, b).mismatch, true, `expected antonym rejection: ${a} <-> ${b}`);
    assert.equal(isAntonymAffixMismatch(b, a).mismatch, true, `expected symmetric rejection: ${b} <-> ${a}`);
  }

  const safePairs: [string, string][] = [
    ["radiant", "radiant"],
    ["e-mail", "email"],
    ["color", "colour"],
    ["center", "centre"],
    ["skeptical", "sceptical"],
    ["fulfill", "fulfil"],
    ["analyze", "analyse"],
  ];
  for (const [a, b] of safePairs) {
    assert.equal(isAntonymAffixMismatch(a, b).mismatch, false, `unexpected false positive: ${a} <-> ${b}`);
  }

  const ledgerFail = validateLedgerEntry({
    id: "rb27-dishonor-999",
    word: "dishonor",
    redbookPos: "n.",
    matchTier: "tier2_morphological_inflection",
    source: WORD_ATLAS_SOURCE,
    license: "CC BY 4.0",
    atlasSlug: "honor",
    localPath: "public/atlas/img/honor.webp",
  });
  assert.equal(ledgerFail.ok, false);
  assert.ok(ledgerFail.violations.some((v) => v.includes("antonym-affix")));
});

test("enforces manual_hold immutability for Word Atlas while allowing verified project-original replacements", () => {
  const holds = new Set(["rb27-scale-4700", "rb27-bank-4800"]);

  // 1. Catalog entry with visualStatus=hold and non-null imageUrl fails
  assert.equal(
    validateHoldImmutability(
      { id: "rb27-scale-4700", visualStatus: "hold", imageUrl: `${PINNED_BASE}/img/scale.webp` },
      holds,
    ).ok,
    false,
  );

  // 2. Tampering visualStatus to "approved" while still referencing Word Atlas CDN for a v10 hold fails
  assert.equal(
    validateHoldImmutability(
      { id: "rb27-scale-4700", visualStatus: "approved", imageUrl: `${PINNED_BASE}/img/scale.webp` },
      holds,
    ).ok,
    false,
  );

  // 3. Ledger entry promoting v10 hold from Word Atlas fails
  const ledgerHoldFail = validateLedgerEntry(
    {
      id: "rb27-scale-4700",
      word: "scale",
      redbookPos: "n.",
      matchTier: "tier1_primary_sense_pos_exact",
      source: WORD_ATLAS_SOURCE,
      license: "CC BY 4.0",
      atlasSlug: "scale",
      localPath: "public/atlas/img/scale.webp",
    },
    { v10HoldSet: holds },
  );
  assert.equal(ledgerHoldFail.ok, false);
  assert.ok(ledgerHoldFail.violations.some((v) => v.includes("manual_hold")));

  // 4. Verified project-original replacement for a v10 hold passes
  const ledgerHoldReplaceOk = validateLedgerEntry(
    {
      id: "rb27-bank-4800",
      word: "bank",
      redbookPos: "n.",
      matchTier: "generated_replaces_hold_qa_pass",
      source: "project-generated-firefly-v44",
      license: "project-original",
      atlasSlug: null,
      localPath: ".local/image-audit/generated/rb27-bank-4800.webp",
    },
    { v10HoldSet: holds },
  );
  assert.equal(ledgerHoldReplaceOk.ok, true);
});

test("blocks pure function words from automatic tiers unless promoted via visual QA tier", () => {
  assert.equal(isPureFunctionPos("prep."), true);
  assert.equal(isPureFunctionPos("conj."), true);
  assert.equal(isPureFunctionPos("pron."), true);
  assert.equal(isPureFunctionPos("n."), false);
  assert.equal(isPureFunctionPos("prep./adv."), false);

  const autoFail = validateLedgerEntry({
    id: "rb27-despite-500",
    word: "despite",
    redbookPos: "prep.",
    matchTier: "tier1_primary_sense_pos_exact",
    source: WORD_ATLAS_SOURCE,
    license: "CC BY 4.0",
    atlasSlug: "despite",
    localPath: "public/atlas/img/despite.webp",
  });
  assert.equal(autoFail.ok, false);
  assert.ok(autoFail.violations.some((v) => v.includes("pure function word")));

  const qaPass = validateLedgerEntry({
    id: "rb27-under-501",
    word: "under",
    redbookPos: "prep.",
    matchTier: "tier0_contact_sheet_rescue",
    source: WORD_ATLAS_SOURCE,
    license: "CC BY 4.0",
    atlasSlug: "under",
    localPath: "public/atlas/img/under.webp",
  });
  assert.equal(qaPass.ok, true);
});

test("detects missing IPA and raw HTML tag leaks in ipaUk/ipaUs", () => {
  assert.equal(validateIpaFields({ id: "rb27-ok-1", ipaUk: "/ˈreɪ.di.eɪt/", ipaUs: "/ˈreɪ·diˌeɪt/" }).ok, true);
  assert.equal(validateIpaFields({ id: "rb27-missing-1", ipaUk: "", ipaUs: "/x/" }).ok, false);

  const htmlLeak = validateIpaFields({
    id: "rb27-a-an-5059",
    ipaUk: "/ə；eɪ/",
    ipaUs: "/ə；eɪ/</p></section><section><strong>an</strong><p>英:/æn/",
  });
  assert.equal(htmlLeak.ok, false);
  assert.ok(htmlLeak.violations.some((v) => v.includes("HTML tags")));
});

test("enforces atomic audioEx/audioEx2 text equality and catches the 88-sample mismatch class", () => {
  const openAtlasById = new Map([
    [
      "object",
      {
        ex: [
          { en: "She spotted a shiny object in the grass.", zh: "她在草丛里发现了一个闪亮的物体。" },
          { en: "Several residents objected to the new highway plan.", zh: "几位居民反对新的公路计划。" },
        ],
      },
    ],
    [
      "water",
      {
        ex: [
          { en: "Drink plenty of water every day.", zh: "每天多喝水。" },
          {
            en: "Access to clean drinking water is essential for preventing disease and improving public health.",
            zh: "获得清洁饮用水对于预防疾病和改善公共卫生至关重要。",
          },
        ],
      },
    ],
  ]);

  assert.equal(normalizeSentenceText("She spotted a “shiny” object—in the grass!"), "she spotted a shiny object in the grass");

  // Sample word displaying Redbook sentence with Open Atlas audioEx MUST FAIL
  const sampleMismatch = validateAudioExampleBinding(
    {
      id: "rb27-object-461",
      word: "object",
      sampleSeq: 91,
      examples: [{ en: "The main object of this policy is fairness.", zh: "这项政策的主要目标是公平。" }],
      audioEx: `${PINNED_BASE}/audio/ex/object.mp3`,
      audioEx2: null,
    },
    openAtlasById,
  );
  assert.equal(sampleMismatch.ok, false);
  assert.ok(sampleMismatch.violations.some((v) => v.includes("audioEx text mismatch")));

  // Fixed sample word with audioEx=null passes
  const sampleFixed = validateAudioExampleBinding(
    {
      id: "rb27-object-461",
      word: "object",
      sampleSeq: 91,
      examples: [{ en: "The main object of this policy is fairness.", zh: "这项政策的主要目标是公平。" }],
      audioEx: null,
      audioEx2: null,
    },
    openAtlasById,
  );
  assert.equal(sampleFixed.ok, true);

  // Exact match (including cross-word exact-text audioEx2 rescue like essential -> water.mp3) passes
  const exactCrossWord = validateAudioExampleBinding(
    {
      id: "rb27-essential-1150",
      word: "essential",
      sampleSeq: null,
      examples: [
        { en: "She spotted a shiny object in the grass.", zh: "..." },
        {
          en: "Access to clean drinking water is essential for preventing disease and improving public health.",
          zh: "...",
        },
      ],
      audioEx: `${PINNED_BASE}/audio/ex/object.mp3`,
      audioEx2: `${PINNED_BASE}/audio/ex2/water.mp3`,
    },
    openAtlasById,
  );
  assert.equal(exactCrossWord.ok, true);
});

test("enforces strict prod-vs-DEV URL boundaries and blocks private path leakage", () => {
  const cleanRecord = {
    id: "rb27-radiant-2",
    word: "radiant",
    imageUrl: `${PINNED_BASE}/img/radiant.webp`,
    audioUk: `${PINNED_BASE}/audio/uk/radiant.mp3`,
    audioUs: `${PINNED_BASE}/audio/us/radiant.mp3`,
    audioEx: `${PINNED_BASE}/audio/ex/radiant.mp3`,
    audioEx2: null,
    localImageUrl: "/local/visual-approved/rb27-radiant-2.webp",
    localAudioUk: "/local/audio/rb27-radiant-2/uk",
    localAudioUs: "/local/audio/rb27-radiant-2/us",
  };
  assert.equal(validateProdVsLocalUrlBoundary(cleanRecord).ok, true);

  const leakyProd = validateProdVsLocalUrlBoundary({
    id: "rb27-leak-1",
    word: "leak",
    imageUrl: "/local/visual-approved/rb27-leak-1.webp",
    audioUk: "http://localhost:5188/local/audio/rb27-leak-1/uk",
    audioUs: ".local/redbook-2027/unpacked/123",
    audioEx: null,
    audioEx2: null,
  });
  assert.equal(leakyProd.ok, false);
  assert.equal(leakyProd.violations.length, 3);

  const traversalDev = validateProdVsLocalUrlBoundary({
    id: "rb27-trav-1",
    word: "trav",
    imageUrl: null,
    audioUk: null,
    audioUs: null,
    audioEx: null,
    audioEx2: null,
    localImageUrl: "/local/visual-approved/../../secret.webp",
  });
  assert.equal(traversalDev.ok, false);
});

test("parses VP8/VP8L/VP8X WebP dimensions, MP3 headers, and validates sample media packs", () => {
  assert.deepEqual(parseWebpDimensions(makeSyntheticVp8Webp(512, 512)), { width: 512, height: 512, codec: "VP8" });
  assert.deepEqual(parseWebpDimensions(makeSyntheticVp8lWebp(512, 512)), { width: 512, height: 512, codec: "VP8L" });
  assert.deepEqual(parseWebpDimensions(makeSyntheticVp8xWebp(512, 512)), { width: 512, height: 512, codec: "VP8X" });
  assert.equal(parseWebpDimensions(new TextEncoder().encode("<svg></svg>")), null);

  assert.equal(isValidMp3Header(makeSyntheticMp3()), true);
  assert.equal(isValidMp3Header(new Uint8Array([0xff, 0xfb, 0x90, 0x00])), true);
  assert.equal(isValidMp3Header(new Uint8Array([0x00, 0x01, 0x02, 0x03])), false);

  const validFiles = buildSyntheticSamplePackFiles();
  const validRes = validateSampleMediaPackBuffer(zipSync(validFiles));
  assert.equal(validRes.ok, true, validRes.violations.join("; "));
  assert.equal(validRes.metrics.webpImagesValid, 100);

  // Inject legacy SVG + wrong dimension + oversized WebP + corrupt MP3
  const brokenFiles = buildSyntheticSamplePackFiles();
  brokenFiles["redbook/images/001.svg"] = new TextEncoder().encode("<svg/>");
  brokenFiles["redbook/images/002.webp"] = makeSyntheticVp8Webp(640, 480, 4096);
  brokenFiles["redbook/images/003.webp"] = makeSyntheticVp8Webp(512, 512, 160 * 1024);
  brokenFiles["redbook/audio/4-uk.mp3"] = new Uint8Array([0x11, 0x22, 0x33, 0x44]);

  const brokenRes = validateSampleMediaPackBuffer(zipSync(brokenFiles));
  assert.equal(brokenRes.ok, false);
  assert.ok(brokenRes.violations.some((v) => v.includes("legacy SVG")));
  assert.ok(brokenRes.violations.some((v) => v.includes("640x480")));
  assert.ok(brokenRes.violations.some((v) => v.includes("outside allowed range")));
  assert.ok(brokenRes.violations.some((v) => v.includes("invalid MP3 header")));
});

test("enforces blind-quiz concealWord invariant and Git rights/privacy boundaries", () => {
  const goodLearn = `
    {step.kind === "picture" && <Illustration src={x} word={w} concealWord />}
    function RecallPrompt() { return <Illustration src={x} word={w} concealWord />; }
    function SpellPrompt() { return <Illustration src={x} word={w} concealWord />; }
  `;
  const goodIllo = `export interface IllustrationProps { concealWord?: boolean; } const x = !concealWord && pos;`;
  assert.equal(validateBlindQuizSourceCode(goodLearn, goodIllo).ok, true);

  const leakyLearn = goodLearn.replace("RecallPrompt() { return <Illustration src={x} word={w} concealWord />; }", "RecallPrompt() { return <Illustration src={x} word={w} />; }");
  const leakRes = validateBlindQuizSourceCode(leakyLearn, goodIllo);
  assert.equal(leakRes.ok, false);
  assert.ok(leakRes.violations.some((v) => v.includes("RecallPrompt")));

  assert.equal(
    validateGitignoreRules(".local/\npublic/redbook/\nappdeploy.auth-login.json\n.env\n*.keystore\n*.jks\n*.p12\n*.pfx\n").ok,
    true,
  );
  assert.equal(validateGitignoreRules("node_modules/\ndist/\n").ok, false);

  assert.equal(
    validateTrackedFilesBoundary([
      "src/App.tsx",
      ".env.example",
      "public/atlas/audio/uk/secret.mp3",
      "public/resources/VisualVocab-1.0.0.apk",
    ]).ok,
    true,
  );
  const trackedFail = validateTrackedFilesBoundary([
    ".local/redbook-2027/app-catalog-6529.json",
    "public/redbook/catalog.json",
    "appdeploy.auth-login.json",
    ".env.local",
    "backup.apkg",
    "release.keystore",
  ]);
  assert.equal(trackedFail.ok, false);
  assert.equal(trackedFail.violations.length, 6);
});

test("degrades cleanly to public-only checks on a clean clone without .local/ or vocab-media.zip", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "visual-vocab-spec-gate-"));
  try {
    fs.mkdirSync(path.join(tmp, "public", "atlas", "img"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "public", "atlas", "thumb"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "data"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "src", "pages"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "src", "ui"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "docs"), { recursive: true });

    // Minimal valid public layout (using actual workspace open atlas index/data count would be huge,
    // so verify degraded mode specifically flags G5-G8 as SKIPPED_ABSENT while strictLocal fails them)
    fs.writeFileSync(
      path.join(tmp, ".gitignore"),
      ".local/\npublic/redbook/\nappdeploy.auth-login.json\n.env\n*.keystore\n*.jks\n*.p12\n*.pfx\n",
    );
    fs.writeFileSync(
      path.join(tmp, "src", "pages", "Learn.tsx"),
      `{step.kind === "picture" && <Illustration concealWord />} function RecallPrompt() { return <Illustration concealWord />; } function SpellPrompt() { return <Illustration concealWord />; }`,
    );
    fs.writeFileSync(
      path.join(tmp, "src", "ui", "Illustration.tsx"),
      `export interface IllustrationProps { concealWord?: boolean; } const ok = !concealWord;`,
    );
    fs.writeFileSync(
      path.join(tmp, "docs", "SEMANTIC_ENGINEERING_SPEC.md"),
      "## 1.\n## 2.\n## 3.\n## 4.\n## 5.\n## 6.\n",
    );

    const degraded = runSemanticEngineeringGate({ rootDir: tmp, strictLocal: false });
    assert.equal(degraded.mode, "public-only-degraded");
    const byId = new Map(degraded.checks.map((c) => [c.id, c]));
    assert.equal(byId.get("G2")?.status, "PASS");
    assert.equal(byId.get("G3")?.status, "PASS");
    assert.equal(byId.get("G4")?.status, "PASS");
    assert.equal(byId.get("G5")?.status, "SKIPPED_ABSENT");
    assert.equal(byId.get("G6")?.status, "SKIPPED_ABSENT");
    assert.equal(byId.get("G7")?.status, "SKIPPED_ABSENT");
    assert.equal(byId.get("G8")?.status, "SKIPPED_ABSENT");

    const strict = runSemanticEngineeringGate({ rootDir: tmp, strictLocal: true });
    assert.equal(strict.ok, false);
    const strictById = new Map(strict.checks.map((c) => [c.id, c]));
    assert.equal(strictById.get("G5")?.status, "FAIL");
    assert.equal(strictById.get("G7")?.status, "FAIL");
    assert.equal(strictById.get("G8")?.status, "FAIL");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("enforces Best-of-5 candidate selection provenance while preserving legacy Wave 2/3 records", () => {
  // 1. Backward compatibility: earlier Wave 2/3 bespoke record without selectionMode passes
  const legacyRecord = {
    id: "rb27-radiate-1",
    word: "radiate",
    matchTier: "generated_bespoke_gouache_qa_pass",
    source: "project-custom-gouache-bikaoci-top24",
    license: "project-original",
    localPath: ".local/image-audit/completion-queue-20261201/generated/rb27-radiate-1.webp",
  };
  assert.equal(validateBestOfNSelectionEntry(legacyRecord).ok, true);
  assert.equal(validateLedgerEntry(legacyRecord).ok, true);

  // 2. Valid Best-of-5 entry passes both standalone and ledger validation
  const validBestOf5 = {
    id: "rb27-though-143",
    word: "though",
    redbookPos: "conj.",
    matchTier: "generated_bespoke_gouache_qa_pass",
    source: "project-generated-dreamshaper-xl",
    license: "project-original",
    localPath: ".local/image-audit/semantic-promo-20261201/normalized/rb27-though-143.webp",
    selectionMode: "best-of-5",
    candidateCount: 5,
    selectedCandidate: 3,
    selectionRationale: "Candidate 3 clearly depicts contrasting weather detour with clean warm-gouache palette and zero text.",
    candidatePaths: [
      "candidates/batch-001/rb27-though-143/c1.webp",
      "candidates/batch-001/rb27-though-143/c2.webp",
      "candidates/batch-001/rb27-though-143/c3.webp",
      "candidates/batch-001/rb27-though-143/c4.webp",
      "candidates/batch-001/rb27-though-143/c5.webp",
    ],
  };
  assert.equal(validateBestOfNSelectionEntry(validBestOf5).ok, true);
  assert.equal(validateLedgerEntry(validBestOf5).ok, true);

  // 3. Rejects insufficient candidates (< 5)
  const tooFew = validateBestOfNSelectionEntry({ ...validBestOf5, candidateCount: 4, selectedCandidate: 2 });
  assert.equal(tooFew.ok, false);
  assert.ok(tooFew.violations.some((v) => v.includes("candidateCount >= 5")));

  // 4. Rejects out-of-range, non-integer, or REGEN selectedCandidate
  for (const badPick of [0, 6, 2.5, "REGEN", null, undefined]) {
    const res = validateBestOfNSelectionEntry({ ...validBestOf5, selectedCandidate: badPick });
    assert.equal(res.ok, false, `expected rejection for selectedCandidate=${JSON.stringify(badPick)}`);
    assert.ok(res.violations.some((v) => v.includes("selectedCandidate")));
  }

  // 5. Rejects empty, too-short, or corrupted selectionRationale
  assert.equal(validateBestOfNSelectionEntry({ ...validBestOf5, selectionRationale: "   " }).ok, false);
  assert.equal(validateBestOfNSelectionEntry({ ...validBestOf5, selectionRationale: "ok" }).ok, false);
  assert.equal(validateBestOfNSelectionEntry({ ...validBestOf5, selectionRationale: "bad \uFFFD char" }).ok, false);

  // 6. Rejects duplicate or truncated candidatePaths
  const dupPaths = validateBestOfNSelectionEntry({
    ...validBestOf5,
    candidatePaths: ["c1.webp", "c2.webp", "c3.webp", "c4.webp", "c4.webp"],
  });
  assert.equal(dupPaths.ok, false);
  assert.ok(dupPaths.violations.some((v) => v.includes("duplicate")));

  // 7. Rejects invalid Best-of-5 metadata when validated through validateLedgerEntry
  const badLedger = validateLedgerEntry({ ...validBestOf5, selectedCandidate: "REGEN" });
  assert.equal(badLedger.ok, false);
  assert.ok(badLedger.violations.some((v) => v.includes("REGEN")));

  // 8. Enforces Best-of-N strictly when requireBestOfN=true
  assert.equal(validateBestOfNSelectionEntry(legacyRecord, { minCandidates: 5, requireBestOfN: true }).ok, false);
});

test("enforces v2.2 multi-style taxonomy, 3-judge jury-5-to-critique-gen provenance, and open-search attribution", () => {
  // 1. Multi-style normalization accepts all 6 canonical slugs + compact badge aliases
  assert.equal(normalizeStyleTag("searched-photo"), "searched-photo");
  assert.equal(normalizeStyleTag("SEARCH PHOTO"), "searched-photo");
  assert.equal(normalizeStyleTag("SEARCH ART"), "searched-art");
  assert.equal(normalizeStyleTag("GEN PHOTO"), "generated-photo");
  assert.equal(normalizeStyleTag("GEN ANIME"), "generated-anime");
  assert.equal(normalizeStyleTag("GEN CINEMATIC"), "generated-cinematic");
  assert.equal(normalizeStyleTag("WARM GOUACHE"), "warm-gouache");
  assert.equal(normalizeStyleTag("stick-figure"), null);
  assert.equal(normalizeStyleTag("twemoji-icon"), null);

  // 2. Backward compatibility: non-jury records pass untouched unless requireJuryCritiqueGen=true
  const legacyRecord = {
    id: "rb27-radiate-1",
    word: "radiate",
    matchTier: "custom_gouache_visual_qa_pass",
    source: "project-custom-gouache-bikaoci-top24",
    license: "project-original",
    localPath: ".local/image-audit/completion-queue-20261201/generated/rb27-radiate-1.webp",
  };
  assert.equal(validateJuryCritiqueGenEntry(legacyRecord).ok, true);
  assert.equal(validateJuryCritiqueGenEntry(legacyRecord, { requireJuryCritiqueGen: true }).ok, false);

  // 3. Valid jury-5-to-critique-gen entry passes both standalone and ledger validation
  const validJuryGen = {
    id: "rb27-generalize-275",
    word: "generalize",
    redbookPos: "v.",
    matchTier: "tier0_jury_critique_gen_qa_pass",
    source: "project-showcase24-jury-gen",
    license: "project-original",
    localPath: ".local/image-audit/completion-queue-20261201/generated/rb27-generalize-275.webp",
    selectionMode: "jury-5-to-critique-gen",
    searchedCandidateCount: 5,
    styleTag: "GEN CINEMATIC",
    juryVotes: {
      semantic: "GENERATE(1)",
      impact: "GENERATE(1)",
      craft: "GENERATE(2)",
    },
    selectionRationale: "All 5 search candidates drifted off-sense; unanimous 3/3 jury directed a prism unification concept.",
  };
  assert.equal(validateJuryCritiqueGenEntry(validJuryGen).ok, true);
  assert.equal(validateLedgerEntry(validJuryGen).ok, true);

  // Also passes when one judge voted numeric while semantic/impact voted GENERATE
  assert.equal(
    validateJuryCritiqueGenEntry({
      ...validJuryGen,
      styleTag: "generated-anime",
      juryVotes: { semantic: "GENERATE(4)", impact: "GENERATE(5)", craft: "1(8)" },
    }).ok,
    true,
  );

  // 4. Rejects searchedCandidateCount < 5
  const tooFewSearched = validateJuryCritiqueGenEntry({ ...validJuryGen, searchedCandidateCount: 3 });
  assert.equal(tooFewSearched.ok, false);
  assert.ok(tooFewSearched.violations.some((v) => v.includes("searchedCandidateCount >= 5")));

  // 5. Rejects invalid or non-generated styleTag on jury-5-to-critique-gen
  assert.equal(validateJuryCritiqueGenEntry({ ...validJuryGen, styleTag: "stick-figure" }).ok, false);
  assert.equal(validateJuryCritiqueGenEntry({ ...validJuryGen, styleTag: "SEARCH PHOTO" }).ok, false);

  // 6. Rejects missing judge key, malformed ballot, or zero GENERATE votes
  assert.equal(
    validateJuryCritiqueGenEntry({ ...validJuryGen, juryVotes: { semantic: "GENERATE(1)", impact: "GENERATE(2)" } }).ok,
    false,
  );
  assert.equal(
    validateJuryCritiqueGenEntry({
      ...validJuryGen,
      juryVotes: { semantic: "1(9)", impact: "1(8)", craft: "1(9)" },
    }).ok,
    false,
  );

  // 7. Rejects empty or corrupted selectionRationale
  assert.equal(validateJuryCritiqueGenEntry({ ...validJuryGen, selectionRationale: "  " }).ok, false);
  assert.equal(validateJuryCritiqueGenEntry({ ...validJuryGen, selectionRationale: "bad \uFFFD text" }).ok, false);

  // 8. Validates open-search (Openverse / Wikimedia) provenance and rejects NC/unattributed assets
  const validOpenSearch = {
    id: "rb27-opponent-408",
    word: "opponent",
    redbookPos: "n.",
    matchTier: "tier0_bestof5_visual_qa_pass",
    source: "openverse:flickr",
    license: "CC BY",
    creator: "Samuel John Roberts",
    sourceUrl: "https://www.flickr.com/photos/49122345@N04/11287455855",
    selectionMode: "best-of-5",
    candidateCount: 5,
    selectedCandidate: 1,
    styleTag: "SEARCH PHOTO",
    selectionRationale: "Two fighters locked in dramatic head-to-head clinch under spotlighting.",
    localPath: ".local/image-audit/completion-queue-20261201/generated/rb27-opponent-408.webp",
  };
  assert.equal(validateLedgerEntry(validOpenSearch).ok, true);

  const ncRejected = validateLedgerEntry({ ...validOpenSearch, license: "CC BY-NC" });
  assert.equal(ncRejected.ok, false);
  assert.ok(ncRejected.violations.some((v) => v.includes("approved open license")));

  const missingCreator = validateLedgerEntry({ ...validOpenSearch, creator: "" });
  assert.equal(missingCreator.ok, false);
  assert.ok(missingCreator.violations.some((v) => v.includes("creator")));

  const missingSourceUrl = validateLedgerEntry({ ...validOpenSearch, sourceUrl: "not-a-url" });
  assert.equal(missingSourceUrl.ok, false);
  assert.ok(missingSourceUrl.violations.some((v) => v.includes("sourceUrl")));
});
