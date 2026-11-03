import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import Ajv2020 from "ajv/dist/2020.js";

const root = new URL("../", import.meta.url);
const schema = JSON.parse(await readFile(new URL("data/redbook-2027/schema.json", root), "utf8"));
const sample = JSON.parse(await readFile(new URL(".local/redbook-2027/words.sample-100.json", root), "utf8"));
const ajv = new Ajv2020({ allErrors: true });
ajv.addFormat("uri", {
  type: "string",
  validate(value) {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  },
});

const validate = ajv.compile(schema);
const validEntry = {
  id: "rb27-abandon-1",
  headword: "abandon",
  lemma: "abandon",
  pos: "v.",
  section: "必考词",
  unit: "Unit 01",
  book_order: 1,
  book_page: null,
  core_meaning_zh: "放弃；抛弃",
  source: {
    source_id: "RB27-GITHUB-20261024",
    source_type: "other",
    title: "2027 Redbook GitHub APKG",
    locator: "Anki note 1962027000001; Meta: 必考词 Unit 01 ➫ 1",
    url: "https://github.com/CHNragdoll/anki-pipeline/releases/tag/redbook-2027.10.06",
    sha256: "fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58",
  },
  verification_status: "verified",
  sample_group: "action_verb",
};

assert.equal(validate(validEntry), true, JSON.stringify(validate.errors));
const noPage = { ...validEntry };
delete noPage.book_page;
assert.equal(validate(noPage), true, "schema must allow unknown printed-page metadata");
const missingField = { ...validEntry };
delete missingField.book_order;
assert.equal(validate(missingField), false, "schema must reject a missing book_order");
const unknownField = { ...validEntry, unreviewed_payload: true };
assert.equal(validate(unknownField), false, "schema must reject unknown fields");

const invalidSample = sample
  .map((entry) => ({ entry, valid: validate(entry), errors: validate.errors }))
  .filter((item) => !item.valid);
assert.equal(invalidSample.length, 0, JSON.stringify(invalidSample.slice(0, 3)));
assert.equal(sample.length, 100, "sample must contain exactly 100 entries");

console.log("PASS: JSON Schema validates all 100 sample entries, allows null/missing printed page, and rejects missing required/unknown fields.");
