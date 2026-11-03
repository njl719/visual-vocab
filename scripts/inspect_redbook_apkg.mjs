import { Apkg, Unpack } from "anki-apkg-parser";
import { DatabaseSync } from "node:sqlite";
import { mkdir, open, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(process.cwd());
const core = path.resolve(process.argv[2] ?? ".local/redbook-2027/core");
const reportPath = path.resolve(
  process.argv[3] ?? ".local/redbook-2027/apkg-inspection.json",
);
const databasePath = path.join(core, "collection.anki21b");
const compressedPath = databasePath + ".zst";
const temporaryDatabasePath = databasePath + ".decompressed.partial";

async function decompressDatabase() {
  const existing = await stat(databasePath);
  if (existing.size > 100_000_000) return;

  const handle = await open(databasePath, "r");
  const magic = Buffer.alloc(4);
  try {
    await handle.read(magic, 0, 4, 0);
  } finally {
    await handle.close();
  }

  if (!magic.equals(Buffer.from([0x28, 0xb5, 0x2f, 0xfd]))) {
    throw new Error("collection.anki21b is neither a large SQLite database nor a Zstandard frame");
  }

  await rename(databasePath, compressedPath);
  const result = await new Unpack().unzstdFile(compressedPath, temporaryDatabasePath);
  if (!result) {
    await rename(compressedPath, databasePath);
    throw new Error("Zstandard decompression failed");
  }
  await rename(temporaryDatabasePath, databasePath);
}

function replaceAnkiUnicaseCollation(file) {
  const db = new DatabaseSync(file, { defensive: false });
  try {
    db.exec(
      "PRAGMA writable_schema = ON; " +
      "UPDATE sqlite_master SET sql = replace(sql, 'COLLATE unicase', 'COLLATE NOCASE') " +
      "WHERE sql LIKE '%COLLATE unicase%'; " +
      "PRAGMA writable_schema = RESET; REINDEX NOCASE;",
    );
  } finally {
    db.close();
  }
}

function stripHtml(value) {
  return String(value ?? "")
    .replace(/<br\s*\/?\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

await mkdir(core, { recursive: true });
await decompressDatabase();
replaceAnkiUnicaseCollation(databasePath);

const apkg = new Apkg(core);
const db = await apkg.getDb();

try {
  const [notes, models, media, collection] = await Promise.all([
    db.getNotes(),
    db.getModels(),
    apkg.getMedia(),
    db.getCollection(),
  ]);

  const notesByModel = new Map();
  for (const note of notes) {
    const key = String(note.mid);
    const group = notesByModel.get(key) ?? [];
    group.push(note);
    notesByModel.set(key, group);
  }

  const modelSummary = Object.entries(models).map(([id, model]) => ({
    id,
    name: model.name,
    fields: (model.flds ?? []).map((field) => field.name),
    templateCount: (model.tmpls ?? []).length,
    noteCount: (notesByModel.get(String(id)) ?? []).length,
  }));

  const examples = [];
  for (const [id, model] of Object.entries(models)) {
    const fields = model.flds ?? [];
    for (const note of (notesByModel.get(String(id)) ?? []).slice(0, 3)) {
      const values = note.flds.split("\x1f");
      examples.push({
        model: model.name,
        fields: Object.fromEntries(
          fields.map((field, index) => [
            field.name,
            stripHtml(values[index]).slice(0, 180),
          ]),
        ),
        tags: note.tags,
        cardCount: note.cards.length,
      });
    }
  }

  const mediaExtensions = {};
  for (const filename of Object.values(media)) {
    const ext = (filename.match(/\.[^.]+$/)?.[0] ?? "(no extension)").toLowerCase();
    mediaExtensions[ext] = (mediaExtensions[ext] ?? 0) + 1;
  }

  const report = {
    source: "CHNragdoll/anki-pipeline 2026-10-24 inline-examples APKG",
    apkg: "2027-RedBook-Full-Unified-Inline-Examples-20261024.apkg",
    packageSha256: "fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58",
    noteCount: notes.length,
    cardCount: notes.reduce((sum, note) => sum + note.cards.length, 0),
    modelCount: modelSummary.length,
    mediaCount: Object.keys(media).length,
    mediaExtensions,
    modelSummary,
    examples,
    collectionVersion: collection.ver,
    deckNames: Object.values(collection.decks ?? {}).map((deck) => deck.name),
  };

  await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  console.log(JSON.stringify({
    noteCount: report.noteCount,
    cardCount: report.cardCount,
    modelCount: report.modelCount,
    mediaCount: report.mediaCount,
    mediaExtensions,
    modelSummary,
    examples,
    reportPath: path.relative(root, reportPath),
  }, null, 2));
} finally {
  await db.close();
}
