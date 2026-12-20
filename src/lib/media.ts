import { unzipSync } from "fflate";
import { IS_PUBLIC_FULL_SITE } from "../config";

const BASE = (import.meta.env?.BASE_URL ?? "/").replace(/\/$/, "") + "/";
const WORD_ATLAS_CDN_RE = /^https:\/\/cdn\.jsdelivr\.net\/gh\/designfuchen\/word-atlas@[^/]+\/public\/atlas\/(.+)$/;
const WORD_ATLAS_ANY_MIRROR_RE = /^https:\/\/(?:cdn|fastly|gcore)\.jsdelivr\.net\/gh\/designfuchen\/word-atlas@([^/]+)\/public\/atlas\/(.+)$|^https:\/\/raw\.githubusercontent\.com\/designfuchen\/word-atlas\/([^/]+)\/public\/atlas\/(.+)$/;
const WORD_ATLAS_MIRROR_BASES = (ref: string, rel: string) => ({
  "cdn.jsdelivr.net": `https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@${ref}/public/atlas/${rel}`,
  "gcore.jsdelivr.net": `https://gcore.jsdelivr.net/gh/designfuchen/word-atlas@${ref}/public/atlas/${rel}`,
  "fastly.jsdelivr.net": `https://fastly.jsdelivr.net/gh/designfuchen/word-atlas@${ref}/public/atlas/${rel}`,
  "raw.githubusercontent.com": `https://raw.githubusercontent.com/designfuchen/word-atlas/${ref}/public/atlas/${rel}`,
});
let preferredImageMirrorHost: keyof ReturnType<typeof WORD_ATLAS_MIRROR_BASES> | null = null;

/** Record the mirror host that actually delivered a Word Atlas image so subsequent cards skip dead hosts immediately. */
export function recordWinningImageMirror(url: string | null | undefined): void {
  if (!url) return;
  try {
    const host = new URL(url).hostname;
    if (
      host === "cdn.jsdelivr.net" ||
      host === "gcore.jsdelivr.net" ||
      host === "fastly.jsdelivr.net" ||
      host === "raw.githubusercontent.com"
    ) {
      preferredImageMirrorHost = host;
    }
  } catch {
    // Ignore relative or blob URLs.
  }
}

export function resetWinningImageMirror(): void {
  preferredImageMirrorHost = null;
}

/** Expand a Word Atlas image URL into a deduplicated 4-mirror failover list (gcore & raw included), prioritizing the session's fastest working host. */
export function buildImageCandidateUrls(primaryUrl: string | null | undefined, fallbackUrl?: string | null): string[] {
  const ordered: string[] = [];
  const push = (u: string | null | undefined) => {
    if (typeof u !== "string") return;
    const t = u.trim();
    if (t && !ordered.includes(t)) ordered.push(t);
  };
  if (primaryUrl) {
    const m = primaryUrl.trim().match(WORD_ATLAS_ANY_MIRROR_RE);
    if (m) {
      const ref = m[1] || m[3];
      const rel = m[2] || m[4];
      const mirrors = WORD_ATLAS_MIRROR_BASES(ref, rel);
      const hosts: (keyof typeof mirrors)[] = [
        "cdn.jsdelivr.net",
        "raw.githubusercontent.com",
        "gcore.jsdelivr.net",
        "fastly.jsdelivr.net",
      ];
      if (preferredImageMirrorHost && hosts.includes(preferredImageMirrorHost)) {
        push(mirrors[preferredImageMirrorHost]);
      }
      for (const h of hosts) push(mirrors[h]);
    } else {
      push(primaryUrl);
    }
  }
  if (fallbackUrl) {
    const m = fallbackUrl.trim().match(WORD_ATLAS_ANY_MIRROR_RE);
    if (m) {
      const ref = m[1] || m[3];
      const rel = m[2] || m[4];
      const mirrors = WORD_ATLAS_MIRROR_BASES(ref, rel);
      push(fallbackUrl);
      push(mirrors["gcore.jsdelivr.net"]);
      push(mirrors["raw.githubusercontent.com"]);
    } else {
      push(fallbackUrl);
    }
  }
  return ordered;
}
const BRAND_ASSETS = ["brand/hero.webp", "brand/empty.webp", "brand/listen.webp", "brand/typing.webp"];
const TOPICS = ["arts", "city", "daily", "economy", "education", "emotion", "environment", "government", "health", "history", "media", "nature", "science", "society", "sport", "technology", "thinking", "travel", "work"];
const CUES = ["correct", "wrong", "flip", "page", "complete", "streak", "start", "tap", "key", "twinkle", "fly", "ignite"];
const AMBIENCE = ["stars", "rain", "sea", "forest", "fire", "voyage", "cafe"];

