// 词光 Visual Vocab service worker
// 仅缓存公开静态资源；账号进度与认证/API 响应永不进入 Cache Storage。
const VERSION = "vv-8";
const SHELL_CACHE = VERSION + "-shell";
const MEDIA_CACHE = VERSION + "-media";
const LOCAL_CACHE = VERSION + "-local";
const MAX_MEDIA_ENTRIES = 3500;
const TRUSTED_MEDIA_HOSTS = new Set([
  "cdn.jsdelivr.net",
  "fastly.jsdelivr.net",
  "gcore.jsdelivr.net",
]);

function scopeRelativePath(url) {
  const scopePath = new URL(self.registration.scope).pathname;
  if (scopePath !== "/" && url.pathname.startsWith(scopePath)) {
    return "/" + url.pathname.slice(scopePath.length);
  }
  return url.pathname;
}

async function precacheShell() {
  const cache = await caches.open(SHELL_CACHE);
  const scope = self.registration.scope;
  const indexUrl = new URL("index.html", scope);
  const shellAssetsUrl = new URL("shell-assets.json", scope);
  // Keep install lightweight so slow mobile networks never hang boot; vocab-media caches on demand / via cacheOfflinePack.
  const urls = [
    indexUrl.href,
    new URL("manifest.webmanifest", scope).href,
    new URL("favicon.svg", scope).href,
  ];

  try {
    const response = await fetch(indexUrl.href, { cache: "reload" });
    if (response.ok) {
      await cache.put(indexUrl.href, response.clone());
      const html = await response.text();
      for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
        const asset = new URL(match[1], indexUrl.href);
        if (asset.origin === self.location.origin && asset.pathname.includes("/assets/")) {
          urls.push(asset.href);
        }
      }
    }
  } catch {
    // Keep installation usable when an optional shell asset cannot be fetched.
  }

  try {
    const manifestRes = await fetch(shellAssetsUrl.href, { cache: "reload" });
    if (manifestRes.ok) {
      await cache.put(shellAssetsUrl.href, manifestRes.clone());
      const data = await manifestRes.json();
      if (data && Array.isArray(data.assets)) {
        for (const rel of data.assets) {
          if (typeof rel !== "string" || !rel.trim()) continue;
          const asset = new URL(rel.replace(/^\/+/, ""), scope);
          if (asset.origin === self.location.origin && asset.pathname.includes("/assets/")) {
            urls.push(asset.href);
          }
        }
      }
    }
  } catch {
    // Optional manifest absent in dev or transiently unavailable.
  }

  await Promise.allSettled(
    [...new Set(urls)].map(async (url) => {
      if (await cache.match(url)) return;
      const response = await fetch(url);
      if (response.ok) await cache.put(url, response.clone());
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      await precacheShell();
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function networkFirst(request, cacheName, fallbackPath) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    const hit = (await cache.match(request)) || (fallbackPath && (await cache.match(fallbackPath)));
    if (hit) return hit;
    throw new Error("offline and not cached");
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const refresh = fetch(request)
    .then(async (response) => {
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })
    .catch(() => {
      if (hit) return hit;
      throw new Error("offline and not cached");
    });
  return hit || refresh;
}

async function cacheFirstBounded(request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok || response.type === "opaque") {
    await cache.put(request, response.clone());
    // Periodically trim oldest entries to keep mobile Cache Storage well within quota.
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
      const drop = keys.length - Math.floor(maxEntries * 0.85);
      await Promise.all(keys.slice(0, drop).map((k) => cache.delete(k)));
    }
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    if (
      TRUSTED_MEDIA_HOSTS.has(url.hostname) &&
      url.pathname.includes("/word-atlas@") &&
      /\.(webp|mp3|png|jpg|jpeg)$/i.test(url.pathname)
    ) {
      event.respondWith(cacheFirstBounded(request, MEDIA_CACHE, MAX_MEDIA_ENTRIES));
    }
    return;
  }

  const relPath = scopeRelativePath(url);

  // Never cache authentication, user progress, or API responses.
  if (
    relPath.startsWith("/api/") ||
    relPath.startsWith("/__appdeploy/") ||
    relPath.startsWith("/auth/")
  ) {
    return;
  }

  if (relPath.startsWith("/assets/")) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
    return;
  }
  if (
    relPath.startsWith("/atlas/") ||
    relPath.startsWith("/public-media/") ||
    relPath.startsWith("/local/visual-approved/") ||
    relPath.startsWith("/local/audio/")
  ) {
    event.respondWith(cacheFirstBounded(request, MEDIA_CACHE, MAX_MEDIA_ENTRIES));
    return;
  }
  if (relPath === "/public-catalog/manifest.json" || relPath === "/shell-assets.json") {
    event.respondWith(networkFirst(request, SHELL_CACHE));
    return;
  }
  if (
    relPath.startsWith("/public-catalog/chunks/") ||
    relPath.startsWith("/resources/") ||
    relPath.startsWith("/redbook/")
  ) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
    return;
  }
  if (request.mode === "navigate") {
    const indexFallback = new URL("index.html", self.registration.scope).href;
    event.respondWith(networkFirst(request, SHELL_CACHE, indexFallback));
    return;
  }
  if (relPath.startsWith("/local/")) {
    event.respondWith(staleWhileRevalidate(request, LOCAL_CACHE));
    return;
  }
  event.respondWith(networkFirst(request, SHELL_CACHE));
});
