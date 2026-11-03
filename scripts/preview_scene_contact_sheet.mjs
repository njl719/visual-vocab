import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";

const baseUrl = process.env.VITE_PREVIEW_URL ?? "http://127.0.0.1:5201";
const output = path.resolve(".local/redbook-2027/scene-contact-sheet.png");
const catalog = JSON.parse(await readFile(".local/catalog.json", "utf8"));
const words = catalog.words;
await mkdir(path.dirname(output), { recursive: true });
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 2200 }, deviceScaleFactor: 1 });
  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  const cards = words.map((word, i) =>
    '<figure><img alt="' + word.word + '" src="' + baseUrl + '/local/media/image/' + (i + 1) + '">' +
    '<figcaption><b>' + String(i + 1).padStart(3, "0") + '</b> ' + word.word + '</figcaption></figure>'
  ).join("");
  const html = '<!doctype html><html><head><style>' +
    '*{box-sizing:border-box}body{margin:0;padding:28px;background:#f5f2eb;color:#26384a;font-family:Arial,sans-serif}' +
    'h1{font-size:24px;margin:0 0 18px}.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:14px}' +
    'figure{margin:0;background:white;border-radius:12px;padding:8px;box-shadow:0 2px 10px #26384a14}' +
    'img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:#fbf8f1;border-radius:8px}' +
    'figcaption{font-size:13px;text-align:center;padding:8px 2px 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    'figcaption b{color:#9b7852;margin-right:5px}' +
    '</style></head><body><h1>Visual Vocab · 2027 Redbook · 100 scene illustrations</h1><div class="grid">' +
    cards + '</div></body></html>';
  await page.setContent(html, { waitUntil: "load" });
  const result = await page.evaluate(async () => {
    const imgs = [...document.images];
    await Promise.all(imgs.map((img) => img.decode().catch(() => null)));
    return { total: imgs.length, loaded: imgs.filter((img) => img.naturalWidth > 0).length, failed: imgs.filter((img) => img.naturalWidth === 0).map((img) => img.src) };
  });
  await page.screenshot({ path: output, fullPage: true });
  console.log(JSON.stringify({ ...result, output }, null, 2));
  if (result.loaded !== words.length) process.exitCode = 2;
} finally {
  await browser.close();
}
