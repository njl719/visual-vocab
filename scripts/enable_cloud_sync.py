from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def replace_once(path: Path, old: str, new: str) -> None:
    text = path.read_text(encoding="utf-8")
    if new and new in text:
        return
    if not new and old not in text:
        return
    count = text.count(old)
    if count != 1:
        raise RuntimeError(f"{path}: expected one anchor, found {count}: {old[:100]!r}")
    path.write_text(text.replace(old, new, 1), encoding="utf-8")


def main() -> None:
    store_path = ROOT / "src/store/store.ts"
    replace_once(
        store_path,
        "  mistakes: string[];\n}",
        "  mistakes: string[];\n  /** Timestamp for the last progress mutation; used for cross-device reconciliation. */\n  updatedAt: number;\n  /** Per-word mutation timestamps, including bookmark removals. */\n  wordUpdatedAt: Record<string, number>;\n}",
    )
    replace_once(
        store_path,
        "  mistakes: [],\n});",
        "  mistakes: [],\n  updatedAt: 0,\n  wordUpdatedAt: {},\n});",
    )
    replace_once(
        store_path,
        "  if (Array.isArray(v.mistakes)) out.mistakes = v.mistakes.filter((x): x is string => typeof x === \"string\").slice(0, 300);\n",
        "  if (Array.isArray(v.mistakes)) out.mistakes = v.mistakes.filter((x): x is string => typeof x === \"string\").slice(0, 300);\n  if (num(v.updatedAt, 0)) out.updatedAt = v.updatedAt as number;\n  if (isObj(v.wordUpdatedAt)) {\n    for (const [id, at] of Object.entries(v.wordUpdatedAt)) if (num(at, 0)) out.wordUpdatedAt[id] = at;\n  }\n",
    )
    replace_once(store_path, "  saveError: boolean;\n}", "  saveError: boolean;\n  settingsUpdatedAt: number;\n}")
    replace_once(store_path, 'const SETTINGS_KEY = "word-atlas:settings";\n', 'const SETTINGS_KEY = "word-atlas:settings";\nconst SETTINGS_UPDATED_KEY = "word-atlas:settings-updated-at";\n')
    replace_once(
        store_path,
        "  settings: sanitizeSettings(read(SETTINGS_KEY)),\n  saveError: false,\n};",
        "  settings: sanitizeSettings(read(SETTINGS_KEY)),\n  saveError: false,\n  settingsUpdatedAt: read<number>(SETTINGS_UPDATED_KEY) ?? 0,\n};",
    )
    replace_once(
        store_path,
        "  const ok = progressOk && write(SETTINGS_KEY, state.settings);\n",
        "  const ok = progressOk && write(SETTINGS_KEY, state.settings) && write(SETTINGS_UPDATED_KEY, state.settingsUpdatedAt);\n",
    )
    replace_once(
        store_path,
        "  progress(fn: (p: Progress) => Progress) {\n    state = { ...state, progress: fn(state.progress) };\n    emit();\n    scheduleSave();\n  },\n  settings(patch: Partial<Settings>) {\n    state = { ...state, settings: { ...state.settings, ...patch } };\n    emit();\n    scheduleSave();\n  },",
        """  restore(progress: unknown, settings: unknown, settingsUpdatedAt = Date.now()) {
    const datasetId = state.progress.datasetId;
    state = {
      ...state,
      progress: sanitizeProgress(progress, datasetId),
      settings: sanitizeSettings(settings),
      settingsUpdatedAt,
      saveError: false,
    };
    loadedId = datasetId;
    markDirty();
    flush();
    emit();
  },
  progress(fn: (p: Progress) => Progress) {
    const previous = state.progress;
    const next = fn(previous);
    const now = Date.now();
    const wordUpdatedAt = { ...next.wordUpdatedAt };
    const ids = new Set([
      ...Object.keys(previous.cards),
      ...Object.keys(next.cards),
      ...previous.bookmarks,
      ...next.bookmarks,
      ...Object.keys(previous.imageFeedback),
      ...Object.keys(next.imageFeedback),
    ]);
    for (const id of ids) {
      const cardChanged = JSON.stringify(previous.cards[id]) !== JSON.stringify(next.cards[id]);
      const bookmarkChanged = previous.bookmarks.includes(id) !== next.bookmarks.includes(id);
      const feedbackChanged = previous.imageFeedback[id] !== next.imageFeedback[id];
      if (cardChanged || bookmarkChanged || feedbackChanged) wordUpdatedAt[id] = now;
    }
    state = {
      ...state,
      progress: { ...next, updatedAt: now, wordUpdatedAt },
    };
    emit();
    scheduleSave();
  },
  settings(patch: Partial<Settings>) {
    state = { ...state, settings: { ...state.settings, ...patch }, settingsUpdatedAt: Date.now() };
    emit();
    scheduleSave();
  },""",
    )
    replace_once(
        store_path,
        "  state = { ...state, progress, settings: { ...sanitizeSettings(data.settings), onboarded: true } };\n",
        "  state = { ...state, progress: { ...progress, updatedAt: Date.now() }, settings: { ...sanitizeSettings(data.settings), onboarded: true }, settingsUpdatedAt: Date.now() };\n",
    )
    replace_once(
        store_path,
        "  state = { ...state, progress: emptyProgress(state.progress.datasetId) };\n",
        "  state = { ...state, progress: { ...emptyProgress(state.progress.datasetId), updatedAt: Date.now() } };\n",
    )

    cloud_source = r'''import { useSyncExternalStore } from "react";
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

async function writeRemote(retryConflict = true): Promise<void> {
  if (!current.user || busy) return;
  busy = true;
  publish({ status: "syncing", message: "正在保存学习进度…" });
  try {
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
  }
}

function watchStore() {
  if (unsubscribeStore) return;
  unsubscribeStore = store.subscribe(() => {
    if (!current.user || !current.ready || applyingRemote || busy) return;
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => void writeRemote(), 900);
  });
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
    unsubscribeStore?.();
    unsubscribeStore = null;
    window.clearTimeout(saveTimer);
    publish({ ready: true, user: null, status: "local", message: "已退出云端账号。本地学习记录仍保留在这台设备。" });
  } catch (error) {
    publish({ status: "error", message: "退出登录失败：" + messageOf(error).slice(0, 140) });
  }
}

export async function syncNow(): Promise<void> {
  if (!current.user) return;
  await writeRemote();
}
'''
    cloud_path = ROOT / "src/store/cloud.ts"
    cloud_path.parent.mkdir(parents=True, exist_ok=True)
    cloud_path.write_text(cloud_source, encoding="utf-8")

    mock = r'''export const auth = {
  getUser: async () => null,
  signInWithRedirect: async () => {
    throw new Error("云端登录仅在已部署的词光版本中可用。");
  },
  signOut: async () => undefined,
  isSignedIn: () => false,
};

async function unavailable(): Promise<{ data: unknown }> {
  throw new Error("AppDeploy 云端服务仅在已部署版本中可用。");
}

export const api = {
  get: unavailable,
  post: unavailable,
  put: unavailable,
  delete: unavailable,
};
'''
    (ROOT / "src/lib/appdeploy-client.mock.ts").write_text(mock, encoding="utf-8")

    declaration = r'''declare module "@appdeploy/client" {
  export interface AppDeployUser {
    userId: string;
    email?: string;
    name?: string;
    scope?: string;
  }
  export const auth: {
    getUser(): Promise<AppDeployUser | null>;
    signInWithRedirect(options?: { scope?: string }): Promise<void>;
    signOut(): Promise<void>;
    isSignedIn(): boolean;
  };
  export const api: {
    get(url: string, data?: unknown): Promise<{ data: unknown }>;
    post(url: string, data?: unknown): Promise<{ data: unknown }>;
    put(url: string, data?: unknown): Promise<{ data: unknown }>;
    delete(url: string, data?: unknown): Promise<{ data: unknown }>;
  };
}
'''
    (ROOT / "src/appdeploy-client.d.ts").write_text(declaration, encoding="utf-8")

    app_path = ROOT / "src/App.tsx"
    replace_once(
        app_path,
        'import { store, useStore } from "./store/store";\n',
        'import { store, useStore } from "./store/store";\nimport { startCloudSync } from "./store/cloud";\n',
    )
    replace_once(
        app_path,
        "        store.useDataset(sample.id);\n        setAtlas(sample);",
        "        store.useDataset(sample.id);\n        void startCloudSync(sample.id);\n        setAtlas(sample);",
    )

    me_path = ROOT / "src/pages/Me.tsx"
    replace_once(
        me_path,
        'import { toast } from "../ui/Toast";\n',
        'import { toast } from "../ui/Toast";\nimport { signIn, signOut, syncNow, useCloud } from "../store/cloud";\n',
    )
    replace_once(
        me_path,
        "  const saveError = useStore((s) => s.saveError);\n",
        "  const saveError = useStore((s) => s.saveError);\n  const cloud = useCloud();\n",
    )
    marker = '''        <section className="panel">
          <h3 className="eyebrow">数据</h3>
'''
    cloud_panel = '''        <section className="panel">
          <h3 className="eyebrow">账号与跨设备同步</h3>
          <p className="muted">{cloud.message}</p>
          {cloud.user ? (
            <div className="data-actions">
              <button className="btn btn-primary" onClick={() => void syncNow()} disabled={cloud.status === "syncing"}>
                {cloud.status === "syncing" ? "正在同步…" : "立即同步"}
              </button>
              <button className="btn btn-ghost" onClick={() => void signOut()}>
                退出登录
              </button>
            </div>
          ) : (
            <button className="btn btn-primary" onClick={() => void signIn()} disabled={!cloud.ready || cloud.status === "checking"}>
              {cloud.status === "checking" ? "正在检查账号…" : "登录并开启跨设备同步"}
            </button>
          )}
          <p className="muted">登录后，FSRS 记忆卡、收藏、学习统计和设置会在同一账号的设备间合并。试用版最多开放 30 个账号；退出登录不会删除本地记录。</p>
        </section>

'''
    replace_once(me_path, marker, cloud_panel + marker)
    replace_once(
        me_path,
        "          <p className=\"muted\">进度只存在这台设备的浏览器里：没有账号，没有服务器。换设备时，导出备份再导入即可。</p>",
        "          <p className=\"muted\">本地记录始终优先保留。可导出 JSON 备份；登录后还可通过云端账号在电脑、手机和平板间同步。</p>",
    )

    about_path = ROOT / "src/pages/About.tsx"
    replace_once(
        about_path,
        "            <li>\n              <b>进度只属于你。</b>没有账号，没有服务器，数据存在你的浏览器里，随时能导出。\n            </li>",
        "            <li>\n              <b>本地优先，云端可选。</b>游客数据保存在浏览器；登录后可在自己的设备间同步，随时导出备份。\n            </li>",
    )

    vite_path = ROOT / "vite.config.ts"
    replace_once(
        vite_path,
        "export default defineConfig({\n",
        """export default defineConfig(({ command }) => ({
  resolve: {
    alias: command === "serve" || process.env.VITE_USE_APPDEPLOY_MOCK === "true"
      ? { "@appdeploy/client": path.resolve("src/lib/appdeploy-client.mock.ts") }
      : {},
  },
""",
    )
    replace_once(
        vite_path,
        "  build: { chunkSizeWarningLimit: 600 },\n});",
        "  build: { chunkSizeWarningLimit: 600 },\n}));",
    )

    print("Cloud sync integration applied: snapshot transport, per-word conflict merge, AppDeploy auth UI, local mock, and local-first restore.")


if __name__ == "__main__":
    main()
