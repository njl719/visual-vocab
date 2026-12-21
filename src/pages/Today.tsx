import { ArrowRight, BookOpen, BookPlus, Flame, Keyboard, Layers, Scale, ShieldAlert, Sliders, Sparkles, Target } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { prefetch, useAtlas, useEntry } from "../atlas/context";
import { go, openWord } from "../lib/router";
import { unlockAudio } from "../lib/audio";
import { cue } from "../lib/sound";
import { mediaUrl } from "../lib/media";
import { CURATED_KAOYAN_WORDS, KAOYAN_EXAM_INTEL } from "../lib/kaoyanExam";
import { hashSeed } from "../lib/text";
import { analyzeDrills, buildDrillSession, type DrillKind } from "../store/drills";
import { applySmoothBacklog, buildSession, masteredCount, todayPlan } from "../store/session";
import { isMastered } from "../store/srs";
import { dayKey, store, useStore } from "../store/store";
import { LazyGalaxy as Galaxy } from "../galaxy/LazyGalaxy";
import { CustomWordModal } from "../ui/CustomWordModal";
import { Highlight, Pronounce } from "../ui/EntryView";
import { Illustration } from "../ui/Illustration";
import { NumberTicker, useMagneticHandlers, useSpotlightHandlers } from "../ui/motion";
import { Ring } from "../ui/Ring";
import { toast } from "../ui/Toast";

function greeting(h: number) {
  if (h < 5) return "夜深了";
  if (h < 11) return "早上好";
  if (h < 14) return "中午好";
  if (h < 18) return "下午好";
  return "晚上好";
}

