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
const promoLedgerPath = path.join(ROOT, '.local/image-audit/semantic-promo-20261201/approved-matches.json');
const promoLedger = fs.existsSync(promoLedgerPath) ? JSON.parse(fs.readFileSync(promoLedgerPath, 'utf8')) : null;
const normalizedDir = path.join(ROOT, '.local/image-audit/semantic-promo-20261201/normalized');
const audioMapPath = path.join(ROOT, '.local/redbook-2027/audio-map.json');
const localAudioMap = fs.existsSync(audioMapPath) ? JSON.parse(fs.readFileSync(audioMapPath, 'utf8')) : {};
const sensePosMapPath = path.join(ROOT, '.local/redbook-2027/sense-pos-map.json');
const sensePosMap = fs.existsSync(sensePosMapPath)
  ? (JSON.parse(fs.readFileSync(sensePosMapPath, 'utf8')).items ?? {})
  : {};
const localExamplesPath = path.join(ROOT, '.local/redbook-2027/kaoyan-examples-1651.json');
const localExamplesMap = fs.existsSync(localExamplesPath)
  ? (JSON.parse(fs.readFileSync(localExamplesPath, 'utf8')).items ?? {})
  : {};
const fullEnrichmentPath = path.join(ROOT, '.local/redbook-2027/full-enrichment-6529.json');
const requiredEnrichmentPath = fs.existsSync(fullEnrichmentPath)
  ? fullEnrichmentPath
  : path.join(ROOT, '.local/redbook-2027/required-enrichment-1853.json');
const requiredEnrichmentMap = fs.existsSync(requiredEnrichmentPath)
  ? (JSON.parse(fs.readFileSync(requiredEnrichmentPath, 'utf8')).items ?? {})
  : {};

const GLUED_SENSE_PREFIX_RE =
  /^义：.+?\s+((?:(?:phr\.\s*v|interj|modal|prep|conj|pron|abbr|pref|suff|adj|adv|det|art|num|int|aux|vt|vi|pl|n|v|a|ad)\.)(?:\s*,\s*(?:phr\.\s*v|interj|modal|prep|conj|pron|abbr|pref|suff|adj|adv|det|art|num|int|aux|vt|vi|pl|n|v|a|ad)\.)*)\s+(.+)$/i;

function sanitizeRedbookSenses(rawSenses, defaultPos, overrideSensePos) {
  const cleanedSenses = [];
  const resolvedPos = [];
  let hasDistinctPos = Boolean(overrideSensePos);
  for (let i = 0; i < rawSenses.length; i += 1) {
    const raw = String(rawSenses[i] ?? '').trim();
    const glued = raw.match(GLUED_SENSE_PREFIX_RE);
    const extractedPos = glued ? glued[1].replace(/\s+/g, ' ').replace(/,\s*$/, '').trim() : '';
    const text = glued ? glued[2].trim() : raw;
    const posTag = overrideSensePos?.[i] || extractedPos || defaultPos;
    if (extractedPos && posTag !== defaultPos) hasDistinctPos = true;
    cleanedSenses.push(text);
    resolvedPos.push(posTag);
  }
  return {
    senses: cleanedSenses,
    sensePos: hasDistinctPos ? resolvedPos : null,
  };
}

function decodeHtmlEntities(value) {
  return String(value ?? '')
    .replace(/&#x27;|&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

// Authentic Oxford/Redbook POS tags for the 9 legacy entries whose source field was "待核".
const CURATED_POS_OVERRIDES = new Map([
  ['rb27-aboard-2774', 'adv., prep.'],
  ['rb27-hi-4692', 'interj.'],
  ['rb27-liter-4754', 'n.'],
  ['rb27-every-5111', 'det.'],
  ['rb27-everywhere-5116', 'adv.'],
  ['rb27-goodbye-5147', 'interj., n.'],
  ['rb27-ninety-5271', 'num.'],
  ['rb27-twenty-5464', 'num.'],
  ['rb27-hooray-5859', 'interj.'],
]);

// Audited pronunciation-equivalent UK/US & hyphenation variants in public/atlas/audio/ (CC BY 4.0).
const SPELLING_VARIANTS = new Map([
  ['skeptical', 'sceptical'],
  ['characterise', 'characterize'],
  ['speciality', 'specialty'],
  ['fulfill', 'fulfil'],
  ['fiber', 'fibre'],
  ['center', 'centre'],
  ['harbor', 'harbour'],
  ['odor', 'odour'],
  ['labour', 'labor'],
  ['meter', 'metre'],
  ['enroll', 'enrol'],
  ['cozy', 'cosy'],
  ['distill', 'distil'],
  ['mould', 'mold'],
  ['millimeter', 'millimetre'],
  ['neighbor', 'neighbour'],
  ['sulfur', 'sulphur'],
  ['tumor', 'tumour'],
  ['color', 'colour'],
  ['e mail', 'email'],
  ['dishonor', 'dishonour'],
]);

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
const promoById = new Map((promoLedger?.approved ?? []).map((item) => [item.id, item]));
const atlasImgSlugs = new Set(
  fs.readdirSync(path.join(ROOT, 'public/atlas/img')).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)),
);

