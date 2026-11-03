import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { rename, rm } from "node:fs/promises";
import { createZstdDecompress } from "node:zlib";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const [input, output, expectedBytesArg, expectedShaArg] = process.argv.slice(2);
if (!input || !output || !expectedBytesArg || !expectedShaArg) {
  console.error(
    "Usage: node scripts/decompress_redbook_db.mjs <input.zst> <output.db> <expected-bytes> <expected-sha256>",
  );
  process.exit(2);
}

const expectedBytes = Number(expectedBytesArg);
const expectedSha = expectedShaArg.toLowerCase();
if (!Number.isSafeInteger(expectedBytes) || expectedBytes <= 0 || !/^[a-f0-9]{64}$/.test(expectedSha)) {
  console.error("Invalid expected size or SHA-256.");
  process.exit(2);
}

const temporary = output + ".tmp";
const digest = createHash("sha256");
let bytes = 0;
const meter = new Transform({
  transform(chunk, _encoding, callback) {
    bytes += chunk.length;
    digest.update(chunk);
    callback(null, chunk);
  },
});

try {
  await pipeline(
    createReadStream(input),
    createZstdDecompress(),
    meter,
    createWriteStream(temporary),
  );
  const actualSha = digest.digest("hex");
  if (bytes !== expectedBytes || actualSha !== expectedSha) {
    await rm(temporary, { force: true });
    throw new Error(
      `decompressed database mismatch: bytes ${bytes}/${expectedBytes}, SHA-256 ${actualSha}/${expectedSha}`,
    );
  }
  await rename(temporary, output);
  console.log(`DECOMPRESSED_BYTES=${bytes}`);
  console.log(`DECOMPRESSED_SHA256=${actualSha}`);
  console.log(`OUTPUT=${output}`);
  console.log("OFFICIAL_MEMBER_CHECK=PASS");
} catch (error) {
  await rm(temporary, { force: true });
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
