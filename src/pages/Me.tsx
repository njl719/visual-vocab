import { ArrowRight, Download, RotateCcw, Upload, Volume2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAtlas } from "../atlas/context";
import { MEDIA } from "../atlas/types";
import { play } from "../lib/audio";
import { IS_PUBLIC_FULL_SITE } from "../config";
import { go } from "../lib/router";
import { applyMutePreference, applySpellPreference, recommendedDailyNew } from "../store/session";
import { isMastered } from "../store/srs";
import { dayKey, exportBackup, importBackup, resetProgress, store, useStore, type Settings } from "../store/store";
import { toast } from "../ui/Toast";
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
  const testPronunciation = (accent = settings.accent, rate = settings.speechRate) => {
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

  return (
    <div className="page me">
      <header className="page-head">
        <p className="eyebrow">我的</p>
        <h1 className="display">你的星空</h1>
      </header>

      <dl className="stat-strip" aria-label="学习统计">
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

        <section className="panel settings">
          <h3 className="eyebrow">学习设置</h3>
          <Field label="每日新词" hint="复习不设上限，必考词优先出词；支持考研高频刷词配速。">
            <div className="segmented">
              {[10, 20, 30, 50, 80].map((n) => (
                <button key={n} className={settings.dailyNew === n ? "is-on" : ""} onClick={() => set({ dailyNew: n })}>
                  {n}
                </button>
              ))}
            </div>
          </Field>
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
          <Field label="朗读语速" hint="适合听写或跟读时放慢语速，默认 1.0× 标准。">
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

        <section className="panel">
          <h3 className="eyebrow">离线缓存 · 手机 / 平板</h3>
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
            {IS_PUBLIC_FULL_SITE
              ? "完整 6,529 词词库在首次打开后会自动缓存到本机 IndexedDB，再次访问秒开并在后台静默检测新版；离线包按钮会一并缓存全部页面代码与基础媒体包，断网也可流畅复习并记录进度。"
              : import.meta.env.DEV
                ? "本机开发预览的完整 6,529 词词库会自动保存到 IndexedDB；离线包按钮负责缓存应用壳和基础媒体。"
                : "完整 6,529 词词库在首次成功登录后会自动保存到本机 IndexedDB；离线包按钮负责缓存应用壳和基础媒体。浏览过的配图与音频会自动缓存，离线仍可继续复习。"}
          </p>
          <p className="muted">
            {IS_PUBLIC_FULL_SITE
              ? "手机安装：可直接在「关于」页下载 Android APK，或使用浏览器「添加到主屏幕 / 安装应用」作为 PWA 使用；学习记录支持随时导出 JSON 备份并在多设备间导入。"
              : "手机安装：Android Chrome 菜单 → 安装应用；iPhone / iPad Safari 分享 → 添加到主屏幕。网站和安装版使用同一地址，登录同一个 Google 或 X 账号后会自动合并学习进度。"}
          </p>
          {offlineError && <p className="warn-text">{offlineError}</p>}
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

        <section className="panel">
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
