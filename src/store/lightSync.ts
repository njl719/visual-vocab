import { unzlibSync, zlibSync } from "fflate";
import { hashSeed } from "../lib/text";
import { mergeProgress } from "./cloud";
import { flush, sanitizeProgress, sanitizeSettings, store, type Progress, type Settings } from "./store";

export const SYNC_CODE_PREFIX = "VVSYNC1:";
export const LIGHT_SYNC_CONFIG_KEY = "word-atlas:light-sync-config:v1";
/** Default reviewLog cap for offline clipboard-friendly Sync Codes (keeps full cards/customWords/settings). */
export const DEFAULT_SYNC_CODE_MAX_LOGS = 600;
const GIST_FILENAME = "visual-vocab-sync.json";

export interface LightSyncBuildOptions {
  now?: number;
  /** Cap exported reviewLogs to the latest N entries (undefined preserves full history up to 5,000). */
  maxReviewLogs?: number;
}

export interface LightSyncPayload {
  app: "visual-vocab-sync";
  v: 1;
  datasetId: string;
  exportedAt: number;
  settingsUpdatedAt: number;
  progress: Progress;
  settings: Settings;
}

export interface LightSyncConfig {
  gistToken: string;
  gistId: string;
  webdavUrl: string;
  webdavUser: string;
  webdavPass: string;
  lastSyncedAt?: number;
  lastChannel?: "code" | "gist" | "webdav";
}

export const emptyLightSyncConfig: LightSyncConfig = {
  gistToken: "",
  gistId: "",
  webdavUrl: "",
  webdavUser: "",
  webdavPass: "",
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

function bytesToBase64Url(bytes: Uint8Array): string {
  // Chunked conversion avoids call-stack overflow on large Uint8Arrays (>64 KB).
  const CHUNK = 8192;
  let binary = "";
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + CHUNK));
    let part = "";
    for (let j = 0; j < slice.length; j++) part += String.fromCharCode(slice[j]);
    binary += part;
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const b64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function encodeBasicAuth(user: string, pass: string): string {
  const bytes = new TextEncoder().encode(`${user}:${pass}`);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `Basic ${btoa(binary)}`;
}

function checksumHex(text: string): string {
  return hashSeed(text).toString(16).padStart(8, "0");
}

export function buildLightSyncPayload(
  nowOrOpts: number | LightSyncBuildOptions = Date.now(),
): LightSyncPayload {
  const now = typeof nowOrOpts === "number" ? nowOrOpts : (nowOrOpts.now ?? Date.now());
  const maxReviewLogs = typeof nowOrOpts === "object" ? nowOrOpts.maxReviewLogs : undefined;
  flush();
  const { progress, settings, settingsUpdatedAt } = store.get();
  const rawLogs = progress.reviewLogs ?? [];
  const reviewLogs =
    typeof maxReviewLogs === "number" && Number.isFinite(maxReviewLogs) && maxReviewLogs >= 0 && rawLogs.length > maxReviewLogs
      ? rawLogs.slice(-Math.floor(maxReviewLogs))
      : rawLogs;
  return {
    app: "visual-vocab-sync",
    v: 1,
    datasetId: progress.datasetId,
    exportedAt: now,
    settingsUpdatedAt: settingsUpdatedAt || now,
    progress: { ...progress, reviewLogs, session: null },
    settings,
  };
}

export function parseLightSyncPayload(
  raw: unknown,
  expectedDatasetId: string,
): { ok: true; payload: LightSyncPayload } | { ok: false; error: string } {
  if (!isObj(raw)) return { ok: false, error: "同步数据格式无效。" };
  const isV1 = raw.app === "visual-vocab-sync" && raw.v === 1;
  const isBackup = raw.app === "word-atlas" && raw.version === 2;
  if (!isV1 && !isBackup) return { ok: false, error: "这不是词光的跨端同步快照。" };
  if (!isObj(raw.progress)) return { ok: false, error: "同步快照缺少进度字段。" };
  const dsId = typeof raw.datasetId === "string" ? raw.datasetId : (raw.progress.datasetId as string);
  if (dsId && dsId !== expectedDatasetId) {
    return { ok: false, error: "同步数据来自另一个词库，请先切换到对应词库。" };
  }
  const progress = sanitizeProgress({ ...raw.progress, session: null }, expectedDatasetId);
  const settings = sanitizeSettings(raw.settings);
  const exportedAt = typeof raw.exportedAt === "number" && Number.isFinite(raw.exportedAt) ? raw.exportedAt : Date.now();
  const settingsUpdatedAt =
    typeof raw.settingsUpdatedAt === "number" && Number.isFinite(raw.settingsUpdatedAt)
      ? raw.settingsUpdatedAt
      : exportedAt;
  return {
    ok: true,
    payload: {
      app: "visual-vocab-sync",
      v: 1,
      datasetId: expectedDatasetId,
      exportedAt,
      settingsUpdatedAt,
      progress,
      settings,
    },
  };
}

