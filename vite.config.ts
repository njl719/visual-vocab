import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
// Local-only content is never copied into dist or the public archive.
const jsonCache = new Map<string, { mtimeMs: number; data: Record<string, unknown> }>();

function readCachedJson<T extends Record<string, unknown>>(filePath: string): T | null {
  try {
    const stat = fs.statSync(filePath);
    const hit = jsonCache.get(filePath);
    if (hit && hit.mtimeMs === stat.mtimeMs) return hit.data as T;
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
    jsonCache.set(filePath, { mtimeMs: stat.mtimeMs, data: parsed });
    return parsed;
  } catch {
    return null;
  }
}

function sendCachedStatic(
  req: IncomingMessage,
  res: ServerResponse,
  file: string,
  contentType: string,
  cacheControl = "private, max-age=86400",
) {
  const stat = fs.statSync(file);
  const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", cacheControl);
  res.setHeader("ETag", etag);
  if (req.headers["if-none-match"] === etag) {
    res.statusCode = 304;
    res.end();
    return;
  }
  res.setHeader("Content-Length", stat.size);
  fs.createReadStream(file).pipe(res);
}

function localMedia(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
) {
  const route = (req.url || "").split("?")[0];
  const root = path.resolve(".local");
  // --- 强缓存本地 /atlas/ 缩略图、插画与音频，避免 Vite dev 默认 no-cache 导致滚动重下 ---
  if (req.method === "GET" && /^\/atlas\/(thumb|img|audio)\//.test(route)) {
    const rel = route.replace(/^\/+/, "");
    const pubFile = path.resolve(process.env.VITE_PUBLIC_DIR || "public", rel);
    const pubRoot = path.resolve(process.env.VITE_PUBLIC_DIR || "public", "atlas");
    if (pubFile.startsWith(pubRoot + path.sep) && fs.existsSync(pubFile)) {
      const ext = path.extname(pubFile).toLowerCase();
      const mime = ext === ".webp" ? "image/webp" : ext === ".mp3" ? "audio/mpeg" : ext === ".png" ? "image/png" : "application/octet-stream";
      if (mime === "audio/mpeg") res.setHeader("Accept-Ranges", "bytes");
      sendCachedStatic(req, res, pubFile, mime, "public, max-age=86400, immutable");
      return;
    }
  }
  // --- 扩充词发音：按稳定 ID 取源包音频（audio-map.json 由 build_audio_map.py 生成）---
  const audioById = route.match(/^\/local\/audio\/(rb27-[\w-]+)\/(uk|us)$/);
  if (req.method === "GET" && audioById) {
    try {
      const mapPath = path.join(root, "redbook-2027/audio-map.json");
      const audioMap = readCachedJson<Record<string, Record<string, string>>>(mapPath);
      if (!audioMap) {
        res.statusCode = 404;
        res.end();
        return;
      }
      const entry = audioMap[audioById[1]];
      const stored = entry?.[audioById[2]];
      const file = stored && path.join(root, "redbook-2027/unpacked", stored);
      if (!file || !fs.existsSync(file)) {
        res.statusCode = 404;
        res.end();
        return;
      }
      res.setHeader("Accept-Ranges", "bytes");
      sendCachedStatic(req, res, file, "audio/mpeg", "private, max-age=86400");
    } catch {
      res.statusCode = 500;
      res.end();
    }
    return;
  }
  // --- 经过视觉与语义审核的本地生成插画（仅 DEV，不出 .local；开启 24h 私有缓存避免滚动反复重下）---
  const visualApproved = route.match(/^\/local\/visual-approved\/(rb27-[\w-]+)\.webp$/);
  if (req.method === "GET" && visualApproved) {
    try {
      const file = path.join(root, "image-audit/semantic-promo-20261201/normalized", `${visualApproved[1]}.webp`);
      if (!fs.existsSync(file)) {
        res.statusCode = 404;
        res.end();
        return;
      }
      sendCachedStatic(req, res, file, "image/webp", "private, max-age=86400");
    } catch {
      res.statusCode = 500;
      res.end();
    }
    return;
  }
  // --- 视觉扩充批次 QA 审核通道（仅开发/预览服务器，私有数据不出 .local）---
  // --- 双共识替换图：按账本供图（用户规则 2026-11-04：两会话同意 → 直接放入）---
  const consensus = route.match(/^\/local\/consensus\/(rb27-[\w-]+)\.(webp|png|jpg|jpeg|svg)$/);
  if (req.method === "GET" && consensus) {
    try {
      const ledgerPath = path.join(root, "visual-expansion/consensus-ledger.json");
      const ledger = readCachedJson<Record<string, { image?: string }>>(ledgerPath);
      if (!ledger) {
        res.statusCode = 404;
        res.end();
        return;
      }
      const entry = ledger[consensus[1]];
      const rel = entry?.image;
      // 账本路径相对项目根（.local 的上一级）
      const file = rel && path.join(root, "..", rel);
      if (!file || !fs.existsSync(file)) {
        res.statusCode = 404;
        res.end();
        return;
      }
      const ext = path.extname(file).toLowerCase();
      const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "image/svg+xml";
      sendCachedStatic(req, res, file, mime, "private, max-age=86400");
    } catch {
      res.statusCode = 500;
      res.end();
    }
    return;
  }
  const qaBatch = route.match(/^\/local\/qa-expansion\/batch\/(b\d{3}-\d{4}-\d{4})\/([\w.-]+\.(?:svg|png|jpg|jpeg|webp))$/);
  if (req.method === "GET" && qaBatch) {
    const file = path.join(root, "visual-expansion/batches", qaBatch[1], "images", qaBatch[2]);
    if (!fs.existsSync(file)) {
      res.statusCode = 404;
      res.end();
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "image/svg+xml";
    sendCachedStatic(req, res, file, mime, "private, max-age=3600");
    return;
  }
  if (req.method === "GET" && route === "/local/qa-expansion/index.json") {
    const batchesDir = path.join(root, "visual-expansion/batches");
    const payload: { batches: unknown[]; total: number } = { batches: [], total: 0 };
    try {
      // 预审标记（scripts/qa_triage.py 产出）注入清单，供审核台显示徽标。
      let triage: Record<string, string[]> = {};
      const triagePath = path.join(root, "visual-expansion/qa-triage/triage.json");
      if (fs.existsSync(triagePath)) {
        const t = JSON.parse(fs.readFileSync(triagePath, "utf8"));
        for (const f of t.flags || []) triage[f.id] = f.checks || [];
      }
      // 发音映射（scripts/build_audio_map.py 产出）：词条按 ID 带出发音 URL。
      let audioMap: Record<string, Record<string, string>> = {};
      const audioMapPath = path.join(root, "redbook-2027/audio-map.json");
      if (fs.existsSync(audioMapPath)) {
        audioMap = JSON.parse(fs.readFileSync(audioMapPath, "utf8"));
      }
      // 双共识账本（scripts/apply_consensus_pack.py / CONSENSUS-PROTOCOL.md）：
      // 两会话都同意的替换图 → 覆盖词条图片与线索。
      let consensus: Record<string, { image?: string; memory_cue?: string }> = {};
      const consensusPath = path.join(root, "visual-expansion/consensus-ledger.json");
      if (fs.existsSync(consensusPath)) {
        consensus = JSON.parse(fs.readFileSync(consensusPath, "utf8"));
      }
      for (const dir of fs.readdirSync(batchesDir).sort()) {
        const manifestPath = path.join(batchesDir, dir, "scene-manifest.json");
        if (!fs.existsSync(manifestPath)) continue;
        const data = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        // design_source 来自 scene-design.json（无词条级标记时，整批按其 source 归类）。
        // 2026-11-04 用户仲裁「命中层直接开放」：批次手工设计（b001–015）属命中层，
        // 与 keyword_engine 命中层同等准入；回退层仍由 design_source 精确门禁。
        let designSource: Record<string, string> = {};
        const designPath = path.join(batchesDir, dir, "scene-design.json");
        if (fs.existsSync(designPath)) {
          const design = JSON.parse(fs.readFileSync(designPath, "utf8"));
          const batchDefault = design.source ? "batch_design" : "";
          for (const [w, sc] of Object.entries(design.scenes || {})) {
            designSource[w] = (sc as { design_source?: string }).design_source || batchDefault;
          }
        }
        const items = (data.items || []).map((it: { image?: string; id?: string; headword?: string; memory_cue?: string }) => {
          const cons = it.id ? consensus[it.id] : undefined;
          return {
          ...it,
          image: cons?.image ? `/local/consensus/${it.id}.${cons.image.split(".").pop()}` : it.image ? `/local/qa-expansion/batch/${dir}/${path.basename(it.image)}` : null,
          memory_cue: cons?.memory_cue || it.memory_cue,
          triage: (it.id && triage[it.id]) || [],
          consensus: cons ? true : undefined,
          design_source: (it.headword && designSource[it.headword.toLowerCase()]) || "",
          uk: it.id && audioMap[it.id]?.uk ? `/local/audio/${it.id}/uk` : null,
          us: it.id && audioMap[it.id]?.us ? `/local/audio/${it.id}/us` : null,
          };
        });
        payload.batches.push({ batch: dir, semantic_review_status: data.semantic_review_status, default_learning_enabled: data.default_learning_enabled === true, items });
        payload.total += items.length;
      }
    } catch {
      res.statusCode = 500;
      res.end();
      return;
    }
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "private, no-store");
    res.end(JSON.stringify(payload));
    return;
  }
  if (req.method === "POST" && route === "/local/qa-expansion/verdicts") {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size <= 8_000_000) chunks.push(c);
    });
    req.on("end", () => {
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        const outDir = path.join(root, "visual-expansion/qa-triage");
        fs.mkdirSync(outDir, { recursive: true });
        const file = path.join(outDir, "app-verdicts.json");
        fs.writeFileSync(file, JSON.stringify(parsed, null, 2), "utf8");
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ ok: true, saved: file }));
      } catch {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false }));
      }
    });
    return;
  }
  if (route === "/local/catalog.json") {
    const file = path.join(root, "catalog.json");
    if (!fs.existsSync(file)) {
      res.statusCode = 404;
      res.end();
      return;
    }
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    fs.createReadStream(file).pipe(res);
    return;
  }
  if (req.method === "GET" && route === "/local/redbook/full-catalog.json") {
    const file = path.join(root, "redbook-2027/app-catalog-6529.json");
    if (!fs.existsSync(file)) {
      res.statusCode = 404;
      res.end();
      return;
    }
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "private, no-store");
    fs.createReadStream(file).pipe(res);
    return;
  }
  const match = route.match(
    /^\/local\/media\/(image|uk|us|sentence)\/(\d{1,5})$/,
  );
  if (!match) {
    next();
    return;
  }
  try {
    const map = JSON.parse(
      fs.readFileSync(path.join(root, "media-map.json"), "utf8"),
    );
    const stored = map[match[2]]?.[match[1]];
    const file =
      typeof stored === "string"
        ? path.isAbsolute(stored)
          ? stored
          : path.resolve(root, stored)
        : undefined;
    if (!file || !fs.existsSync(file)) {
      res.statusCode = 404;
      res.end();
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const types: Record<string, string> = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
      ".svg": "image/svg+xml",
      ".wav": "audio/wav",
      ".mp3": "audio/mpeg",
      ".m4a": "audio/mp4",
    };
    let mime = types[ext];
    if (!mime) {
      // APKG 媒体以纯数字名存储、无扩展名；按魔数识别 MP3（ID3 或 MPEG 帧头）。
      const head = Buffer.alloc(4);
      const fd = fs.openSync(file, "r");
      try {
        fs.readSync(fd, head, 0, 4, 0);
      } finally {
        fs.closeSync(fd);
      }
      if (head.subarray(0, 3).toString("latin1") === "ID3" || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)) {
        mime = "audio/mpeg";
      }
    }
    res.setHeader("Content-Type", mime || "application/octet-stream");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Accept-Ranges", "bytes");
    const size = fs.statSync(file).size;
    const range = req.headers.range;
    if (range) {
      const r = range.match(/^bytes=(\d+)-(\d*)$/);
      const start = r ? Number(r[1]) : -1;
      const end = r && r[2] ? Math.min(Number(r[2]), size - 1) : size - 1;
      if (start < 0 || start > end || start >= size) {
        res.statusCode = 416;
        res.setHeader("Content-Range", `bytes */${size}`);
        res.end();
        return;
      }
      res.statusCode = 206;
      res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
      res.setHeader("Content-Length", end - start + 1);
      fs.createReadStream(file, { start, end }).pipe(res);
    } else {
      res.setHeader("Content-Length", size);
      fs.createReadStream(file).pipe(res);
    }
  } catch {
    res.statusCode = 404;
    res.end();
  }
}
export default defineConfig(({ command }) => ({
  resolve: {
    alias: command === "serve" || process.env.VITE_USE_APPDEPLOY_MOCK === "true"
      ? [{ find: "@appdeploy/client", replacement: path.resolve("src/lib/appdeploy-client.mock.ts") }]
      : [],
  },
  // Deploy under a sub-path with ATLAS_BASE=/words/ npm run build
  base: process.env.ATLAS_BASE || "/",
  publicDir: process.env.VITE_PUBLIC_DIR || "public",
  plugins: [
    react(),
    {
      name: "private-local-library",
      configureServer(server) {
        server.middlewares.use(localMedia);
      },
      configurePreviewServer(server) {
        server.middlewares.use(localMedia);
      },
    },
    {
      name: "emit-shell-assets-manifest",
      apply: "build",
      writeBundle(options, bundle) {
        const outDir = options.dir || process.env.APPDEPLOY_VITE_OUT_DIR || "dist";
        const assets = Object.keys(bundle)
          .map((file) => file.replace(/\\/g, "/"))
          .filter((file) => /^assets\/.+\.(?:js|css)$/i.test(file))
          .sort();
        fs.writeFileSync(
          path.join(outDir, "shell-assets.json"),
          JSON.stringify({ version: 1, assets }, null, 2) + "\n",
          "utf8",
        );
      },
    },
  ],
  server: { port: 5188, strictPort: true, watch: { ignored: ["**/.local/**", "**/public/redbook/**"] } },
  preview: { port: 5188, strictPort: true },
  build: {
    outDir: process.env.APPDEPLOY_VITE_OUT_DIR || "dist",
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, "/");
          if (
            norm.includes("/node_modules/react/") ||
            norm.includes("/node_modules/react-dom/") ||
            norm.includes("/node_modules/scheduler/")
          ) {
            return "react-vendor";
          }
          if (norm.includes("/node_modules/lucide-react/")) {
            return "icons-vendor";
          }
          if (
            norm.includes("/node_modules/ts-fsrs/") ||
            norm.includes("/node_modules/fflate/")
          ) {
            return "core-vendor";
          }
          return undefined;
        },
      },
    },
  },
}));
