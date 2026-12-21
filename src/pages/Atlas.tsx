import { BookPlus, Grid3x3, Layers, List, RotateCcw, Search, Sparkles, X } from "lucide-react";
import { LazyGalaxy as Galaxy } from "../galaxy/LazyGalaxy";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAtlas } from "../atlas/context";
import { isPolysemyWord } from "../lib/kaoyanExam";
import { buildImageFallbackUrl, mediaUrl, prefetchImagesBounded } from "../lib/media";
import { MEDIA, type WordRef } from "../atlas/types";
import { morphFrom } from "../lib/motion";
import { go, openWord, type Route } from "../lib/router";
import { isCustomWordId } from "../store/customWords";
import { isMastered } from "../store/srs";
import { useStore } from "../store/store";
import { CustomWordModal } from "../ui/CustomWordModal";
import { FlipGallery } from "../ui/FlipGallery";
import { Illustration } from "../ui/Illustration";
import { useDelegatedSpotlight } from "../ui/motion";
import { searchAtlas } from "../ui/Palette";
import { Speak } from "../ui/Speak";

type Status = "all" | "new" | "learning" | "mastered" | "saved" | "polysemy" | "custom";
const STATUS: [Status, string][] = [
  ["all", "全部"],
  ["new", "未学"],
  ["learning", "学习中"],
  ["mastered", "已掌握"],
  ["saved", "收藏"],
  ["polysemy", "熟词僻义"],
  ["custom", "生词本"],
];

type MediaFilter = "all" | "illustrated" | "unillustrated";
const MEDIA_FILTERS: [MediaFilter, string][] = [
  ["all", "全部配图"],
  ["illustrated", "有插图"],
  ["unillustrated", "待配图"],
];

type View = "grid" | "list" | "deck" | "galaxy";
function readView(): View {
  try {
    const v = localStorage.getItem("word-atlas:view");
    return v === "list" || v === "deck" || v === "galaxy" ? v : "grid";
  } catch {
    return "grid";
  }
}

