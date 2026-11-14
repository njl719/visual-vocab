import { useSyncExternalStore } from "react";
import { api, auth } from "@appdeploy/client";
import { emptyProgress, sanitizeProgress, sanitizeSettings, store, type Progress, type Settings } from "./store";

export interface CloudUser {
  userId: string;
  email?: string;
  name?: string;
}

export interface CloudState {
  ready: boolean;
  user: CloudUser | null;
  status: "checking" | "local" | "syncing" | "synced" | "error" | "full";
  message: string;
  revision: number;
}

interface CloudWord {
  at?: number;
  learned?: boolean;
  bookmarked?: boolean;
  data?: unknown;
}

interface CloudReply {
  progress: { words?: Record<string, CloudWord>; settings?: { dailyGoal?: number }; updatedAt?: number } | null;
  revision: number;
}

interface Snapshot {
  schemaVersion: 1;
  datasetId: string;
  progress: unknown;
  settings: unknown;
  settingsAt: number;
}

const initial: CloudState = {
  ready: false,
  user: null,
  status: "checking",
  message: "正在检查账号状态…",
  revision: 0,
};

let current: CloudState = initial;
const listeners = new Set<() => void>();
let startup: Promise<void> | null = null;
let unsubscribeStore: (() => void) | null = null;
let saveTimer: number | undefined;
let busy = false;
let syncRequested = false;
let applyingRemote = false;

function publish(patch: Partial<CloudState>) {
  current = { ...current, ...patch };
  listeners.forEach((listener) => listener());
}

export function useCloud(): CloudState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => current,
  );
}

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  try { return JSON.stringify(error); } catch { return String(error); }
}

function isFull(error: unknown): boolean {
  const message = messageOf(error).toLowerCase();
  return message.includes("trial_full") || message.includes("capacity") || message.includes("30");
}

function isConflict(error: unknown): boolean {
  const message = messageOf(error).toLowerCase();
  return message.includes("409") || message.includes("revision_conflict") || message.includes("conflict");
}

function wordAt(progress: Progress, id: string): number {
  return progress.wordUpdatedAt?.[id] ?? progress.cards[id]?.last ?? progress.cards[id]?.seen ?? progress.updatedAt ?? 0;
}

function mergeProgress(local: Progress, remote: Progress): Progress {
  const cards = { ...local.cards };
  const bookmarks = new Set(local.bookmarks);
  const imageFeedback = { ...local.imageFeedback };
  const wordUpdatedAt = { ...local.wordUpdatedAt };
  const ids = new Set([
    ...Object.keys(local.cards), ...Object.keys(remote.cards),
    ...local.bookmarks, ...remote.bookmarks,
    ...Object.keys(local.imageFeedback), ...Object.keys(remote.imageFeedback),
    ...Object.keys(local.wordUpdatedAt), ...Object.keys(remote.wordUpdatedAt),
  ]);

  for (const id of ids) {
    const localAt = wordAt(local, id);
    const remoteAt = wordAt(remote, id);
    if (remoteAt > localAt) {
      if (remote.cards[id]) cards[id] = remote.cards[id]; else delete cards[id];
      if (remote.bookmarks.includes(id)) bookmarks.add(id); else bookmarks.delete(id);
      if (remote.imageFeedback[id]) imageFeedback[id] = remote.imageFeedback[id]; else delete imageFeedback[id];
      wordUpdatedAt[id] = remoteAt;
    } else if (remoteAt === localAt) {
      if (remote.cards[id] && (!cards[id] || (remote.cards[id].last ?? remote.cards[id].seen) > (cards[id].last ?? cards[id].seen))) {
        cards[id] = remote.cards[id];
      }
      if (remote.bookmarks.includes(id)) bookmarks.add(id);
      if (remote.imageFeedback[id] && !imageFeedback[id]) imageFeedback[id] = remote.imageFeedback[id];
      if (remoteAt) wordUpdatedAt[id] = remoteAt;
    } else if (localAt) {
      wordUpdatedAt[id] = localAt;
    }
  }

  const days = { ...local.days };
  for (const [day, stat] of Object.entries(remote.days)) {
    const previous = days[day];
    days[day] = previous
      ? { n: Math.max(previous.n, stat.n), r: Math.max(previous.r, stat.r), c: Math.max(previous.c, stat.c), t: Math.max(previous.t, stat.t) }
      : stat;
  }

  const typing = new Map<string, Progress["typing"][number]>();
  for (const item of [...local.typing, ...remote.typing]) typing.set(item.at + ":" + item.mode, item);
  const mistakes = [...new Set([...local.mistakes, ...remote.mistakes])].slice(-300);
  let session = local.session;
  if (!session || (remote.session && (
    remote.session.started > session.started ||
    (remote.session.id === session.id && remote.session.index > session.index)
  ))) session = remote.session;

  return {
    ...local,
    cards,
    bookmarks: [...bookmarks],
    imageFeedback,
    wordUpdatedAt,
    days,
    typing: [...typing.values()].sort((a, b) => a.at - b.at).slice(-500),
    mistakes,
    session,
    updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0),
  };
}