let media: Map<string, string> | null = null;
let loading: Promise<void> | null = null;

/** Load and validate the deliberately small public media pack once per browser session. */
export async function loadMediaPack(
  onProgress?: (fraction: number, detail: string) => void,
): Promise<void> {
  if (media) {
    onProgress?.(1, "媒体资源已就绪");
    return;
  }
  if (!loading) {
    loading = (async () => {
      const cacheMode: RequestCache = import.meta.env?.DEV ? "no-cache" : "force-cache";
      let zipBytes: Uint8Array;
      if (IS_PUBLIC_FULL_SITE && !import.meta.env?.DEV) {
        let doneParts = 0;
        onProgress?.(0.05, "正在加载媒体资源包 (0/2)…");
        const parts = await Promise.all(
          [0, 1].map(async (idx) => {
            const res = await fetch(`${BASE}resources/vocab-media-${idx}.bin`, { cache: cacheMode });
            if (!res.ok) throw new Error(`媒体资源分片 ${idx} 加载失败（${res.status}）`);
            const bytes = new Uint8Array(await res.arrayBuffer());
            doneParts += 1;
            onProgress?.(0.05 + doneParts * 0.35, `正在加载媒体资源包 (${doneParts}/2)…`);
            return bytes;
          }),
        );
        zipBytes = new Uint8Array(parts[0].byteLength + parts[1].byteLength);
        zipBytes.set(parts[0], 0);
        zipBytes.set(parts[1], parts[0].byteLength);
      } else {
        onProgress?.(0.15, "正在加载媒体资源包…");
        const response = await fetch(BASE + "resources/vocab-media.zip", { cache: cacheMode });
        if (!response.ok) throw new Error("媒体资源包加载失败（" + response.status + "）");
        zipBytes = new Uint8Array(await response.arrayBuffer());
        onProgress?.(0.75, "正在解压媒体资源包…");
      }
      onProgress?.(0.82, "正在解压媒体资源包…");
      const files = unzipSync(zipBytes);
      const manifestBytes = files["media-manifest.json"];
      if (!manifestBytes) throw new Error("媒体资源包缺少清单。");
      const manifest = JSON.parse(new TextDecoder().decode(manifestBytes)) as {
        packVersion: number;
        datasetId: string;
        wordCount: number;
        imageCount: number;
        pronunciationCount: number;
      };
      if (
        manifest.packVersion !== 1 ||
        manifest.datasetId !== "redbook-2027-sample-100" ||
        manifest.wordCount !== 100 ||
        manifest.imageCount !== 100 ||
        manifest.pronunciationCount !== 200
      ) {
        throw new Error("媒体资源包与 100 词样板版本不匹配。");
      }

      const required = [
        ...BRAND_ASSETS,
        ...TOPICS.map((name) => "brand/topic-" + name + ".webp"),
        ...CUES.map((name) => "sfx/" + name + ".mp3"),
        ...AMBIENCE.map((name) => "sfx/amb-" + name + ".mp3"),
        ...Array.from({ length: 100 }, (_, i) => "redbook/audio/" + (i + 1) + "-uk.mp3"),
        ...Array.from({ length: 100 }, (_, i) => "redbook/audio/" + (i + 1) + "-us.mp3"),
      ];
      const missing = required.filter((name) => !files[name]);
      for (let i = 1; i <= 100; i += 1) {
        const stem = "redbook/images/" + String(i).padStart(3, "0");
        if (!files[stem + ".webp"] && !files[stem + ".svg"]) {
          missing.push(stem + ".webp");
        }
      }
      if (missing.length) throw new Error("媒体资源包缺少 " + missing.length + " 个文件。");

      const next = new Map<string, string>();
      for (const [name, bytes] of Object.entries(files)) {
        if (name.endsWith("/") || name === "media-manifest.json") continue;
        const type = name.endsWith(".svg")
          ? "image/svg+xml"
          : name.endsWith(".webp")
            ? "image/webp"
            : name.endsWith(".mp3")
              ? "audio/mpeg"
              : "application/octet-stream";
        const buffer = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(buffer).set(bytes);
        next.set(name, URL.createObjectURL(new Blob([buffer], { type })));
      }
      media = next;
      onProgress?.(1, "媒体资源已就绪");
    })().catch((error) => {
      loading = null;
      throw error;
    });
  }
  await loading;
  onProgress?.(1, "媒体资源已就绪");
}

