import { Download, RotateCcw, Upload } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAtlas } from "../atlas/context";
import { isMastered } from "../store/srs";
import { dayKey, exportBackup, importBackup, resetProgress, store, useStore, type Settings } from "../store/store";
import { toast } from "../ui/Toast";
import { cacheOfflinePack, readOfflineCacheStatus, type OfflineCacheStatus } from "../lib/offline";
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

  useEffect(() => {
    let active = true;
    void readOfflineCacheStatus().then((status) => {
      if (active) setOfflineStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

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

  return (
    <div className="page me">
      <header className="page-head">
        <p className="eyebrow">我的</p>
        <h1 className="display">你的星空</h1>
      </header>

      <section className="stat-strip">
        <div>
          <dt>连续学习</dt>
          <dd>
            {streakOf(progress.days)}
            <small>天</small>
          </dd>
        </div>
        <div>
          <dt>已点亮</dt>
          <dd>{stats.learned.toLocaleString()}</dd>
        </div>
        <div>
          <dt>长期记住</dt>
          <dd>{stats.mastered.toLocaleString()}</dd>
        </div>
        <div>
          <dt>首次正确率</dt>
          <dd>
            {stats.accuracy}
            <small>%</small>
          </dd>
        </div>
        <div>
          <dt>学习时长</dt>
          <dd>
            {stats.minutes}
            <small>分钟</small>
          </dd>
        </div>
      </section>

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

        <section className="panel settings">
          <h3 className="eyebrow">学习设置</h3>
          <Field label="每日新词" hint="复习不设上限，算法只安排快要遗忘的词。">
            <div className="segmented">
              {[5, 10, 15, 20, 30].map((n) => (
                <button key={n} className={settings.dailyNew === n ? "is-on" : ""} onClick={() => set({ dailyNew: n })}>
                  {n}
                </button>
              ))}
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
          <Field label="发音">
            <div className="segmented">
              <button className={settings.accent === "uk" ? "is-on" : ""} onClick={() => set({ accent: "uk" })}>
                英式
              </button>
              <button className={settings.accent === "us" ? "is-on" : ""} onClick={() => set({ accent: "us" })}>
                美式
              </button>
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
          <Toggle label="复习时加入拼写题" on={settings.spell} set={(v) => set({ spell: v })} />
          {atlas.count >= 6529 ? (
            <Field
              label="当前词库"
              hint={
                "已加载 " + atlas.count.toLocaleString() + " 词；" +
                (atlas.sourceStats?.githubImagesApproved ?? 0).toLocaleString() + " 张 GitHub 配图通过语义审核，" +
                (atlas.sourceStats?.githubImagesPending ?? 0).toLocaleString() + " 张仍待审核。"
              }
            >
              <p className="muted">2027 红宝书 · {atlas.count.toLocaleString()} 词</p>
              <p className="muted">释义仍待逐条复核：{(atlas.sourceStats?.meaningStatus.extracted ?? 0).toLocaleString()} 条。</p>
            </Field>
          ) : (
            <Field label="当前词库" hint="当前是 100 词体验样板；登录后解锁完整 6,529 词。">
              <p className="muted">2027 红宝书 · 100 词体验版</p>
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

        <section className="panel">
          <h3 className="eyebrow">离线缓存 · 手机 / 平板</h3>
          <p className="muted">
            {offlineStatus
              ? offlineStatus.ready
                ? "离线包已就绪 · 核心资源 " + offlineStatus.cached + "/" + offlineStatus.total
                : "离线缓存 " + offlineStatus.cached + "/" + offlineStatus.total + " · 建议下载完整离线包"
              : "正在检查离线缓存…"}
          </p>
          <div className="data-actions">
            <button
              className="btn btn-primary"
              onClick={() => void prepareOffline()}
              disabled={offlineBusy || !offlineStatus?.supported}
            >
              <Download size={18} />
              {offlineBusy ? "正在缓存…" : offlineStatus?.ready ? "检查并更新离线包" : "下载离线包"}
            </button>
          </div>
          <p className="muted">
            {import.meta.env.DEV
              ? "本机开发预览的完整 6,529 词词库会自动保存到 IndexedDB；线上版本在首次成功登录后缓存完整词库。离线包按钮负责缓存应用壳和 100 词样板媒体。GitHub 配图与开放词库音频需要联网。"
              : "完整 6,529 词词库在首次成功登录后会自动保存到本机 IndexedDB；离线包按钮负责缓存应用壳和 100 词样板媒体。GitHub 配图与开放词库音频需要联网，离线仍可浏览已缓存词条并记录学习进度。"}
          </p>
          <p className="muted">
            手机安装：Android Chrome 菜单 → 安装应用；iPhone / iPad Safari 分享 → 添加到主屏幕。网站和安装版使用同一地址，登录同一个 Google 或 X 账号后会自动合并学习进度。
          </p>
          {offlineError && <p className="warn-text">{offlineError}</p>}
        </section>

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
          <p className="muted">登录后，FSRS 记忆卡、收藏、学习统计和设置会在同一账号的设备间合并。试用版最多开放 30 个账号；退出登录不会删除本地记录。</p>
        </section>

        <section className="panel">
          <h3 className="eyebrow">数据</h3>
          <p className="muted">本地记录始终优先保留。可导出 JSON 备份；登录后还可通过云端账号在电脑、手机和平板间同步。</p>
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

function Toggle({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="field toggle">
      <b>{label}</b>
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
