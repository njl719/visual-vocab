import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  Illustration,
  advanceLoadFailure,
  buildAttemptUrl,
  buildCandidateSources,
  classifyOrientation,
  clearLoadedImageCache,
  hashWord,
  initialLoadState,
  isRetryableUrl,
  plateStyleFor,
  recordLoadedImage,
} from "./Illustration";
import {
  buildImageCandidateUrls,
  buildImageFallbackUrl,
  recordWinningImageMirror,
  resetWinningImageMirror,
} from "../lib/media";

test("buildCandidateSources normalizes and deduplicates primary and fallback URLs", () => {
  assert.deepEqual(buildCandidateSources(null), []);
  assert.deepEqual(buildCandidateSources("   ", ""), []);
  assert.deepEqual(buildCandidateSources("https://a/x.webp", "https://a/x.webp"), ["https://a/x.webp"]);
  assert.deepEqual(buildCandidateSources("https://cdn/a.webp", "/atlas/img/a.webp"), [
    "https://cdn/a.webp",
    "/atlas/img/a.webp",
  ]);
});

test("buildAttemptUrl appends retry token only for retryable URLs", () => {
  assert.equal(isRetryableUrl("https://cdn.example/a.webp"), true);
  assert.equal(isRetryableUrl("/atlas/img/a.webp"), true);
  assert.equal(isRetryableUrl("blob:http://localhost/123"), false);
  assert.equal(isRetryableUrl("data:image/svg+xml;utf8,<svg/>"), false);

  assert.equal(buildAttemptUrl("https://cdn.example/a.webp", 0), "https://cdn.example/a.webp");
  assert.equal(buildAttemptUrl("https://cdn.example/a.webp", 1), "https://cdn.example/a.webp?_r=1");
  assert.equal(buildAttemptUrl("https://cdn.example/a.webp?v=2", 1), "https://cdn.example/a.webp?v=2&_r=1");
  assert.equal(buildAttemptUrl("blob:http://localhost/123", 2), "blob:http://localhost/123");
});

test("state machine retries transient HTTP errors, steps to fallbackSrc, and resets cleanly on new src", () => {
  const candidates = buildCandidateSources("https://cdn.example/a.webp", "/atlas/img/a.webp");
  const s0 = initialLoadState(candidates.join("||"), candidates);
  assert.equal(s0.status, "loading");
  assert.equal(s0.index, 0);
  assert.equal(s0.retry, 0);

  // First failure on primary retries primary once
  const s1 = advanceLoadFailure(s0, candidates);
  assert.equal(s1.status, "loading");
  assert.equal(s1.index, 0);
  assert.equal(s1.retry, 1);

  // Second failure on primary advances to fallbackSrc
  const s2 = advanceLoadFailure(s1, candidates);
  assert.equal(s2.status, "loading");
  assert.equal(s2.index, 1);
  assert.equal(s2.retry, 0);

  // Fallback retries once then terminates in error
  const s3 = advanceLoadFailure(s2, candidates);
  assert.equal(s3.status, "loading");
  assert.equal(s3.retry, 1);
  const s4 = advanceLoadFailure(s3, candidates);
  assert.equal(s4.status, "error");

  // Blob URLs skip query-param retry and immediately error when no fallback exists
  const blobOnly = buildCandidateSources("blob:http://localhost/abc");
  const b0 = initialLoadState(blobOnly.join("||"), blobOnly);
  const b1 = advanceLoadFailure(b0, blobOnly);
  assert.equal(b1.status, "error");

  // Skipping same-host retry immediately advances across multi-mirror Word Atlas hosts (no double HTTP 403).
  const multiHost = [
    "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc/public/atlas/thumb/rake.webp",
    "https://raw.githubusercontent.com/designfuchen/word-atlas/abc/public/atlas/thumb/rake.webp",
  ];
  const m0 = initialLoadState(multiHost.join("||"), multiHost);
  const m1 = advanceLoadFailure(m0, multiHost, true);
  assert.equal(m1.status, "loading");
  assert.equal(m1.index, 1);
  assert.equal(m1.retry, 0);

  // Switching to a new src produces a clean loading state (never stuck in prior error!)
  const nextCandidates = buildCandidateSources("https://cdn.example/b.webp");
  const reset = initialLoadState(nextCandidates.join("||"), nextCandidates);
  assert.equal(reset.status, "loading");
  assert.equal(reset.index, 0);
  assert.equal(reset.retry, 0);
});

test("classifyOrientation separates square 1:1 WebPs from 4:3 landscape SVGs/art", () => {
  assert.equal(classifyOrientation(512, 512), "square");
  assert.equal(classifyOrientation(256, 256), "square");
  assert.equal(classifyOrientation(640, 480), "landscape");
  assert.equal(classifyOrientation(1728, 1344), "landscape");
  assert.equal(classifyOrientation(480, 640), "portrait");
  assert.equal(classifyOrientation(0, 480), undefined);
});