/** Resolve a packed media path after loadMediaPack has completed. */
export function mediaUrl(path: string): string | null {
  return media?.get(path) ?? null;
}

/** Resolve a packed sample illustration preferring upgraded .webp over legacy .svg. */
export function resolveSampleImageUrl(
  seq: number,
  lookup: (path: string) => string | null = mediaUrl,
): string | null {
  const pad = String(seq).padStart(3, "0");
  return lookup(`redbook/images/${pad}.webp`) ?? lookup(`redbook/images/${pad}.svg`);
}

/** Rewrite Word Atlas full-size image URLs (local or jsDelivr) to their 256px thumbnail equivalent. */
export function toAtlasThumbUrl(imgUrl: string | null): string | null {
  if (!imgUrl) return null;
  if (/\/atlas\/img\/[^/]+\.webp(?:\?.*)?$/i.test(imgUrl)) {
    return imgUrl.replace(/\/atlas\/img\//i, "/atlas/thumb/");
  }
  return imgUrl;
}

/** Build a secondary CDN mirror URL when the primary jsDelivr host stalls or fails. */
export function buildImageFallbackUrl(imgUrl: string | null): string | null {
  if (!imgUrl) return null;
  if (imgUrl.startsWith("https://cdn.jsdelivr.net/")) {
    return imgUrl.replace("https://cdn.jsdelivr.net/", "https://fastly.jsdelivr.net/");
  }
  if (imgUrl.startsWith("https://fastly.jsdelivr.net/")) {
    return imgUrl.replace("https://fastly.jsdelivr.net/", "https://gcore.jsdelivr.net/");
  }
  return null;
}

const prefetchedImageUrls = new Set<string>();
const prefetchQueue: string[] = [];
let activePrefetches = 0;
const MAX_PREFETCH_CONCURRENT = 4;
const MAX_PREFETCH_TRACKED = 4000;

function drainImagePrefetch() {
  if (typeof Image === "undefined") return;
  while (activePrefetches < MAX_PREFETCH_CONCURRENT && prefetchQueue.length > 0) {
    const url = prefetchQueue.shift()!;
    activePrefetches += 1;
    const img = new Image();
    img.decoding = "async";
    const done = () => {
      activePrefetches = Math.max(0, activePrefetches - 1);
      drainImagePrefetch();
    };
    img.onload = done;
    img.onerror = done;
    img.src = url;
  }
}

const PACKED_MEDIA_RE = /^([^#]+\.zip)#([^#]+)$/i;
const packedMediaCache = new Map<string, Map<string, string>>();
const packedMediaPending = new Map<string, Promise<Map<string, string>>>();
const packedReadyListeners = new Map<string, Set<() => void>>();
const warmedPackUrls = new Set<string>();

/** Subscribe to be notified once a packed archive finishes extracting into memory (recovers sibling failed tiles immediately). */
export function onPackedArchiveReady(packUrl: string, listener: () => void): () => void {
  let set = packedReadyListeners.get(packUrl);
  if (!set) {
    set = new Set();
    packedReadyListeners.set(packUrl, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) packedReadyListeners.delete(packUrl);
  };
}

function notifyPackedArchiveReady(packUrl: string): void {
  const set = packedReadyListeners.get(packUrl);
  if (!set) return;
  for (const fn of [...set]) fn();
}

/** Parse a packed media URL of the form `/base/public-media/img-packs/0.zip#entry.webp`. */
export function parsePackedMediaUrl(url: string | null | undefined): { packUrl: string; entry: string } | null {
  if (!url) return null;
  const match = url.trim().match(PACKED_MEDIA_RE);
  if (!match) return null;
  return { packUrl: match[1], entry: match[2] };
}

/** Synchronously resolve a packed media URL if its pack is already extracted; returns original URL if not packed. */
export function peekPackedMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const parsed = parsePackedMediaUrl(url);
  if (!parsed) return url;
  return packedMediaCache.get(parsed.packUrl)?.get(parsed.entry) ?? null;
}

const PACKED_ARCHIVE_TIMEOUT_MS = 22_000;
const MAX_PACKED_CONCURRENT = 6;
let activePackedDownloads = 0;
const packedWaitQueue: (() => void)[] = [];

function acquirePackedSlot(): Promise<void> {
  if (activePackedDownloads < MAX_PACKED_CONCURRENT) {
    activePackedDownloads += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    packedWaitQueue.push(() => {
      activePackedDownloads += 1;
      resolve();
    });
  });
}

function releasePackedSlot(): void {
  activePackedDownloads = Math.max(0, activePackedDownloads - 1);
  const next = packedWaitQueue.shift();
  if (next) next();
}

/** Fetch, unzip (0-overhead stored ZIP), and cache a packed media archive once per session (bounded concurrency + 1 transient retry). */
export async function loadPackedMediaArchive(packUrl: string, forceRetry = false): Promise<Map<string, string>> {
  if (forceRetry) {
    packedMediaCache.delete(packUrl);
    packedMediaPending.delete(packUrl);
  }
  const hit = packedMediaCache.get(packUrl);
  if (hit) return hit;
  let pending = packedMediaPending.get(packUrl);
  if (!pending) {
    pending = (async () => {
      await acquirePackedSlot();
      try {
        let lastErr: unknown;
        for (let attempt = 0; attempt < 2; attempt += 1) {
          const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
          const timer = controller ? setTimeout(() => controller.abort(), PACKED_ARCHIVE_TIMEOUT_MS) : null;
          try {
            const response = await fetch(packUrl, {
              cache: import.meta.env?.DEV || forceRetry || attempt > 0 ? "no-cache" : "force-cache",
              signal: controller?.signal,
            });
            if (!response.ok) throw new Error(`媒体分包加载失败（${response.status}）：${packUrl}`);
            const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
            const entries = new Map<string, string>();
            for (const [name, bytes] of Object.entries(files)) {
              if (name.endsWith("/") || bytes.byteLength === 0) continue;
              const type = name.endsWith(".webp")
                ? "image/webp"
                : name.endsWith(".mp3")
                  ? "audio/mpeg"
                  : name.endsWith(".svg")
                    ? "image/svg+xml"
                    : "application/octet-stream";
              const buffer = new ArrayBuffer(bytes.byteLength);
              new Uint8Array(buffer).set(bytes);
              entries.set(name, URL.createObjectURL(new Blob([buffer], { type })));
            }
            packedMediaCache.set(packUrl, entries);
            notifyPackedArchiveReady(packUrl);
            return entries;
          } catch (err) {
            lastErr = err;
            if (attempt === 0) {
              await new Promise((r) => setTimeout(r, 450));
            }
          } finally {
            if (timer) clearTimeout(timer);
          }
        }
        throw lastErr instanceof Error ? lastErr : new Error(`媒体分包加载失败：${packUrl}`);
      } finally {
        releasePackedSlot();
      }
    })().catch((err) => {
      packedMediaPending.delete(packUrl);
      throw err;
    });
    packedMediaPending.set(packUrl, pending);
  }
  return await pending;
}

/** Resolve a packed media URL asynchronously to its extracted blob: URL (or pass through normal URLs). */
export async function resolvePackedMediaUrl(url: string | null | undefined, forceRetry = false): Promise<string | null> {
  if (!url) return null;
  const parsed = parsePackedMediaUrl(url);
  if (!parsed) return url;
  if (!forceRetry) {
    const hit = packedMediaCache.get(parsed.packUrl)?.get(parsed.entry);
    if (hit) return hit;
  }
  try {
    const entries = await loadPackedMediaArchive(parsed.packUrl, forceRetry);
    return entries.get(parsed.entry) ?? null;
  } catch {
    return null;
  }
}

/** Preload image URLs with bounded concurrency so background warming never starves visible tiles. */
export function prefetchImagesBounded(urls: readonly (string | null | undefined)[]) {
  if (typeof Image === "undefined") return;
  let warmedPacksThisCall = 0;
  for (const raw of urls) {
    if (!raw || raw.startsWith("blob:") || raw.startsWith("data:")) continue;
    const packed = parsePackedMediaUrl(raw);
    if (packed) {
      if (!packedMediaCache.has(packed.packUrl) && !warmedPackUrls.has(packed.packUrl) && warmedPacksThisCall < 2) {
        warmedPackUrls.add(packed.packUrl);
        warmedPacksThisCall += 1;
        void loadPackedMediaArchive(packed.packUrl).catch(() => {
          warmedPackUrls.delete(packed.packUrl);
        });
      }
      continue;
    }
    if (prefetchedImageUrls.has(raw)) continue;
    if (prefetchedImageUrls.size >= MAX_PREFETCH_TRACKED) {
      const oldest = prefetchedImageUrls.values().next().value;
      if (oldest) prefetchedImageUrls.delete(oldest);
    }
    prefetchedImageUrls.add(raw);
    prefetchQueue.push(raw);
  }
  drainImagePrefetch();
}

const LOCAL_APPROVED_IMG_RE = /^\/local\/visual-approved\/(rb27-[a-z0-9-]+\.webp)$/i;
const LOCAL_AUDIO_RE = /^\/local\/audio\/(rb27-[a-z0-9-]+)\/(uk|us)$/i;

/** Resolve self-curated approved artwork: local DEV route in DEV, static /public-media/ on public full site, null otherwise. */
export function resolveLocalApprovedImageUrl(
  localImageUrl: string | null | undefined,
  isDev: boolean,
  isPublicFullSite = false,
  baseUrl = BASE,
): string | null {
  if (!localImageUrl) return null;
  if (isDev) return localImageUrl;
  if (!isPublicFullSite) return null;
  const prefix = baseUrl.replace(/\/$/, "");
  if (localImageUrl.startsWith("/public-media/")) {
    return `${prefix}${localImageUrl}`;
  }
  const match = localImageUrl.match(LOCAL_APPROVED_IMG_RE);
  if (!match) return localImageUrl;
  return `${prefix}/public-media/img/${match[1]}`;
}

/** Prefer local /atlas/ WebP files in DEV (eliminating CDN failures) while preserving jsDelivr URLs in production. */
export function resolveFullCatalogImageUrl(
  imgUrl: string | null,
  isDev: boolean,
  baseUrl = BASE,
): string | null {
  if (!imgUrl) return null;
  if (!isDev) return imgUrl;
  const match = imgUrl.match(WORD_ATLAS_CDN_RE);
  if (!match) return imgUrl;
  const prefix = baseUrl.replace(/\/$/, "");
  return `${prefix}/atlas/${match[1]}`;
}

/** Prefer local /atlas/audio/ in DEV, static /public-media/ on public full site, or jsDelivr CDN in production. */
export function resolveFullCatalogAudioUrl(
  audioUrl: string | null,
  localFallbackUrl: string | null | undefined,
  kind: "uk" | "us" | "ex" | "ex2",
  isDev: boolean,
  baseUrl = BASE,
  isPublicFullSite = false,
): string | null {
  if (audioUrl) {
    if (!isDev) return audioUrl;
    const match = audioUrl.match(WORD_ATLAS_CDN_RE);
    if (!match) return audioUrl;
    const prefix = baseUrl.replace(/\/$/, "");
    return `${prefix}/atlas/${match[1]}`;
  }
  if ((kind === "uk" || kind === "us") && localFallbackUrl) {
    if (isDev) return localFallbackUrl;
    if (isPublicFullSite) {
      const prefix = baseUrl.replace(/\/$/, "");
      if (localFallbackUrl.startsWith("/public-media/")) {
        return `${prefix}${localFallbackUrl}`;
      }
      const match = localFallbackUrl.match(LOCAL_AUDIO_RE);
      if (!match) return localFallbackUrl;
      return `${prefix}/public-media/audio/${match[1]}-${match[2]}.mp3`;
    }
  }
  return null;
}
