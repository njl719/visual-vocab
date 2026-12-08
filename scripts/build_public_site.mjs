#!/usr/bin/env node
/**
 * Build the self-contained public static site bundle (for GitHub Pages / static hosts)
 * into `.local/public-site-dist/`, delivering 100% DEV-parity in ~133 compact static files:
 *   - All 6,529 words + 13,058 examples + 100% enrichment (27 JSON chunks + catalogHash)
 *   - All 2,006 self-curated WebP artworks packed in bookOrder into 32 stored ZIP packs (~3.1 MB each)
 *   - All 1,650 local UK/US MP3 pronunciations packed in bookOrder into 8 stored ZIP packs (~2.4 MB each)
 *   - Sample media pack (`resources/vocab-media.zip`) + Android APK (`resources/VisualVocab-1.1.0.apk`)
 *   - Excludes the 627 MB `public/atlas/` folder (4,523 images & 4,879 audios load via jsDelivr CDN)
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { zipSync } from "fflate";

const ROOT = process.cwd();
const LOCAL = path.join(ROOT, ".local");
const PUBLIC = path.join(ROOT, "public");
const STAGING_PUBLIC = path.join(LOCAL, "public-site-staging-public");
const OUT_DIR = path.join(LOCAL, "public-site-dist");
const CATALOG_SRC = path.join(LOCAL, "redbook-2027", "app-catalog-6529.json");
const AUDIO_MAP_SRC = path.join(LOCAL, "redbook-2027", "audio-map.json");
const UNPACKED_AUDIO_DIR = path.join(LOCAL, "redbook-2027", "unpacked");
const NORMALIZED_IMG_DIR = path.join(LOCAL, "image-audit", "semantic-promo-20261201", "normalized");
const APK_FILENAME = "VisualVocab-1.1.0.apk";
const CHUNK_SIZE = 250;
const IMG_PACK_WORDS = 64;   // 2,006 / 64 = 32 packs (~3.1 MB each)
const AUDIO_PACK_WORDS = 210; // 1,650 / 210 = 8 packs (~2.4 MB each)

function parseArgs(argv) {
  let base = "/visual-vocab/";
  let requireApk = false;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--base" && argv[i + 1]) {
      base = argv[i + 1];
      i += 1;
    } else if (argv[i] === "--require-apk") {
      requireApk = true;
    }
  }
  if (!base.startsWith("/")) base = "/" + base;
  if (!base.endsWith("/")) base = base + "/";
  return { base, requireApk };
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

function dirStats(dir) {
  let files = 0;
  let bytes = 0;
  const walk = (p) => {
    for (const entry of fs.readdirSync(p, { withFileTypes: true })) {
      const full = path.join(p, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        files += 1;
        bytes += fs.statSync(full).size;
      }
    }
  };
  walk(dir);
  return { files, bytes };
}

function sha256File(filePath) {
  return createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const { base, requireApk } = parseArgs(process.argv.slice(2));

assert(fs.existsSync(CATALOG_SRC), `Missing ${CATALOG_SRC}. Run npm run build:redbook-full-catalog first.`);
assert(fs.existsSync(AUDIO_MAP_SRC), `Missing ${AUDIO_MAP_SRC}.`);
assert(fs.existsSync(NORMALIZED_IMG_DIR), `Missing ${NORMALIZED_IMG_DIR}.`);

const apkSrc = path.join(PUBLIC, "resources", APK_FILENAME);
const hasApk = fs.existsSync(apkSrc);
if (requireApk) {
  assert(hasApk, `Required APK not found: ${apkSrc}`);
}

// 1. Prepare slim staging public directory (exclude 627 MB public/atlas/ and private public/redbook/)
fs.rmSync(STAGING_PUBLIC, { recursive: true, force: true });
fs.mkdirSync(STAGING_PUBLIC, { recursive: true });

for (const file of [
  "favicon.svg",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
  "icon-512-maskable.png",
  "manifest.webmanifest",
  "sw.js",
]) {
  const src = path.join(PUBLIC, file);
  assert(fs.existsSync(src), `Missing public asset: ${src}`);
  fs.copyFileSync(src, path.join(STAGING_PUBLIC, file));
}

fs.writeFileSync(path.join(STAGING_PUBLIC, ".nojekyll"), "", "utf8");
if (fs.existsSync(path.join(PUBLIC, ".well-known"))) {
  copyDir(path.join(PUBLIC, ".well-known"), path.join(STAGING_PUBLIC, ".well-known"));
}
// Only copy social/OG brand images not bundled in vocab-media.zip (saves ~1.25 MB of duplicate WebPs).
const brandSrcDir = path.join(PUBLIC, "brand");
if (fs.existsSync(brandSrcDir)) {
  const brandOutDir = path.join(STAGING_PUBLIC, "brand");
  fs.mkdirSync(brandOutDir, { recursive: true });
  for (const name of ["og-card.jpg", "og.webp"]) {
    const src = path.join(brandSrcDir, name);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(brandOutDir, name));
  }
}
// Only copy unpacked splash/galaxy voice SFX (the 12 UI cues + 7 ambience loops live in vocab-media-{0,1}.bin).
const sfxSrcDir = path.join(PUBLIC, "sfx");
if (fs.existsSync(sfxSrcDir)) {
  const sfxOutDir = path.join(STAGING_PUBLIC, "sfx");
  fs.mkdirSync(sfxOutDir, { recursive: true });
  for (const name of [
    "splash-burst.mp3",
    "splash-door.mp3",
    "splash-voice.mp3",
    "voice-galaxy-hello.mp3",
    "voice-galaxy-lit.mp3",
  ]) {
    const src = path.join(sfxSrcDir, name);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(sfxOutDir, name));
  }
}

const resourcesOut = path.join(STAGING_PUBLIC, "resources");
fs.mkdirSync(resourcesOut, { recursive: true });
const mediaZipSrc = path.join(PUBLIC, "resources", "vocab-media.zip");
assert(fs.existsSync(mediaZipSrc), `Missing sample media pack: ${mediaZipSrc}`);
const mediaZipBytes = fs.readFileSync(mediaZipSrc);
const splitAt = Math.ceil(mediaZipBytes.byteLength / 2);
fs.writeFileSync(path.join(resourcesOut, "vocab-media-0.bin"), mediaZipBytes.subarray(0, splitAt));
fs.writeFileSync(path.join(resourcesOut, "vocab-media-1.bin"), mediaZipBytes.subarray(splitAt));
for (const icon of ["icon-180.png", "icon-192.png", "icon-512.png"]) {
  fs.copyFileSync(path.join(PUBLIC, icon), path.join(resourcesOut, icon));
}
if (hasApk) {
  fs.copyFileSync(apkSrc, path.join(resourcesOut, APK_FILENAME));
}

// 2. Build Vite production bundle for public static mode
fs.rmSync(OUT_DIR, { recursive: true, force: true });
const viteBin = path.join(ROOT, "node_modules", "vite", "bin", "vite.js");
execFileSync(process.execPath, [viteBin, "build"], {
  cwd: ROOT,
  stdio: "inherit",
  env: {
    ...process.env,
    ATLAS_BASE: base,
    VITE_PUBLIC_FULL_SITE: "true",
    VITE_USE_APPDEPLOY_MOCK: "true",
    VITE_PUBLIC_DIR: STAGING_PUBLIC,
    APPDEPLOY_VITE_OUT_DIR: OUT_DIR,
  },
});

fs.copyFileSync(path.join(OUT_DIR, "index.html"), path.join(OUT_DIR, "404.html"));

// 3. Pack self-curated WebP artworks (32 stored ZIPs) & local UK/US MP3s (8 stored ZIPs)
const rawCatalogText = fs.readFileSync(CATALOG_SRC, "utf8");
const catalog = JSON.parse(rawCatalogText);
assert(catalog.schemaVersion === 2 && catalog.count === 6529 && catalog.words?.length === 6529, "Catalog validation failed");

const audioMap = JSON.parse(fs.readFileSync(AUDIO_MAP_SRC, "utf8"));
const imgPacksDir = path.join(OUT_DIR, "public-media", "img-packs");
const audioPacksDir = path.join(OUT_DIR, "public-media", "audio-packs");
fs.mkdirSync(imgPacksDir, { recursive: true });
fs.mkdirSync(audioPacksDir, { recursive: true });

const imgPackFiles = new Map();   // packIdx -> Record<filename, Uint8Array>
const audioPackFiles = new Map(); // packIdx -> Record<filename, Uint8Array>
let imgCount = 0;
let audioWordCount = 0;
let audioFileCount = 0;

const publicWords = catalog.words.map((word) => {
  const out = { ...word };
  if (word.localImageUrl) {
    const packIdx = Math.floor(imgCount / IMG_PACK_WORDS);
    imgCount += 1;
    const srcImg = path.join(NORMALIZED_IMG_DIR, `${word.id}.webp`);
    assert(fs.existsSync(srcImg), `Missing normalized artwork for ${word.id}: ${srcImg}`);
    const bytes = new Uint8Array(fs.readFileSync(srcImg));
    assert(bytes.byteLength >= 1024, `Artwork too small for ${word.id}: ${bytes.byteLength} bytes`);
    if (!imgPackFiles.has(packIdx)) imgPackFiles.set(packIdx, {});
    const entryName = `${word.id}.webp`;
    imgPackFiles.get(packIdx)[entryName] = bytes;
    out.localImageUrl = `/public-media/img-packs/${packIdx}.zip#${entryName}`;
  }
  if (word.localAudioUk || word.localAudioUs) {
    const packIdx = Math.floor(audioWordCount / AUDIO_PACK_WORDS);
    audioWordCount += 1;
    if (!audioPackFiles.has(packIdx)) audioPackFiles.set(packIdx, {});
    const mapEntry = audioMap[word.id];
    for (const [field, accent] of [
      ["localAudioUk", "uk"],
      ["localAudioUs", "us"],
    ]) {
      if (word[field]) {
        const stored = mapEntry?.[accent];
        assert(stored, `Missing audio-map entry for ${word.id} (${accent})`);
        const srcAudio = path.join(UNPACKED_AUDIO_DIR, stored);
        assert(fs.existsSync(srcAudio), `Missing local audio file for ${word.id} (${accent}): ${srcAudio}`);
        const entryName = `${word.id}-${accent}.mp3`;
        audioPackFiles.get(packIdx)[entryName] = new Uint8Array(fs.readFileSync(srcAudio));
        out[field] = `/public-media/audio-packs/${packIdx}.zip#${entryName}`;
        audioFileCount += 1;
      }
    }
  }
  return out;
});

// Level 0 (ZIP_STORED) gives 0% overhead on already-compressed WebP/MP3 and <3ms browser extraction
for (const [idx, entries] of imgPackFiles.entries()) {
  const archive = zipSync(entries, { level: 0 });
  fs.writeFileSync(path.join(imgPacksDir, `${idx}.zip`), archive);
}
for (const [idx, entries] of audioPackFiles.entries()) {
  const archive = zipSync(entries, { level: 0 });
  fs.writeFileSync(path.join(audioPacksDir, `${idx}.zip`), archive);
}

// 4. Emit chunked public catalog (27 chunks, ~250 words each) + manifest with SHA-256 hash
const chunksDir = path.join(OUT_DIR, "public-catalog", "chunks");
fs.mkdirSync(chunksDir, { recursive: true });
const chunkCount = Math.ceil(publicWords.length / CHUNK_SIZE);
const hashBuilder = createHash("sha256");
for (let i = 0; i < chunkCount; i += 1) {
  const start = i * CHUNK_SIZE;
  const words = publicWords.slice(start, start + CHUNK_SIZE);
  const serialized = JSON.stringify({ index: i, start, count: words.length, words });
  hashBuilder.update(serialized);
  fs.writeFileSync(path.join(chunksDir, `${i}.json`), serialized, "utf8");
}
const catalogHash = hashBuilder.digest("hex");

const illustratedPublic = publicWords.filter((w) => w.sampleSeq || w.imageUrl || w.localImageUrl).length;
const manifest = {
  schemaVersion: catalog.schemaVersion,
  catalogVersion: catalog.catalogVersion,
  catalogHash,
  id: catalog.id,
  name: catalog.name,
  count: catalog.count,
  examples: catalog.examples,
  illustrated: illustratedPublic,
  topics: catalog.topics,
  cefr: catalog.cefr,
  stats: catalog.stats,
  sourceAttribution: catalog.sourceAttribution,
  chunkSize: CHUNK_SIZE,
  chunkCount,
};
fs.writeFileSync(
  path.join(OUT_DIR, "public-catalog", "manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
  "utf8",
);

fs.rmSync(STAGING_PUBLIC, { recursive: true, force: true });

const total = dirStats(OUT_DIR);
const report = {
  base,
  outDir: OUT_DIR,
  catalogHash,
  words: catalog.count,
  illustratedPublic,
  chunks: chunkCount,
  curatedImagesPacked: imgCount,
  imagePackCount: imgPackFiles.size,
  localAudioPacked: audioFileCount,
  audioPackCount: audioPackFiles.size,
  apkIncluded: hasApk,
  apkFilename: hasApk ? APK_FILENAME : null,
  apkSha256: hasApk ? sha256File(apkSrc) : null,
  totalFiles: total.files,
  totalMB: Number((total.bytes / 1048576).toFixed(2)),
};
console.log(JSON.stringify(report, null, 2));