/** Encode current local progress & settings into a compact checksummed offline sync code. */
export function encodeSyncCode(
  payloadOrOpts?: LightSyncPayload | LightSyncBuildOptions,
): string {
  const isPayload =
    Boolean(payloadOrOpts) &&
    typeof payloadOrOpts === "object" &&
    "app" in payloadOrOpts! &&
    payloadOrOpts!.app === "visual-vocab-sync";
  const payload: LightSyncPayload = isPayload
    ? (payloadOrOpts as LightSyncPayload)
    : buildLightSyncPayload({
        now: (payloadOrOpts as LightSyncBuildOptions | undefined)?.now,
        maxReviewLogs:
          (payloadOrOpts as LightSyncBuildOptions | undefined)?.maxReviewLogs ??
          DEFAULT_SYNC_CODE_MAX_LOGS,
      });
  const json = JSON.stringify(payload);
  const compressed = zlibSync(new TextEncoder().encode(json), { level: 9 });
  const body = bytesToBase64Url(compressed);
  return `${SYNC_CODE_PREFIX}${checksumHex(body)}:${body}`;
}

/** Decode and verify a sync code without mutating live store state. */
export function decodeSyncCode(
  rawCode: string,
  expectedDatasetId: string,
): { ok: true; payload: LightSyncPayload } | { ok: false; error: string } {
  const clean = String(rawCode ?? "").replace(/\s+/g, "");
  if (!clean.startsWith(SYNC_CODE_PREFIX)) {
    return { ok: false, error: "同步码前缀不正确（应以 VVSYNC1: 开头）。" };
  }
  const rest = clean.slice(SYNC_CODE_PREFIX.length);
  const colon = rest.indexOf(":");
  if (colon !== 8) {
    return { ok: false, error: "同步码结构损坏，请确认已完整复制。" };
  }
  const expectedSum = rest.slice(0, 8).toLowerCase();
  const body = rest.slice(9);
  if (!body || checksumHex(body) !== expectedSum) {
    return { ok: false, error: "同步码校验未通过，可能漏复制了首尾字符。" };
  }
  try {
    const rawJson = new TextDecoder().decode(unzlibSync(base64UrlToBytes(body)));
    return parseLightSyncPayload(JSON.parse(rawJson), expectedDatasetId);
  } catch {
    return { ok: false, error: "同步码解压失败，请重新生成后再复制。" };
  }
}

/** Apply a verified remote snapshot to the active store using either CRDT-like merge or full replace. */
export function applyLightSyncPayload(
  remote: LightSyncPayload,
  mode: "merge" | "replace" = "merge",
): { cards: number; customWords: number; reviewLogs: number } {
  const local = store.get();
  if (mode === "replace") {
    const epoch = Math.max(Date.now(), (local.progress.resetEpoch ?? 0) + 1);
    const nextProgress: Progress = { ...remote.progress, updatedAt: epoch, resetEpoch: epoch };
    const nextSettings: Settings = { ...remote.settings, onboarded: true };
    store.restore(nextProgress, nextSettings, epoch);
    return {
      cards: Object.keys(nextProgress.cards).length,
      customWords: (nextProgress.customWords ?? []).length,
      reviewLogs: (nextProgress.reviewLogs ?? []).length,
    };
  }

  const mergedProgress = mergeProgress(local.progress, remote.progress);
  const mergedSettings: Settings =
    remote.settingsUpdatedAt > local.settingsUpdatedAt
      ? { ...remote.settings, onboarded: true }
      : local.settings;
  const nextSettingsAt = Math.max(local.settingsUpdatedAt, remote.settingsUpdatedAt);
  store.restore(mergedProgress, mergedSettings, nextSettingsAt);
  return {
    cards: Object.keys(mergedProgress.cards).length,
    customWords: (mergedProgress.customWords ?? []).length,
    reviewLogs: (mergedProgress.reviewLogs ?? []).length,
  };
}

