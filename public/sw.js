// 词光 Visual Vocab service worker
// 仅缓存公开静态资源；账号进度与认证/API 响应永不进入 Cache Storage。
const VERSION = "vv-3";
const SHELL_CACHE = VERSION + "-shell";
const LOCAL_CACHE = VERSION + "-local";

async function precacheShell() {
  const cache = await caches.open(SHELL_CACHE);
  const scope = self.registration.scope;
  const indexUrl = new URL("index.html", scope);
  const urls = [
    indexUrl.href,
    new URL("manifest.webmanifest", scope).href,
    new URL("favicon.svg", scope).href,
    new URL("redbook/catalog.json", scope).href,
    new URL("resources/vocab-media.zip", scope).href,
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

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache authentication, user progress, or API responses.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/__appdeploy/") ||
    url.pathname.startsWith("/auth/")
  ) {
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
    return;
  }
  if (
    url.pathname.startsWith("/resources/") ||
    url.pathname.startsWith("/redbook/")
  ) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, SHELL_CACHE, "index.html"));
    return;
  }
  if (url.pathname.startsWith("/local/")) {
    event.respondWith(staleWhileRevalidate(request, LOCAL_CACHE));
    return;
  }
  event.respondWith(networkFirst(request, SHELL_CACHE));
});
