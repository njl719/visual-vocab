import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseURL = process.env.VV_TEST_URL || "http://127.0.0.1:5201/#/learn";
const settings = {
  accent: "uk",
  autoplay: false,
  dailyNew: 2,
  retention: 0.9,
  theme: "light",
  sfx: false,
  spell: true,
  startLevel: 0,
  onboarded: true,
  dataset: "private",
  ambience: "off",
  ambienceVolume: 0,
  splash: false,
};

const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript((value) => {
      localStorage.clear();
      localStorage.setItem("word-atlas:settings", JSON.stringify(value));
    }, settings);
    await page.goto(baseURL, { waitUntil: "domcontentloaded" });
    await page.getByText("初次见面", { exact: false }).waitFor({ timeout: 30000 });

    const fontFamily = await page.locator(".headword").first().evaluate((el) => getComputedStyle(el).fontFamily);
    assert.match(fontFamily, /Avenir Next|SF Pro Display|Segoe UI|Roboto/);

    const artwork = page.locator(".entry-art .illo");
    await artwork.locator("img").waitFor({ state: "visible" });
    const artworkMetrics = await artwork.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const img = el.querySelector("img");
      return { ratio: rect.width / rect.height, fit: getComputedStyle(img).objectFit, naturalRatio: img.naturalWidth / img.naturalHeight, width: rect.width, right: rect.right };
    });
    const isKnownRatio = (r) => Math.abs(r - 1) < 0.04 || Math.abs(r - 4 / 3) < 0.04;
    assert.ok(isKnownRatio(artworkMetrics.ratio), `learning artwork container must be 1:1 or 4:3, got ${artworkMetrics.ratio}`);
    assert.ok(isKnownRatio(artworkMetrics.naturalRatio), `source artwork must retain 1:1 or 4:3 ratio, got ${artworkMetrics.naturalRatio}`);
    assert.ok(Math.abs(artworkMetrics.ratio - artworkMetrics.naturalRatio) < 0.05, "container ratio must match natural artwork ratio without distortion");
    if (Math.abs(artworkMetrics.ratio - artworkMetrics.naturalRatio) >= 0.02) {
      assert.equal(artworkMetrics.fit, "contain", "learning artwork must not crop mismatched ratios");
    }
    assert.ok(artworkMetrics.right <= viewport.width + 1, "artwork must stay within the viewport");

    const known = page.getByRole("button", { name: "认识", exact: true });
    const forgot = page.getByRole("button", { name: "记错了", exact: true });
    await known.waitFor({ state: "visible" });
    await forgot.waitFor({ state: "visible" });

    const bounds = await Promise.all([known, forgot].map((button) => button.boundingBox()));
    assert.ok(bounds.every(Boolean));
    const [a, b] = bounds;
    const separated =
      a.x + a.width <= b.x + 2 ||
      b.x + b.width <= a.x + 2 ||
      a.y + a.height <= b.y + 2 ||
      b.y + b.height <= a.y + 2;
    assert.ok(separated, `rating buttons must not overlap: known=${JSON.stringify(a)} forgot=${JSON.stringify(b)}`);
    assert.ok(a.x >= -1 && a.x + a.width <= viewport.width + 1, "known button must stay inside the viewport");
    assert.ok(b.x >= -1 && b.x + b.width <= viewport.width + 1, "forgot button must stay inside the viewport");

    await known.click();
    await page.waitForFunction(() => {
      const p = JSON.parse(localStorage.getItem("word-atlas:v2:redbook-2027-sample-100") || "{}");
      return p.session?.index === 1 && Object.values(p.session?.selfRated || {}).includes("known");
    }, { timeout: 10000 });

    await forgot.click();
    await page.waitForFunction(() => {
      const p = JSON.parse(localStorage.getItem("word-atlas:v2:redbook-2027-sample-100") || "{}");
      const ratings = p.session?.selfRated || {};
      const forgottenId = Object.entries(ratings).find(([, rating]) => rating === "forgot")?.[0];
      const currentStep = p.session?.steps?.[p.session?.index];
      return p.session?.index === 2 && Object.values(ratings).includes("known") && !!forgottenId && currentStep?.id === forgottenId;
    }, { timeout: 10000 });

    const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem("word-atlas:v2:redbook-2027-sample-100") || "{}"));
    assert.equal(Object.keys(persisted.cards || {}).length, 0, "self-assessment must not create or alter FSRS cards");
    assert.deepEqual(Object.values(persisted.session.selfRated).sort(), ["forgot", "known"]);
    assert.equal(errors.length, 0, errors.join("\n"));

    console.log(`PASS ${viewport.width}x${viewport.height}: font=${fontFamily}; 认识/记错了 persisted; forgotten word prioritized; no FSRS mutation; buttons in viewport`);
    await context.close();
  }
} finally {
  await browser.close();
}