/** Decode and apply a pasted sync code directly. */
export function importSyncCode(
  code: string,
  mode: "merge" | "replace" = "merge",
): { ok: true; cards: number; customWords: number; reviewLogs: number } | { ok: false; error: string } {
  const datasetId = store.get().progress.datasetId;
  const decoded = decodeSyncCode(code, datasetId);
  if (!decoded.ok) return decoded;
  const stats = applyLightSyncPayload(decoded.payload, mode);
  const cfg = readLightSyncConfig();
  writeLightSyncConfig({ ...cfg, lastSyncedAt: Date.now(), lastChannel: "code" });
  return { ok: true, ...stats };
}

export function readLightSyncConfig(): LightSyncConfig {
  if (typeof localStorage === "undefined") return { ...emptyLightSyncConfig };
  try {
    const raw = localStorage.getItem(LIGHT_SYNC_CONFIG_KEY);
    if (!raw) return { ...emptyLightSyncConfig };
    const p = JSON.parse(raw) as Partial<LightSyncConfig>;
    return {
      gistToken: typeof p.gistToken === "string" ? p.gistToken : "",
      gistId: typeof p.gistId === "string" ? p.gistId : "",
      webdavUrl: typeof p.webdavUrl === "string" ? p.webdavUrl : "",
      webdavUser: typeof p.webdavUser === "string" ? p.webdavUser : "",
      webdavPass: typeof p.webdavPass === "string" ? p.webdavPass : "",
      ...(typeof p.lastSyncedAt === "number" && Number.isFinite(p.lastSyncedAt) ? { lastSyncedAt: p.lastSyncedAt } : {}),
      ...(p.lastChannel === "code" || p.lastChannel === "gist" || p.lastChannel === "webdav"
        ? { lastChannel: p.lastChannel }
        : {}),
    };
  } catch {
    return { ...emptyLightSyncConfig };
  }
}

export function writeLightSyncConfig(cfg: LightSyncConfig): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(LIGHT_SYNC_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

export interface RemoteSyncResult {
  ok: boolean;
  error?: string;
  gistId?: string;
  cards?: number;
  customWords?: number;
  mergedRemote?: boolean;
  syncedAt?: number;
}

/**
 * Bidirectional sync via private GitHub Secret Gist (native browser CORS support — works on
 * static GitHub Pages, iOS Safari/PWA, Android, and desktop without any backend server).
 */
export async function syncWithGitHubGist(
  opts: { token: string; gistId?: string },
  fetchImpl: typeof fetch = fetch,
): Promise<RemoteSyncResult> {
  const token = opts.token.trim();
  const gistId = (opts.gistId ?? "").trim();
  if (!token) return { ok: false, error: "请先填写 GitHub Personal Access Token（需勾选 gist 权限）。" };

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
  const datasetId = store.get().progress.datasetId;
  let mergedRemote = false;

  try {
    if (gistId) {
      const getRes = await fetchImpl(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
        method: "GET",
        headers,
      });
      if (getRes.status === 401 || getRes.status === 403) {
        return { ok: false, error: "GitHub Token 无效或缺少 gist 读写权限（HTTP " + getRes.status + "）。" };
      }
      if (getRes.status === 404) {
        return { ok: false, error: "未找到该 Gist ID，请核对 ID 或留空以自动新建私密 Gist。" };
      }
      if (!getRes.ok) {
        return { ok: false, error: `读取 GitHub Gist 失败（HTTP ${getRes.status}）。` };
      }
      const data = (await getRes.json()) as {
        files?: Record<string, { content?: string; truncated?: boolean; raw_url?: string }>;
      };
      const file = data.files?.[GIST_FILENAME] ?? Object.values(data.files ?? {})[0];
      let content = file?.content ?? "";
      if (file?.truncated && file.raw_url) {
        const rawRes = await fetchImpl(file.raw_url);
        if (!rawRes.ok) {
          return { ok: false, error: `读取大型 Gist 完整快照失败（HTTP ${rawRes.status}）。` };
        }
        content = await rawRes.text();
      }
      if (content.trim()) {
        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(content);
        } catch {
          return { ok: false, error: "远端 Gist 文件不是有效的 JSON。" };
        }
        const parsed = parseLightSyncPayload(parsedJson, datasetId);
        if (!parsed.ok) return { ok: false, error: parsed.error };
        applyLightSyncPayload(parsed.payload, "merge");
        mergedRemote = true;
      }

      const mergedPayload = buildLightSyncPayload();
      const patchRes = await fetchImpl(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          description: "Visual Vocab (词光) 跨端学习进度同步",
          files: { [GIST_FILENAME]: { content: JSON.stringify(mergedPayload) } },
        }),
      });
      if (!patchRes.ok) {
        return { ok: false, error: `写入 GitHub Gist 失败（HTTP ${patchRes.status}）。` };
      }
      const now = Date.now();
      return {
        ok: true,
        gistId,
        cards: Object.keys(mergedPayload.progress.cards).length,
        customWords: (mergedPayload.progress.customWords ?? []).length,
        mergedRemote,
        syncedAt: now,
      };
    }

    // Create a new private Secret Gist on first sync
    const localPayload = buildLightSyncPayload();
    const createRes = await fetchImpl("https://api.github.com/gists", {
      method: "POST",
      headers,
      body: JSON.stringify({
        description: "Visual Vocab (词光) 跨端学习进度同步",
        public: false,
        files: { [GIST_FILENAME]: { content: JSON.stringify(localPayload) } },
      }),
    });
    if (createRes.status === 401 || createRes.status === 403) {
      return { ok: false, error: "GitHub Token 无效或缺少 gist 权限（HTTP " + createRes.status + "）。" };
    }
    if (!createRes.ok) {
      return { ok: false, error: `创建私密 Gist 失败（HTTP ${createRes.status}）。` };
    }
    const created = (await createRes.json()) as { id?: string };
    if (!created.id) return { ok: false, error: "GitHub 未返回 Gist ID。" };
    const now = Date.now();
    return {
      ok: true,
      gistId: created.id,
      cards: Object.keys(localPayload.progress.cards).length,
      customWords: (localPayload.progress.customWords ?? []).length,
      mergedRemote: false,
      syncedAt: now,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, error: `无法连接 GitHub API：${msg.slice(0, 120)}` };
  }
}

