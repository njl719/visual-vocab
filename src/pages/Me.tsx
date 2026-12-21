import { ArrowRight, Bell, CalendarPlus, Cloud, Copy, Download, RefreshCw, RotateCcw, ShieldCheck, Sliders, Upload, Volume2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAtlas } from "../atlas/context";
import { MEDIA } from "../atlas/types";
import { play, unlockAudio } from "../lib/audio";
import { IS_PUBLIC_FULL_SITE } from "../config";
import {
  downloadStudyReminderIcs,
  readStoragePersistence,
  requestPersistentStorage,
  syncNativeStudyReminder,
  type StoragePersistenceStatus,
} from "../lib/nativeBridge";
import { go } from "../lib/router";
import { calibrateFsrsParameters, evaluateFsrsLogs, MIN_CALIBRATION_REVIEWS, type FsrsCalibrationResult } from "../store/fsrsOptimizer";
import {
  DEFAULT_SYNC_CODE_MAX_LOGS,
  encodeSyncCode,
  importSyncCode,
  readLightSyncConfig,
  syncWithGitHubGist,
  syncWithWebDav,
  writeLightSyncConfig,
  type LightSyncConfig,
} from "../store/lightSync";
import { applyMutePreference, applySpellPreference, recommendedDailyNew } from "../store/session";
import { DEFAULT_FSRS_WEIGHTS, isMastered } from "../store/srs";
import { dayKey, exportBackup, importBackup, resetProgress, store, useStore, type Settings } from "../store/store";
import { toast } from "../ui/Toast";
import { NumberTicker, useSpotlightHandlers } from "../ui/motion";
import {
  cacheOfflinePack,
  formatStorageBytes,
  readOfflineCacheStatus,
  type OfflineCacheStatus,
} from "../lib/offline";
import { signIn, signOut, syncNow, useCloud } from "../store/cloud";
import { streakOf } from "./Today";