function legacyProgress(words: Record<string, CloudWord>, datasetId: string): Progress {
  const result = emptyProgress(datasetId);
  const now = Date.now();
  for (const [id, value] of Object.entries(words)) {
    if (id.startsWith("$") || !value) continue;
    const at = typeof value.at === "number" ? value.at : now;
    if (value.bookmarked) result.bookmarks.push(id);
    if (value.learned) {
      result.cards[id] = { due: now, s: 0, d: 5, el: 0, sd: 0, ls: 0, reps: 0, lapses: 0, st: 0, seen: at };
    }
    if (value.bookmarked || value.learned) result.wordUpdatedAt[id] = at;
  }
  result.updatedAt = now;
  return result;
}

function parseSnapshot(words: Record<string, CloudWord>, datasetId: string): { progress: Progress; settings: Settings; settingsAt: number } | null {
  const raw = words["$snapshot"]?.data as Snapshot | undefined;
  if (!raw || raw.schemaVersion !== 1 || raw.datasetId !== datasetId) return null;
  return {
    progress: sanitizeProgress(raw.progress, datasetId),
    settings: sanitizeSettings(raw.settings),
    settingsAt: Number.isFinite(raw.settingsAt) ? raw.settingsAt : 0,
  };
}

function payload() {
  const { progress, settings, settingsUpdatedAt } = store.get();
  const now = Date.now();
  const updatedAt = progress.updatedAt || now;
  const words: Record<string, CloudWord> = {};
  const ids = new Set([
    ...Object.keys(progress.cards),
    ...progress.bookmarks,
    ...Object.keys(progress.imageFeedback),
    ...Object.keys(progress.wordUpdatedAt),
  ]);
  for (const id of ids) {
    words[id] = {
      at: wordAt(progress, id) || updatedAt,
      learned: !!progress.cards[id],
      bookmarked: progress.bookmarks.includes(id),
    };
  }
  words["$snapshot"] = {
    at: updatedAt,
    learned: false,
    bookmarked: false,
    data: {
      schemaVersion: 1,
      datasetId: progress.datasetId,
      progress,
      settings,
      settingsAt: settingsUpdatedAt || now,
    } satisfies Snapshot,
  };
  return {
    progress: { words, settings: { dailyGoal: settings.dailyNew }, updatedAt },
    expectedRevision: current.revision,
  };
}

async function readRemote(datasetId: string) {
  const response = await api.get("/api/progress");
  const data = response.data as CloudReply;
  const words = data.progress?.words ?? {};
  const snapshot = parseSnapshot(words, datasetId);
  const local = store.get();
  const remoteProgress = snapshot?.progress ?? legacyProgress(words, datasetId);
  const remoteSettings = snapshot?.settings ?? sanitizeSettings({
    ...local.settings,
    dailyNew: data.progress?.settings?.dailyGoal ?? local.settings.dailyNew,
  });
  const remoteSettingsAt = snapshot?.settingsAt ?? 0;
  const mergedProgress = mergeProgress(local.progress, remoteProgress);
  const mergedSettings = remoteSettingsAt > local.settingsUpdatedAt ? remoteSettings : local.settings;
  applyingRemote = true;
  store.restore(mergedProgress, mergedSettings, Math.max(local.settingsUpdatedAt, remoteSettingsAt));
  applyingRemote = false;
  publish({ revision: data.revision || 0 });
}

