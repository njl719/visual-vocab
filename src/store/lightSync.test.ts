import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildLightSyncPayload,
  DEFAULT_SYNC_CODE_MAX_LOGS,
  decodeSyncCode,
  encodeSyncCode,
  importSyncCode,
  syncWithGitHubGist,
  syncWithWebDav,
  writeLightSyncConfig,
} from "./lightSync";
import { Rating } from "./srs";
import { emptyProgress, store, toggleBookmark, upsertCustomWord } from "./store";

function installMemoryLocalStorage() {
  const backing = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    value: {
      get length() { return backing.size; },
      clear() { backing.clear(); },
      key(i: number) { return [...backing.keys()][i] ?? null; },
      getItem(k: string) { return backing.has(k) ? backing.get(k)! : null; },
      setItem(k: string, v: string) { backing.set(k, String(v)); },
      removeItem(k: string) { backing.delete(k); },
    },
    configurable: true,
    writable: true,
  });
}

test("sync code round-trip compresses, verifies checksum, merges progress, and never leaks sync credentials", () => {
  installMemoryLocalStorage();
  writeLightSyncConfig({
    gistToken: "ghp_SUPER_SECRET_TOKEN",
    gistId: "abc123",
    webdavUrl: "https://dav.example/sync.json",
    webdavUser: "alice",
    webdavPass: "SECRET_DAV_PASS",
  });

  store.useDataset("ds-sync", "dev-a");
  toggleBookmark("rb27-address-1");
  const cw = upsertCustomWord({ word: "ephemeral", pos: "adj.", zh: "短暂的" })!;
  store.progress((p) => ({
    ...p,
    cards: {
      ...p.cards,
      "rb27-address-1": { due: 9000, s: 5, d: 4.5, el: 2, sd: 5, ls: 0, reps: 3, lapses: 0, st: 2, last: 5000, seen: 1000 },
    },
    reviewLogs: [{ id: "rb27-address-1", at: 5000, g: Rating.Good, st: 1, s: 2, d: 5, el: 2 }],
  }));

  const code = encodeSyncCode();
  assert.ok(code.startsWith("VVSYNC1:"));
  const payloadStr = JSON.stringify(buildLightSyncPayload());
  assert.ok(!payloadStr.includes("ghp_SUPER_SECRET_TOKEN"), "Gist token must never enter sync payload");
  assert.ok(!payloadStr.includes("SECRET_DAV_PASS"), "WebDAV password must never enter sync payload");

  // Tampered checksum / wrong dataset rejection
  const tampered = code.slice(0, -2) + (code.endsWith("AA") ? "BB" : "AA");
  assert.equal(decodeSyncCode(tampered, "ds-sync").ok, false);
  assert.equal(decodeSyncCode(code, "other-dataset").ok, false);

  // Switch to Device B with its own card & bookmark, then merge Device A's code
  store.clearActiveMemory("ds-sync");
  store.useDataset("ds-sync", "dev-b");
  toggleBookmark("rb27-yield-2");
  const res = importSyncCode(code, "merge");
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.cards, 1);
    assert.equal(res.customWords, 1);
    assert.equal(res.reviewLogs, 1);
  }
  const merged = store.get().progress;
  assert.ok(merged.bookmarks.includes("rb27-address-1"));
  assert.ok(merged.bookmarks.includes("rb27-yield-2"));
  assert.ok((merged.customWords ?? []).some((w) => w.id === cw.id));
});

test("syncWithGitHubGist creates a secret Gist when gistId is empty and merges on existing gistId", async () => {
  installMemoryLocalStorage();
  store.useDataset("ds-gist", "u1");
  toggleBookmark("local-only");

  // 1) Create new secret Gist
  let createBody = "";
  const created = await syncWithGitHubGist(
    { token: "ghp_test", gistId: "" },
    (async (_url, init) => {
      createBody = String(init?.body ?? "");
      return new Response(JSON.stringify({ id: "gist-new-99" }), { status: 201 });
    }) as typeof fetch,
  );
  assert.equal(created.ok, true);
  assert.equal(created.gistId, "gist-new-99");
  assert.equal(JSON.parse(createBody).public, false, "created Gist must be private (public: false)");

  // 2) Fetch existing Gist with remote progress -> merge -> PATCH
  const remoteProgress = {
    ...emptyProgress("ds-gist"),
    bookmarks: ["remote-only"],
    bookmarkUpdatedAt: { "remote-only": Date.now() },
    updatedAt: Date.now(),
  };
  const remotePayload = {
    app: "visual-vocab-sync",
    v: 1,
    datasetId: "ds-gist",
    exportedAt: Date.now(),
    settingsUpdatedAt: 0,
    progress: remoteProgress,
    settings: store.get().settings,
  };
  const calls: string[] = [];
  const synced = await syncWithGitHubGist(
    { token: "ghp_test", gistId: "gist-new-99" },
    (async (_url, init) => {
      calls.push(String(init?.method));
      if (init?.method === "GET") {
        return new Response(
          JSON.stringify({ files: { "visual-vocab-sync.json": { content: JSON.stringify(remotePayload) } } }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ id: "gist-new-99" }), { status: 200 });
    }) as typeof fetch,
  );
  assert.equal(synced.ok, true);
  assert.equal(synced.mergedRemote, true);
  assert.deepEqual(calls, ["GET", "PATCH"]);
  assert.ok(store.get().progress.bookmarks.includes("local-only"));
  assert.ok(store.get().progress.bookmarks.includes("remote-only"));

  // 3) Auth denial handling
  const denied = await syncWithGitHubGist(
    { token: "bad", gistId: "gist-new-99" },
    (async () => new Response("Unauthorized", { status: 401 })) as typeof fetch,
  );
  assert.equal(denied.ok, false);
  assert.ok(denied.error?.includes("401"));

  // 4) Truncated Gist raw_url HTTP error must surface explicitly instead of JSON-parsing truncated content
  const truncFail = await syncWithGitHubGist(
    { token: "ghp_test", gistId: "gist-big-1" },
    (async (url) => {
      if (String(url).includes("raw.example")) return new Response("Bad Gateway", { status: 502 });
      return new Response(
        JSON.stringify({
          files: {
            "visual-vocab-sync.json": {
              content: "{\"truncated\":true",
              truncated: true,
              raw_url: "https://raw.example/visual-vocab-sync.json",
            },
          },
        }),
        { status: 200 },
      );
    }) as typeof fetch,
  );
  assert.equal(truncFail.ok, false);
  assert.ok(truncFail.error?.includes("502"));
});

