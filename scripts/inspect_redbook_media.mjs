import { Apkg } from "anki-apkg-parser";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { existsSync } from "node:fs";

const [folderArg, outputArg] = process.argv.slice(2);
const folder = path.resolve(folderArg ?? ".local/redbook-2027/unpacked");
const output = path.resolve(outputArg ?? ".local/redbook-2027/media-index.json");
const apkg = new Apkg(folder);
const media = await apkg.getMedia();
const entries = Object.entries(media);
const extensions = {};
let missing = 0;
for (const [id, name] of entries) {
  const ext = path.extname(name).toLowerCase() || "(none)";
  extensions[ext] = (extensions[ext] ?? 0) + 1;
  if (!existsSync(path.join(folder, id))) missing++;
}
const report = {
  source_folder: folder,
  media_count: entries.length,
  missing_numeric_files: missing,
  extensions,
  media,
};
await writeFile(output, JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify({
  media_count: entries.length,
  missing_numeric_files: missing,
  extensions,
  report: output,
}, null, 2));
if (missing !== 0) process.exitCode = 1;
