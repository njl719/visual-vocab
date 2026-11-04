// 生成 AI 视觉 QA 评审底片：把场景 SVG 按 4×6 网格拼成带标签的 PNG 底片。
// 用法：node scripts/build_qa_sheets.mjs --ids-file <ids.txt> [--out-dir .local/visual-expansion/qa-sheets] [--per-sheet 24]
// ids.txt：每行一个稳定 ID（优先级从上到下）。输出：<out-dir>/sheet-NNN.png + sheet-NNN.json
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const args = process.argv.slice(2);
const getArg = (k, d) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : d;
};
const idsFile = getArg("ids-file");
const outDir = path.resolve(getArg("out-dir", ".local/visual-expansion/qa-sheets"));
const perSheet = Number(getArg("per-sheet", 24));
const COLS = 4;

if (!idsFile) throw new Error("--ids-file required");
const ids = fs.readFileSync(idsFile, "utf8").split(/\r?\n/).map(s => s.trim()).filter(Boolean);

const lexicon = JSON.parse(fs.readFileSync(path.join(ROOT, ".local/visual-expansion/lexicon.json"), "utf8"));
const lexById = new Map(lexicon.map(r => [r.id, r]));

// 收集全部批次 manifest（id → 图路径）
const items = new Map();
const BATCHES = path.join(ROOT, ".local/visual-expansion/batches");
for (const dir of fs.readdirSync(BATCHES).sort()) {
  const m = path.join(BATCHES, dir, "scene-manifest.json");
  if (!fs.existsSync(m)) continue;
  for (const it of JSON.parse(fs.readFileSync(m, "utf8")).items) {
    if (!items.has(it.id)) items.set(it.id, { ...it, _batch: dir });
  }
}

fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1480, height: 1200 }, deviceScaleFactor: 1.5 });

let sheetIdx = 0;
for (let start = 0; start < ids.length; start += perSheet) {
  const chunk = ids.slice(start, start + perSheet).filter(id => items.has(id));
  if (!chunk.length) continue;
  const rows = Math.ceil(chunk.length / COLS);
  const cards = chunk.map(id => {
    const it = items.get(id);
    const lx = lexById.get(id) || {};
    const sense = (it.target_sense || (lx.senses_zh || [])[0] || "");
    const imgPath = path.join(BATCHES, it._batch, it.image).replaceAll("/", "\\");
    return `<figure class="card"><img src="file:///${imgPath}"><figcaption><b>${it.headword}</b><span>${it.pos || ""} ${sense}</span></figcaption></figure>`;
  }).join("\n");

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin: 24px; font-family: "Microsoft YaHei", sans-serif; background: #fff; color: #111; }
  .grid { display: grid; grid-template-columns: repeat(${COLS}, 1fr); gap: 18px; }
  .card { margin: 0; border: 1px solid #ccc; border-radius: 10px; overflow: hidden; }
  .card img { width: 100%; display: block; aspect-ratio: 4/3; object-fit: contain; background: #f5f5f5; }
  figcaption { padding: 8px 10px; font-size: 15px; line-height: 1.35; }
  figcaption b { display: block; font-size: 17px; }
  figcaption span { color: #444; }
  </style></head><body><div class="grid">${cards}</div></body></html>`;

  const htmlFile = path.join(outDir, `sheet-${String(sheetIdx + 1).padStart(3, "0")}.html`);
  fs.writeFileSync(htmlFile, html, "utf8");
  await page.goto("file:///" + htmlFile.replaceAll("\\", "/"));
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(400);
  const png = path.join(outDir, `sheet-${String(sheetIdx + 1).padStart(3, "0")}.png`);
  await page.screenshot({ path: png, fullPage: true });

  const manifest = chunk.map(id => {
    const it = items.get(id);
    const lx = lexById.get(id) || {};
    return {
      word: it.headword, id, pos: it.pos || (lx.pos ?? ""),
      target_sense: it.target_sense || (lx.senses_zh || [])[0] || "",
      memory_cue: it.memory_cue || "", batch: it._batch,
      image: path.join(BATCHES, it._batch, it.image),
    };
  });
  fs.writeFileSync(path.join(outDir, `sheet-${String(sheetIdx + 1).padStart(3, "0")}.json`), JSON.stringify({ sheet: sheetIdx + 1, png, items: manifest }, null, 1), "utf8");
  sheetIdx += 1;
  console.log(`sheet ${sheetIdx}: ${chunk.length} images`);
}
await browser.close();
console.log(JSON.stringify({ sheets: sheetIdx, images: Math.min(ids.length, sheetIdx * perSheet), outDir }));