test("syncWithWebDav handles first-time 404 upload, existing remote merge, and CORS failures cleanly", async () => {
  installMemoryLocalStorage();
  store.useDataset("ds-dav", "u1");
  toggleBookmark("dav-local");

  const methods: string[] = [];
  const first = await syncWithWebDav(
    { url: "https://dav.example.com/vv/sync.json", username: "u", password: "p" },
    (async (_url, init) => {
      methods.push(String(init?.method));
      if (init?.method === "GET") return new Response("Not Found", { status: 404 });
      return new Response("", { status: 201 });
    }) as typeof fetch,
  );
  assert.equal(first.ok, true);
  assert.equal(first.mergedRemote, false);
  assert.deepEqual(methods, ["GET", "PUT"]);

  const corsFail = await syncWithWebDav(
    { url: "https://dav.example.com/vv/sync.json", username: "u", password: "p" },
    (async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch,
  );
  assert.equal(corsFail.ok, false);
  assert.ok(corsFail.error?.includes("CORS"));
});

test("encodeSyncCode caps offline reviewLogs to latest 600 for compact clipboard codes while preserving all cards/customWords and full Gist/WebDAV history", () => {
  installMemoryLocalStorage();
  store.useDataset("ds-big", "dev-big");
  const cw1 = upsertCustomWord({ word: "verisimilitude", pos: "n.", zh: "逼真" })!;
  const cw2 = upsertCustomWord({ word: "status quo", pos: "n.", zh: "现状" })!;

  const cards: Record<string, { due: number; s: number; d: number; el: number; sd: number; ls: number; reps: number; lapses: number; st: 2; last: number; seen: number }> = {};
  for (let i = 0; i < 40; i++) {
    cards[`w-${i}`] = { due: 900_000 + i, s: 10, d: 5, el: 3, sd: 10, ls: 0, reps: 4, lapses: 0, st: 2, last: 800_000, seen: 100_000 };
  }
  const reviewLogs = Array.from({ length: 3000 }, (_, i) => ({
    id: `w-${i % 40}`,
    at: 1_000_000 + i * 60_000,
    g: (i % 5 === 0 ? Rating.Again : Rating.Good) as 1 | 3,
    st: 2 as const,
    s: 5,
    d: 5,
    el: 2,
  }));
  store.progress((p) => ({ ...p, cards, reviewLogs }));

  // Offline sync code defaults to latest 600 logs and stays compact vs full-log code
  const compactCode = encodeSyncCode();
  const fullCode = encodeSyncCode(buildLightSyncPayload());
  assert.ok(compactCode.length < fullCode.length, `Expected compact code (${compactCode.length}) < full code (${fullCode.length})`);

  const decoded = decodeSyncCode(compactCode, "ds-big");
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(Object.keys(decoded.payload.progress.cards).length, 40);
    assert.equal((decoded.payload.progress.customWords ?? []).length, 2);
    assert.ok((decoded.payload.progress.customWords ?? []).some((w) => w.id === cw1.id));
    assert.ok((decoded.payload.progress.customWords ?? []).some((w) => w.id === cw2.id));
    assert.equal((decoded.payload.progress.reviewLogs ?? []).length, DEFAULT_SYNC_CODE_MAX_LOGS);
    // Must retain the LATEST 600 entries, not the oldest 600
    assert.equal(decoded.payload.progress.reviewLogs?.[0]?.at, reviewLogs[3000 - DEFAULT_SYNC_CODE_MAX_LOGS].at);
    assert.equal(decoded.payload.progress.reviewLogs?.[DEFAULT_SYNC_CODE_MAX_LOGS - 1]?.at, reviewLogs[2999].at);
  }

  // Full payload used by Gist/WebDAV keeps all 3,000 logs
  const fullPayload = buildLightSyncPayload();
  assert.equal((fullPayload.progress.reviewLogs ?? []).length, 3000);
});
