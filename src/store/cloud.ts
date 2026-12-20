import { useSyncExternalStore } from "react";
import { api, auth } from "@appdeploy/client";
import { isCustomWordId } from "./customWords";
import { emptyProgress, pruneSessionMissingWords, sanitizeProgress, sanitizeSettings, store, type Progress, type Settings } from "./store";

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
let authGeneration = 0;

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
  return progress.wordUpdatedAt?.[id] ?? progress.cards[id]?.last ?? progress.cards[id]?.seen ?? 0;
}

function cardAt(progress: Progress, id: string): number {
  return progress.cardUpdatedAt?.[id] ?? progress.cards[id]?.last ?? progress.cards[id]?.seen ?? progress.wordUpdatedAt?.[id] ?? 0;
}

function bookmarkAt(progress: Progress, id: string): number {
  return progress.bookmarkUpdatedAt?.[id] ?? progress.wordUpdatedAt?.[id] ?? 0;
}

function feedbackAt(progress: Progress, id: string): number {
  return progress.feedbackUpdatedAt?.[id] ?? progress.wordUpdatedAt?.[id] ?? 0;
}

function mistakeAt(progress: Progress, id: string, index: number): number {
  const explicit = progress.mistakeUpdatedAt?.[id];
  if (typeof explicit === "number" && Number.isFinite(explicit) && explicit > 0) return explicit;
  return Math.max(1, (progress.updatedAt || 1) - index);
}

