// 词光 Visual Vocab service worker
// 仅缓存公开静态资源；账号进度与认证/API 响应永不进入 Cache Storage。
const VERSION = "vv-15";
const SHELL_CACHE = VERSION + "-shell";
const MEDIA_CACHE = VERSION + "-media";
const LOCAL_CACHE = VERSION + "-local";
const MAX_MEDIA_ENTRIES = 3500;
const TRUSTED_MEDIA_HOSTS = new Set([
  "cdn.jsdelivr.net",
  "fastly.jsdelivr.net",
  "gcore.jsdelivr.net",
  "raw.githubusercontent.com",
]);

function wordAtlasRawFallbackUrl(requestUrl) {
  const url = new URL(requestUrl);
  const m = url.pathname.match(/^\/gh\/designfuchen\/word-atlas@([^/]+)\/public\/atlas\/(.+)$/);
  if (m && url.hostname !== "raw.githubusercontent.com") {
    return `https://raw.githubusercontent.com/designfuchen/word-atlas/${m[1]}/public/atlas/${m[2]}`;
  }
  return null;
}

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
    if (response.status === 200) {
      await safeCachePut(cache, indexUrl.href, response.clone());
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
    if (manifestRes.status === 200) {
      await safeCachePut(cache, shellAssetsUrl.href, manifestRes.clone());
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
      if (response.status === 200) await safeCachePut(cache, url, response.clone());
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
  if (response.status === 200) await safeCachePut(cache, request, response.clone());
  return response;
}

async function networkFirst(request, cacheName, fallbackPath) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.status === 200) await safeCachePut(cache, request, response.clone());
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
      if (response.status === 200) await safeCachePut(cache, request, response.clone());
      return response;
    })
    .catch(() => {
      if (hit) return hit;
      throw new Error("offline and not cached");
    });
  return hit || refresh;
}

function canonicalMediaCacheKey(requestUrl) {
  const url = new URL(requestUrl);
  // Share immutable pinned Word Atlas media across jsDelivr mirrors (cdn / gcore / fastly) and raw.githubusercontent.com
  // so files recovered from any mirror hit cache offline seamlessly after reload.
  if (TRUSTED_MEDIA_HOSTS.has(url.hostname)) {
    if (url.pathname.includes("/word-atlas@")) {
      return new Request(`https://cdn.jsdelivr.net${url.pathname}`, { method: "GET" });
    }
    const rawMatch = url.pathname.match(/^\/designfuchen\/word-atlas\/([^/]+)\/public\/atlas\/(.+)$/);
    if (url.hostname === "raw.githubusercontent.com" && rawMatch) {
      return new Request(`https://cdn.jsdelivr.net/gh/designfuchen/word-atlas@${rawMatch[1]}/public/atlas/${rawMatch[2]}`, { method: "GET" });
    }
  }
  return new Request(url.href, { method: "GET" });
}

async function safeCachePut(cache, requestOrKey, response, maxEntries) {
  try {
    await cache.put(requestOrKey, response);
    if (typeof maxEntries === "number") {
      // Periodically trim oldest entries to keep mobile Cache Storage well within quota.
      const keys = await cache.keys();
      if (keys.length > maxEntries) {
        const drop = keys.length - Math.floor(maxEntries * 0.85);
        await Promise.all(keys.slice(0, drop).map((k) => cache.delete(k)));
      }
    }
  } catch {
    // Never let Cache Storage quota or partial-response errors break live media fetches.
  }
}

async function buildRangeResponse(fullResponse, rangeHeader) {
  const buf = await fullResponse.arrayBuffer();
  const total = buf.byteLength;
  const headers = new Headers(fullResponse.headers);
  // arrayBuffer() already decoded transport compression; keeping Content-Encoding breaks media decoders.
  headers.delete("Content-Encoding");
  const match = /^bytes=(\d*)-(\d*)$/i.exec(String(rangeHeader || "").trim());
  if (!match || total === 0 || (!match[1] && !match[2])) {
    headers.set("Content-Length", String(total));
    headers.set("Accept-Ranges", "bytes");
    return new Response(buf, { status: 200, headers });
  }
  let start = match[1] ? Number.parseInt(match[1], 10) : 0;
  let end = match[2] ? Number.parseInt(match[2], 10) : total - 1;
  if (!match[1] && match[2]) {
    const suffix = Number.parseInt(match[2], 10);
    start = Math.max(0, total - suffix);
    end = total - 1;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || end < start) {
    return new Response(null, {
      status: 416,
      statusText: "Range Not Satisfiable",
      headers: { "Content-Range": `bytes */${total}` },
    });
  }
  end = Math.min(end, total - 1);
  const sliced = buf.slice(start, end + 1);
  headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
  headers.set("Content-Length", String(sliced.byteLength));
  headers.set("Accept-Ranges", "bytes");
  return new Response(sliced, {
    status: 206,
    statusText: "Partial Content",
    headers,
  });
}