function normSentence(s) {
  return String(s ?? '')
    .toLowerCase()
    .trim()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ');
}

// Exact normalized-text lookup for Open Atlas ex2 audio so cross-word identical sentences (e.g. essential -> water) bind with 100% text fidelity.
const openEx2AudioByText = new Map();
for (const oe of openEntries) {
  const row = openIndexByWord.get(normalize(oe.w));
  const id = row?.[0] ?? oe.id;
  const media = row?.[6] ?? 0;
  if (id && (media & 16) && oe.ex?.[1]?.en) {
    const k = normSentence(oe.ex[1].en);
    if (k && !openEx2AudioByText.has(k)) openEx2AudioByText.set(k, id);
  }
}

function sanitizeIpaPair(id, rawUk, rawUs) {
  if (id === 'rb27-a-an-5059') {
    return { ipaUk: '/ə; eɪ/ · /æn/', ipaUs: '/ə; eɪ/ · /æn; ən/' };
  }
  if (id === 'rb27-okay-ok-5290') {
    return { ipaUk: '/ˌəʊˈkeɪ/', ipaUs: '/ˈoʊˈkeɪ; oʊˈkeɪ/' };
  }
  const clean = (s) =>
    String(s ?? '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  return { ipaUk: clean(rawUk), ipaUs: clean(rawUs) };
}

const seenIds = new Set();
const seenWords = new Set();

const words = master.map((source, index) => {
  const expanded = expansionById.get(source.id);
  const sample = sampleById.get(source.id);
  const headword = decodeHtmlEntities(source.headword).trim();
  const pos = CURATED_POS_OVERRIDES.get(source.id) ?? source.pos;
  const normHeadword = normalize(headword);
  const exactOpen = openByWord.get(normHeadword);
  const exactOpenRow = openIndexByWord.get(normHeadword);
  const variantKey = !exactOpenRow ? SPELLING_VARIANTS.get(normHeadword) : undefined;
  const open = exactOpen ?? (variantKey ? openByWord.get(variantKey) : undefined);
  const openRow = exactOpenRow ?? (variantKey ? openIndexByWord.get(variantKey) : undefined);
  const openAudioRow = openRow;
  const imageAudit = coverageById.get(source.id);
  const promo = promoById.get(source.id);

  assert(source.book_order === index + 1, `Redbook order gap at ${source.id}`);
  assert(expanded, `Missing visual-expansion record for ${source.id}`);
  assert(!seenIds.has(source.id), `Duplicate Redbook ID: ${source.id}`);
  assert(!seenWords.has(normHeadword), `Duplicate Redbook headword: ${source.headword}`);
  seenIds.add(source.id);
  seenWords.add(normHeadword);

  const expandedSenses = (expanded.senses_zh ?? []).filter((sense) => typeof sense === 'string' && sense.trim());
  const rawSenses = expandedSenses.length > 0 ? expandedSenses : [sample?.meaning].filter(Boolean);
  const senseOverride = sensePosMap[source.id] ?? null;
  const hasAlignedOverride =
    Boolean(senseOverride) &&
    Array.isArray(senseOverride.senses) &&
    Array.isArray(senseOverride.sensePos) &&
    senseOverride.senses.length === rawSenses.length &&
    senseOverride.sensePos.length === rawSenses.length;
  const { senses, sensePos } = sanitizeRedbookSenses(
    hasAlignedOverride ? senseOverride.senses : rawSenses,
    pos,
    hasAlignedOverride ? senseOverride.sensePos : null,
  );
  assert(senses.length > 0, `Missing Chinese meaning for ${source.headword}`);
  assert(senses.every((s) => !s.includes('义：') && !s.includes('➫')), `Unparsed sense leak for ${source.id}: ${senses.join(' | ')}`);

  const semanticStatus = imageAudit?.semantic_review_status ?? 'unmatched';
  const promoAtlasSlug = promo?.source === 'designfuchen/word-atlas' && promo.atlasSlug ? promo.atlasSlug : '';
  const promoLocalNormalized =
    promo && promo.source !== 'designfuchen/word-atlas' && fs.existsSync(path.join(normalizedDir, `${source.id}.webp`))
      ? `/local/visual-approved/${source.id}.webp`
      : null;

  let visualStatus;
  let imageUrl = null;
  let localImageUrl = null;
  if (sample) {
    visualStatus = 'sample';
  } else if (promoLocalNormalized) {
    // Verified local-only completion, correspondence-fix, or quality-upgrade illustration (DEV middleware);
    // supersedes older or sense-mismatched Word Atlas entries cleanly while keeping prod safe (imageUrl=null).
    visualStatus =
      semanticStatus === 'hold'
        ? 'hold'
        : semanticStatus === 'pass' || semanticStatus === 'pass_with_note'
          ? 'pending'
          : semanticStatus;
    localImageUrl = promoLocalNormalized;
  } else if (promoAtlasSlug) {
    assert(semanticStatus !== 'hold', `Refusing to promote held Word Atlas image for ${source.headword}`);
    assert(atlasImgSlugs.has(promoAtlasSlug), `Promoted Word Atlas slug missing locally: ${promoAtlasSlug}`);
    visualStatus = 'approved';
    imageUrl = `${WORD_ATLAS_BASE}/img/${promoAtlasSlug}.webp`;
  } else if (semanticStatus === 'pass' || semanticStatus === 'pass_with_note') {
    const imageName = imageAudit?.image_path?.split('/').pop() ?? '';
    const imageSlug = imageName.endsWith('.webp') ? imageName.slice(0, -5) : '';
    visualStatus = 'approved';
    imageUrl = imageSlug ? `${WORD_ATLAS_BASE}/img/${imageSlug}.webp` : null;
  } else {
    visualStatus = semanticStatus;
  }

  const sampleSeq = sample?.seq ?? null;
  const openId = openRow?.[0] ?? open?.id ?? '';
  const openMedia = openRow?.[6] ?? 0;
  const audioOpenId = openAudioRow?.[0] ?? openId;
  const audioOpenMedia = openAudioRow?.[6] ?? openMedia;
  const audioUk = sampleSeq
    ? null
    : audioOpenId && (audioOpenMedia & 2)
      ? `${WORD_ATLAS_BASE}/audio/uk/${audioOpenId}.mp3`
      : null;
  const audioUs = sampleSeq
    ? null
    : audioOpenId && (audioOpenMedia & 4)
      ? `${WORD_ATLAS_BASE}/audio/us/${audioOpenId}.mp3`
      : null;
  // Sample words display Redbook-authored sentences, never Word Atlas sentences, so do not attach Open Atlas audioEx.
  const openExamples = open?.ex ?? [];
  const curatedExamples = Array.isArray(localExamplesMap[source.id]) ? localExamplesMap[source.id] : [];
  const enrichment = requiredEnrichmentMap[source.id] ?? null;
  const sampleDualExamples =
    sample && Array.isArray(enrichment?.sampleExamples) && enrichment.sampleExamples.length >= 2
      ? enrichment.sampleExamples
      : null;
  const usingOpenExamples = !sample && openExamples.length > 0;
  const examples = sample
    ? sampleDualExamples ?? (sample.sentence ? [{ en: sample.sentence, zh: sample.translation }] : [])
    : usingOpenExamples
      ? openExamples
      : curatedExamples;
  const audioEx =
    !usingOpenExamples
      ? null
      : openId && (openMedia & 8) && examples[0]?.en
        ? `${WORD_ATLAS_BASE}/audio/ex/${openId}.mp3`
        : null;
  const directEx2Id = usingOpenExamples && openId && (openMedia & 16) && examples[1]?.en ? openId : null;
  const matchedEx2Id =
    directEx2Id ?? (usingOpenExamples && examples[1]?.en ? (openEx2AudioByText.get(normSentence(examples[1].en)) ?? null) : null);
  const audioEx2 = matchedEx2Id ? `${WORD_ATLAS_BASE}/audio/ex2/${matchedEx2Id}.mp3` : null;
  const localAudioEntry = localAudioMap[source.id];
  const localAudioUk = !sampleSeq && !audioUk && localAudioEntry?.uk ? `/local/audio/${source.id}/uk` : null;
  const localAudioUs = !sampleSeq && !audioUs && localAudioEntry?.us ? `/local/audio/${source.id}/us` : null;
  const { ipaUk, ipaUs } = sanitizeIpaPair(source.id, source.ipa_uk, source.ipa_us);

  const topicIndex = TOPICS.findIndex((topic) => topic[1] === source.section);
  assert(topicIndex >= 0, 'Unknown Redbook section for ' + headword + ': ' + source.section);
  assert(pos && pos !== '待核' && source.unit && ipaUk && ipaUs, 'Missing or unverified POS, unit or IPA for ' + headword);
  assert(!/&#?\w+;/.test(headword), 'HTML entity leaked into headword for ' + source.id + ': ' + headword);
  assert(!/[<>]/.test(ipaUk) && !/[<>]/.test(ipaUs), 'HTML tag leaked into IPA for ' + headword);
  if (visualStatus === 'approved') {
    assert(imageUrl && imageUrl.endsWith('.webp'), 'Approved image URL is invalid for ' + headword);
  }
  const cefr = sample
    ? (sampleCatalog.cefr[sample.cefr] ?? 'B1')
    : (open?.cefr ?? 'B1');
  const meaningStatus = sample ? 'project-authored' : expanded.meaning_status;

  const rawCue = enrichment?.memoryCue?.trim() || sample?.hint?.trim() || '';
  const memoryCue = /视觉类别：|第一轮记忆图标/.test(rawCue) ? '' : rawCue;
  const col = open?.col?.length ? open.col : (enrichment?.col ?? []);
  const fam = open?.fam?.length ? open.fam : (enrichment?.fam ?? []);
  const syn = open?.syn?.length ? open.syn : (enrichment?.syn ?? []);
  const ant = open?.ant?.length ? open.ant : (enrichment?.ant ?? []);
  const note = enrichment?.note?.trim() || open?.note?.trim() || '';

  return {
    id: source.id,
    word: headword,
    pos,
    senses,
    ...(sensePos ? { sensePos } : {}),
    ipaUk,
    ipaUs,
    section: source.section,
    unit: source.unit,
    bookOrder: source.book_order,
    topicIndex,
    cefr,
    memoryCue,
    meaningStatus,
    visualStatus,
    sampleSeq,
    imageUrl,
    ...(localImageUrl ? { localImageUrl } : {}),
    audioUk,
    audioUs,
    ...(localAudioUk ? { localAudioUk } : {}),
    ...(localAudioUs ? { localAudioUs } : {}),
    audioEx,
    audioEx2,
    examples,
    col,
    fam,
    syn,
    ant,
    note,
  };
});

const sampleIds = new Set(sampleCatalog.words.map((word) => word.id));
const approvedImages = words.filter((word) => word.visualStatus === 'approved').length;
const localGeneratedApproved = words.filter((word) => Boolean(word.localImageUrl)).length;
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
  localGeneratedApproved,
  githubImagesPending: words.filter((word) => word.visualStatus === 'pending').length,
  githubImagesHold: words.filter((word) => word.visualStatus === 'hold').length,
  githubImagesUnmatched: words.filter((word) => word.visualStatus === 'unmatched').length,
  wordsWithUkAudio: words.filter((word) => word.sampleSeq || word.audioUk).length,
  wordsWithUsAudio: words.filter((word) => word.sampleSeq || word.audioUs).length,
  wordsWithLocalAudioFallback: words.filter((word) => word.localAudioUk || word.localAudioUs).length,
  meaningStatus: meaningCounts,
  missingUkIpa: words.filter((word) => !word.ipaUk).length,
  missingUsIpa: words.filter((word) => !word.ipaUs).length,
  openAtlasExamples: words.reduce((count, word) => count + word.examples.length, 0),
};

assert(words.length === 6529, 'Full catalogue count is not 6,529');
assert(stats.sampleWords === 100, 'The existing sample mapping is incomplete');
assert(words.every((word) => word.bookOrder >= 1 && word.bookOrder <= 6529), 'Invalid book order');
assert(words.every((word) => word.senses.length > 0), 'At least one word has no meaning');
assert(words.filter((word) => word.sampleSeq).every((word) => word.audioEx === null && word.audioEx2 === null), 'Sample words must not carry mismatched Open Atlas sentence audio');
assert(approvedImages >= 636, `Expected at least 636 semantically approved GitHub images, got ${approvedImages}`);

const catalog = {
  schemaVersion: 2,
  catalogVersion: 2,
  id: DATASET_ID,
  name: '2027 考研英语词库 · 完整版',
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
