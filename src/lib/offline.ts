import { IS_PUBLIC_FULL_SITE } from "../config";

/** Must stay identical to `VERSION` in `public/sw.js` (enforced by `offline.test.ts`). */
export const SW_CACHE_VERSION = "vv-12";
export const SW_SHELL_CACHE = `${SW_CACHE_VERSION}-shell`;
export const SHELL_ASSETS_PATH = "shell-assets.json";
const READY_TIMEOUT_MS = 2000;

export const CORE_PATHS: readonly string[] = IS_PUBLIC_FULL_SITE
  ? [
      "index.html",
      "manifest.webmanifest",
      "favicon.svg",
      "public-catalog/manifest.json",
      "resources/vocab-media-0.bin",
      "resources/vocab-media-1.bin",
    ]
  : [
      "index.html",
      "manifest.webmanifest",
      "favicon.svg",
      "redbook/catalog.json",
      "resources/vocab-media.zip",
    ];

export interface OfflineCacheStatus {
  supported: boolean;
  ready: boolean;
  cached: number;
  total: number;
  version: string;
  usageBytes?: number;
  quotaBytes?: number;
}

let workerPromise: Promise<boolean> | null = null;

function appBaseUrl(): URL {
  return new URL(import.meta.env?.BASE_URL ?? "/", window.location.href);
}

function coreUrls(): string[] {
  const base = appBaseUrl();
  return CORE_PATHS.map((path) => new URL(path, base).href);
}

/** Validate and normalize same-origin JS/CSS chunk paths from `shell-assets.json`. */
export function parseShellAssetPaths(payload: unknown): string[] {
  if (!payload || typeof payload !== "object") return [];
  const raw = (payload as { assets?: unknown }).assets;
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const clean = item.trim().replace(/^\/+/, "");
    if (!clean || clean.includes("..") || /^https?:/i.test(clean)) continue;
    if (!/^assets\/[^?#]+\.(?:js|css)$/i.test(clean)) continue;
    if (seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

/** Format byte counts cleanly for offline storage readout in settings. */
export function formatStorageBytes(bytes: number | undefined): string | null {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) return null;
  if (bytes < 1024 * 1024) return `${Math.max(0.1, bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function loadedAssetUrls(): string[] {
  return performance
    .getEntriesByType("resource")
    .map((entry) => {
      try {
        return new URL(entry.name, window.location.href);
      } catch {
        return null;
      }
    })
    .filter(
      (url): url is URL =>
        !!url && url.origin === window.location.origin && url.pathname.includes("/assets/"),
    )
    .map((url) => url.href);
}

async function readCachedShellAssetUrls(cache: Cache): Promise<string[]> {
  const base = appBaseUrl();
  const manifestUrl = new URL(SHELL_ASSETS_PATH, base).href;
  try {
    const hit = await cache.match(manifestUrl);
    if (!hit) return [];
    const paths = parseShellAssetPaths(await hit.clone().json());
    return paths.map((rel) => new URL(rel, base).href);
  } catch {
    return [];
  }
}

async function fetchAndCacheShellAssetUrls(cache: Cache): Promise<string[]> {
  const base = appBaseUrl();
  const manifestUrl = new URL(SHELL_ASSETS_PATH, base).href;
  try {
    const res = await fetch(manifestUrl, { cache: "reload" });
    if (res.ok) {
      await cache.put(manifestUrl, res.clone());
      const paths = parseShellAssetPaths(await res.json());
      return paths.map((rel) => new URL(rel, base).href);
    }
  } catch {
    // Fall back to cached manifest or currently loaded assets if unavailable.
  }
  return readCachedShellAssetUrls(cache);
}

async function readStorageEstimate(): Promise<{ usageBytes?: number; quotaBytes?: number }> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) return {};
  try {
    const est = await navigator.storage.estimate();
    return {
      usageBytes: typeof est.usage === "number" ? est.usage : undefined,
      quotaBytes: typeof est.quota === "number" ? est.quota : undefined,
    };
  } catch {
    return {};
  }
}

/** Register the offline worker with bounded readiness wait so slow networks never stall boot. */
export function ensureOfflineWorker(): Promise<boolean> {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
    return Promise.resolve(false);
  }
  if (!workerPromise) {
    workerPromise = (async () => {
      try {
        await navigator.serviceWorker.register(import.meta.env.BASE_URL + "sw.js", {
          updateViaCache: "none",
        });
        const ready = await Promise.race([
          navigator.serviceWorker.ready.then(() => true),
          new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), READY_TIMEOUT_MS)),
        ]);
        if (!ready) return !!navigator.serviceWorker.controller;
        if (navigator.serviceWorker.controller) return true;

        return await new Promise<boolean>((resolve) => {
          let timer = 0;
          const finish = (controlled: boolean) => {
            window.clearTimeout(timer);
            navigator.serviceWorker.removeEventListener("controllerchange", onChange);
            resolve(controlled);
          };
          const onChange = () => finish(true);
          timer = window.setTimeout(
            () => finish(!!navigator.serviceWorker.controller),
            READY_TIMEOUT_MS,
          );
          navigator.serviceWorker.addEventListener("controllerchange", onChange, {
            once: true,
          });
          if (navigator.serviceWorker.controller) finish(true);
        });
      } catch {
        return false;
      }
    })();
  }
  return workerPromise;
}

export async function readOfflineCacheStatus(): Promise<OfflineCacheStatus> {
  const supported =
    import.meta.env.PROD && "serviceWorker" in navigator && "caches" in window;
  const urls = coreUrls();
  if (!supported) {
    return { supported: false, ready: false, cached: 0, total: urls.length, version: SW_CACHE_VERSION };
  }
  try {
    const [cache, storage] = await Promise.all([caches.open(SW_SHELL_CACHE), readStorageEstimate()]);
    const shellAssetUrls = await readCachedShellAssetUrls(cache);
    const allUrls = [...new Set([...urls, ...shellAssetUrls])];
    const hits = await Promise.all(allUrls.map((url) => cache.match(url)));
    const cached = hits.filter(Boolean).length;
    return {
      supported: true,
      ready: cached === allUrls.length && allUrls.length >= urls.length,
      cached,
      total: allUrls.length,
      version: SW_CACHE_VERSION,
      ...storage,
    };
  } catch {
    return { supported: false, ready: false, cached: 0, total: urls.length, version: SW_CACHE_VERSION };
  }
}

/** Explicitly verify and cache the app shell, all split route chunks, and base media pack. */
export async function cacheOfflinePack(): Promise<OfflineCacheStatus> {
  const controlled = await ensureOfflineWorker();
  if (!controlled) {
    throw new Error("离线缓存尚未启用。请使用支持 PWA 的浏览器，通过 HTTPS 打开网站后重试。");
  }

  const cache = await caches.open(SW_SHELL_CACHE);
  const shellAssetUrls = await fetchAndCacheShellAssetUrls(cache);
  const urls = [...new Set([...coreUrls(), ...shellAssetUrls, ...loadedAssetUrls()])];
  const CONCURRENCY = 6;
  for (let i = 0; i < urls.length; i += CONCURRENCY) {
    const batch = urls.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (url) => {
        if (await cache.match(url)) return;
        const response = await fetch(url, { cache: "reload" });
        if (!response.ok) {
          throw new Error("离线资源下载失败：" + new URL(url).pathname);
        }
        await cache.put(url, response.clone());
      }),
    );
  }

  const status = await readOfflineCacheStatus();
  if (!status.ready) {
    throw new Error("离线包尚未完整缓存，请保持网络连接后重试。");
  }
  return status;
}