export function mergeProgress(local: Progress, remote: Progress): Progress {
  const localEpoch = local.resetEpoch ?? 0;
  const remoteEpoch = remote.resetEpoch ?? 0;
  const epoch = Math.max(localEpoch, remoteEpoch);
  const localStale = epoch > localEpoch;
  const remoteStale = epoch > remoteEpoch;

  const cards: Progress["cards"] = {};
  const cardUpdatedAt: Record<string, number> = {};
  const bookmarks = new Set<string>();
  const bookmarkUpdatedAt: Record<string, number> = {};
  const imageFeedback: Progress["imageFeedback"] = {};
  const feedbackUpdatedAt: Record<string, number> = {};
  const wordUpdatedAt: Record<string, number> = {};

  const localBookmarks = new Set(local.bookmarks);
  const remoteBookmarks = new Set(remote.bookmarks);

  const ids = new Set([
    ...Object.keys(local.cards), ...Object.keys(remote.cards),
    ...local.bookmarks, ...remote.bookmarks,
    ...Object.keys(local.imageFeedback), ...Object.keys(remote.imageFeedback),
    ...Object.keys(local.wordUpdatedAt ?? {}), ...Object.keys(remote.wordUpdatedAt ?? {}),
    ...Object.keys(local.cardUpdatedAt ?? {}), ...Object.keys(remote.cardUpdatedAt ?? {}),
    ...Object.keys(local.bookmarkUpdatedAt ?? {}), ...Object.keys(remote.bookmarkUpdatedAt ?? {}),
    ...Object.keys(local.feedbackUpdatedAt ?? {}), ...Object.keys(remote.feedbackUpdatedAt ?? {}),
  ]);

  for (const id of ids) {
    // 1) FSRS card state (independent of bookmark/feedback edits)
    const rawLocalCardAt = cardAt(local, id);
    const rawRemoteCardAt = cardAt(remote, id);
    const lCard = localStale && rawLocalCardAt < epoch ? undefined : local.cards[id];
    const rCard = remoteStale && rawRemoteCardAt < epoch ? undefined : remote.cards[id];
    const lCardAt = lCard ? rawLocalCardAt : 0;
    const rCardAt = rCard ? rawRemoteCardAt : 0;
    if (lCard && !rCard) {
      cards[id] = lCard;
      if (lCardAt) cardUpdatedAt[id] = lCardAt;
    } else if (rCard && !lCard) {
      cards[id] = rCard;
      if (rCardAt) cardUpdatedAt[id] = rCardAt;
    } else if (lCard && rCard) {
      if (rCardAt > lCardAt) {
        cards[id] = rCard;
        cardUpdatedAt[id] = rCardAt;
      } else if (lCardAt > rCardAt) {
        cards[id] = lCard;
        cardUpdatedAt[id] = lCardAt;
      } else {
        const pickRemote =
          rCard.reps > lCard.reps ||
          (rCard.reps === lCard.reps && (rCard.last ?? rCard.seen) > (lCard.last ?? lCard.seen));
        cards[id] = pickRemote ? rCard : lCard;
        if (lCardAt) cardUpdatedAt[id] = lCardAt;
      }
    }

    // 2) Bookmark state (independent timestamp)
    const rawLocalBmAt = bookmarkAt(local, id);
    const rawRemoteBmAt = bookmarkAt(remote, id);
    const lBmValid = !(localStale && rawLocalBmAt < epoch);
    const rBmValid = !(remoteStale && rawRemoteBmAt < epoch);
    const lBmAt = lBmValid ? rawLocalBmAt : 0;
    const rBmAt = rBmValid ? rawRemoteBmAt : 0;
    const lHasBm = lBmValid && localBookmarks.has(id);
    const rHasBm = rBmValid && remoteBookmarks.has(id);
    if (rBmAt > lBmAt) {
      if (rHasBm) bookmarks.add(id);
      bookmarkUpdatedAt[id] = rBmAt;
    } else if (lBmAt > rBmAt) {
      if (lHasBm) bookmarks.add(id);
      bookmarkUpdatedAt[id] = lBmAt;
    } else {
      if (lHasBm || rHasBm) bookmarks.add(id);
      if (lBmAt) bookmarkUpdatedAt[id] = lBmAt;
    }

    // 3) Image quality feedback (independent timestamp)
    const rawLocalFbAt = feedbackAt(local, id);
    const rawRemoteFbAt = feedbackAt(remote, id);
    const lFb = localStale && rawLocalFbAt < epoch ? undefined : local.imageFeedback[id];
    const rFb = remoteStale && rawRemoteFbAt < epoch ? undefined : remote.imageFeedback[id];
    const lFbAt = lFb || (local.feedbackUpdatedAt?.[id] && !localStale) ? rawLocalFbAt : 0;
    const rFbAt = rFb || (remote.feedbackUpdatedAt?.[id] && !remoteStale) ? rawRemoteFbAt : 0;
    if (rFbAt > lFbAt) {
      if (rFb) imageFeedback[id] = rFb;
      feedbackUpdatedAt[id] = rFbAt;
    } else if (lFbAt > rFbAt) {
      if (lFb) imageFeedback[id] = lFb;
      feedbackUpdatedAt[id] = lFbAt;
    } else {
      const fb = lFb ?? rFb;
      if (fb) imageFeedback[id] = fb;
      if (lFbAt) feedbackUpdatedAt[id] = lFbAt;
    }

    const bestAt = Math.max(cardUpdatedAt[id] ?? 0, bookmarkUpdatedAt[id] ?? 0, feedbackUpdatedAt[id] ?? 0);
    if (bestAt > 0) wordUpdatedAt[id] = bestAt;
  }

  const days: Progress["days"] = localStale ? {} : { ...local.days };
  if (!remoteStale) {
    for (const [day, stat] of Object.entries(remote.days)) {
      const previous = days[day];
      days[day] = previous
        ? { n: Math.max(previous.n, stat.n), r: Math.max(previous.r, stat.r), c: Math.max(previous.c, stat.c), t: Math.max(previous.t, stat.t) }
        : stat;
    }
  }

  const typing = new Map<string, Progress["typing"][number]>();
  for (const item of [...local.typing, ...remote.typing]) {
    if (item.at < epoch) continue;
    typing.set(item.at + ":" + item.mode, item);
  }

  // Merge compact FSRS review logs commutatively, deduplicated by timestamp + word id.
  const reviewLogMap = new Map<string, NonNullable<Progress["reviewLogs"]>[number]>();
  for (const log of [...(local.reviewLogs ?? []), ...(remote.reviewLogs ?? [])]) {
    if (log.at < epoch) continue;
    reviewLogMap.set(`${log.at}:${log.id}`, log);
  }
  const reviewLogs = [...reviewLogMap.values()]
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
    .slice(-5000);

  // Merge custom words using independent mutation/deletion timestamps so deletions propagate cleanly.
  const lCustomMap = new Map((local.customWords ?? []).map((w) => [w.id, w]));
  const rCustomMap = new Map((remote.customWords ?? []).map((w) => [w.id, w]));
  const customIds = new Set([
    ...lCustomMap.keys(),
    ...rCustomMap.keys(),
    ...Object.keys(local.customWordUpdatedAt ?? {}),
    ...Object.keys(remote.customWordUpdatedAt ?? {}),
  ]);
  const mergedCustomWords: NonNullable<Progress["customWords"]> = [];
  const customWordUpdatedAt: Record<string, number> = {};
  for (const cid of customIds) {
    const rawLAt = local.customWordUpdatedAt?.[cid] ?? lCustomMap.get(cid)?.updatedAt ?? 0;
    const rawRAt = remote.customWordUpdatedAt?.[cid] ?? rCustomMap.get(cid)?.updatedAt ?? 0;
    const lValid = !(localStale && rawLAt < epoch);
    const rValid = !(remoteStale && rawRAt < epoch);
    const lAt = lValid ? rawLAt : 0;
    const rAt = rValid ? rawRAt : 0;
    const lItem = lValid ? lCustomMap.get(cid) : undefined;
    const rItem = rValid ? rCustomMap.get(cid) : undefined;
    if (rAt > lAt) {
      if (rItem) mergedCustomWords.push(rItem);
      if (rAt) customWordUpdatedAt[cid] = rAt;
    } else if (lAt > rAt) {
      if (lItem) mergedCustomWords.push(lItem);
      if (lAt) customWordUpdatedAt[cid] = lAt;
    } else {
      const pick = lItem ?? rItem;
      if (pick) mergedCustomWords.push(pick);
      if (lAt) customWordUpdatedAt[cid] = lAt;
    }
  }
  mergedCustomWords.sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
  const keptCustomIds = new Set(mergedCustomWords.map((w) => w.id));
  for (const cid of customIds) {
    if (!keptCustomIds.has(cid)) {
      delete cards[cid];
      bookmarks.delete(cid);
      delete imageFeedback[cid];
    }
  }

  // Deterministic, commutative newest-first mistake list capped at 300.
  const mistakeTimes = new Map<string, number>();
  local.mistakes.forEach((id, idx) => {
    if (isCustomWordId(id) && !keptCustomIds.has(id)) return;
    const at = mistakeAt(local, id, idx);
    if (localStale && at < epoch) return;
    mistakeTimes.set(id, Math.max(mistakeTimes.get(id) ?? 0, at));
  });
  remote.mistakes.forEach((id, idx) => {
    if (isCustomWordId(id) && !keptCustomIds.has(id)) return;
    const at = mistakeAt(remote, id, idx);
    if (remoteStale && at < epoch) return;
    mistakeTimes.set(id, Math.max(mistakeTimes.get(id) ?? 0, at));
  });
  const mistakes = [...mistakeTimes.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 300)
    .map(([id]) => id);
  const mistakeUpdatedAt: Record<string, number> = {};
  for (const id of mistakes) {
    const at = mistakeTimes.get(id);
    if (at) mistakeUpdatedAt[id] = at;
  }

  const lSession = local.session && local.session.started >= epoch ? local.session : null;
  const rSession = remote.session && remote.session.started >= epoch ? remote.session : null;
  let session = lSession;
  if (!session || (rSession && (
    rSession.started > session.started ||
    (rSession.id === session.id && rSession.index > session.index)
  ))) session = rSession;
  session = pruneSessionMissingWords(session, (id) => !isCustomWordId(id) || keptCustomIds.has(id));

  return {
    ...local,
    cards,
    bookmarks: [...bookmarks],
    imageFeedback,
    wordUpdatedAt,
    cardUpdatedAt,
    bookmarkUpdatedAt,
    feedbackUpdatedAt,
    mistakeUpdatedAt,
    reviewLogs,
    customWords: mergedCustomWords.slice(0, 2000),
    customWordUpdatedAt,
    resetEpoch: epoch,
    days,
    typing: [...typing.values()].sort((a, b) => a.at - b.at).slice(-500),
    mistakes,
    session,
    updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0, epoch),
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

async function readRemote(datasetId: string, gen: number) {
  const response = await api.get("/api/progress");
  if (gen !== authGeneration) return;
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
  if (gen !== authGeneration) return;
  applyingRemote = true;
  store.restore(mergedProgress, mergedSettings, Math.max(local.settingsUpdatedAt, remoteSettingsAt));
  applyingRemote = false;
  publish({ revision: data.revision || 0 });
}

async function writeRemote(retryConflict = true, mergeFirst = false): Promise<void> {
  if (!current.user) return;
  const gen = authGeneration;
  const uid = current.user.userId;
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
    if (mergeFirst) await readRemote(store.get().progress.datasetId, gen);
    if (gen !== authGeneration || current.user?.userId !== uid) return;
    try {
      const response = await api.put("/api/progress", payload());
      if (gen !== authGeneration || current.user?.userId !== uid) return;
      const data = response.data as { revision?: number };
      publish({ revision: data.revision ?? current.revision + 1, status: "synced", message: "已同步到云端 · " + (current.user.email || "当前账号") });
    } catch (error) {
      if (gen !== authGeneration || current.user?.userId !== uid) return;
      if (!retryConflict || !isConflict(error)) throw error;
      await readRemote(store.get().progress.datasetId, gen);
      if (gen !== authGeneration || current.user?.userId !== uid) return;
      const response = await api.put("/api/progress", payload());
      if (gen !== authGeneration || current.user?.userId !== uid) return;
      const data = response.data as { revision?: number };
      publish({ revision: data.revision ?? current.revision + 1, status: "synced", message: "已合并并同步 · " + (current.user.email || "当前账号") });
    }
  } catch (error) {
    if (gen !== authGeneration) return;
    if (isFull(error)) {
      publish({ status: "full", message: "试用名额已满（最多 30 个账号）。本地学习记录仍然保留。" });
    } else {
      publish({ status: "error", message: "云端暂不可用，本地记录已保留：" + messageOf(error).slice(0, 140) });
    }
  } finally {
    busy = false;
    if (syncRequested && gen === authGeneration && current.user?.userId === uid) {
      syncRequested = false;
      window.setTimeout(() => void syncNow(), 0);
    } else {
      syncRequested = false;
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
  const gen = ++authGeneration;
  startup = (async () => {
    try {
      const user = await auth.getUser();
      if (gen !== authGeneration) return;
      if (!user) {
        publish({ ready: true, user: null, status: "local", message: "本地学习模式。登录后可在电脑、手机和平板间同步进度。" });
        return;
      }
      store.useDataset(datasetId, user.userId);
      publish({ user, status: "syncing", message: "正在连接云端…" });
      await api.post("/api/join", {});
      if (gen !== authGeneration) return;
      await readRemote(datasetId, gen);
      if (gen !== authGeneration) return;
      publish({ ready: true, user, status: "synced", message: "账号已连接，学习记录正在同步。" });
      watchStore();
      await writeRemote(false);
    } catch (error) {
      if (gen !== authGeneration) return;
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
    authGeneration++;
    stopWatching();
    window.clearTimeout(saveTimer);
    syncRequested = false;
    startup = null;
    store.clearActiveMemory();
    try {
      localStorage.removeItem("word-atlas:offline-entitlement:v1");
    } catch {
      // Ignore storage removal errors.
    }
    await auth.signOut();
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