export function Me() {
  const atlas = useAtlas();
  const progress = useStore((s) => s.progress);
  const settings = useStore((s) => s.settings);
  const saveError = useStore((s) => s.saveError);
  const cloud = useCloud();
  const file = useRef<HTMLInputElement>(null);
  const [offlineStatus, setOfflineStatus] = useState<OfflineCacheStatus | null>(null);
  const [offlineBusy, setOfflineBusy] = useState(false);
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [persistStatus, setPersistStatus] = useState<StoragePersistenceStatus | null>(null);

  // Personal FSRS calibration state
  const [calibrationResult, setCalibrationResult] = useState<FsrsCalibrationResult | null>(null);

  // Lightweight cross-device sync state (Sync Code / GitHub Gist / WebDAV)
  const [syncTab, setSyncTab] = useState<"code" | "gist" | "webdav">("code");
  const [syncCodeOut, setSyncCodeOut] = useState("");
  const [syncCodeIn, setSyncCodeIn] = useState("");
  const [syncCfg, setSyncCfg] = useState<LightSyncConfig>(() => readLightSyncConfig());
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const stats = useMemo(() => {
    const cards = Object.values(progress.cards);
    const days = Object.values(progress.days);
    const r = days.reduce((n, d) => n + d.r, 0);
    const c = days.reduce((n, d) => n + d.c, 0);
    const t = days.reduce((n, d) => n + d.t, 0);
    const now = Date.now();
    const forecast = Array.from({ length: 7 }, (_, i) => {
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      end.setDate(end.getDate() + i);
      const start = new Date(end);
      start.setHours(0, 0, 0, 0);
      return cards.filter((x) => (i === 0 ? x.due <= end.getTime() : x.due >= start.getTime() && x.due <= end.getTime())).length;
    });
    void now;
    return { learned: cards.length, mastered: cards.filter(isMastered).length, reviews: r, accuracy: r ? Math.round((c / r) * 100) : 0, minutes: Math.round(t / 60), forecast };
  }, [progress]);

  const sections = useMemo(() => {
    if (atlas.topics.length === 0 || atlas.topics.length > 6) return [];
    const rows = atlas.topics.map(([key, name]) => ({
      key,
      name,
      total: 0,
      illustrated: 0,
      learned: 0,
      mastered: 0,
    }));
    for (const w of atlas.words) {
      const s = rows[w.topic];
      if (!s) continue;
      s.total++;
      if (w.media & MEDIA.img) s.illustrated++;
      const c = progress.cards[w.id];
      if (c) {
        s.learned++;
        if (isMastered(c)) s.mastered++;
      }
    }
    return rows;
  }, [atlas, progress.cards]);

  useEffect(() => {
    let active = true;
    void readOfflineCacheStatus().then((status) => {
      if (active) setOfflineStatus(status);
    });
    void readStoragePersistence().then((st) => {
      if (active) setPersistStatus(st);
    });
    return () => {
      active = false;
    };
  }, []);

  const fsrsEval = useMemo(
    () =>
      evaluateFsrsLogs(
        progress.reviewLogs ?? [],
        settings.fsrsWeights ?? DEFAULT_FSRS_WEIGHTS,
        settings.retention,
      ),
    [progress.reviewLogs, settings.fsrsWeights, settings.retention],
  );

  const runFsrsCalibration = () => {
    const res = calibrateFsrsParameters(progress.reviewLogs ?? [], settings.retention);
    setCalibrationResult(res);
    if (!res.ok) {
      toast(res.reason ?? "样本量不足，暂无法校准。", "warn");
      return;
    }
    if (res.improved) {
      store.settings({ fsrsWeights: res.weights, fsrsCalibratedAt: Date.now() });
      toast("个人 FSRS 参数校准已生效！", "ok");
    } else {
      toast("当前默认 FSRS-6 参数已贴合你的遗忘曲线，无需调整。");
    }
  };

  const resetFsrsWeights = () => {
    store.settings({ fsrsWeights: undefined, fsrsCalibratedAt: undefined });
    setCalibrationResult(null);
    toast("已恢复标准 FSRS-6 默认参数");
  };

  const updateSyncCfg = (patch: Partial<LightSyncConfig>) => {
    setSyncCfg((prev) => {
      const next = { ...prev, ...patch };
      writeLightSyncConfig(next);
      return next;
    });
  };

  const copyText = async (value: string): Promise<boolean> => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch {
      // Fallback below for restricted iOS Safari / embedded WebViews.
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      ta.style.pointerEvents = "none";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const generateAndCopySyncCode = async () => {
    const code = encodeSyncCode();
    setSyncCodeOut(code);
    const copied = await copyText(code);
    if (copied) {
      toast(`已生成并复制同步码（${code.length} 字符），可直接发给另一台设备粘贴合并。`, "ok");
    } else {
      toast("已生成同步码，请手动全选下方文本框复制。");
    }
  };

  const applyPastedSyncCode = (mode: "merge" | "replace") => {
    if (!syncCodeIn.trim()) {
      toast("请先粘贴另一台设备生成的同步码。", "warn");
      return;
    }
    if (mode === "replace" && !confirm("确定用该同步码完全覆盖本机记录？建议使用「智能合并」保留两端最新进度。")) {
      return;
    }
    const res = importSyncCode(syncCodeIn, mode);
    if (!res.ok) {
      setSyncNotice(res.error);
      toast(res.error, "warn");
      return;
    }
    setSyncCodeIn("");
    const msg = `${mode === "merge" ? "已智能合并" : "已覆盖恢复"} ${res.cards} 张记忆卡 · ${res.customWords} 个自建生词 · ${res.reviewLogs} 条复习日志。`;
    setSyncNotice(msg);
    setSyncCfg(readLightSyncConfig());
    toast(msg, "ok");
  };

  const runGistSync = async () => {
    setSyncBusy(true);
    setSyncNotice(null);
    try {
      const res = await syncWithGitHubGist({ token: syncCfg.gistToken, gistId: syncCfg.gistId });
      if (!res.ok) {
        setSyncNotice(res.error ?? "GitHub Gist 同步失败。");
        toast(res.error ?? "GitHub Gist 同步失败。", "warn");
        return;
      }
      updateSyncCfg({
        gistId: res.gistId ?? syncCfg.gistId,
        lastSyncedAt: res.syncedAt ?? Date.now(),
        lastChannel: "gist",
      });
      const msg = res.mergedRemote
        ? `GitHub Gist 双向合并成功：${res.cards} 张记忆卡 · ${res.customWords} 个自建生词。`
        : `已自动创建私密 Gist（${res.gistId}）并上传本机进度！另一台设备填入相同 Token 与 Gist ID 即可互通。`;
      setSyncNotice(msg);
      toast(msg, "ok");
    } finally {
      setSyncBusy(false);
    }
  };

  const runWebDavSync = async () => {
    setSyncBusy(true);
    setSyncNotice(null);
    try {
      const res = await syncWithWebDav({
        url: syncCfg.webdavUrl,
        username: syncCfg.webdavUser,
        password: syncCfg.webdavPass,
      });
      if (!res.ok) {
        setSyncNotice(res.error ?? "WebDAV 同步失败。");
        toast(res.error ?? "WebDAV 同步失败。", "warn");
        return;
      }
      updateSyncCfg({ lastSyncedAt: res.syncedAt ?? Date.now(), lastChannel: "webdav" });
      const msg = res.mergedRemote
        ? `WebDAV 双向合并成功：${res.cards} 张记忆卡 · ${res.customWords} 个自建生词。`
        : `已首次上传学习进度到 WebDAV（${res.cards} 张记忆卡）。`;
      setSyncNotice(msg);
      toast(msg, "ok");
    } finally {
      setSyncBusy(false);
    }
  };

  const handleReminderToggle = async (enabled: boolean) => {
    set({ reminderEnabled: enabled });
    const res = await syncNativeStudyReminder(enabled, settings.reminderTime);
    toast(res.message, res.ok ? "ok" : "warn");
  };

  const handleReminderTimeChange = async (time: string) => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return;
    set({ reminderTime: time });
    if (settings.reminderEnabled) {
      const res = await syncNativeStudyReminder(true, time);
      toast(res.message, res.ok ? "ok" : "warn");
    }
  };

  const handleRequestPersist = async () => {
    const st = await requestPersistentStorage();
    setPersistStatus(st);
    toast(
      st.persisted
        ? "已获得浏览器持久化存储授权，离线词库与学习进度更不易被系统清理。"
        : "当前浏览器未授予持久化标志，建议「添加到主屏幕」或使用 Capacitor 原生壳长期保存。",
      st.persisted ? "ok" : "warn",
    );
  };

  const prepareOffline = async () => {
    setOfflineBusy(true);
    setOfflineError(null);
    try {
      const status = await cacheOfflinePack();
      setOfflineStatus(status);
      toast("离线包已准备好，断网后仍可继续学习。", "ok");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setOfflineError(message);
      toast("离线缓存失败：" + message, "warn");
    } finally {
      setOfflineBusy(false);
    }
  };

  const set = (patch: Partial<Settings>) => store.settings(patch);
  const testPronunciation = (accent = settings.accent, rate = settings.speechRate) => {
    unlockAudio();
    const alt = accent === "uk" ? "us" : "uk";
    const sample = atlas.words.find((w) => atlas.audio(w, accent)) ?? atlas.words[0];
    if (sample) {
      void play(atlas.audio(sample, accent), sample.word, accent, rate, {
        fallbackUrls: [atlas.audio(sample, alt)],
      });
    } else {
      void play(null, "serendipity", accent, rate);
    }
  };
  const download = () => {
    const blob = new Blob([exportBackup()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `word-atlas-backup-${dayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const restore = async (f: File) => {
    if (f.size > 30 * 1024 * 1024) return toast("文件太大，不像是学习备份。", "warn");
    const r = importBackup(await f.text());
    toast(r.ok ? `已恢复 ${r.cards} 个词的记忆` : r.error, r.ok ? "ok" : "warn");
  };
  const maxF = Math.max(1, ...stats.forecast);
  const remainingNew = Math.max(0, atlas.count - stats.learned);
  const examPlan = useMemo(
    () => recommendedDailyNew(remainingNew, settings.examDate),
    [remainingNew, settings.examDate],
  );
  const spot = useSpotlightHandlers<HTMLElement>();

  return (
    <div className="page me">
      <header className="page-head text-reveal">
        <p className="eyebrow">我的</p>
        <h1 className="display">你的星空</h1>
      </header>

      <dl className="stat-strip stagger-in" aria-label="学习统计">
        <div className="spot" {...spot}>
          <dt>连续学习</dt>
          <dd>
            <NumberTicker value={streakOf(progress.days)} />
            <small>天</small>
          </dd>
        </div>
        <div className="spot" {...spot}>
          <dt>已点亮</dt>
          <dd><NumberTicker value={stats.learned} /></dd>
        </div>
        <div className="spot" {...spot}>
          <dt>长期记住</dt>
          <dd><NumberTicker value={stats.mastered} /></dd>
        </div>
        <div className="spot" {...spot}>
          <dt>首次正确率</dt>
          <dd>
            <NumberTicker value={stats.accuracy} />
            <small>%</small>
          </dd>
        </div>
        <div className="spot" {...spot}>
          <dt>学习时长</dt>
          <dd>
            <NumberTicker value={stats.minutes} />
            <small>分钟</small>
          </dd>
        </div>
      </dl>

      <div className="me-grid">
        <section className="panel">
          <h3 className="eyebrow">过去 20 周</h3>
          <Heatmap days={progress.days} />
          <p className="muted">一格是一天，颜色越深，那天答得越多。「长期记住」指记忆稳定度超过 21 天。</p>
        </section>

        <section className="panel">
          <h3 className="eyebrow">未来 7 天的复习量</h3>
          <ol className="forecast">
            {stats.forecast.map((n, i) => (
              <li key={i}>
                <span style={{ height: `${(n / maxF) * 100}%` }} />
                <b>{n}</b>
                <small>{i === 0 ? "今天" : i === 1 ? "明天" : `+${i}`}</small>
              </li>
            ))}
          </ol>
        </section>

        <div className="me-left-stack">
          {sections.length > 0 && (
            <section className="panel me-sections">
              <div className="panel-head">
                <h3 className="eyebrow">分册配图与掌握进度</h3>
                <span className="muted">
                  共 {atlas.illustrated.toLocaleString()} / {atlas.count.toLocaleString()} 词有插图（{Math.round((atlas.illustrated / Math.max(1, atlas.count)) * 100)}%）
                </span>
              </div>
              <ul className="me-section-list">
                {sections.map((s) => {
                  const illoPct = s.total ? Math.round((s.illustrated / s.total) * 100) : 0;
                  const learnPct = s.total ? Math.round((s.learned / s.total) * 100) : 0;
                  return (
                    <li key={s.key}>
                      <button type="button" className="me-section-row" onClick={() => go({ page: "atlas", topic: s.key })}>
                        <div className="me-section-head">
                          <b>{s.name}</b>
                          <span>
                            已学 {s.learned.toLocaleString()} / {s.total.toLocaleString()}
                            {s.mastered > 0 ? ` · 掌握 ${s.mastered}` : ""}
                            <ArrowRight size={14} />
                          </span>
                        </div>
                        <div className="section-bar" aria-hidden="true">
                          <span className="section-bar-illo" style={{ width: `${illoPct}%` }} />
                          {learnPct > 0 && <span className="section-bar-learn" style={{ width: `${learnPct}%` }} />}
                        </div>
                        <small className="muted">插图覆盖 {s.illustrated.toLocaleString()} / {s.total.toLocaleString()}（{illoPct}%）</small>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="panel fsrs-panel">
            <div className="panel-head">
              <h3 className="eyebrow">
                <Sliders size={13} /> 个人 FSRS 参数校准
              </h3>
              <span className={`chip ${settings.fsrsWeights ? "chip-status is-done" : ""}`}>
                {settings.fsrsWeights ? "已启用个人参数" : "标准 FSRS-6"}
              </span>
            </div>
            <p className="muted">
              基于你的真实历史复习日志，采用 L2 正则化对数损失优化个人遗忘曲线参数（满 {MIN_CALIBRATION_REVIEWS} 条跨时段复习记录即可校准）。
            </p>
            <dl className="mini-stats fsrs-stats">
              <div>
                <dt>累计日志</dt>
                <dd>{fsrsEval.totalLogs}</dd>
              </div>
              <div>
                <dt>有效跨日样本</dt>
                <dd>{fsrsEval.evaluableReviews}</dd>
              </div>
              <div>
                <dt>实测回忆率</dt>
                <dd>
                  {fsrsEval.evaluableReviews > 0 ? Math.round(fsrsEval.observedRetention * 100) : "--"}
                  {fsrsEval.evaluableReviews > 0 && <small>%</small>}
                </dd>
              </div>
              <div>
                <dt>预测损失</dt>
                <dd>{fsrsEval.evaluableReviews > 0 ? fsrsEval.logLoss.toFixed(3) : "--"}</dd>
              </div>
            </dl>
            {calibrationResult && <p className="muted fsrs-summary">{calibrationResult.summary}</p>}
            {settings.fsrsCalibratedAt && (
              <p className="muted">
                上次校准时间：{new Date(settings.fsrsCalibratedAt).toLocaleString()}
              </p>
            )}
            <div className="data-actions">
              <button type="button" className="btn btn-primary" onClick={runFsrsCalibration}>
                <RefreshCw size={16} /> 立即校准个人 FSRS
              </button>
              {settings.fsrsWeights && (
                <button type="button" className="btn btn-ghost" onClick={resetFsrsWeights}>
                  恢复默认 FSRS-6
                </button>
              )}
            </div>
          </section>

          <section className="panel light-sync-panel">
            <div className="panel-head">
              <h3 className="eyebrow">
                <Cloud size={13} /> 轻量跨端同步（免登录）
              </h3>
              {syncCfg.lastSyncedAt && (
                <span className="muted">
                  最近同步：{new Date(syncCfg.lastSyncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              )}
            </div>
            <p className="muted">
              在手机、iPad 与电脑间同步 FSRS 记忆卡、自建生词本与复习日志；默认采用字段级时间戳双向合并，不会覆盖两端最新进度。
            </p>
            <div className="segmented" role="tablist" aria-label="跨端同步方式">
              <button type="button" className={syncTab === "code" ? "is-on" : ""} onClick={() => setSyncTab("code")}>
                一键同步码
              </button>
              <button type="button" className={syncTab === "gist" ? "is-on" : ""} onClick={() => setSyncTab("gist")}>
                GitHub Gist
              </button>
              <button type="button" className={syncTab === "webdav" ? "is-on" : ""} onClick={() => setSyncTab("webdav")}>
                WebDAV
              </button>
            </div>

            {syncTab === "code" && (
              <div className="sync-body">
                <div className="data-actions">
                  <button type="button" className="btn btn-primary" onClick={() => void generateAndCopySyncCode()}>
                    <Copy size={16} /> 生成并复制同步码
                  </button>
                </div>
                {syncCodeOut && (
                  <>
                    <p className="muted sync-code-meta">
                      同步码长度：<b>{syncCodeOut.length.toLocaleString()}</b> 字符（约 {(syncCodeOut.length / 1024).toFixed(1)} KB）· 已含全部 {Object.keys(progress.cards).length} 张记忆卡与 {(progress.customWords ?? []).length} 个自建生词
                      {(progress.reviewLogs?.length ?? 0) > DEFAULT_SYNC_CODE_MAX_LOGS &&
                        `（离线码精简保留最近 ${DEFAULT_SYNC_CODE_MAX_LOGS} 条复习日志；Gist/WebDAV 同步完整日志）`}
                      {syncCodeOut.length > 15000 &&
                        " · 当前词卡量较大，若微信单条消息超限建议使用「GitHub Gist」或下方「导出备份」文件传输。"}
                    </p>
                    <textarea
                      className="sync-textarea"
                      rows={3}
                      readOnly
                      value={syncCodeOut}
                      onFocus={(e) => e.currentTarget.select()}
                      aria-label="已生成的同步码"
                    />
                  </>
                )}
                <label className="cw-field">
                  <span>粘贴另一台设备的同步码（以 VVSYNC1: 开头）</span>
                  <textarea
                    className="sync-textarea"
                    rows={3}
                    value={syncCodeIn}
                    onChange={(e) => setSyncCodeIn(e.target.value)}
                    placeholder="粘贴同步码后点击「智能合并」即可无损同步两端记忆进度…"
                    spellCheck={false}
                  />
                </label>
                <div className="data-actions">
                  <button type="button" className="btn btn-primary" onClick={() => applyPastedSyncCode("merge")} disabled={!syncCodeIn.trim()}>
                    智能合并（推荐）
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => applyPastedSyncCode("replace")} disabled={!syncCodeIn.trim()}>
                    覆盖本机
                  </button>
                </div>
              </div>
            )}

            {syncTab === "gist" && (
              <div className="sync-body">
                <p className="muted">
                  推荐网页与 iPhone 跨端使用：GitHub API 原生支持浏览器跨域，只需填入勾选 <code>gist</code> 权限的个人令牌（仅保存在本机，永不上传）。Gist ID 留空将自动新建私密 Gist。
                </p>
                <label className="cw-field">
                  <span>GitHub Personal Access Token（需 gist 权限）</span>
                  <input
                    type="password"
                    value={syncCfg.gistToken}
                    onChange={(e) => updateSyncCfg({ gistToken: e.target.value })}
                    placeholder="ghp_... 或 github_pat_..."
                    autoComplete="off"
                  />
                </label>
                <label className="cw-field">
                  <span>Gist ID（首次留空自动创建；第二台设备填入同一 ID）</span>
                  <div className="sync-inline-row">
                    <input
                      type="text"
                      value={syncCfg.gistId}
                      onChange={(e) => updateSyncCfg({ gistId: e.target.value })}
                      placeholder="首次同步留空即可自动创建私密 Gist"
                      spellCheck={false}
                    />
                    {syncCfg.gistId && (
                      <button
                        type="button"
                        className="chip-btn"
                        onClick={() => {
                          void copyText(syncCfg.gistId).then((ok) => {
                            toast(ok ? "已复制 Gist ID" : "自动复制受限，请长按输入框复制 Gist ID", ok ? "ok" : "warn");
                          });
                        }}
                      >
                        <Copy size={13} /> 复制 ID
                      </button>
                    )}
                  </div>
                </label>
                <div className="data-actions">
                  <button type="button" className="btn btn-primary" onClick={() => void runGistSync()} disabled={syncBusy}>
                    <RefreshCw size={16} /> {syncBusy ? "正在双向合并…" : "立即与 GitHub Gist 双向同步"}
                  </button>
                </div>
              </div>
            )}

            {syncTab === "webdav" && (
              <div className="sync-body">
                <p className="muted">
                  支持 Nextcloud / Alist / 自建 WebDAV（或 Capacitor 原生壳内的坚果云）。凭证仅保存在当前设备。
                </p>
                <label className="cw-field">
                  <span>WebDAV 同步文件地址</span>
                  <input
                    type="url"
                    value={syncCfg.webdavUrl}
                    onChange={(e) => updateSyncCfg({ webdavUrl: e.target.value })}
                    placeholder="https://dav.example.com/VisualVocab/sync.json"
                    spellCheck={false}
                  />
                </label>
                <div className="cw-row-2">
                  <label className="cw-field">
                    <span>用户名</span>
                    <input
                      type="text"
                      value={syncCfg.webdavUser}
                      onChange={(e) => updateSyncCfg({ webdavUser: e.target.value })}
                      autoComplete="off"
                    />
                  </label>
                  <label className="cw-field">
                    <span>应用专用密码</span>
                    <input
                      type="password"
                      value={syncCfg.webdavPass}
                      onChange={(e) => updateSyncCfg({ webdavPass: e.target.value })}
                      autoComplete="off"
                    />
                  </label>
                </div>
                <div className="data-actions">
                  <button type="button" className="btn btn-primary" onClick={() => void runWebDavSync()} disabled={syncBusy}>
                    <RefreshCw size={16} /> {syncBusy ? "正在同步…" : "立即 WebDAV 双向同步"}
                  </button>
                </div>
              </div>
            )}
            {syncNotice && <p className="muted sync-notice">{syncNotice}</p>}
          </section>

          <section className="panel">
            <h3 className="eyebrow">离线缓存 · 手机 / 平板 &amp; iOS 原生持久化</h3>
            <p className="muted">
              {offlineStatus
                ? (offlineStatus.ready
                    ? `离线包已就绪（${offlineStatus.version}）· 核心与应用分片 ${offlineStatus.cached}/${offlineStatus.total}`
                    : `离线缓存（${offlineStatus.version}）${offlineStatus.cached}/${offlineStatus.total} · 建议下载完整离线包`) +
                  (formatStorageBytes(offlineStatus.usageBytes)
                    ? ` · 本机已用 ${formatStorageBytes(offlineStatus.usageBytes)}`
                    : "")
                : "正在检查离线缓存…"}
            </p>
            {persistStatus && (
              <p className="muted">
                存储持久化：<b>{persistStatus.persisted ? "已受保护（不易被系统清理）" : "常规模式"}</b>
                {persistStatus.platform === "ios-safari" && " · iOS Safari 标签页连续 7 天未打开可能会清理本地缓存，建议添加到主屏幕或使用 Capacitor iOS 轻量原生壳。"}
                {persistStatus.platform === "capacitor-ios" && " · 已运行在 Capacitor iOS 原生容器中，离线词库与本地通知已原生持久化。"}
              </p>
            )}
            <div className="data-actions">
              <button
                className="btn btn-primary"
                onClick={() => void prepareOffline()}
                disabled={offlineBusy || !offlineStatus?.supported}
              >
                <Download size={18} />
                {offlineBusy ? "正在缓存…" : offlineStatus?.ready ? "检查并更新离线包" : "下载离线包"}
              </button>
              {persistStatus?.supported && !persistStatus.persisted && (
                <button type="button" className="btn btn-ghost" onClick={() => void handleRequestPersist()}>
                  <ShieldCheck size={17} /> 申请存储持久化
                </button>
              )}
            </div>
            <p className="muted">
              {IS_PUBLIC_FULL_SITE
                ? "完整 6,529 词词库在首次打开后会自动缓存到本机 IndexedDB，再次访问秒开并在后台静默检测新版；离线包按钮会一并缓存全部页面代码与基础媒体包，断网也可流畅复习并记录进度。"
                : import.meta.env.DEV
                  ? "本机开发预览的完整 6,529 词词库会自动保存到 IndexedDB；离线包按钮负责缓存应用壳和基础媒体。"
                  : "完整 6,529 词词库在首次成功登录后会自动保存到本机 IndexedDB；离线包按钮负责缓存应用壳和基础媒体。浏览过的配图与音频会自动缓存，离线仍可继续复习。"}
            </p>
            <p className="muted">
              {IS_PUBLIC_FULL_SITE
                ? "iPhone 长期使用方案：可先「添加到主屏幕 + 导出 .ics 每日提醒」，仓库亦已内置 capacitor.config.ts 与 iOS 封装指南（docs/IOS_CAPACITOR_GUIDE.md），套一层轻量 Capacitor 原生壳即可彻底固化离线缓存与原生提醒。"
                : "手机安装：Android Chrome 菜单 → 安装应用；iPhone / iPad Safari 分享 → 添加到主屏幕。仓库亦提供 Capacitor 轻量原生封装配置，便于长期在 iPhone 上离线使用。"}
            </p>
            {offlineError && <p className="warn-text">{offlineError}</p>}
          </section>
        </div>

        <section className="panel settings">
          <h3 className="eyebrow">学习设置</h3>
          <Field label="每日新词" hint="必考词优先出词；支持考研高频刷词配速。">
            <div className="segmented">
              {[10, 20, 30, 50, 80].map((n) => (
                <button key={n} className={settings.dailyNew === n ? "is-on" : ""} onClick={() => set({ dailyNew: n })}>
                  {n}
                </button>
              ))}
            </div>
          </Field>
          <Field label="每日复习上限（防断签爆炸）" hint="断签几天后自动把今日复习量截流在安全上限内，避免数百词同时压顶。">
            <div className="segmented">
              {([
                [50, "50"],
                [80, "80"],
                [120, "120"],
                [0, "不限"],
              ] as const).map(([cap, label]) => (
                <button key={cap} className={settings.dailyReviewCap === cap ? "is-on" : ""} onClick={() => set({ dailyReviewCap: cap })}>
                  {label}
                </button>
              ))}
            </div>
          </Field>
          <Toggle
            label="断签防雪崩智能缓冲"
            hint="当逾期复习超出上限时，优先调度最易救回的高价值词，并自动暂缓部分新词直到积压消化。"
            on={settings.backlogProtection}
            set={(v) => set({ backlogProtection: v })}
          />
          <Field
            label="目标考试日期（可选）"
            hint={
              examPlan
                ? `距考试还有 ${examPlan.daysUntilExam} 天（预留 45 天考前冲刺，共 ${examPlan.studyDays} 天刷完剩余 ${remainingNew.toLocaleString()} 词），建议每天新学 ${examPlan.daily} 词。`
                : "填写考研日期后，自动反推每日新词配速（默认预留 45 天考前总复习）。"
            }
          >
            <div className="me-exam-row">
              <input
                type="date"
                className="date-input"
                value={settings.examDate}
                onChange={(e) => set({ examDate: e.target.value })}
                aria-label="目标考试日期"
              />
              {examPlan && examPlan.daily > 0 && settings.dailyNew !== examPlan.daily && (
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => {
                    set({ dailyNew: examPlan.daily });
                    toast(`已将每日新词调整为 ${examPlan.daily} 词`);
                  }}
                >
                  套用 {examPlan.daily} 词/天
                </button>
              )}
            </div>
          </Field>
          <Field label="从哪个难度开始" hint="跳过已经熟悉的低级别词。">
            <div className="segmented">
              {atlas.cefr.map((l, i) => (
                <button key={l} className={settings.startLevel === i ? "is-on" : ""} onClick={() => set({ startLevel: i })}>
                  {l}
                </button>
              ))}
            </div>
          </Field>
          <Field label="目标记忆率" hint="越高复习越频繁。90% 是大多数人的甜点。">
            <div className="segmented">
              {[0.85, 0.9, 0.95].map((n) => (
                <button key={n} className={settings.retention === n ? "is-on" : ""} onClick={() => set({ retention: n })}>
                  {Math.round(n * 100)}%
                </button>
              ))}
            </div>
          </Field>
          <Field label="发音" hint="随时也可在顶部工具栏一键切换英美发音。">
            <div className="me-accent-row">
              <div className="segmented">
                <button type="button" className={settings.accent === "uk" ? "is-on" : ""} onClick={() => set({ accent: "uk" })} aria-pressed={settings.accent === "uk"}>
                  英式
                </button>
                <button type="button" className={settings.accent === "us" ? "is-on" : ""} onClick={() => set({ accent: "us" })} aria-pressed={settings.accent === "us"}>
                  美式
                </button>
              </div>
              <button type="button" className="chip-btn" onClick={() => testPronunciation()} title="按当前口音与语速试听">
                <Volume2 size={14} /> 试听
              </button>
            </div>
          </Field>
          <Field label="朗读语速" hint="适合听写或跟读时放慢语速（默认 1.0×）。">
            <div className="segmented">
              {([
                [0.75, "0.75×"],
                [0.9, "0.9×"],
                [1, "1.0×"],
                [1.15, "1.15×"],
              ] as const).map(([rate, label]) => {
                const active = Math.abs(settings.speechRate - rate) < 0.01;
                return (
                  <button
                    key={rate}
                    type="button"
                    className={active ? "is-on" : ""}
                    onClick={() => {
                      set({ speechRate: rate });
                      testPronunciation(settings.accent, rate);
                    }}
                    aria-pressed={active}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label="外观">
            <div className="segmented">
              {(
                [
                  ["system", "跟随系统"],
                  ["light", "浅色"],
                  ["dark", "深色"],
                ] as const
              ).map(([k, l]) => (
                <button key={k} className={settings.theme === k ? "is-on" : ""} onClick={() => set({ theme: k })}>
                  {l}
                </button>
              ))}
            </div>
          </Field>
          <Toggle label="自动播放发音" on={settings.autoplay} set={(v) => set({ autoplay: v })} />
          <Toggle label="界面音效" on={settings.sfx} set={(v) => set({ sfx: v })} />
          <Toggle label="开屏动画（每天一次）" on={settings.splash} set={(v) => set({ splash: v })} />
          <Toggle
            label="静音 / 图书馆模式"
            hint="开启后自动静音并把听音辨词题替换为认义/看图题，适合自习室无耳机刷词。"
            on={settings.muteMode}
            set={(v) => {
              const converted = applyMutePreference(atlas, v);
              if (v && converted) toast("已开启图书馆静音模式，本轮剩余听辨题已转为选择题");
            }}
          />
          <Toggle
            label="学习与复习中加入拼写题"
            hint="关闭后全程仅做认义、看图与听辨选择题，跳过拼写与看图默写，适合考研快速刷词。"
            on={settings.spell}
            set={(v) => {
              const converted = applySpellPreference(atlas, v);
              if (!v && converted) toast("已切换为免拼写模式，当前会话剩余拼写题已转为选择题");
            }}
          />
          <Field
            label="每日复习提醒（iPhone / Capacitor 原生兼容）"
            hint="在 Capacitor 原生壳内自动注册系统本地通知；iPhone Safari / PWA 可一键导出每日日历提醒 (.ics)。"
          >
            <div className="me-reminder-row">
              <button
                type="button"
                className={`chip-btn ${settings.reminderEnabled ? "is-on" : ""}`}
                onClick={() => void handleReminderToggle(!settings.reminderEnabled)}
              >
                <Bell size={14} /> {settings.reminderEnabled ? "提醒已开启" : "开启提醒"}
              </button>
              <input
                type="time"
                className="date-input time-input"
                value={settings.reminderTime}
                onChange={(e) => void handleReminderTimeChange(e.target.value)}
                aria-label="每日复习提醒时间"
              />
              <button
                type="button"
                className="chip-btn"
                onClick={() => {
                  downloadStudyReminderIcs(settings.reminderTime);
                  toast(`已导出每日 ${settings.reminderTime} 日历提醒 (.ics)，在 iPhone 上点击打开即可导入 Apple 日历。`, "ok");
                }}
              >
                <CalendarPlus size={14} /> 导出 iOS 日历 (.ics)
              </button>
            </div>
          </Field>
          {atlas.count >= 6529 ? (
            <Field
              label="当前词库"
              hint={
                "已加载 " + atlas.count.toLocaleString() + " 词 · " +
                atlas.illustrated.toLocaleString() + " 张记忆插图 · " +
                atlas.examples.toLocaleString() + " 条双语例句，支持英美发音与 FSRS 间隔复习。"
              }
            >
              <p className="muted">2027 考研英语词库 · {atlas.count.toLocaleString()} 词</p>
            </Field>
          ) : (
            <Field label="当前词库" hint="当前是 100 词体验样板；登录后解锁完整 6,529 词。">
              <p className="muted">2027 考研英语词库 · 100 词体验版</p>
            </Field>
          )}
          {import.meta.env.DEV && (
            <Field label="图片 QA 审核" hint="逐张过目扩充批次的场景图，标记合格或退回；结果同步到本地管线，供人工语义 QA 使用。">
              <a className="btn btn-ghost" href="#/qa">
                进入审核台
              </a>
            </Field>
          )}
        </section>

        {!IS_PUBLIC_FULL_SITE && (
          <section className="panel">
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
            <p className="muted">登录后，FSRS 记忆卡、收藏、学习统计和设置会在同一账号的设备间合并。退出登录不会删除本地记录。</p>
          </section>
        )}

        <section className="panel me-data-panel">
          <h3 className="eyebrow">数据</h3>
          <p className="muted">
            {IS_PUBLIC_FULL_SITE
              ? "学习记录默认保存在当前浏览器本地，无需注册账号；可随时导出 JSON 备份文件，在新手机或电脑上一键导入恢复。"
              : "本地记录始终优先保留。可导出 JSON 备份；登录后还可通过云端账号在电脑、手机和平板间同步。"}
          </p>
          {saveError && <p className="warn-text">浏览器拒绝保存（可能是隐私模式或空间已满）。请尽快导出备份。</p>}
          <div className="data-actions">
            <button className="btn btn-ghost" onClick={download}>
              <Download size={18} /> 导出备份
            </button>
            <button className="btn btn-ghost" onClick={() => file.current?.click()}>
              <Upload size={18} /> 导入备份
            </button>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && restore(e.target.files[0]).finally(() => (e.target.value = ""))} />
            <button
              className="btn btn-ghost btn-danger"
              onClick={() => {
                if (confirm("确定清空这个词库的全部学习记录？此操作无法撤销，建议先导出备份。")) {
                  resetProgress();
                  toast("学习记录已清空");
                }
              }}
            >
              <RotateCcw size={18} /> 清空记录
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <div>
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </div>
      {children}
    </div>
  );
}

function Toggle({ label, hint, on, set }: { label: string; hint?: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="field toggle">
      <div>
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </div>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} />
      <span className="switch" aria-hidden="true" />
    </label>
  );
}

function Heatmap({ days }: { days: Record<string, { r: number }> }) {
  const weeks = 20;
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (weeks * 7 - 1) - end.getDay());
  const cells: { k: string; v: number; future: boolean }[] = [];
  const d = new Date(start);
  for (let i = 0; i < (weeks + 1) * 7; i++) {
    const k = dayKey(d);
    cells.push({ k, v: days[k]?.r ?? 0, future: d > end });
    d.setDate(d.getDate() + 1);
  }
  const lvl = (v: number) => (v === 0 ? 0 : v < 10 ? 1 : v < 25 ? 2 : v < 50 ? 3 : 4);
  return (
    <div className="heatmap" role="img" aria-label="学习热力图">
      {cells.map((c) => (
        <span key={c.k} className={`h${c.future ? "x" : lvl(c.v)}`} title={`${c.k} · ${c.v} 题`} />
      ))}
    </div>
  );
}
