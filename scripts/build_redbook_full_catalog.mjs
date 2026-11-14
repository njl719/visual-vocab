import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const ROOT = process.cwd();
const LOCAL = path.join(ROOT, '.local');
const OUTPUT = path.join(LOCAL, 'redbook-2027', 'app-catalog-6529.json');
const BACKEND_DIR = path.join(LOCAL, 'appdeploy-payload', 'backend');
const REPORT_OUTPUT = path.join(LOCAL, 'redbook-2027', 'app-catalog-build-report.json');

const WORD_ATLAS_COMMIT = 'c70d57d2b697f4de6ad512c62ba9495c4e5dc61c';
const WORD_ATLAS_BASE = `https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@${WORD_ATLAS_COMMIT}/public/atlas`;
const DATASET_ID = 'redbook-2027-sample-100';
const TOPICS = [
  ['required', '必考词'],
  ['basic', '基础词'],
  ['extra', '超纲词'],
];
const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relativePath), 'utf8'));
}

function normalize(word) {
  return String(word ?? '')
    .toLowerCase()
    .trim()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ');
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const master = readJson('.local/redbook-2027/words.master.json');
const expansion = readJson('.local/visual-expansion/index.json').words;
const sampleCatalog = readJson('public/redbook/catalog.json');
const openEntries = readJson('data/word-atlas.json');
const openIndex = readJson('public/atlas/index.json');
const coverage = readJson('.local/image-audit/github-source/20261110/github-image-coverage-6529-v10.json');

assert(master.length === 6529, `Expected 6,529 ordered Redbook words, got ${master.length}`);
assert(expansion.length === 6529, `Expected 6,529 expansion records, got ${expansion.length}`);
assert(openEntries.length === 7298, `Expected 7,298 open Atlas entries, got ${openEntries.length}`);
assert(openIndex.count === 7298, 'Open Atlas index count does not match the dataset');
assert(sampleCatalog.words.length === 100, 'The existing public sample must remain exactly 100 words');
const masterIds = new Set(master.map((word) => word.id));
assert(sampleCatalog.words.every((word) => masterIds.has(word.id)), 'Every existing sample word must map into the full Redbook catalogue');

const expansionById = new Map(expansion.map((word) => [word.id, word]));
const sampleById = new Map(sampleCatalog.words.map((word) => [word.id, word]));
const openByWord = new Map(openEntries.map((word) => [normalize(word.w), word]));
const openIndexByWord = new Map(openIndex.words.map((row) => [normalize(row[1]), row]));
const coverageById = new Map(coverage.items.map((item) => [item.id, item]));

const seenIds = new Set();
const seenWords = new Set();

const words = master.map((source, index) => {
  const expanded = expansionById.get(source.id);
  const sample = sampleById.get(source.id);
  const open = openByWord.get(normalize(source.headword));
  const openRow = openIndexByWord.get(normalize(source.headword));
  const imageAudit = coverageById.get(source.id);

  assert(source.book_order === index + 1, `Redbook order gap at ${source.id}`);
  assert(expanded, `Missing visual-expansion record for ${source.id}`);
  assert(!seenIds.has(source.id), `Duplicate Redbook ID: ${source.id}`);
  assert(!seenWords.has(normalize(source.headword)), `Duplicate Redbook headword: ${source.headword}`);
  seenIds.add(source.id);
  seenWords.add(normalize(source.headword));

  const senses = sample
    ? [sample.meaning].filter(Boolean)
    : (expanded.senses_zh ?? []).filter((sense) => typeof sense === 'string' && sense.trim());
  assert(senses.length > 0, `Missing Chinese meaning for ${source.headword}`);

  const semanticStatus = imageAudit?.semantic_review_status ?? 'unmatched';
  const visualStatus = sample
    ? 'sample'
    : semanticStatus === 'pass' || semanticStatus === 'pass_with_note'
      ? 'approved'
      : semanticStatus;
  const imageName = imageAudit?.image_path?.split('/').pop() ?? '';
  const imageSlug = imageName.endsWith('.webp') ? imageName.slice(0, -5) : '';
  const imageUrl = visualStatus === 'approved' && imageSlug
    ? `${WORD_ATLAS_BASE}/img/${imageSlug}.webp`
    : null;

  const sampleSeq = sample?.seq ?? null;
  const openId = openRow?.[0] ?? open?.id ?? '';
  const openMedia = openRow?.[6] ?? 0;
  const audioUk = sampleSeq
    ? null
    : openId && (openMedia & 2)
      ? `${WORD_ATLAS_BASE}/audio/uk/${openId}.mp3`
      : null;
  const audioUs = sampleSeq
    ? null
    : openId && (openMedia & 4)
      ? `${WORD_ATLAS_BASE}/audio/us/${openId}.mp3`
      : null;
  const audioEx = openId && (openMedia & 8)
    ? `${WORD_ATLAS_BASE}/audio/ex/${openId}.mp3`
    : null;
  const audioEx2 = openId && (openMedia & 16)
    ? `${WORD_ATLAS_BASE}/audio/ex2/${openId}.mp3`
    : null;

  const examples = sample
    ? sample.sentence
      ? [{ en: sample.sentence, zh: sample.translation }]
      : []
    : (open?.ex ?? []);
  const topicIndex = TOPICS.findIndex((topic) => topic[1] === source.section);
  assert(topicIndex >= 0, 'Unknown Redbook section for ' + source.headword + ': ' + source.section);
  assert(source.pos && source.unit && source.ipa_uk && source.ipa_us, 'Missing POS, unit or IPA for ' + source.headword);
  if (visualStatus === 'approved') {
    assert(imageAudit?.image_path?.startsWith('public/atlas/img/') && imageAudit.image_path.endsWith('.webp'), 'Approved image path is invalid for ' + source.headword);
  }
  const cefr = sample
    ? (sampleCatalog.cefr[sample.cefr] ?? 'B1')
    : (open?.cefr ?? 'B1');
  const meaningStatus = sample ? 'project-authored' : expanded.meaning_status;

  return {
    id: source.id,
    word: source.headword,
    pos: source.pos,
    senses,
    ipaUk: source.ipa_uk ?? '',
    ipaUs: source.ipa_us ?? '',
    section: source.section,
    unit: source.unit,
    bookOrder: source.book_order,
    topicIndex,
    cefr,
    // Only the curated 100-word sample has user-facing memory cues.
    // Full-corpus generated cues are not independently reviewed; do not surface them as facts.
    memoryCue: sample?.hint ?? '',
    meaningStatus,
    visualStatus,
    sampleSeq,
    imageUrl,
    audioUk,
    audioUs,
    audioEx,
    audioEx2,
    examples,
    col: open?.col ?? [],
    fam: open?.fam ?? [],
    syn: open?.syn ?? [],
    ant: open?.ant ?? [],
    note: open?.note ?? '',
  };
});

const sampleIds = new Set(sampleCatalog.words.map((word) => word.id));
const approvedImages = words.filter((word) => word.visualStatus === 'approved').length;
const sampleImages = words.filter((word) => word.visualStatus === 'sample').length;
const meaningCounts = Object.fromEntries(
  [...new Set(words.map((word) => word.meaningStatus))].map((status) => [
    status,
    words.filter((word) => word.meaningStatus === status).length,
  ]),
);
const stats = {
  sampleWords: sampleIds.size,
  sampleImages,
  githubImagesApproved: approvedImages,
  githubImagesPending: words.filter((word) => word.visualStatus === 'pending').length,
  githubImagesHold: words.filter((word) => word.visualStatus === 'hold').length,
  githubImagesUnmatched: words.filter((word) => word.visualStatus === 'unmatched').length,
  wordsWithUkAudio: words.filter((word) => word.sampleSeq || word.audioUk).length,
  wordsWithUsAudio: words.filter((word) => word.sampleSeq || word.audioUs).length,
  meaningStatus: meaningCounts,
  missingUkIpa: words.filter((word) => !word.ipaUk).length,
  missingUsIpa: words.filter((word) => !word.ipaUs).length,
  openAtlasExamples: words.reduce((count, word) => count + word.examples.length, 0),
};

assert(words.length === 6529, 'Full catalogue count is not 6,529');
assert(stats.sampleWords === 100, 'The existing sample mapping is incomplete');
assert(words.every((word) => word.bookOrder >= 1 && word.bookOrder <= 6529), 'Invalid book order');
assert(words.every((word) => word.senses.length > 0), 'At least one word has no meaning');
assert(approvedImages === 636, `Expected 636 semantically approved GitHub images, got ${approvedImages}`);

const catalog = {
  schemaVersion: 2,
  catalogVersion: 1,
  id: DATASET_ID,
  name: '2027 考研红宝书 · 完整词库',
  count: words.length,
  examples: words.reduce((count, word) => count + word.examples.length, 0),
  illustrated: words.filter((word) => word.sampleSeq || word.imageUrl).length,
  topics: TOPICS,
  cefr: CEFR,
  stats,
  sourceAttribution: {
    repository: 'designfuchen/word-atlas',
    license: 'CC BY 4.0',
    commit: WORD_ATLAS_COMMIT,
    url: 'https://github.com/designfuchen/word-atlas',
  },
  words,
};

fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.mkdirSync(BACKEND_DIR, { recursive: true });
fs.writeFileSync(OUTPUT, JSON.stringify(catalog, null, 2) + '\n', 'utf8');

const compressed = gzipSync(Buffer.from(JSON.stringify(catalog), 'utf8'), { level: 9 });
const base64 = compressed.toString('base64');
for (const file of fs.readdirSync(BACKEND_DIR)) {
  if (/^redbook-catalog-\d+\.ts$/.test(file) || file === 'redbook-catalog-payload.ts') {
    fs.unlinkSync(path.join(BACKEND_DIR, file));
  }
}
const partSize = 600_000;
const partNames = [];
for (let offset = 0, index = 0; offset < base64.length; offset += partSize, index += 1) {
  const name = `redbook-catalog-${index}.ts`;
  const symbol = `REDBOOK_CATALOG_PART_${index}`;
  const content = base64.slice(offset, offset + partSize);
  fs.writeFileSync(path.join(BACKEND_DIR, name), `export const ${symbol} =\n  '${content}';\n`, 'utf8');
  partNames.push({ name, symbol, bytes: fs.statSync(path.join(BACKEND_DIR, name)).size });
}
const imports = partNames.map((part) => `import { ${part.symbol} } from './${part.name.replace(/\.ts$/, '')}';`).join('\n');
const joined = partNames.map((part) => part.symbol).join(',\n  ');
fs.writeFileSync(
  path.join(BACKEND_DIR, 'redbook-catalog-payload.ts'),
  `${imports}\n\nexport const REDBOOK_CATALOG_GZIP_BASE64 = [\n  ${joined},\n].join('');\n`,
  'utf8',
);

const report = {
  generatedAt: new Date().toISOString(),
  datasetId: DATASET_ID,
  count: catalog.count,
  examples: catalog.examples,
  illustrated: catalog.illustrated,
  stats,
  localCatalogBytes: fs.statSync(OUTPUT).size,
  backendPartCount: partNames.length,
  backendParts: partNames,
  backendPayloadModuleBytes: fs.statSync(path.join(BACKEND_DIR, 'redbook-catalog-payload.ts')).size,
  compressedBytes: compressed.length,
  catalogSha256: createHash('sha256').update(fs.readFileSync(OUTPUT)).digest('hex'),
  compressedSha256: createHash('sha256').update(compressed).digest('hex'),
  backendDirectory: BACKEND_DIR,
  localCatalogPath: OUTPUT,
};
fs.writeFileSync(REPORT_OUTPUT, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(report, null, 2));
