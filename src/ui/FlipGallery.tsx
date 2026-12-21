import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, ExternalLink, RotateCw, Shuffle, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAtlas, useEntry } from "../atlas/context";
import type { WordRef } from "../atlas/types";
import { getKaoyanIntel } from "../lib/kaoyanExam";
import { buildImageFallbackUrl, prefetchImagesBounded } from "../lib/media";
import { openWord } from "../lib/router";
import { toggleBookmark, useStore } from "../store/store";
import { Highlight, Pronounce } from "./EntryView";
import { Illustration } from "./Illustration";
import { Speak } from "./Speak";

/** Interactive 3D Coverflow flip-card gallery for browsing any filtered Atlas subset. */
export function FlipGallery({
  items,
  cards,
}: {
  items: WordRef[];
  cards: Record<string, { s: number; st: number }>;
}) {
  const atlas = useAtlas();
  const accent = useStore((s) => s.settings.accent);
  const bookmarks = useStore((s) => s.progress.bookmarks);
  const altAccent = accent === "uk" ? "us" : "uk";

  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Clamp index whenever active Atlas filters shrink or change the deck.
  useEffect(() => {
    setIndex(0);
    setFlipped(false);
  }, [items.length, items[0]?.id]);

  const safeIdx = Math.max(0, Math.min(index, Math.max(0, items.length - 1)));
  const current = items[safeIdx];
  const prev = safeIdx > 0 ? items[safeIdx - 1] : null;
  const next = safeIdx < items.length - 1 ? items[safeIdx + 1] : null;
  const { entry } = useEntry(current?.id);

  // Warm nearby thumbnails so gliding left/right is instantaneous.
  useEffect(() => {
    const around = items.slice(Math.max(0, safeIdx - 2), Math.min(items.length, safeIdx + 4));
    if (around.length) {
      prefetchImagesBounded(around.map((w) => atlas.img(w, "thumb")));
    }
  }, [atlas, items, safeIdx]);

  const goTo = useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(target, items.length - 1));
      setFlipped(false);
      setIndex(clamped);
    },
    [items.length],
  );

  const stepPrev = useCallback(() => goTo(safeIdx - 1), [goTo, safeIdx]);
  const stepNext = useCallback(() => goTo(safeIdx + 1), [goTo, safeIdx]);
  const jumpRandom = useCallback(() => {
    if (items.length <= 1) return;
    let r = safeIdx;
    while (r === safeIdx) r = Math.floor(Math.random() * items.length);
    goTo(r);
  }, [goTo, items.length, safeIdx]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector(".sheet-root, .palette-root, .cw-backdrop")) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepNext();
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setFlipped((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stepPrev, stepNext]);

  if (!current) return null;

  const saved = bookmarks.includes(current.id);
  const card = cards[current.id];
  const mastered = Boolean(card && card.st === 2 && card.s >= 21);
  const kaoyanIntel = entry ? getKaoyanIntel(entry.w, entry) : null;
  const pct = items.length > 1 ? (safeIdx / (items.length - 1)) * 100 : 100;
  const examSentence = kaoyanIntel?.sentences?.[0] ?? entry?.ex?.[1] ?? entry?.ex?.[0];

  return (
    <section className="deck-stage" aria-label="3D 翻卡画廊">
      <div className="deck-arena">
        {prev && (
          <button
            type="button"
            className="deck-side is-prev"
            onClick={stepPrev}
            aria-label={`上一张：${prev.word}`}
          >
            <Illustration
              src={atlas.img(prev, "thumb")}
              fallbackSrc={buildImageFallbackUrl(atlas.img(prev, "thumb"))}
              word={prev.word}
              topic={prev.topic}
              eager
            />
            <span lang="en">{prev.word}</span>
          </button>
        )}

        <div
          className={`deck-card-scene ${flipped ? "is-flipped" : ""}`}
          role="button"
          tabIndex={0}
          aria-pressed={flipped}
          aria-label={`${current.word} 翻卡，当前为${flipped ? "背面释义" : "正面插画"}，点击翻转`}
          onClick={() => setFlipped((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFlipped((v) => !v);
            }
          }}
        >
          <div className="deck-card-inner">
            {/* FRONT FACE */}
            <div className="deck-face deck-front">
              <div className="deck-front-media">
                <Illustration
                  src={atlas.img(current)}
                  fallbackSrc={buildImageFallbackUrl(atlas.img(current))}
                  word={current.word}
                  topic={current.topic}
                  eager
                />
                <span className="deck-spec">№ {String(current.order + 1).padStart(4, "0")}</span>
                <span className={`deck-lv lv-${atlas.cefr[current.cefr]}`}>{atlas.cefr[current.cefr]}</span>
                {mastered && <span className="deck-mastered">已掌握</span>}
              </div>
              <div className="deck-front-foot">
                <div className="deck-front-title">
                  <h2 lang="en">{current.word}</h2>
                  {current.ipa && <span className="ipa">{current.ipa}</span>}
                </div>
                <div onClick={(e) => e.stopPropagation()}>
                  <Speak
                    url={atlas.audio(current, accent)}
                    fallbackUrls={[atlas.audio(current, altAccent)]}
                    text={current.word}
                    accent={accent}
                    size="sm"
                  />
                </div>
              </div>
              <p className="deck-flip-hint">
                <RotateCw size={12} aria-hidden="true" /> 点击卡片或按空格翻转看释义
              </p>
            </div>

            {/* BACK FACE */}
            <div className="deck-face deck-back">
              <div className="deck-back-top">
                <div className="deck-back-head">
                  <h2 lang="en">{current.word}</h2>
                  <span className={`deck-lv lv-${atlas.cefr[current.cefr]}`}>{atlas.cefr[current.cefr]}</span>
                </div>
                <button
                  type="button"
                  className={`icon-btn ${saved ? "is-on" : ""}`}
                  aria-label={saved ? "取消收藏" : "收藏"}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleBookmark(current.id);
                  }}
                >
                  {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
                </button>
              </div>

              {entry && (
                <div className="deck-back-pron" onClick={(e) => e.stopPropagation()}>
                  <Pronounce entry={entry} refw={current} />
                </div>
              )}

              <div className="deck-back-senses">
                {entry ? (
                  entry.senses.slice(0, 3).map((s, i) => (
                    <p key={i}>
                      <span className="pos">{s.pos}</span>
                      <span>{s.zh}</span>
                    </p>
                  ))
                ) : (
                  <p>{current.zh}</p>
                )}
              </div>

              {kaoyanIntel?.polysemy && (
                <div className="deck-poly-pill">
                  <Sparkles size={12} aria-hidden="true" />
                  <span>
                    {kaoyanIntel.polysemy.common} → <b>{kaoyanIntel.polysemy.exam}</b>
                  </span>
                </div>
              )}

              {examSentence && (
                <div className="deck-back-ex">
                  <p className="ex-en" lang="en">
                    <Highlight text={examSentence.en} word={current.word} />
                  </p>
                  <p className="ex-zh">{examSentence.zh}</p>
                </div>
              )}

              <div className="deck-back-actions" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="btn btn-primary" onClick={() => openWord(current.id)}>
                  <ExternalLink size={15} /> 打开完整词条
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setFlipped(false)}>
                  <RotateCw size={15} /> 转回正面
                </button>
              </div>
            </div>
          </div>
        </div>

        {next && (
          <button
            type="button"
            className="deck-side is-next"
            onClick={stepNext}
            aria-label={`下一张：${next.word}`}
          >
            <Illustration
              src={atlas.img(next, "thumb")}
              fallbackSrc={buildImageFallbackUrl(atlas.img(next, "thumb"))}
              word={next.word}
              topic={next.topic}
              eager
            />
            <span lang="en">{next.word}</span>
          </button>
        )}
      </div>

      <div className="deck-controls">
        <button type="button" className="btn btn-ghost" onClick={stepPrev} disabled={safeIdx === 0}>
          <ChevronLeft size={18} /> 上一张
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setFlipped((v) => !v)}>
          <RotateCw size={16} /> 翻转
        </button>
        <button type="button" className="btn btn-ghost" onClick={jumpRandom} disabled={items.length <= 1}>
          <Shuffle size={16} /> 随机一张
        </button>
        <button type="button" className="btn btn-ghost" onClick={stepNext} disabled={safeIdx >= items.length - 1}>
          下一张 <ChevronRight size={18} />
        </button>
      </div>

      <div className="deck-progress">
        <div className="deck-progress-bar">
          <i style={{ width: `${pct}%` }} />
        </div>
        <span>
          {(safeIdx + 1).toLocaleString()} / {items.length.toLocaleString()}
        </span>
      </div>
    </section>
  );
}