async function fetchWordAtlasWithRawFallback(requestUrl, init) {
  const rawFallback = wordAtlasRawFallbackUrl(requestUrl);
  try {
    const res = await fetch(requestUrl, init);
    // jsDelivr enforces a 50 MB package limit and returns HTTP 403 on uncached Word Atlas files.
    if ((res.status === 403 || res.status === 404 || res.status >= 500) && rawFallback) {
      const fbRes = await fetch(rawFallback, { mode: "cors", credentials: "omit" });
      if (fbRes.status === 200) return fbRes;
    }
    return res;
  } catch (err) {
    if (rawFallback) {
      return await fetch(rawFallback, { mode: "cors", credentials: "omit" });
    }
    throw err;
  }
}

async function handleAudioRequest(request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const cacheKey = canonicalMediaCacheKey(request.url);
  const rangeHeader = request.headers.get("range");
  const hit = await cache.match(cacheKey);
  if (hit && hit.status === 200) {
    return rangeHeader ? await buildRangeResponse(hit.clone(), rangeHeader) : hit;
  }
  const url = new URL(request.url);
  const isCrossOrigin = url.origin !== self.location.origin;
  const isTrustedCorsHost = TRUSTED_MEDIA_HOSTS.has(url.hostname);
  try {
    // Request a full HTTP 200 response (avoiding HTTP 206 which throws TypeError in Cache.put)
    // and slice to HTTP 206 when the <audio> element requested a byte range.
    const fullRes = await fetchWordAtlasWithRawFallback(
      request.url,
      isCrossOrigin ? { mode: "cors", credentials: "omit" } : { credentials: "same-origin" },
    );
    if (fullRes.status === 200) {
      await safeCachePut(cache, cacheKey, fullRes.clone(), maxEntries);
      return rangeHeader ? await buildRangeResponse(fullRes, rangeHeader) : fullRes;
    }
    return fullRes;
  } catch (err) {
    // Trusted mirrors always send CORS headers; a fetch rejection means network/offline failure.
    if (isTrustedCorsHost || !isCrossOrigin || request.signal?.aborted) {
      throw err;
    }
    return await fetch(request);
  }
}

async function cacheFirstBounded(request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const cacheKey = canonicalMediaCacheKey(request.url);
  const hit = (await cache.match(cacheKey)) || (await cache.match(request));
  if (hit) return hit;
  const url = new URL(request.url);
  const isTrusted = TRUSTED_MEDIA_HOSTS.has(url.hostname);
  const response = isTrusted
    ? await fetchWordAtlasWithRawFallback(request.url, { mode: "cors", credentials: "omit" })
    : await fetch(request);
  // Never pass HTTP 206 Partial Content or empty opaque error bodies to Cache.put.
  if (response.status === 200 || (!isTrusted && response.type === "opaque")) {
    await safeCachePut(cache, cacheKey, response.clone(), maxEntries);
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
      (url.pathname.includes("/word-atlas@") || url.pathname.startsWith("/designfuchen/word-atlas/")) &&
      /\.(webp|mp3|png|jpg|jpeg)$/i.test(url.pathname)
    ) {
      if (/\.mp3$/i.test(url.pathname)) {
        event.respondWith(handleAudioRequest(request, MEDIA_CACHE, MAX_MEDIA_ENTRIES));
      } else {
        event.respondWith(cacheFirstBounded(request, MEDIA_CACHE, MAX_MEDIA_ENTRIES));
      }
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
    relPath.startsWith("/atlas/audio/") ||
    relPath.startsWith("/local/audio/") ||
    relPath.startsWith("/sfx/") && /\.mp3$/i.test(relPath) ||
    (relPath.startsWith("/public-media/") && /\.mp3$/i.test(relPath))
  ) {
    event.respondWith(handleAudioRequest(request, MEDIA_CACHE, MAX_MEDIA_ENTRIES));
    return;
  }
  if (
    relPath.startsWith("/atlas/") ||
    relPath.startsWith("/public-media/") ||
    relPath.startsWith("/local/visual-approved/")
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
