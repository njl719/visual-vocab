import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import {
  CURATED_KAOYAN_WORDS,
  extractNotePolysemy,
  getKaoyanIntel,
  isPolysemyWord,
  KAOYAN_EXAM_INTEL,
} from "./kaoyanExam";
import { splitHighlight } from "./text";

test("every curated Kaoyan exam sentence cleanly highlights its target headword", () => {
  assert.ok(CURATED_KAOYAN_WORDS.length >= 80, `expected >= 80 curated entries, got ${CURATED_KAOYAN_WORDS.length}`);
  const missingHighlight: string[] = [];
  for (const [word, intel] of Object.entries(KAOYAN_EXAM_INTEL)) {
    assert.ok(intel.sentences.length >= 1, `${word} must include at least one exam sentence`);
    for (const s of intel.sentences) {
      assert.ok(s.source.trim().length > 0, `${word}: empty source`);
      assert.ok(s.en.trim().length > 10, `${word}: short en sentence`);
      assert.ok(s.zh.trim().length > 4, `${word}: short zh translation`);
      if (!splitHighlight(s.en, word)) {
        missingHighlight.push(`${word}: "${s.en}"`);
      }
    }
    if (intel.polysemy) {
      assert.ok(intel.polysemy.common.trim().length > 0, `${word}: empty polysemy.common`);
      assert.ok(intel.polysemy.exam.trim().length > 0, `${word}: empty polysemy.exam`);
    }
  }
  assert.deepEqual(missingHighlight, [], `Highlight mismatch:\n${missingHighlight.join("\n")}`);
});

test("getKaoyanIntel and isPolysemyWord combine curated table with catalog note detection", () => {
  const addr = getKaoyanIntel("Address");
  assert.ok(addr);
  assert.ok(addr.polysemy?.exam.includes("处理"));
  assert.equal(addr.sentences.length, 1);
  assert.equal(isPolysemyWord("ADDRESS"), true);

  // Automatic fallback from entry.note for words outside curated table
  const autoEntry = {
    note: "熟词僻义预警：作动词可表“（使）停靠或寄存”。",
    senses: [
      { pos: "n.", zh: "小屋", en: "" },
      { pos: "v.", zh: "寄宿；正式提出", en: "" },
    ],
  };
  const autoIntel = getKaoyanIntel("lodge", autoEntry);
  assert.ok(autoIntel);
  assert.equal(autoIntel.polysemyFromNote, true);
  assert.ok(autoIntel.tags.includes("熟词僻义"));
  assert.equal(isPolysemyWord("lodge", autoEntry), true);

  // Non-polysemy note stays null
  assert.equal(extractNotePolysemy("高频搭配：make progress"), null);
  assert.equal(getKaoyanIntel("zzznonexistent", { note: "普通用法提示", senses: [] }), null);
  assert.equal(isPolysemyWord("zzznonexistent", { note: "普通用法提示", senses: [] }), false);
});

test("curated Kaoyan exam words exist in local Redbook 6,529 catalog when present", () => {
  const fullPath = path.join(process.cwd(), ".local", "redbook-2027", "app-catalog-6529.json");
  if (!fs.existsSync(fullPath)) return;
  const catalog = JSON.parse(fs.readFileSync(fullPath, "utf8")) as { words: { word: string }[] };
  const byWord = new Set(catalog.words.map((w) => w.word.toLowerCase()));
  const missing = CURATED_KAOYAN_WORDS.filter((w) => !byWord.has(w));
  assert.deepEqual(missing, [], `Curated words missing from Redbook catalog: ${missing.join(", ")}`);
});