async function writeRemote(retryConflict = true, mergeFirst = false): Promise<void> {
  if (!current.user) return;
  if (busy) {
    syncRequested = true;
    return;
  }
  if (!navigator.onLine) {
    publish({ status: "error", message: "当前处于离线模式，学习记录已保存在本机；恢复网络后会自动合并同步。" });
    return;
  }

  busy = true;
  publish({
    status: "syncing",
    message: mergeFirst ? "正在合并其他设备的学习记录…" : "正在保存学习进度…",
  });
  try {
    if (mergeFirst) await readRemote(store.get().progress.datasetId);
    try {
      const response = await api.put("/api/progress", payload());
      const data = response.data as { revision?: number };
      publish({ revision: data.revision ?? current.revision + 1, status: "synced", message: "已同步到云端 · " + (current.user.email || "当前账号") });
    } catch (error) {
      if (!retryConflict || !isConflict(error)) throw error;
      await readRemote(store.get().progress.datasetId);
      const response = await api.put("/api/progress", payload());
      const data = response.data as { revision?: number };
      publish({ revision: data.revision ?? current.revision + 1, status: "synced", message: "已合并并同步 · " + (current.user.email || "当前账号") });
    }
  } catch (error) {
    if (isFull(error)) {
      publish({ status: "full", message: "试用名额已满（最多 30 个账号）。本地学习记录仍然保留。" });
    } else {
      publish({ status: "error", message: "云端暂不可用，本地记录已保留：" + messageOf(error).slice(0, 140) });
    }
  } finally {
    busy = false;
    if (syncRequested) {
      syncRequested = false;
      window.setTimeout(() => void syncNow(), 0);
    }
  }
}

function onOnline() {
  if (current.user) window.setTimeout(() => void syncNow(), 250);
}

function onOffline() {
  if (!current.user) return;
  publish({
    status: "error",
    message: "当前处于离线模式，学习记录保存在本机；恢复网络后会自动合并同步。",
  });
}

function onVisibilityChange() {
  if (document.visibilityState === "visible" && navigator.onLine) {
    void syncNow();
  }
}

function watchStore() {
  if (unsubscribeStore) return;
  unsubscribeStore = store.subscribe(() => {
    if (!current.user || !current.ready || applyingRemote) return;
    if (busy) {
      syncRequested = true;
      return;
    }
    if (!navigator.onLine) {
      publish({
        status: "error",
        message: "当前处于离线模式，学习记录已保存在本机；恢复网络后会自动合并同步。",
      });
      return;
    }
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => void writeRemote(), 900);
  });
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
  document.addEventListener("visibilitychange", onVisibilityChange);
}

function stopWatching() {
  unsubscribeStore?.();
  unsubscribeStore = null;
  window.removeEventListener("online", onOnline);
  window.removeEventListener("offline", onOffline);
  document.removeEventListener("visibilitychange", onVisibilityChange);
}

export async function startCloudSync(datasetId: string): Promise<void> {
  if (startup) return startup;
  startup = (async () => {
    try {
      const user = await auth.getUser();
      if (!user) {
        publish({ ready: true, user: null, status: "local", message: "本地学习模式。登录后可在电脑、手机和平板间同步进度。" });
        return;
      }
      publish({ user, status: "syncing", message: "正在连接云端…" });
      await api.post("/api/join", {});
      await readRemote(datasetId);
      publish({ ready: true, user, status: "synced", message: "账号已连接，学习记录正在同步。" });
      watchStore();
      await writeRemote(false);
    } catch (error) {
      if (isFull(error)) {
        publish({ ready: true, status: "full", message: "试用名额已满（最多 30 个账号）。本地学习记录仍然保留。" });
      } else {
        publish({ ready: true, status: "error", message: "账号同步暂不可用，本地学习不受影响：" + messageOf(error).slice(0, 140) });
      }
    }
  })();
  return startup;
}

export async function signIn(): Promise<void> {
  try {
    await auth.signInWithRedirect();
  } catch (error) {
    publish({ ready: true, status: "error", message: "登录未完成：" + messageOf(error).slice(0, 140) });
  }
}

export async function signOut(): Promise<void> {
  try {
    await auth.signOut();
    stopWatching();
    window.clearTimeout(saveTimer);
    // Reload so the in-memory full catalogue is replaced by the public 100-word sample.
    // The full IndexedDB cache remains inaccessible until the next account passes /api/join.
    window.location.reload();
  } catch (error) {
    publish({ status: "error", message: "退出登录失败：" + messageOf(error).slice(0, 140) });
  }
}

export async function syncNow(): Promise<void> {
  if (!current.user) return;
  await writeRemote(true, true);
}
