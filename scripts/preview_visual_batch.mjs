import { chromium } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const batchDir = path.resolve(process.argv[2] ?? ".local/visual-expansion/batches/b001-0001-0100");
const manifest = JSON.parse(await readFile(path.join(batchDir, "scene-manifest.json"), "utf8"));
const output = path.join(batchDir, "contact-sheet.png");
const firstOrder = manifest.items[0]?.book_order ?? 0;
const lastOrder = manifest.items.at(-1)?.book_order ?? 0;
const title = "Visual Vocab \u00b7 " + manifest.batch + " \u00b7 " +
  String(firstOrder).padStart(4, "0") + "\u2013" + String(lastOrder).padStart(4, "0");
const escapeHtml = (value) => String(value)
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
await mkdir(batchDir, { recursive: true });
const cards = await Promise.all(manifest.items.map(async (item) => {
  const svg = await readFile(path.join(batchDir, item.image));
  const uri = "data:image/svg+xml;base64," + svg.toString("base64");
  return '<figure><img alt="" src="' + uri + '"><figcaption><b>' +
    String(item.book_order).padStart(4, "0") + '</b> ' + escapeHtml(item.headword) +
    '<small>' + escapeHtml(item.group.replaceAll("_", " ")) + '</small></figcaption></figure>';
}));
const html = '<!doctype html><html><head><meta charset="utf-8"><style>' +
  '*{box-sizing:border-box}body{margin:0;padding:26px;background:#f4f1e9;color:#26384a;font-family:Arial,sans-serif}' +
  'h1{font-size:22px;margin:0 0 7px}p{margin:0 0 20px;color:#627080;font-size:13px}' +
  '.grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:13px}' +
  'figure{margin:0;background:#fff;border:1px solid #e4dfd5;border-radius:12px;padding:8px;box-shadow:0 2px 9px #26384a12}' +
  'img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:#fbf8f1;border-radius:8px}' +
  'figcaption{font-size:13px;padding:7px 3px 1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  'figcaption b{color:#9b7852;margin-right:5px}small{display:block;color:#87919a;font-size:10px;margin-top:3px}' +
  '</style></head><body><h1>' + escapeHtml(title) + '</h1>' +
  '<p>100 word-specific semantic scenes · 640 × 480 SVG · answer-free illustrations</p>' +
  '<div class="grid">' + cards.join("") + '</div></body></html>';
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: "load" });
  const result = await page.evaluate(async () => {
    const imgs = [...document.images];
    await Promise.all(imgs.map((img) => img.decode().catch(() => null)));
    return { total: imgs.length, loaded: imgs.filter((img) => img.naturalWidth > 0).length };
  });
  await page.screenshot({ path: output, fullPage: true });
  await writeFile(path.join(batchDir, "contact-sheet.html"), html, "utf8");
  console.log(JSON.stringify({ ...result, output, title, height: await page.locator("body").evaluate((e) => e.scrollHeight) }, null, 2));
  if (result.loaded !== manifest.count) process.exitCode = 2;
} finally {
  await browser.close();
}