test("plateStyleFor is deterministic, diverse within a section, and safe for negative topic indices", () => {
  assert.equal(hashWord("Balloon"), hashWord("  balloon "));
  const neg = plateStyleFor("abandon", -1);
  assert.ok(neg.hue.startsWith("#"));
  assert.ok(neg.accent.startsWith("#"));
  assert.ok(neg.motif.length > 0);

  const hues = new Set(["abandon", "ability", "abstract", "accelerate", "access", "accompany", "account", "accurate"].map((w) => plateStyleFor(w, 0).hue));
  assert.ok(hues.size >= 4, `expected diverse hues within topic=0, got ${hues.size}`);
});

test("Illustration renders loading shimmer for src and editorial bookplate when src is null", () => {
  const imgHtml = renderToStaticMarkup(
    createElement(Illustration, {
      src: "/atlas/img/balloon.webp",
      word: "balloon",
      topic: 2,
      eager: true,
      alt: "balloon 插画",
    }),
  );
  assert.match(imgHtml, /class="illo is-loading"/);
  assert.match(imgHtml, /class="illo-shimmer"/);
  assert.match(imgHtml, /src="\/atlas\/img\/balloon\.webp"/);
  assert.match(imgHtml, /loading="eager"/);

  const plateHtml = renderToStaticMarkup(
    createElement(Illustration, {
      src: null,
      word: "radiant",
      topic: -1,
      pos: "adj.",
      meaning: "灿烂的",
    }),
  );
  assert.match(plateHtml, /class="illo is-plate"/);
  assert.match(plateHtml, /class="plate"/);
  assert.match(plateHtml, /class="plate-art"/);
  assert.match(plateHtml, /class="plate-pos"/);
  assert.match(plateHtml, /class="plate-zh"/);
  assert.match(plateHtml, /--hue:#/);
  assert.match(plateHtml, />radiant</);

  const concealedHtml = renderToStaticMarkup(
    createElement(Illustration, {
      src: null,
      word: "secret",
      concealWord: true,
      pos: "n.",
      meaning: "秘密",
    }),
  );
  assert.doesNotMatch(concealedHtml, /secret/);
  assert.doesNotMatch(concealedHtml, /秘密/);
  assert.match(concealedHtml, /plate-initial">\?</);
});

test("loadedImageCache hydrates Illustration immediately as ok on remount and buildImageFallbackUrl switches jsDelivr mirror", () => {
  clearLoadedImageCache();
  const url = "/local/visual-approved/rb27-radiate-1.webp";
  assert.equal(initialLoadState(url, [url]).status, "loading");
  recordLoadedImage(url, "square");
  const hit = initialLoadState(url, [url]);
  assert.equal(hit.status, "ok");
  assert.equal(hit.orient, "square");
  clearLoadedImageCache();

  assert.equal(
    buildImageFallbackUrl("https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc/public/atlas/thumb/run.webp"),
    "https://fastly.jsdelivr.net/gh/designfuchen/word-atlas@abc/public/atlas/thumb/run.webp",
  );
  assert.equal(buildImageFallbackUrl("/local/visual-approved/rb27-radiate-1.webp"), null);
});

test("buildImageCandidateUrls expands all 4 mirrors including gcore and raw.githubusercontent.com and promotes the winning host", () => {
  resetWinningImageMirror();
  const base = "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/thumb/run.webp";
  const cands = buildImageCandidateUrls(base);
  assert.deepEqual(cands, [
    "https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/thumb/run.webp",
    "https://raw.githubusercontent.com/designfuchen/word-atlas/abc123/public/atlas/thumb/run.webp",
    "https://gcore.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/thumb/run.webp",
    "https://fastly.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/thumb/run.webp",
  ]);

  recordWinningImageMirror("https://gcore.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/thumb/run.webp");
  const promoted = buildImageCandidateUrls(base);
  assert.equal(promoted[0], "https://gcore.jsdelivr.net/gh/designfuchen/word-atlas@abc123/public/atlas/thumb/run.webp");
  assert.equal(promoted.length, 4);

  recordWinningImageMirror("https://raw.githubusercontent.com/designfuchen/word-atlas/abc123/public/atlas/thumb/run.webp");
  assert.equal(
    buildImageCandidateUrls(base)[0],
    "https://raw.githubusercontent.com/designfuchen/word-atlas/abc123/public/atlas/thumb/run.webp",
  );
  resetWinningImageMirror();
});

test("Illustration renders loading bookplate for unextracted packed media URLs", () => {
  const html = renderToStaticMarkup(
    createElement(Illustration, {
      src: "/public-media/img-packs/0.zip#rb27-radiate-1.webp",
      word: "radiate",
      topic: 0,
    }),
  );
  assert.match(html, /class="illo is-plate" data-state="loading"/);
  assert.match(html, /class="plate"/);
});
