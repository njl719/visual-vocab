import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import {
  formatStorageBytes,
  parseShellAssetPaths,
  SW_CACHE_VERSION,
  SW_SHELL_CACHE,
} from "./offline";

test("offline.ts SW_CACHE_VERSION strictly matches public/sw.js VERSION", () => {
  const swPath = path.join(process.cwd(), "public", "sw.js");
  const swText = fs.readFileSync(swPath, "utf8");
  const match = swText.match(/const\s+VERSION\s*=\s*["']([^"']+)["']/);
  assert.ok(match, "public/sw.js must declare const VERSION = '...'");
  assert.equal(
    SW_CACHE_VERSION,
    match[1],
    `SW_CACHE_VERSION (${SW_CACHE_VERSION}) drifted from public/sw.js VERSION (${match[1]})`,
  );
  assert.equal(SW_SHELL_CACHE, `${match[1]}-shell`);
});

test("parseShellAssetPaths keeps only safe relative JS/CSS asset chunks", () => {
  const parsed = parseShellAssetPaths({
    assets: [
      "assets/index-abc.js",
      "/assets/Learn-def.js",
      "assets/index-abc.js",
      "assets/index-ghi.css",
      "assets/fraunces-vietnamese.woff2",
      "https://evil.example/assets/x.js",
      "../assets/secret.js",
      "index.html",
      123,
      "",
    ],
  });
  assert.deepEqual(parsed, [
    "assets/index-abc.js",
    "assets/Learn-def.js",
    "assets/index-ghi.css",
  ]);
  assert.deepEqual(parseShellAssetPaths(null), []);
  assert.deepEqual(parseShellAssetPaths({}), []);
});

test("public/sw.js handles HTTP 206 audio range requests safely without passing 206 responses to Cache.put", () => {
  const swPath = path.join(process.cwd(), "public", "sw.js");
  const swText = fs.readFileSync(swPath, "utf8");
  assert.match(swText, /function\s+canonicalMediaCacheKey\s*\(/);
  assert.match(swText, /function\s+buildRangeResponse\s*\(/);
  assert.match(swText, /function\s+handleAudioRequest\s*\(/);
  assert.match(swText, /function\s+safeCachePut\s*\(/);
  assert.match(swText, /headers\.delete\(\s*["']Content-Encoding["']\s*\)/);
  assert.match(swText, /response\.status\s*===\s*200/);
  assert.doesNotMatch(
    swText,
    /if\s*\(\s*response\.ok(?:\s*\|\|\s*response\.type\s*===\s*["']opaque["'])?\s*\)\s*await\s+cache\.put\(/,
    "SW fetch strategies must not pass HTTP 206 (response.ok=true) responses directly to Cache.put",
  );
});

test("public/sw.js includes raw.githubusercontent.com fallback for jsDelivr 50 MB HTTP 403 responses", () => {
  const swPath = path.join(process.cwd(), "public", "sw.js");
  const swText = fs.readFileSync(swPath, "utf8");
  assert.match(swText, /function\s+wordAtlasRawFallbackUrl\s*\(/);
  assert.match(swText, /function\s+fetchWordAtlasWithRawFallback\s*\(/);
  assert.match(swText, /res\.status\s*===\s*403/);
  assert.match(swText, /raw\.githubusercontent\.com\/designfuchen\/word-atlas\//);
  assert.equal(SW_CACHE_VERSION, "vv-17");
});

test("formatStorageBytes formats KB, MB, and GB cleanly", () => {
  assert.equal(formatStorageBytes(undefined), null);
  assert.equal(formatStorageBytes(-1), null);
  assert.equal(formatStorageBytes(512 * 1024), "512 KB");
  assert.equal(formatStorageBytes(18.5 * 1024 * 1024), "18.5 MB");
  assert.equal(formatStorageBytes(1.25 * 1024 * 1024 * 1024), "1.25 GB");
});