export function streakOf(days: Record<string, { r: number }>) {
  let n = 0;
  const d = new Date();
  if (!(days[dayKey(d)]?.r > 0)) d.setDate(d.getDate() - 1);
  while (days[dayKey(d)]?.r > 0) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function Today() {
  const atlas = useAtlas();
  const progress = useStore((s) => s.progress);
  const settings = useStore((s) => s.settings);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const plan = useMemo(() => todayPlan(atlas, progress, settings), [atlas, progress, settings]);
  const drills = useMemo(() => analyzeDrills(atlas, progress), [atlas, progress]);
  // Warm the first cards of today's journey so the session opens instantly.
  const firstIds = [...plan.due.slice(0, 4), ...plan.fresh.slice(0, 6)].join(",");
  useEffect(() => {
    const ids = firstIds.split(",").filter(Boolean);
    const t = window.setTimeout(() => void prefetch(atlas, ids), 800);
    return () => window.clearTimeout(t);
  }, [atlas, firstIds]);
  const now = new Date();
  const today = progress.days[dayKey()];
  const streak = streakOf(progress.days);
  const active = progress.session && !progress.session.finished ? progress.session : null;
  const total = plan.due.length + plan.fresh.length;
  const reviewGoal = settings.dailyReviewCap > 0 ? Math.min(plan.due.length, settings.dailyReviewCap) : plan.due.length;
  const goal = settings.dailyNew + reviewGoal;
  const doneToday = today?.r ?? 0;

  const start = (opts?: { reviewOnly?: boolean; extra?: number }) => {
    unlockAudio();
    const forceNew = Boolean(opts?.reviewOnly || opts?.extra);
    if (!active || forceNew) {
      const s = buildSession(atlas, progress, opts?.extra ? { ...settings, dailyNew: (today?.n ?? 0) + opts.extra } : settings, { reviewOnly: opts?.reviewOnly });
      if (!s.steps.length) return;
      store.progress((p) => ({ ...p, session: s }));
    }
    if (settings.sfx) void cue("start");
    go({ page: "learn" });
  };

  const startDrill = (kind: DrillKind) => {
    unlockAudio();
    const s = buildDrillSession(atlas, progress, settings, kind, 16);
    if (!s || !s.steps.length) {
      toast(kind === "leech" ? "目前还没有反复记错的顽固词，先按今日计划背词吧。" : "暂无可练词条。", "warn");
      return;
    }
    store.progress((p) => ({ ...p, session: s }));
    if (settings.sfx) void cue("start");
    go({ page: "learn" });
  };

  const handleSmoothBacklog = () => {
    const { moved, spreadDays } = applySmoothBacklog(atlas);
    if (moved > 0) {
      toast(`已将 ${moved} 个积压复习词平摊到未来 ${spreadDays} 天，FSRS 真实记忆间隔不受影响。`, "ok");
    }
  };

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const k = dayKey(d);
    return { k, label: "日一二三四五六"[d.getDay()], v: progress.days[k]?.r ?? 0, today: i === 6 };
  });

  const learned = Object.keys(progress.cards).length;
  const mastered = masteredCount(progress);
  const teaser = (active ? active.newIds : plan.fresh).slice(0, 5).map((id) => atlas.byId.get(id)!).filter(Boolean);
  const deckCards = teaser.slice(0, 3);
  const marqueeItems = useMemo(() => {
    const out: { id: string; word: string; exam: string }[] = [];
    for (const word of CURATED_KAOYAN_WORDS) {
      const intel = KAOYAN_EXAM_INTEL[word];
      if (!intel?.polysemy) continue;
      const hit = atlas.byWord?.get(word.toLowerCase());
      if (!hit) continue;
      const shortExam = intel.polysemy.exam.split(/[；;/，,]/)[0]?.trim() || intel.polysemy.exam;
      out.push({ id: hit.id, word: hit.word, exam: shortExam });
      if (out.length >= 16) break;
    }
    return out;
  }, [atlas]);
  const polyRatio = Math.min(100, Math.round((drills.polysemyIds.length / Math.max(1, atlas.count)) * 100));
  const spot = useSpotlightHandlers<HTMLElement>();
  const mag = useMagneticHandlers<HTMLButtonElement>(4.5);

  return (
    <div className="page today">
      <header className="greet text-reveal">
        <p className="eyebrow">
          {now.getMonth() + 1}月{now.getDate()}日 · 星期{"日一二三四五六"[now.getDay()]}
        </p>
        <h1 className="display">{greeting(now.getHours())}，探索者。</h1>
      </header>

      <section className={`journey has-beam ${total === 0 && !active ? "is-clear" : ""}`}>
        <img className="journey-art" src={mediaUrl("brand/hero.webp") ?? undefined} alt="" fetchPriority="high" />
        <div className="journey-layout">
          <div className="journey-body">
            <span className="hero-pill">
              <Sparkles size={12} aria-hidden="true" /> 2027 考研英语 · {atlas.count.toLocaleString()} 词图鉴
            </span>
            {active ? (
            <>
              <p className="eyebrow eyebrow-light">旅程进行中</p>
              <h2>
                还剩 <b className="shiny-num"><NumberTicker value={active.steps.length - active.index} /></b> 步
              </h2>
              <p className="journey-lede">进度已保存，随时接着走。</p>
            </>
          ) : total > 0 ? (
            <>
              <p className="eyebrow eyebrow-light">今日旅程</p>
              <h2>
                {plan.due.length > 0 && (
                  <>
                    复习 <b className="shiny-num"><NumberTicker value={plan.due.length} /></b>
                  </>
                )}
                {plan.due.length > 0 && plan.fresh.length > 0 && <i> · </i>}
                {plan.fresh.length > 0 && (
                  <>
                    新词 <b className="shiny-num"><NumberTicker value={plan.fresh.length} /></b>
                  </>
                )}
              </h2>
              <p className="journey-lede">
                约 {plan.minutes} 分钟。先温故，再知新。
                {plan.backlogOverflow > 0 && (
                  <>
                    {" "}
                    （共 {plan.allDueCount} 词到期，防雪崩上限已截流 {plan.backlogOverflow} 词
                    {plan.throttledNew > 0 ? `并暂缓 ${plan.throttledNew} 个新词` : ""}）
                  </>
                )}
              </p>
            </>
          ) : (
            <>
              <p className="eyebrow eyebrow-light">今日已完成</p>
              <h2>今天的星，都亮了。</h2>
              <p className="journey-lede">记忆需要一点留白。想多走一段，也可以。</p>
            </>
          )}
          {teaser.length > 0 && (
            <div className="teaser" aria-label="今天将遇见的新词">
              {teaser.map((w, i) => (
                <button
                  key={w.id}
                  type="button"
                  className={`teaser-btn teaser-${i}`}
                  onClick={() => openWord(w.id)}
                  title={`${w.word} · ${w.zh}`}
                  aria-label={`查看 ${w.word}（${w.zh}）`}
                >
                  <Illustration src={atlas.img(w, "thumb")} word={w.word} topic={w.topic} eager />
                </button>
              ))}
              <span>今天会遇见它们</span>
            </div>
          )}
          <div className="journey-actions">
            {active || total > 0 ? (
              <button className="btn btn-primary btn-xl btn-magnetic btn-shimmer" {...mag} onClick={() => start()}>
                {active ? "继续旅程" : "开始今天的旅程"} <ArrowRight size={20} />
              </button>
            ) : (
              <button className="btn btn-primary btn-xl btn-magnetic btn-shimmer" {...mag} onClick={() => start({ extra: 5 })}>
                再认识 5 个新词 <Sparkles size={18} />
              </button>
            )}
            {!active && plan.due.length > 0 && plan.fresh.length > 0 && (
              <button className="btn btn-glass" onClick={() => start({ reviewOnly: true })}>
                只复习
              </button>
            )}
            {!active && total > 0 && (
              <button type="button" className="btn btn-glass" onClick={() => go({ page: "atlas", view: "deck" })}>
                <Layers size={16} /> 3D 翻卡
              </button>
            )}
            {!active && total === 0 && (
              <button className="btn btn-glass" onClick={() => go({ page: "practice" })}>
                <Keyboard size={18} /> 打字练习
              </button>
            )}
          </div>
          {!active && plan.backlogOverflow > 0 && (
            <div className="backlog-bar" role="status">
              <div className="backlog-copy">
                <ShieldAlert size={16} />
                <span>
                  断签防雪崩缓冲：已优先排入最易救回的 <b>{plan.due.length}</b> 词，其余 <b>{plan.backlogOverflow}</b> 词可一键平滑分摊至未来几天。
                </span>
              </div>
              <button type="button" className="btn btn-glass backlog-btn" onClick={handleSmoothBacklog}>
                平摊积压复习
              </button>
            </div>
          )}
          </div>
          {deckCards.length > 0 && (
            <div className="hero-deck" aria-label="今日精选词卡预览">
              {deckCards.map((w, i) => (
                <button
                  key={w.id}
                  type="button"
                  className={`hero-polaroid card-${i}`}
                  onClick={() => openWord(w.id)}
                  title={`${w.word} · ${w.zh}`}
                  aria-label={`预览 ${w.word}`}
                >
                  <Illustration src={atlas.img(w, "thumb")} word={w.word} topic={w.topic} eager />
                  <span lang="en">{w.word}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {marqueeItems.length > 0 && (
        <div className="poly-marquee" aria-label="高频熟词僻义速览">
          <span className="poly-marquee-label">
            <Sparkles size={11} aria-hidden="true" /> 僻义速览
          </span>
          <div className="poly-marquee-viewport">
            <div className="poly-marquee-track">
              {[0, 1].map((dup) => (
                <div className="poly-marquee-group" key={dup} aria-hidden={dup === 1}>
                  {marqueeItems.map((item) => (
                    <button
                      key={`${dup}-${item.id}`}
                      type="button"
                      className="poly-chip"
                      tabIndex={dup === 1 ? -1 : 0}
                      onClick={() => openWord(item.id)}
                    >
                      <b lang="en">{item.word}</b>
                      <i>→</i>
                      <span>{item.exam}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <nav className="kaoyan-dock stagger-in" aria-label="考研核心专项入口">
        <button
          type="button"
          className="dock-card is-ochre spot"
          {...spot}
          onClick={() => go({ page: "atlas", status: "polysemy" })}
        >
          <span className="dock-ico" aria-hidden="true">
            <BookOpen size={18} />
          </span>
          <span className="dock-copy">
            <b>熟词僻义</b>
            <strong><NumberTicker value={drills.polysemyIds.length} /></strong>
            <small>真题考义图鉴</small>
            <span className="dock-meter" aria-hidden="true">
              <i style={{ width: `${Math.max(12, polyRatio)}%` }} />
            </span>
          </span>
          <ArrowRight className="dock-arrow" size={15} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="dock-card is-terra spot"
          {...spot}
          onClick={() => startDrill("confusable")}
        >
          <span className="dock-ico" aria-hidden="true">
            <Scale size={18} />
          </span>
          <span className="dock-copy">
            <b>易混词辨析</b>
            <strong>
              <NumberTicker value={Math.floor(drills.confusableIds.length / 2)} />
              <em>组</em>
            </strong>
            <small>形近词成对特训</small>
            <span className="dock-pairs" aria-hidden="true">
              <i /><i /><i /><i /><i /><i />
            </span>
          </span>
          <ArrowRight className="dock-arrow" size={15} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="dock-card is-sage spot"
          {...spot}
          onClick={() => setCustomModalOpen(true)}
        >
          <span className="dock-ico" aria-hidden="true">
            <BookPlus size={18} />
          </span>
          <span className="dock-copy">
            <b>自由生词本</b>
            <strong>
              {(progress.customWords ?? []).length > 0
                ? <NumberTicker value={(progress.customWords ?? []).length} />
                : "导入"}
              {(progress.customWords ?? []).length > 0 && <em>词</em>}
            </strong>
            <small>粘贴文章一键入库</small>
            <span className="dock-tag" aria-hidden="true">一键识别 · 自动入库</span>
          </span>
          <ArrowRight className="dock-arrow" size={15} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="dock-card is-sky spot"
          {...spot}
          onClick={() => go({ page: "me" })}
        >
          <span className="dock-ico" aria-hidden="true">
            <Sliders size={18} />
          </span>
          <span className="dock-copy">
            <b>FSRS 参数校准</b>
            <strong>
              {settings.fsrsWeights
                ? <span className="shiny-badge">已校准</span>
                : <NumberTicker value={(progress.reviewLogs ?? []).length} />}
              {!settings.fsrsWeights && <em>条</em>}
            </strong>
            <small>遗忘曲线与同步</small>
            <span className="dock-meter is-sky-meter" aria-hidden="true">
              <i style={{ width: settings.fsrsWeights ? "100%" : `${Math.max(10, Math.min(100, ((progress.reviewLogs ?? []).length / 30) * 100))}%` }} />
            </span>
          </span>
          <ArrowRight className="dock-arrow" size={15} aria-hidden="true" />
        </button>
      </nav>

      <div className="today-grid stagger-in">
        <WordOfDay />

        <section className="panel drills-panel spot" {...spot}>
          <div className="panel-head drills-head">
            <h3 className="eyebrow">
              <Target size={13} /> 顽固词特训
            </h3>
            <button type="button" className="link drills-import-link" onClick={() => setCustomModalOpen(true)}>
              <BookPlus size={14} /> 导入真题生词 ({(progress.customWords ?? []).length})
            </button>
          </div>
          <p className="muted drills-lede">聚合易错、易混与熟词僻义，每轮结束配 150 词考研微阅读。</p>
          <div className="drill-cards">
            <button
              type="button"
              className="drill-card"
              onClick={() => startDrill("leech")}
              disabled={drills.leechIds.length === 0}
            >
              <b>反复记错</b>
              <strong>{drills.leechIds.length.toLocaleString()}</strong>
              <small>{drills.leechIds.length ? "高遗忘顽固词回炉" : "暂无顽固错词"}</small>
            </button>
            <button
              type="button"
              className="drill-card"
              onClick={() => startDrill("confusable")}
              disabled={drills.confusableIds.length < 2}
            >
              <b>易混词辨析</b>
              <strong>
                {Math.floor(drills.confusableIds.length / 2).toLocaleString()} <span className="drill-unit">组</span>
              </strong>
              <small>{drills.activeConfusablePairs ? `已命中 ${drills.activeConfusablePairs} 组词对` : "形近词成对特训"}</small>
            </button>
            <button
              type="button"
              className="drill-card"
              onClick={() => startDrill("polysemy")}
              disabled={drills.polysemyIds.length === 0}
            >
              <b>熟词僻义</b>
              <strong>{drills.polysemyIds.length.toLocaleString()}</strong>
              <small>{drills.activePolysemyCount ? `已学 ${drills.activePolysemyCount} 个考义词` : "高频多义专攻"}</small>
            </button>
          </div>
          <div className="drill-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => startDrill("combined")}
              disabled={drills.combinedIds.length === 0}
            >
              开始顽固词综合强化轮 <ArrowRight size={16} />
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setCustomModalOpen(true)}>
              <BookPlus size={16} /> 自由生词本
            </button>
          </div>
        </section>

        <section className="panel streak-panel spot" {...spot}>
          <div className="panel-head">
            <h3 className="eyebrow">这一周</h3>
            <span className={`streak ${streak ? "is-on" : ""}`}>
              <Flame size={16} /> 连续 {streak} 天
            </span>
          </div>
          <div className="streak-body">
            <Ring value={goal ? doneToday / goal : 0} size={112} stroke={8} tone="terra">
              <b>{doneToday}</b>
              <small>今日答题</small>
            </Ring>
            <ol className="week">
              {week.map((d) => (
                <li key={d.k} className={`${d.v ? "is-on" : ""} ${d.today ? "is-today" : ""}`} title={`${d.k}：${d.v} 题`}>
                  <span style={{ "--h": Math.min(1, d.v / 40) } as React.CSSProperties} />
                  <small>{d.label}</small>
                </li>
              ))}
            </ol>
          </div>
          <dl className="mini-stats">
            <div>
              <dt>已点亮</dt>
              <dd>{learned.toLocaleString()}</dd>
            </div>
            <div>
              <dt>已掌握</dt>
              <dd>{mastered.toLocaleString()}</dd>
            </div>
            <div>
              <dt>全部词汇</dt>
              <dd>{atlas.count.toLocaleString()}</dd>
            </div>
          </dl>
        </section>

        <GalaxyPanel learned={learned} total={atlas.count} />
        <LevelPath />
        <Topics />
      </div>
      <CustomWordModal open={customModalOpen} onClose={() => setCustomModalOpen(false)} />
    </div>
  );
}

function GalaxyPanel({ learned, total }: { learned: number; total: number }) {
  const today = useStore((s) => s.progress.days[dayKey()]);
  const ids = useStore((s) => s.progress.cards);
  const todayIds = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return Object.entries(ids)
      .filter(([, c]) => c.seen >= start.getTime())
      .map(([id]) => id);
  }, [ids]);
  void today;
  return (
    <section className="galaxy-panel" onClick={() => go({ page: "atlas", view: "galaxy" })} role="link" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && go({ page: "atlas", view: "galaxy" })}>
      <Galaxy mode="mini" highlight={todayIds} />
      <div className="galaxy-panel-copy">
        <p className="eyebrow eyebrow-light">你的词汇星图</p>
        <h3>
          已点亮 <b>{learned.toLocaleString()}</b> 颗星
        </h3>
        <p>{learned ? `还有 ${(total - learned).toLocaleString()} 颗在等你。金色是今天新点亮的。` : `${total.toLocaleString()} 个词是 ${total.toLocaleString()} 颗星。学会一个，就点亮一颗。`}</p>
        <span className="btn btn-glass">
          进入星图 <ArrowRight size={18} />
        </span>
      </div>
    </section>
  );
}

function formatWotdGloss(raw: string): string {
  const parts = raw
    .split(/[；;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    const key = p.replace(/\s+/g, "").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(p);
    if (unique.length >= 4) break;
  }
  return unique.join("；") + (parts.length > unique.length ? "…" : "");
}

function WordOfDay() {
  const atlas = useAtlas();
  const pick = useMemo(() => {
    const pool = atlas.words.filter((w) => w.cefr >= 2 && w.media & 1);
    const list = pool.length ? pool : atlas.words;
    return list[hashSeed(dayKey()) % list.length];
  }, [atlas]);
  const { entry } = useEntry(pick?.id);
  const spot = useSpotlightHandlers<HTMLElement>();
  if (!pick) return null;
  const conciseZh = formatWotdGloss(pick.zh);
  return (
    <section className="panel wotd spot" {...spot} onClick={() => openWord(pick.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && openWord(pick.id)} aria-label={`今日一词：${pick.word}`}>
      <div className="wotd-art-wrap">
        <Illustration src={atlas.img(pick)} word={pick.word} topic={pick.topic} eager className="wotd-art" />
        <span className="wotd-badge">{atlas.cefr[pick.cefr]}</span>
      </div>
      <div className="wotd-head">
        <h3 className="eyebrow">今日一词</h3>
        <p className="wotd-word" lang="en">
          {pick.word}
        </p>
      </div>
      {entry && (
        <div className="wotd-pron" onClick={(e) => e.stopPropagation()}>
          <Pronounce entry={entry} refw={pick} />
        </div>
      )}
      <div className="wotd-meta">
        <p className="wotd-zh">{conciseZh}</p>
        {entry?.ex[0] && (
          <p className="wotd-ex" lang="en">
            <Highlight text={entry.ex[0].en} word={entry.w} />
          </p>
        )}
      </div>
    </section>
  );
}

function LevelPath() {
  const atlas = useAtlas();
  const cards = useStore((s) => s.progress.cards);
  const start = useStore((s) => s.settings.startLevel);
  const levels = useMemo(() => {
    const out = atlas.cefr.map((name) => ({ name, total: 0, seen: 0, mastered: 0 }));
    for (const w of atlas.words) {
      const l = out[w.cefr];
      l.total++;
      const c = cards[w.id];
      if (c) {
        l.seen++;
        if (isMastered(c)) l.mastered++;
      }
    }
    return out;
  }, [atlas, cards]);
  const NAMES = ["入门", "基础", "进阶", "中高", "高级", "精通"];
  return (
    <section className="panel path-panel">
      <div className="panel-head">
        <h3 className="eyebrow">学习路线 · 从 A1 到 C2</h3>
        <span className="legend">
          <i className="lg-seen" /> 已学 <i className="lg-done" /> 已掌握
        </span>
      </div>
      <ol className="route">
        {levels.map((l, i) => {
          const seen = l.seen / Math.max(1, l.total);
          const done = l.mastered / Math.max(1, l.total);
          return (
            <li key={l.name} className={`${i === start ? "is-start" : ""} ${l.seen ? "is-on" : ""}`}>
              <button onClick={() => go({ page: "atlas", level: l.name })} aria-label={`${l.name} ${NAMES[i]}，已学 ${l.seen} / ${l.total}`}>
                <span className="station" style={{ "--seen": seen, "--done": done } as React.CSSProperties}>
                  <b>{l.name}</b>
                </span>
                <span className="station-name">{NAMES[i]}</span>
                <span className="station-count">
                  {l.seen}
                  <small>/{l.total}</small>
                </span>
                {i === start && <span className="station-flag">起点</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const TOPIC_ART_ALIAS: Record<string, string> = {
  required: "education",
  basic: "daily",
  extra: "science",
};

function Topics() {
  const atlas = useAtlas();
  const counts = useMemo(() => {
    const c = new Array(atlas.topics.length).fill(0);
    atlas.words.forEach((w) => c[w.topic]++);
    return c;
  }, [atlas]);
  return (
    <section className="topics-panel">
      <div className="panel-head">
        <h3 className="eyebrow">按话题探索</h3>
        <button className="link" onClick={() => go({ page: "atlas" })}>
          打开图鉴
        </button>
      </div>
      <ul className="topic-tiles">
        {atlas.topics.map(([key, name], i) => {
          const artKey = TOPIC_ART_ALIAS[key] ?? key;
          const artSrc = mediaUrl("brand/topic-" + artKey + ".webp") ?? mediaUrl("brand/topic-thinking.webp");
          return (
            <li key={key}>
              <button onClick={() => go({ page: "atlas", topic: key })}>
                {artSrc && <img src={artSrc} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />}
                <span>
                  <b>{name}</b>
                  <small>{counts[i]} 个词</small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
