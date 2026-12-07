import { IS_PUBLIC_FULL_SITE } from "../config";

const CACHE_NAME = "vv-6-shell";
const READY_TIMEOUT_MS = 2000;
const CORE_PATHS = IS_PUBLIC_FULL_SITE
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
}

let workerPromise: Promise<boolean> | null = null;

function coreUrls(): string[] {
  const base = new URL(import.meta.env.BASE_URL, window.location.href);
  return CORE_PATHS.map((path) => new URL(path, base).href);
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
    return { supported: false, ready: false, cached: 0, total: urls.length };
  }
  try {
    const cache = await caches.open(CACHE_NAME);
    const hits = await Promise.all(urls.map((url) => cache.match(url)));
    const cached = hits.filter(Boolean).length;
    return {
      supported: true,
      ready: cached === urls.length,
      cached,
      total: urls.length,
    };
  } catch {
    return { supported: false, ready: false, cached: 0, total: urls.length };
  }
}

/** Explicitly verify and cache the app shell, 100-word catalog and complete media pack. */
export async function cacheOfflinePack(): Promise<OfflineCacheStatus> {
  const controlled = await ensureOfflineWorker();
  if (!controlled) {
    throw new Error("离线缓存尚未启用。请使用支持 PWA 的浏览器，通过 HTTPS 打开网站后重试。");
  }

  const cache = await caches.open(CACHE_NAME);
  const urls = [...new Set([...coreUrls(), ...loadedAssetUrls()])];
  for (const url of urls) {
    if (await cache.match(url)) continue;
    const response = await fetch(url, { cache: "reload" });
    if (!response.ok) {
      throw new Error("离线资源下载失败：" + new URL(url).pathname);
    }
    await cache.put(url, response.clone());
  }

  const status = await readOfflineCacheStatus();
  if (!status.ready) {
    throw new Error("离线包尚未完整缓存，请保持网络连接后重试。");
  }
  return status;
}
