// 词光 Visual Vocab service worker — 仅在生产构建（vite build / preview）中注册。
// 策略：
//   /assets/*        带内容哈希，不可变 → cache-first
//   导航请求          network-first，离线回退到缓存页
//   /local/*         私有词库与媒体 → stale-while-revalidate（离线也能看图听音）
//   其他同源 GET      network-first
const VERSION = "vv-1";
const SHELL_CACHE = `${VERSION}-shell`;
const LOCAL_CACHE = `${VERSION}-local`;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function networkFirst(request, cacheName, fallbackPath) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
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
    .then((res) => {
      if (res.ok) cache.put(request, res.clone());
      return res;
    })
    .catch(() => hit);
  return hit || refresh;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirst(req, SHELL_CACHE));
    return;
  }
  if (req.mode === "navigate") {
    event.respondWith(networkFirst(req, SHELL_CACHE, "index.html"));
    return;
  }
  if (url.pathname.startsWith("/local/")) {
    event.respondWith(staleWhileRevalidate(req, LOCAL_CACHE));
    return;
  }
  event.respondWith(networkFirst(req, SHELL_CACHE));
});
