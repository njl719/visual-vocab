#!/usr/bin/env node
/**
 * Render the social card, README banners, mosaic and live app screenshots with headless Chromium / Edge.
 *   node scripts/render-cards.mjs [--app http://127.0.0.1:4173/visual-vocab/] [--cards-only] [--shots-only]
 * Set CHROME_PATH to use a specific Chromium/Edge build.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { unzipSync } from "fflate";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const appArg = argv.indexOf("--app");
const app = appArg >= 0 ? argv[appArg + 1] : null;
const cardsOnly = argv.includes("--cards-only");
const shotsOnly = argv.includes("--shots-only");

const DIST_DIR = path.join(root, ".local", "public-site-dist");
const DIST_MANIFEST = path.join(DIST_DIR, "public-catalog", "manifest.json");
const DIST_CHUNKS_DIR = path.join(DIST_DIR, "public-catalog", "chunks");
const NORMALIZED_DIR = path.join(root, ".local", "image-audit", "semantic-promo-20261201", "normalized");
const APPROVED_LEDGER = path.join(root, ".local", "image-audit", "semantic-promo-20261201", "approved-matches.json");
const MEDIA_ZIP_PATH = path.join(root, "public", "resources", "vocab-media.zip");
const ATLAS_DIR = path.join(root, "public", "atlas");

const DEFAULT_WORD_COUNT = 6529;
const DEFAULT_EXAMPLE_COUNT = 13058;

const MIME = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp3": "audio/mpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
};

const fmt = (n) => Number(n).toLocaleString("en-US");

function fileHrefIfExists(filePath) {
  return fs.existsSync(filePath) ? pathToFileURL(filePath).href : null;
}

const fontNormal = fileHrefIfExists(
  path.join(root, "node_modules/@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2"),
);
const fontItalic = fileHrefIfExists(
  path.join(root, "node_modules/@fontsource-variable/fraunces/files/fraunces-latin-opsz-italic.woff2"),
);

// Lazy ZIP readers so we only decompress what we actually need.
let mediaZipFiles = null;
function getMediaZipFiles() {
  if (mediaZipFiles !== null) return mediaZipFiles;
  if (!fs.existsSync(MEDIA_ZIP_PATH)) {
    mediaZipFiles = {};
    return mediaZipFiles;
  }
  mediaZipFiles = unzipSync(new Uint8Array(fs.readFileSync(MEDIA_ZIP_PATH)));
  return mediaZipFiles;
}

const imgPackCache = new Map();
function readFromImgPack(packRef) {
  const m = String(packRef || "").match(/^\/public-media\/img-packs\/(\d+)\.zip#(.+)$/);
  if (!m) return null;
  const [, idx, entryName] = m;
  let files = imgPackCache.get(idx);
  if (!files) {
    const zipPath = path.join(DIST_DIR, "public-media", "img-packs", `${idx}.zip`);
    if (!fs.existsSync(zipPath)) return null;
    files = unzipSync(new Uint8Array(fs.readFileSync(zipPath)));
    imgPackCache.set(idx, files);
  }
  return files[entryName] || null;
}

function bytesToWebpDataUri(bytes) {
  return `data:image/webp;base64,${Buffer.from(bytes).toString("base64")}`;
}

function resolveAtlasLocalImage(slug) {
  const full = path.join(ATLAS_DIR, "img", `${slug}.webp`);
  if (fs.existsSync(full)) return pathToFileURL(full).href;
  const thumb = path.join(ATLAS_DIR, "thumb", `${slug}.webp`);
  if (fs.existsSync(thumb)) return pathToFileURL(thumb).href;
  return null;
}

function loadCatalogPool() {
  const ledgerById = new Map();
  if (fs.existsSync(APPROVED_LEDGER)) {
    try {
      const ledger = JSON.parse(fs.readFileSync(APPROVED_LEDGER, "utf8"));
      for (const item of ledger.approved || []) {
        ledgerById.set(item.id, item);
      }
    } catch {
      // Optional metadata hint only.
    }
  }

  // Primary source: active 6,529 public-site catalog built in .local/public-site-dist/
  if (fs.existsSync(DIST_MANIFEST) && fs.existsSync(DIST_CHUNKS_DIR)) {
    const manifest = JSON.parse(fs.readFileSync(DIST_MANIFEST, "utf8"));
    const chunkFiles = fs
      .readdirSync(DIST_CHUNKS_DIR)
      .filter((f) => /^\d+\.json$/.test(f))
      .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));

    const words = [];
    for (const file of chunkFiles) {
      const chunk = JSON.parse(fs.readFileSync(path.join(DIST_CHUNKS_DIR, file), "utf8"));
      for (const w of chunk.words || []) words.push(w);
    }

    const resolveSrc = (w) => {
      if (w.sampleSeq) {
        const key = `redbook/images/${String(w.sampleSeq).padStart(3, "0")}.webp`;
        const bytes = getMediaZipFiles()[key];
        if (bytes) return bytesToWebpDataUri(bytes);
      }
      if (w.localImageUrl) {
        const normPath = path.join(NORMALIZED_DIR, `${w.id}.webp`);
        if (fs.existsSync(normPath)) return pathToFileURL(normPath).href;
        const packBytes = readFromImgPack(w.localImageUrl);
        if (packBytes) return bytesToWebpDataUri(packBytes);
      }
      if (w.imageUrl) {
        const m = String(w.imageUrl).match(/\/public\/atlas\/(?:img|thumb)\/([^/?#]+)\.webp/);
        if (m) {
          const local = resolveAtlasLocalImage(m[1]);
          if (local) return local;
        }
      }
      return null;
    };

    const items = words.map((w) => {
      const meta = ledgerById.get(w.id);
      const source = meta?.source || "";
      const styleTag = String(meta?.styleTag || meta?.style || "");
      const isPhotoOrArchival =
        /photo|wikimedia|openverse/i.test(source) || /photo|search/i.test(styleTag);
      const isSample = Boolean(w.sampleSeq);
      const isAtlas = Boolean(w.imageUrl && !w.localImageUrl && !w.sampleSeq);
      const isCuratedIllo =
        Boolean(w.localImageUrl) &&
        !isPhotoOrArchival &&
        /anime|gouache/i.test(`${styleTag} ${meta?.matchTier || ""}`) &&
        !/cinematic/i.test(styleTag);

      return {
        id: w.id,
        word: String(w.word || "").trim(),
        pos: String(w.pos || "").trim(),
        sense: String(w.senses?.[0] || "").trim(),
        section: String(w.section || "必考词"),
        cefr: String(w.cefr || ""),
        tier: isSample ? "sample" : isAtlas ? "atlas" : isCuratedIllo ? "curated" : "other",
        resolveSrc: () => resolveSrc(w),
      };
    });

    return {
      mode: "redbook-6529",
      count: manifest.count || DEFAULT_WORD_COUNT,
      examples: manifest.examples || DEFAULT_EXAMPLE_COUNT,
      items,
      byId: new Map(items.map((it) => [it.id, it])),
      byWord: new Map(items.map((it) => [it.word.toLowerCase(), it])),
    };
  }

  // Clean-clone fallback: use open Word Atlas illustrations + 2027 product copy.
  const index = JSON.parse(fs.readFileSync(path.join(ATLAS_DIR, "index.json"), "utf8"));
  const items = index.words
    .filter((w) => w[6] & 1)
    .map((w) => ({
      id: w[0],
      word: String(w[1] || "").trim(),
      pos: "",
      sense: String(w[2] || "").trim(),
      section: "核心词",
      cefr: index.cefr?.[w[4]] || "",
      tier: "atlas",
      resolveSrc: () => resolveAtlasLocalImage(w[0]),
    }));

  return {
    mode: "clean-clone-fallback",
    count: DEFAULT_WORD_COUNT,
    examples: DEFAULT_EXAMPLE_COUNT,
    items,
    byId: new Map(items.map((it) => [it.id, it])),
    byWord: new Map(items.map((it) => [it.word.toLowerCase(), it])),
  };
}

const catalog = loadCatalogPool();
console.log(
  `loaded catalog (${catalog.mode}): ${catalog.items.length} words, display=${catalog.count}/${catalog.examples}`,
);

// Curated visual-quality filter: single clean words (<=10 chars so 12-col mosaic never ellipses) with vivid, zero-text illustrations.
const CLEAN_WORD_RE = /^[a-z]{3,10}$/;
const BANNED_TILE_WORDS = new Set([
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
  "january",
  "february",
  "march",
  "april",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "hundred",
  "thousand",
  "million",
  "and",
  "any",
  "the",
  "but",
  "for",
  "nor",
  "yet",
  "set",
  "hitherto",
  "hence",
  "thus",
  "analysis",
  "content",
  "headline",
  "relativity",
  "point",
  "tube",
]);

const CONTENT_POS_RE = /(?:^|[\s,/])(?:n|v|vt|vi|adj)\./i;

function strideSample(pool, count, seed) {
  if (!pool.length || count <= 0) return [];
  const out = [];
  const step = Math.max(1, Math.floor(pool.length / count));
  for (let i = 0; out.length < count && i < pool.length; i++) {
    out.push(pool[(i * step + seed) % pool.length]);
  }
  return out;
}

function pickTiles(n, seed = 7) {
  const clean = catalog.items.filter(
    (it) =>
      CLEAN_WORD_RE.test(it.word) &&
      !BANNED_TILE_WORDS.has(it.word.toLowerCase()) &&
      (!it.pos || CONTENT_POS_RE.test(it.pos)),
  );
  const atlasPool = clean.filter((it) => it.tier === "atlas");
  const samplePool = clean.filter((it) => it.tier === "sample");
  const curatedPool = clean.filter((it) => it.tier === "curated");

  // Blend active 6,529 sources harmoniously: warm editorial gouache + sample gouache + vibrant anime/gouache art.
  const nSample = samplePool.length ? Math.min(samplePool.length, Math.max(3, Math.round(n * 0.12))) : 0;
  const nCurated = curatedPool.length ? Math.min(curatedPool.length, Math.max(4, Math.round(n * 0.14))) : 0;
  const nAtlas = Math.max(0, n - nSample - nCurated);

  const aList = strideSample(atlasPool, nAtlas + 16, seed * 13);
  const sList = strideSample(samplePool, nSample + 6, seed * 5);
  const cList = strideSample(curatedPool, nCurated + 12, seed * 17);

  // Interleave evenly so every row/column exhibits cohesive editorial warmth and variety.
  const interleaved = [];
  const maxLen = Math.max(aList.length, sList.length, cList.length);
  for (let i = 0; i < maxLen; i++) {
    if (aList[i * 4]) interleaved.push(aList[i * 4]);
    if (aList[i * 4 + 1]) interleaved.push(aList[i * 4 + 1]);
    if (cList[i]) interleaved.push(cList[i]);
    if (aList[i * 4 + 2]) interleaved.push(aList[i * 4 + 2]);
    if (aList[i * 4 + 3]) interleaved.push(aList[i * 4 + 3]);
    if (sList[i]) interleaved.push(sList[i]);
  }
  const fallbackPool = [...interleaved, ...atlasPool, ...samplePool, ...curatedPool, ...clean];

  const picked = [];
  const seen = new Set();
  for (const item of fallbackPool) {
    if (picked.length >= n) break;
    if (seen.has(item.id)) continue;
    const src = item.resolveSrc();
    if (!src) continue;
    seen.add(item.id);
    picked.push({ ...item, src });
  }
  return picked;
}

const COMPASS_SVG = (size = 40) => `
<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">
  <circle cx="16" cy="16" r="14.5" fill="none" stroke="#1a2035" stroke-width="1.5"/>
  <circle cx="16" cy="16" r="10.5" fill="none" stroke="#1a2035" stroke-width="0.75" stroke-dasharray="1.2 2.2" opacity=".5"/>
  <path d="M16 3.5 19 16 16 28.5 13 16Z" fill="#1a2035" opacity=".92"/>
  <path d="M16 3.5 19 16H13Z" fill="#c4573a"/>
  <path d="M3.5 16 16 13.4 28.5 16 16 18.6Z" fill="#1a2035" opacity=".3"/>
  <circle cx="16" cy="16" r="1.6" fill="#f6f1e7"/>
</svg>`;

const fontFaces = `
${fontNormal ? `@font-face{font-family:F;src:url(${fontNormal}) format("woff2");font-weight:100 900}` : ""}
${fontItalic ? `@font-face{font-family:F;font-style:italic;src:url(${fontItalic}) format("woff2");font-weight:100 900}` : ""}
`;

const base = `
${fontFaces}
*{box-sizing:border-box;margin:0}
body{
  background:#f5efe3;
  color:#1a2035;
  font-family:"Noto Sans SC","PingFang SC","Hiragino Sans GB","Microsoft YaHei",-apple-system,sans-serif;
  -webkit-font-smoothing:antialiased;
  text-rendering:geometricPrecision;
}
.serif{
  font-family:F,"Noto Serif SC","Songti SC","STZhongsong","STSong","Source Han Serif SC",Georgia,serif;
  font-variation-settings:"opsz" 144;
}
.mosaic{display:grid;gap:10px}
.mosaic figure{
  position:relative;
  border-radius:14px;
  overflow:hidden;
  background:#ebe2d1;
  box-shadow:0 10px 24px -14px rgba(26,32,53,.45);
}
.mosaic figure::after{
  content:"";
  position:absolute;
  inset:0;
  background:linear-gradient(180deg,rgba(20,26,46,0) 56%,rgba(20,26,46,.56) 100%);
  pointer-events:none;
}
.mosaic img{width:100%;height:100%;object-fit:cover;display:block}
.mosaic figcaption{
  position:absolute;
  left:10px;
  right:8px;
  bottom:8px;
  z-index:2;
  color:#fffdf8;
  font:600 15px/1.1 F,"Noto Serif SC",Georgia,serif;
  letter-spacing:.01em;
  text-shadow:0 1px 6px rgba(13,17,32,.65);
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
`;

function cardHtml({ width, height, cols, rows, title, sub, chips, tile, seed }) {
  const words = pickTiles(cols * rows, seed);
  return `<!doctype html><html><head><meta charset="utf-8"><style>${base}
  body{width:${width}px;height:${height}px;overflow:hidden;position:relative;background:radial-gradient(circle at 18% 28%,#faf6ec 0%,#f4ede0 58%,#eee5d4 100%)}
  .mosaic{position:absolute;inset:-44px -64px -44px 51%;grid-template-columns:repeat(${cols},${tile}px);grid-auto-rows:${tile}px;transform:rotate(-8deg);transform-origin:center}
  .fade{position:absolute;inset:0;background:linear-gradient(90deg,#f5efe3 43%,rgba(245,239,227,.94) 50%,rgba(245,239,227,0) 68%)}
  .copy{position:absolute;left:${Math.round(width * 0.052)}px;top:0;bottom:0;width:52%;display:flex;flex-direction:column;justify-content:center;gap:${Math.round(height * 0.032)}px;z-index:3}
  .brand{display:flex;align-items:center;gap:14px;font:700 ${Math.round(height * 0.044)}px/1 "Noto Serif SC","Songti SC",serif;color:#1a2035}
  .brand small{font:600 ${Math.round(height * 0.029)}px/1 F,Georgia,serif;color:#737887;letter-spacing:.14em;margin-left:2px}
  h1{font-weight:700;font-size:${Math.round(height * 0.112)}px;line-height:1.12;letter-spacing:-.015em;color:#1a2035}
  h1 em{font-style:italic;color:#c4573a}
  p.sub{font-size:${Math.round(height * 0.036)}px;color:#434b65;line-height:1.6;font-weight:500}
  p.sub strong{color:#1a2035;font-weight:700}
  .chips{display:flex;flex-wrap:wrap;gap:10px;margin-top:4px}
  .chips span{
    padding:9px 18px;
    border-radius:999px;
    background:#fffdf8;
    border:1px solid rgba(26,32,53,.14);
    box-shadow:0 2px 8px -4px rgba(26,32,53,.18);
    font-size:${Math.round(height * 0.028)}px;
    font-weight:600;
    color:#3a435e;
  }
  .chips span.accent{
    background:#faece5;
    border-color:rgba(196,87,58,.28);
    color:#a8432a;
  }
  </style></head><body>
  <div class="mosaic">${words.map((w) => `<figure><img src="${w.src}"><figcaption>${w.word}</figcaption></figure>`).join("")}</div>
  <div class="fade"></div>
  <div class="copy">
    <div class="brand">${COMPASS_SVG(Math.round(height * 0.062))}词光 <small>VISUAL VOCAB</small></div>
    <h1 class="serif">${title}</h1>
    <p class="sub">${sub}</p>
    <div class="chips">${chips.map((c, i) => `<span class="${i === 0 ? "accent" : ""}">${c}</span>`).join("")}</div>
  </div></body></html>`;
}

function pickFeatureCards() {
  const preferred = ["radiate", "horizon", "explore", "ambition", "harmony", "architecture"];
  const chosen = [];
  for (const word of preferred) {
    if (chosen.length >= 3) break;
    const item = catalog.byWord.get(word);
    if (!item) continue;
    const src = item.resolveSrc();
    if (!src) continue;
    chosen.push({ ...item, src });
  }
  if (chosen.length < 3) {
    for (const tile of pickTiles(6, 19)) {
      if (chosen.length >= 3) break;
      if (!chosen.some((c) => c.id === tile.id)) chosen.push(tile);
    }
  }
  return chosen;
}

function coverV2Html() {
  const heroHref = fileHrefIfExists(path.join(root, "public", "brand", "hero.webp")) || "";
  const cards = pickFeatureCards();
  const FEATURE_GLOSS = {
    radiate: "散发；流露",
    horizon: "地平线；眼界",
    explore: "探索；考察",
    ambition: "志向；抱负",
    harmony: "和谐；融洽",
    architecture: "建筑学；结构",
  };
  const shortSense = (item) => {
    const preset = FEATURE_GLOSS[item.word.toLowerCase()];
    if (preset) return preset;
    const clean = String(item.sense || "").replace(/[（(][^）)]*[）)]/g, "").trim();
    const parts = clean.split(/[；;，,]/).map((p) => p.trim()).filter(Boolean);
    return parts.slice(0, 2).join("；").slice(0, 10);
  };

  return `<!doctype html><html><head><meta charset="utf-8"><style>${base}
  body{
    width:1774px;
    height:887px;
    overflow:hidden;
    position:relative;
    background:
      radial-gradient(circle at 22% 24%, #fcf9f2 0%, #f6f0e4 52%, #eee5d5 100%);
  }
  .grain{
    position:absolute;
    inset:0;
    background-image:
      radial-gradient(rgba(26,32,53,.032) 1px, transparent 1px);
    background-size:24px 24px;
    opacity:.65;
    pointer-events:none;
  }
  .orbit{
    position:absolute;
    right:-120px;
    top:-160px;
    width:820px;
    height:820px;
    border-radius:50%;
    border:1.5px dashed rgba(196,87,58,.18);
    pointer-events:none;
  }
  .orbit-2{
    position:absolute;
    right:60px;
    top:-60px;
    width:620px;
    height:620px;
    border-radius:50%;
    border:1px solid rgba(26,32,53,.07);
    pointer-events:none;
  }
  .left{
    position:absolute;
    left:92px;
    top:0;
    bottom:0;
    width:650px;
    display:flex;
    flex-direction:column;
    justify-content:center;
    z-index:4;
  }
  .eyebrow{
    display:inline-flex;
    align-items:center;
    gap:12px;
    font:700 19px/1 F,"Noto Sans SC",sans-serif;
    letter-spacing:.26em;
    color:#6b7285;
    text-transform:uppercase;
    margin-bottom:26px;
  }
  .eyebrow i{
    width:8px;
    height:8px;
    border-radius:50%;
    background:#c4573a;
    display:inline-block;
  }
  .title-mark{
    position:relative;
    display:inline-block;
    width:fit-content;
    margin-bottom:26px;
  }
  .sun{
    position:absolute;
    right:-26px;
    top:-14px;
    width:116px;
    height:116px;
    border-radius:50%;
    background:radial-gradient(circle at 36% 34%, #ee965b 0%, #d45e3d 62%, #b8482c 100%);
    opacity:.92;
    z-index:0;
    box-shadow:0 12px 36px -8px rgba(196,87,58,.45);
  }
  .title-mark h1{
    position:relative;
    z-index:1;
    font-size:138px;
    font-weight:900;
    line-height:1.02;
    letter-spacing:.04em;
    color:#161e34;
  }
  .tagline{
    font-size:50px;
    font-weight:700;
    line-height:1.25;
    letter-spacing:.01em;
    color:#1a2035;
    margin-bottom:22px;
  }
  .tagline em{
    font-style:normal;
    color:#c4573a;
  }
  .meta{
    font-size:23px;
    font-weight:500;
    line-height:1.6;
    color:#47506a;
    margin-bottom:32px;
  }
  .meta strong{color:#1a2035;font-weight:700}
  .pills{
    display:flex;
    flex-wrap:wrap;
    gap:12px;
  }
  .pills span{
    padding:10px 20px;
    border-radius:999px;
    background:#fffdf8;
    border:1px solid rgba(26,32,53,.13);
    box-shadow:0 4px 12px -6px rgba(26,32,53,.2);
    font-size:18px;
    font-weight:600;
    color:#3b445e;
  }
  .pills span.hot{
    background:#faece5;
    border-color:rgba(196,87,58,.28);
    color:#a8432a;
  }
  .url{
    position:absolute;
    left:92px;
    bottom:46px;
    display:flex;
    align-items:center;
    gap:12px;
    font:600 18px/1 F,"Noto Sans SC",serif;
    letter-spacing:.06em;
    color:#5d6478;
    z-index:4;
  }
  .stage{
    position:absolute;
    right:64px;
    top:54px;
    width:936px;
    height:779px;
    z-index:3;
  }
  .diorama{
    position:absolute;
    left:34px;
    top:22px;
    width:876px;
    height:638px;
    border-radius:30px;
    overflow:hidden;
    background:#fffdf8;
    padding:12px;
    box-shadow:
      0 34px 70px -28px rgba(20,26,46,.42),
      0 10px 26px -12px rgba(20,26,46,.18),
      0 0 0 1px rgba(26,32,53,.09);
  }
  .diorama img{
    width:100%;
    height:100%;
    object-fit:cover;
    border-radius:20px;
    display:block;
  }
  .diorama-badge{
    position:absolute;
    left:34px;
    top:34px;
    padding:9px 18px;
    border-radius:999px;
    background:rgba(255,253,248,.92);
    backdrop-filter:blur(8px);
    border:1px solid rgba(26,32,53,.1);
    font:700 15px/1 "Noto Sans SC",sans-serif;
    color:#1a2035;
    letter-spacing:.04em;
    box-shadow:0 6px 18px -6px rgba(20,26,46,.28);
  }
  .cards-row{
    position:absolute;
    left:10px;
    right:6px;
    bottom:32px;
    display:flex;
    justify-content:center;
    gap:20px;
    z-index:5;
  }
  .mini-card{
    width:278px;
    background:#fffdf8;
    border-radius:20px;
    padding:11px;
    display:flex;
    align-items:center;
    gap:14px;
    border:1px solid rgba(26,32,53,.1);
    box-shadow:
      0 22px 44px -18px rgba(20,26,46,.34),
      0 4px 12px -4px rgba(20,26,46,.12);
  }
  .mini-card:nth-child(1){transform:translateY(-10px) rotate(-1.6deg)}
  .mini-card:nth-child(2){transform:translateY(6px) rotate(.5deg)}
  .mini-card:nth-child(3){transform:translateY(-6px) rotate(1.6deg)}
  .mini-card img{
    width:92px;
    height:92px;
    border-radius:14px;
    object-fit:cover;
    flex-shrink:0;
    background:#efe7d8;
  }
  .mini-meta{
    min-width:0;
    display:flex;
    flex-direction:column;
    gap:5px;
  }
  .mini-tag{
    align-self:flex-start;
    padding:3px 9px;
    border-radius:999px;
    background:#faece5;
    color:#a8432a;
    font:700 12px/1.2 "Noto Sans SC",sans-serif;
  }
  .mini-word{
    font:700 24px/1.1 F,Georgia,serif;
    color:#161e34;
    letter-spacing:-.01em;
    white-space:nowrap;
    overflow:hidden;
    text-overflow:ellipsis;
  }
  .mini-zh{
    font:500 14px/1.3 "Noto Sans SC",sans-serif;
    color:#5b637a;
    white-space:nowrap;
    overflow:hidden;
    text-overflow:ellipsis;
  }
  </style></head><body>
  <div class="grain"></div>
  <div class="orbit"></div>
  <div class="orbit-2"></div>
  <div class="left">
    <div class="eyebrow"><i></i>VISUAL VOCAB · 2027 考研英语</div>
    <div class="title-mark">
      <span class="sun"></span>
      <h1 class="serif">词光</h1>
    </div>
    <div class="tagline serif">一词一画，点亮<em>考研</em><em>。</em></div>
    <p class="meta"><strong>${fmt(catalog.count)}</strong> 个考研核心词 · 插画 · 英美发音 · FSRS-6 间隔复习</p>
    <div class="pills">
      <span class="hot">${fmt(catalog.examples)} 条双语例句</span>
      <span>无需注册</span>
      <span>手机可用</span>
      <span>免费开源</span>
    </div>
  </div>
  <div class="url">${COMPASS_SVG(24)}<span>njl719.github.io/visual-vocab</span></div>
  <div class="stage">
    <div class="diorama">
      <img src="${heroHref}" alt="">
      <span class="diorama-badge">2027 考研红宝书全量视觉词库 · ${fmt(catalog.count)} 词</span>
    </div>
    <div class="cards-row">
      ${cards
        .map(
          (c) => `
      <div class="mini-card">
        <img src="${c.src}" alt="">
        <div class="mini-meta">
          <span class="mini-tag">${c.section}${c.cefr ? ` · ${c.cefr}` : ""}</span>
          <div class="mini-word">${c.word}</div>
          <div class="mini-zh">${c.pos ? `${c.pos} ` : ""}${shortSense(c)}</div>
        </div>
      </div>`,
        )
        .join("")}
    </div>
  </div>
  </body></html>`;
}

async function launchBrowser() {
  const exe = process.env.CHROME_PATH;
  if (exe && fs.existsSync(exe)) {
    return chromium.launch({ executablePath: exe, headless: true });
  }
  const attempts = [
    () => chromium.launch({ headless: true }),
    () => chromium.launch({ channel: "msedge", headless: true }),
    () => chromium.launch({ channel: "chrome", headless: true }),
  ];
  if (process.platform === "win32") {
    for (const candidate of [
      "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    ]) {
      if (fs.existsSync(candidate)) {
        attempts.push(() => chromium.launch({ executablePath: candidate, headless: true }));
      }
    }
  }
  let lastErr;
  for (const run of attempts) {
    try {
      return await run();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

async function attachLocalAtlasRoutes(context) {
  await context.route("https://*.jsdelivr.net/gh/designfuchen/word-atlas@*/public/atlas/**", async (route) => {
    const url = route.request().url();
    const m = url.match(/\/public\/atlas\/(.+?)(?:\?.*)?$/);
    if (!m) return route.continue();
    const localFile = path.join(ATLAS_DIR, m[1]);
    if (!fs.existsSync(localFile) || !fs.statSync(localFile).isFile()) return route.continue();
    const body = fs.readFileSync(localFile);
    const ext = path.extname(localFile).toLowerCase();
    await route.fulfill({
      status: 200,
      headers: {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Content-Length": String(body.length),
        "Access-Control-Allow-Origin": "*",
      },
      body,
    });
  });
}

async function waitForAppReady(page, selector) {
  await page.locator(".boot").waitFor({ state: "hidden", timeout: 35000 }).catch(() => {});
  if (selector) {
    await page.locator(selector).first().waitFor({ state: "visible", timeout: 25000 }).catch(() => {});
  }
  await page.evaluate(() => document.fonts.ready);
  // Wait for visible images in the viewport to finish decoding.
  await page
    .waitForFunction(
      () => {
        const imgs = Array.from(document.querySelectorAll("img"));
        const visible = imgs.filter((img) => {
          const r = img.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight + 120;
        });
        return visible.length > 0 && visible.every((img) => img.complete && img.naturalWidth > 0);
      },
      { timeout: 15000 },
    )
    .catch(() => {});
  await page.waitForTimeout(700);
}

const browser = await launchBrowser();

try {
  const shot = async (html, w, h, out, { type = "jpeg", quality = 90, scale = 2 } = {}) => {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
    const tmp = path.join(root, ".local", "render-card.html");
    fs.mkdirSync(path.dirname(tmp), { recursive: true });
    fs.writeFileSync(tmp, html, "utf8");
    await page.goto(pathToFileURL(tmp).href, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await page.screenshot({ path: out, type, quality: type === "jpeg" ? quality : undefined });
    await page.close();
    fs.rmSync(tmp, { force: true });
    console.log("wrote", path.relative(root, out));
  };

  if (!shotsOnly) {
    const title = `一词一画，<br><em>点亮考研</em>。`;
    const sub = `<strong>${fmt(catalog.count)}</strong> 个考研核心词，每个都有一幅画<br>${fmt(catalog.examples)} 条双语例句 · 英美发音 · 免费开源`;

    await shot(
      cardHtml({
        width: 1200,
        height: 630,
        cols: 6,
        rows: 7,
        tile: 150,
        title,
        sub,
        chips: ["无需注册", "手机可用", "FSRS-6 记忆"],
        seed: 7,
      }),
      1200,
      630,
      path.join(root, "public/brand/og-card.jpg"),
      { quality: 90, scale: 2 },
    );

    await shot(
      cardHtml({
        width: 1600,
        height: 720,
        cols: 7,
        rows: 7,
        tile: 170,
        title,
        sub,
        chips: ["无需注册", "手机可用", "FSRS-6 记忆", "词汇星图"],
        seed: 11,
      }),
      1600,
      720,
      path.join(root, "docs/assets/banner.jpg"),
      { quality: 90, scale: 2 },
    );

    // Preserve exact 1774x887 cover-v2 editorial dimensions.
    await shot(coverV2Html(), 1774, 887, path.join(root, "docs/assets/cover-v2.jpg"), {
      quality: 92,
      scale: 1,
    });

    // Dense 12x6 illustration wall from our active 6,529 catalog.
    const wall = pickTiles(12 * 6, 3);
    await shot(
      `<!doctype html><html><head><meta charset="utf-8"><style>${base}body{width:1600px;height:820px;padding:24px;overflow:hidden;background:#f5efe3}.mosaic{grid-template-columns:repeat(12,1fr);grid-auto-rows:120px}</style></head><body><div class="mosaic">${wall.map((w) => `<figure><img src="${w.src}"><figcaption>${w.word}</figcaption></figure>`).join("")}</div></body></html>`,
      1600,
      820,
      path.join(root, "docs/assets/mosaic.jpg"),
      { quality: 88, scale: 2 },
    );
  }

  if (app && !cardsOnly) {
    const featuredWordId =
      catalog.byId.get("rb27-horizon-1039")?.id ||
      catalog.byWord.get("horizon")?.id ||
      catalog.byWord.get("explore")?.id ||
      catalog.items[0]?.id ||
      "horizon";

    const views = [
      ["today-desktop", "#/", 1440, 900, ".journey"],
      ["atlas-desktop", "#/atlas", 1440, 900, ".atlas-head"],
      ["word-desktop", `#/atlas?w=${encodeURIComponent(featuredWordId)}`, 1440, 900, ".sheet, .entry"],
      ["today-mobile", "#/", 390, 844, ".journey"],
      ["atlas-mobile", "#/atlas", 390, 844, ".atlas-head"],
      ["word-mobile", `#/atlas?w=${encodeURIComponent(featuredWordId)}`, 390, 844, ".sheet, .entry"],
    ];

    for (const [name, hash, w, h, waitSel] of views) {
      const ctx = await browser.newContext({
        viewport: { width: w, height: h },
        deviceScaleFactor: 2,
        colorScheme: "light",
      });
      await attachLocalAtlasRoutes(ctx);
      const page = await ctx.newPage();
      await page.addInitScript(() => {
        localStorage.setItem(
          "word-atlas:settings",
          JSON.stringify({
            accent: "uk",
            speechRate: 1,
            autoplay: false,
            dailyNew: 20,
            retention: 0.9,
            theme: "light",
            sfx: false,
            spell: false,
            muteMode: false,
            startLevel: 0,
            onboarded: true,
            dataset: "private",
            ambience: "off",
            ambienceVolume: 0,
            splash: false,
          }),
        );
      });
      const targetUrl = new URL(hash, app).href;
      await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 35000 });
      await waitForAppReady(page, waitSel);
      await page.screenshot({
        path: path.join(root, `docs/assets/${name}.jpg`),
        type: "jpeg",
        quality: 88,
      });
      await ctx.close();
      console.log("wrote", `docs/assets/${name}.jpg`);
    }
  }
} finally {
  await browser.close();
}