/**
 * Bidirectional sync via WebDAV (Nextcloud / Alist / 坚果云 / self-hosted DAV).
 * Performs GET -> CRDT merge -> PUT. Note: some public WebDAV servers block browser CORS
 * unless accessed through a CORS-enabled proxy or Capacitor native iOS/Android shell.
 */
export async function syncWithWebDav(
  opts: { url: string; username: string; password: string },
  fetchImpl: typeof fetch = fetch,
): Promise<RemoteSyncResult> {
  const rawUrl = opts.url.trim();
  if (!/^https?:\/\/.+/i.test(rawUrl)) {
    return { ok: false, error: "请输入有效的 WebDAV 文件地址（如 https://dav.example.com/VisualVocab/sync.json）。" };
  }
  const headers: Record<string, string> = {};
  if (opts.username.trim() || opts.password) {
    headers.Authorization = encodeBasicAuth(opts.username.trim(), opts.password);
  }
  const datasetId = store.get().progress.datasetId;
  let mergedRemote = false;

  try {
    const getRes = await fetchImpl(rawUrl, { method: "GET", headers });
    if (getRes.status === 401 || getRes.status === 403) {
      return { ok: false, error: `WebDAV 认证失败（HTTP ${getRes.status}），请检查账号与应用专用密码。` };
    }
    if (getRes.ok) {
      const text = await getRes.text();
      if (text.trim()) {
        let json: unknown;
        try {
          json = JSON.parse(text);
        } catch {
          return { ok: false, error: "远端 WebDAV 文件不是有效的 JSON。" };
        }
        const parsed = parseLightSyncPayload(json, datasetId);
        if (!parsed.ok) return { ok: false, error: parsed.error };
        applyLightSyncPayload(parsed.payload, "merge");
        mergedRemote = true;
      }
    } else if (getRes.status !== 404) {
      return { ok: false, error: `读取 WebDAV 远端文件失败（HTTP ${getRes.status}）。` };
    }

    const mergedPayload = buildLightSyncPayload();
    const putRes = await fetchImpl(rawUrl, {
      method: "PUT",
      headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(mergedPayload),
    });
    if (putRes.status === 401 || putRes.status === 403) {
      return { ok: false, error: `WebDAV 写入权限不足（HTTP ${putRes.status}）。` };
    }
    if (putRes.status === 409) {
      return { ok: false, error: "WebDAV 目标父目录不存在（HTTP 409），请先在网盘中创建对应文件夹。" };
    }
    if (!putRes.ok) {
      return { ok: false, error: `上传 WebDAV 同步文件失败（HTTP ${putRes.status}）。` };
    }

    return {
      ok: true,
      cards: Object.keys(mergedPayload.progress.cards).length,
      customWords: (mergedPayload.progress.customWords ?? []).length,
      mergedRemote,
      syncedAt: Date.now(),
    };
  } catch {
    return {
      ok: false,
      error: "WebDAV 请求被网络或浏览器跨域（CORS）策略拦截。网页端推荐使用「GitHub Gist 同步」或「一键同步码」，或在 Capacitor iOS/Android 原生壳中使用 WebDAV。",
    };
  }
}