export function AtlasPage({
  route,
}: {
  route: Extract<Route, { page: "atlas" }>;
}) {
  const atlas = useAtlas();
  const cards = useStore((s) => s.progress.cards);
  const bookmarks = useStore((s) => s.progress.bookmarks);
  const customCount = useStore((s) => (s.progress.customWords ?? []).length);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [q, setQ] = useState(route.q ?? "");
  const [status, setStatus] = useState<Status>(() =>
    STATUS.some(([k]) => k === route.status) ? (route.status as Status) : "all",
  );
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>("all");
  const [view, setViewState] = useState<View>(() =>
    route.view === "galaxy" || route.view === "list" || route.view === "deck" || route.view === "grid"
      ? route.view
      : readView(),
  );
  // Follow the URL when a link switches views, query, or status while this page is already open.
  useEffect(() => {
    if (route.view === "grid" || route.view === "list" || route.view === "deck" || route.view === "galaxy") setViewState(route.view);
  }, [route.view]);
  useEffect(() => {
    setQ(route.q ?? "");
  }, [route.q]);
  useEffect(() => {
    setStatus(route.status && STATUS.some(([k]) => k === route.status) ? (route.status as Status) : "all");
  }, [route.status]);
  const setView = (v: View) => {
    setViewState(v);
    go(
      {
        page: "atlas",
        topic: route.topic,
        level: route.level,
        view: v === "grid" ? undefined : v,
        status: route.status,
      },
      null,
      true,
    );
  };
  const topic = route.topic;
  const level = route.level;

  useEffect(() => {
    try {
      localStorage.setItem("word-atlas:view", view);
    } catch {
      /* optional */
    }
  }, [view]);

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
      const c = cards[w.id];
      if (c) {
        s.learned++;
        if (isMastered(c)) s.mastered++;
      }
    }
    return rows;
  }, [atlas, cards]);

  const list = useMemo(() => {
    const saved = new Set(bookmarks);
    const ti = topic ? atlas.topics.findIndex((t) => t[0] === topic) : -1;
    const li = level ? atlas.cefr.indexOf(level) : -1;
    const base = q.trim() ? searchAtlas(atlas, q, 5000) : atlas.words;
    return base.filter((w) => {
      if (ti >= 0 && w.topic !== ti) return false;
      if (li >= 0 && w.cefr !== li) return false;
      if (mediaFilter === "illustrated" && !(w.media & MEDIA.img)) return false;
      if (mediaFilter === "unillustrated" && w.media & MEDIA.img) return false;
      const c = cards[w.id];
      if (status === "new") return !c;
      if (status === "learning") return !!c && !isMastered(c);
      if (status === "mastered") return isMastered(c);
      if (status === "saved") return saved.has(w.id);
      if (status === "polysemy") return isPolysemyWord(w.word, atlas.peek(w.id));
      if (status === "custom") return isCustomWordId(w.id);
      return true;
    });
  }, [atlas, q, topic, level, status, mediaFilter, cards, bookmarks]);

  const setFilter = (patch: Partial<Extract<Route, { page: "atlas" }>>) =>
    go({ page: "atlas", topic, level, view: route.view, status: route.status, ...patch }, null, true);

  const hasFilters = Boolean(q.trim() || topic || level || status !== "all" || mediaFilter !== "all");
  const resetFilters = () => {
    setQ("");
    setStatus("all");
    setMediaFilter("all");
    go({ page: "atlas", view: route.view }, null, true);
  };

  return (
    <div className={`page atlas ${view === "galaxy" ? "is-galaxy" : ""}`}>
      <header className="atlas-head">
        <div>
          <p className="eyebrow">图鉴 · {atlas.count.toLocaleString()} 词</p>
          <h1 className="display">
            按词库顺序，
            <br className="br-sm" />
            找到每个词。
          </h1>
          <p className="lede">
            {atlas.examples.toLocaleString()} 条例句 · {atlas.illustrated.toLocaleString()} 张插图 · 英美发音 · {atlas.topics.length} 大分册
          </p>
        </div>
        <div className="atlas-head-tools">
          <label className="search">
            <Search size={19} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜索单词或中文释义"
              spellCheck={false}
              autoComplete="off"
            />
            {q && (
              <button
                className="icon-btn"
                onClick={() => setQ("")}
                aria-label="清空搜索"
              >
                <X size={16} />
              </button>
            )}
          </label>
          <button type="button" className="btn btn-primary atlas-import-btn" onClick={() => setCustomModalOpen(true)}>
            <BookPlus size={17} /> 导入真题生词{customCount > 0 ? ` (${customCount})` : ""}
          </button>
        </div>
      </header>

      <div className="filters">
        {view !== "galaxy" && (
          <>
            {sections.length > 0 && (
              <div className="section-strip" role="group" aria-label="分册配图与学习进度">
                {sections.map((s) => {
                  const active = topic === s.key;
                  const illoPct = s.total ? Math.round((s.illustrated / s.total) * 100) : 0;
                  const learnPct = s.total ? Math.round((s.learned / s.total) * 100) : 0;
                  return (
                    <button
                      key={s.key}
                      type="button"
                      className={`section-card ${active ? "is-on" : ""}`}
                      onClick={() => setFilter({ topic: active ? undefined : s.key })}
                      aria-pressed={active}
                    >
                      <div className="section-card-head">
                        <b>{s.name}</b>
                        <small>{s.total.toLocaleString()} 词</small>
                      </div>
                      <div className="section-bar" aria-hidden="true">
                        <span className="section-bar-illo" style={{ width: `${illoPct}%` }} />
                        {learnPct > 0 && <span className="section-bar-learn" style={{ width: `${learnPct}%` }} />}
                      </div>
                      <div className="section-card-meta">
                        <span>插图 {s.illustrated.toLocaleString()}（{illoPct}%）</span>
                        <span>
                          已学 {s.learned.toLocaleString()}
                          {s.mastered > 0 ? ` · 掌握 ${s.mastered}` : ""}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="chips chips-scroll" role="group" aria-label="难度">
              <button
                className={`chip-btn ${!level ? "is-on" : ""}`}
                onClick={() => setFilter({ level: undefined })}
              >
                所有难度
              </button>
              {atlas.cefr.map((l) => (
                <button
                  key={l}
                  className={`chip-btn lv lv-${l} ${level === l ? "is-on" : ""}`}
                  onClick={() =>
                    setFilter({ level: level === l ? undefined : l })
                  }
                >
                  {l}
                </button>
              ))}
            </div>
            {sections.length === 0 && (
              <div className="chips chips-scroll" role="group" aria-label="主题">
                <button
                  className={`chip-btn ${!topic ? "is-on" : ""}`}
                  onClick={() => setFilter({ topic: undefined })}
                >
                  所有主题
                </button>
                {atlas.topics.map(([k, name]) => (
                  <button
                    key={k}
                    className={`chip-btn ${topic === k ? "is-on" : ""}`}
                    onClick={() =>
                      setFilter({ topic: topic === k ? undefined : k })
                    }
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        <div className="filters-row">
          {view !== "galaxy" && (
            <>
              <div className="segmented" role="group" aria-label="学习状态">
                {STATUS.map(([k, label]) => (
                  <button
                    key={k}
                    className={status === k ? "is-on" : ""}
                    onClick={() => {
                      setStatus(k);
                      setFilter({ status: k === "all" ? undefined : k });
                    }}
                    aria-pressed={status === k}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="segmented" role="group" aria-label="插图筛选">
                {MEDIA_FILTERS.map(([k, label]) => (
                  <button
                    key={k}
                    className={mediaFilter === k ? "is-on" : ""}
                    onClick={() => setMediaFilter(k)}
                    aria-pressed={mediaFilter === k}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
          <span className="result-count">
            {view === "galaxy"
              ? "搜索一个词，星图会带你飞过去"
              : `${list.length.toLocaleString()} 个结果`}
          </span>
          {view !== "galaxy" && hasFilters && (
            <button type="button" className="link filters-reset" onClick={resetFilters}>
              <RotateCcw size={13} /> 重置筛选
            </button>
          )}
          <div
            className="segmented segmented-icons"
            role="group"
            aria-label="视图"
          >
            <button
              className={view === "grid" ? "is-on" : ""}
              onClick={() => setView("grid")}
              aria-label="图片视图"
              aria-pressed={view === "grid"}
            >
              <Grid3x3 size={17} />
            </button>
            <button
              className={view === "list" ? "is-on" : ""}
              onClick={() => setView("list")}
              aria-label="列表视图"
              aria-pressed={view === "list"}
            >
              <List size={17} />
            </button>
            <button
              className={view === "deck" ? "is-on" : ""}
              onClick={() => setView("deck")}
              aria-label="3D 翻卡画廊"
              title="3D 翻卡画廊"
              aria-pressed={view === "deck"}
            >
              <Layers size={17} />
            </button>
            <button
              className={view === "galaxy" ? "is-on" : ""}
              onClick={() => setView("galaxy")}
              aria-label="星图视图"
              aria-pressed={view === "galaxy"}
            >
              <Sparkles size={17} />
            </button>
          </div>
        </div>
      </div>

      {view === "galaxy" ? (
        <Galaxy mode="full" focus={q.trim() ? list[0]?.id : null} />
      ) : list.length === 0 ? (
        <div className="empty">
          <img src={mediaUrl("brand/empty.webp") ?? undefined} alt="" />
          <p>这片星域还没有词。换个筛选条件试试。</p>
          {hasFilters && (
            <button type="button" className="btn btn-ghost" onClick={resetFilters}>
              <RotateCcw size={16} /> 重置所有筛选
            </button>
          )}
        </div>
      ) : view === "grid" ? (
        <VirtualGrid items={list} cards={cards} />
      ) : view === "deck" ? (
        <FlipGallery items={list} cards={cards} />
      ) : (
        <VirtualList items={list} cards={cards} />
      )}
      <CustomWordModal open={customModalOpen} onClose={() => setCustomModalOpen(false)} />
    </div>
  );
}

function useWindowRange(
  container: React.RefObject<HTMLDivElement | null>,
  rowHeight: number,
  rows: number,
  overscan = 4,
) {
  const [range, setRange] = useState<[number, number]>([0, 12]);
  useLayoutEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = container.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      const first = Math.max(0, Math.floor(-top / rowHeight) - overscan);
      const last = Math.min(
        rows,
        Math.ceil((window.innerHeight - top) / rowHeight) + overscan,
      );
      setRange((r) => (r[0] === first && r[1] === last ? r : [first, last]));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, [container, rowHeight, rows, overscan]);
  return range;
}

function useWidth(ref: React.RefObject<HTMLDivElement | null>) {
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    setW(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

function VirtualGrid({
  items,
  cards,
}: {
  items: WordRef[];
  cards: Record<string, { s: number; st: number }>;
}) {
  const atlas = useAtlas();
  const accent = useStore((s) => s.settings.accent);
  const altAccent = accent === "uk" ? "us" : "uk";
  const box = useRef<HTMLDivElement>(null);
  const gridSpot = useDelegatedSpotlight(".tile");
  const width = useWidth(box);
  const gap = width < 560 ? 10 : 16;
  const cols = Math.max(
    2,
    Math.floor((width + gap) / ((width < 560 ? 150 : 188) + gap)),
  );
  const cell = (width - gap * (cols - 1)) / cols;
  const rowH = cell + (width < 560 ? 62 : 74) + gap;
  const rows = Math.ceil(items.length / cols);
  const [a, b] = useWindowRange(box, rowH, rows);
  useEffect(() => {
    if (width <= 0) return;
    const aheadStart = b * cols;
    const aheadEnd = Math.min(items.length, (b + 2) * cols);
    if (aheadStart >= aheadEnd) return;
    prefetchImagesBounded(items.slice(aheadStart, aheadEnd).map((w) => atlas.img(w, "thumb")));
  }, [atlas, items, b, cols, width]);
  const visible: React.ReactNode[] = [];
  if (width > 0)
    for (let r = a; r < b; r++)
      for (let c = 0; c < cols; c++) {
        const w = items[r * cols + c];
        if (!w) break;
        const card = cards[w.id];
        const st = card
          ? card.st === 2 && card.s >= 21
            ? "is-mastered"
            : "is-learning"
          : "";
        visible.push(
          <div
            key={w.id}
            role="button"
            tabIndex={0}
            className={`tile ${st}`}
            style={{
              transform: `translate(${c * (cell + gap)}px, ${r * rowH}px)`,
              width: cell,
              height: rowH - gap,
            }}
            onClick={(e) => morphFrom(e.currentTarget.querySelector<HTMLElement>(".illo"), () => openWord(w.id))}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                morphFrom(e.currentTarget.querySelector<HTMLElement>(".illo"), () => openWord(w.id));
              }
            }}
          >
            <div className="tile-media">
              <Illustration
                src={atlas.img(w, "thumb")}
                fallbackSrc={buildImageFallbackUrl(atlas.img(w, "thumb"))}
                word={w.word}
                topic={w.topic}
                eager
              />
              <span className="tile-no">
                № {String(w.order + 1).padStart(4, "0")}
              </span>
              <Speak
                url={atlas.audio(w, accent)}
                fallbackUrls={[atlas.audio(w, altAccent)]}
                text={w.word}
                accent={accent}
                size="sm"
                className="tile-speak"
              />
            </div>
            <span className="tile-text">
              <span className="tile-word" lang="en">
                {w.word}
              </span>
              <span className={`tile-lv lv-${atlas.cefr[w.cefr]}`}>
                {atlas.cefr[w.cefr]}
              </span>
              <span className="tile-zh">{w.zh}</span>
            </span>
          </div>,
        );
      }
  return (
    <div ref={box} className="vgrid" style={{ height: rows * rowH }} {...gridSpot}>
      {visible}
    </div>
  );
}

function VirtualList({
  items,
  cards,
}: {
  items: WordRef[];
  cards: Record<string, { s: number; st: number }>;
}) {
  const atlas = useAtlas();
  const accent = useStore((s) => s.settings.accent);
  const box = useRef<HTMLDivElement>(null);
  const rowH = 68;
  const [a, b] = useWindowRange(box, rowH, items.length, 8);
  useEffect(() => {
    const ahead = items.slice(b, Math.min(items.length, b + 12));
    if (ahead.length) prefetchImagesBounded(ahead.map((w) => atlas.img(w, "thumb")));
  }, [atlas, items, b]);
  return (
    <div ref={box} className="vlist" style={{ height: items.length * rowH }}>
      {items.slice(a, b).map((w, i) => {
        const card = cards[w.id];
        return (
          <div
            key={w.id}
            className="row"
            style={{ transform: `translateY(${(a + i) * rowH}px)` }}
            onClick={() => openWord(w.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && openWord(w.id)}
          >
            <Illustration
              src={atlas.img(w, "thumb")}
              fallbackSrc={buildImageFallbackUrl(atlas.img(w, "thumb"))}
              word={w.word}
              topic={w.topic}
              eager
              className="row-art"
            />
            <span className="row-word" lang="en">
              {w.word}
            </span>
            <span className="row-ipa ipa">{w.ipa}</span>
            <span className="row-zh">{w.zh}</span>
            <span
              className={`row-dot ${card ? (card.st === 2 && card.s >= 21 ? "is-mastered" : "is-learning") : ""}`}
            />
            <Speak
              url={atlas.audio(w, accent)}
              fallbackUrls={[atlas.audio(w, accent === "uk" ? "us" : "uk")]}
              text={w.word}
              accent={accent}
              size="sm"
            />
          </div>
        );
      })}
    </div>
  );
}
