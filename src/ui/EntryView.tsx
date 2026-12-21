import { Bookmark, BookmarkCheck, ChevronDown, ChevronUp, Lightbulb, Play, Share2, Sparkles, Square } from "lucide-react";
import { useEffect, useState } from "react";
import type { Entry, WordRef } from "../atlas/types";
import { useAtlas } from "../atlas/context";
import { playSequence, stopAudio, unlockAudio } from "../lib/audio";
import { getKaoyanIntel } from "../lib/kaoyanExam";
import { buildImageFallbackUrl } from "../lib/media";
import { normalize, splitHighlight, splitPair } from "../lib/text";
import { isCustomWordId } from "../store/customWords";
import { formatInterval, isMastered } from "../store/srs";
import { toggleBookmark, useStore } from "../store/store";
import { Illustration } from "./Illustration";
import { useTiltHandlers } from "./motion";
import { Speak, usePlaybackState } from "./Speak";
import { shareWord } from "./share";
import { openWord } from "../lib/router";

export function Highlight({ text, word }: { text: string; word: string }) {
  const parts = splitHighlight(text, word);
  if (!parts) return <>{text}</>;
  return (
    <>
      {parts[0]}
      <mark>{parts[1]}</mark>
      {parts[2]}
    </>
  );
}

export function Pronounce({ entry, refw, showSlow = false }: { entry: Entry; refw: WordRef | Entry; showSlow?: boolean }) {
  const atlas = useAtlas();
  const accent = useStore((s) => s.settings.accent);
  const items: ["uk" | "us", string, string][] = [
    ["uk", "英", entry.uk || entry.us],
    ["us", "美", entry.us || entry.uk],
  ];
  const ordered = accent === "us" ? [...items].reverse() : items;
  return (
    <div className="pron">
      {ordered.map(([acc, label, ipa], idx) => (
        <Speak
          key={acc}
          url={atlas.audio(refw, acc)}
          fallbackUrls={[atlas.audio(refw, acc === "uk" ? "us" : "uk")]}
          text={entry.w}
          accent={acc}
          size="sm"
          showSlow={showSlow && idx === 0}
          kbd={idx === 0 ? "R" : undefined}
          label={
            <>
              <em>{label}</em>
              {ipa ? <span className="ipa">{ipa}</span> : null}
            </>
          }
        />
      ))}
    </div>
  );
}

const COLLAPSED_SENSES_LIMIT = 4;

export function EntryView({ entry, mode = "detail", eager = true }: { entry: Entry; mode?: "detail" | "intro" | "reveal"; eager?: boolean }) {
  const atlas = useAtlas();
  const ref = atlas.byId.get(entry.id);
  const [sensesExpanded, setSensesExpanded] = useState(false);
  useEffect(() => {
    setSensesExpanded(false);
  }, [entry.id]);
  const card = useStore((s) => s.progress.cards[entry.id]);
  const saved = useStore((s) => s.progress.bookmarks.includes(entry.id));
  const accent = useStore((s) => s.settings.accent);
  const speechRate = useStore((s) => s.settings.speechRate);
  const playback = usePlaybackState();
  const topicIdx = atlas.topics.findIndex((t) => t[0] === entry.topic);
  const topic = atlas.topics[topicIdx];
  const exUrls = [atlas.audio(entry, "ex"), atlas.audio(entry, "ex2")];
  const seqId = `entry-seq:${entry.id}`;
  const seqActive = playback.playing && playback.id === seqId;
  const playWordAndExample = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    unlockAudio();
    if (seqActive) {
      stopAudio();
      return;
    }
    if (!entry.ex.length) return;
    const altAccent = accent === "uk" ? "us" : "uk";
    void playSequence(
      [
        {
          url: atlas.audio(ref ?? entry, accent),
          fallbackUrls: [atlas.audio(ref ?? entry, altAccent)],
          text: entry.w,
          accent,
          kind: "word",
        },
        {
          url: exUrls[0] ?? null,
          text: entry.ex[0].en,
          accent,
          kind: "example",
        },
      ],
      { id: seqId, accent, rate: speechRate, slow: e.shiftKey, gapMs: 360 },
    );
  };
  const resolveLinks = (list: string[]) =>
    list.map((label) => {
      const w = label.replace(/\s*\(.*\)\s*$/, "").trim().toLowerCase();
      const hit = atlas.byWord?.get(w) ?? atlas.byWord?.get(normalize(w));
      return { label, id: hit?.id };
    });
  const famLinks = resolveLinks(entry.fam);
  const synLinks = resolveLinks(entry.syn);
  const antLinks = resolveLinks(entry.ant);
  const hasManySenses = entry.senses.length > COLLAPSED_SENSES_LIMIT;
  const visibleSenses = hasManySenses && !sensesExpanded ? entry.senses.slice(0, COLLAPSED_SENSES_LIMIT) : entry.senses;
  const status = card ? (isMastered(card) ? "已掌握" : "学习中") : null;
  const kaoyanIntel = getKaoyanIntel(entry.w, entry);
  const isCustom = isCustomWordId(entry.id);
  const tilt = useTiltHandlers<HTMLDivElement>(4.2);

  return (
    <article className={`entry entry-${mode}`}>
      <div className="entry-art is-tilt" {...tilt}>
        <Illustration
          src={atlas.img(entry)}
          fallbackSrc={buildImageFallbackUrl(atlas.img(entry))}
          word={entry.w}
          topic={topicIdx}
          eager={eager}
          alt={`${entry.w} 插画`}
          pos={entry.senses[0]?.pos}
          meaning={entry.senses[0]?.zh}
          zoomable
        />
        <span className="entry-art-glare" aria-hidden="true" />
      </div>
      <div className="entry-body">
        <header className="entry-head">
          <div className="entry-tags">
            <span className={`chip chip-level lv-${entry.cefr}`}>{entry.cefr}</span>
            {topic && !isCustom && <span className="chip">{topic[1]}</span>}
            {isCustom && <span className="chip chip-custom">自建生词</span>}
            {kaoyanIntel?.polysemy && (
              <span className="chip chip-poly">
                <Sparkles size={11} /> 熟词僻义
              </span>
            )}
            {status && <span className={`chip chip-status ${status === "已掌握" ? "is-done" : ""}`}>{status}</span>}
          </div>
          {mode === "detail" && (
            <div className="entry-actions">
              <button className={`icon-btn ${saved ? "is-on" : ""}`} onClick={() => toggleBookmark(entry.id)} aria-pressed={saved} aria-label={saved ? "取消收藏" : "收藏"} title={saved ? "取消收藏" : "收藏"}>
                {saved ? <BookmarkCheck size={19} /> : <Bookmark size={19} />}
              </button>
              <button className="icon-btn" onClick={() => shareWord(atlas, entry)} aria-label="生成分享卡片" title="生成分享卡片">
                <Share2 size={19} />
              </button>
            </div>
          )}
        </header>
        {ref && (
          <p className="specimen">
            № {String(ref.order + 1).padStart(4, "0")}
            <i />
            {entry.unit || "Visual Vocab"}
            {entry.section && <><i />{entry.section}</>}
          </p>
        )}
        <h2 className="headword" lang="en">
          {entry.w}
        </h2>
        <div className="pron-bar">
          <Pronounce entry={entry} refw={ref ?? entry} showSlow />
          {entry.ex.length > 0 && (
            <button
              type="button"
              className={`seq-btn ${seqActive ? "is-on" : ""}`}
              onClick={playWordAndExample}
              aria-pressed={seqActive}
              aria-label={seqActive ? "停止连读" : "连读单词和例句"}
              title={seqActive ? "点击停止连读" : "连读单词和例句（E，Shift+点击慢速）"}
            >
              {seqActive ? <Square size={12} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
              <span>{seqActive ? (playback.stepIndex === 0 ? "单词中…" : "例句中…") : "连读"}</span>
            </button>
          )}
        </div>

        <ol className="senses">
          {visibleSenses.map((s, i) => (
            <li key={i}>
              <span className="pos">{s.pos}</span>
              <span className="zh">{s.zh}</span>
              {s.en && (
                <span className="en" lang="en">
                  {s.en}
                </span>
              )}
            </li>
          ))}
        </ol>
        {hasManySenses && (
          <button
            type="button"
            className="senses-toggle"
            onClick={() => setSensesExpanded((v) => !v)}
            aria-expanded={sensesExpanded}
          >
            {sensesExpanded ? (
              <>
                <ChevronUp size={15} /> 收起多余释义
              </>
            ) : (
              <>
                <ChevronDown size={15} /> 展开全部 {entry.senses.length} 条释义
              </>
            )}
          </button>
        )}

        {kaoyanIntel?.polysemy && (
          <aside className="polysemy-box" aria-label="熟词僻义专项标记">
            <div className="polysemy-head">
              <span className="polysemy-badge">
                <Sparkles size={13} /> 熟词僻义专项标记
              </span>
              <span className="polysemy-contrast">
                <span className="poly-common">常见义：{kaoyanIntel.polysemy.common}</span>
                <i>→</i>
                <b className="poly-exam">考研僻义：{kaoyanIntel.polysemy.exam}</b>
              </span>
            </div>
            {kaoyanIntel.polysemy.tip && <p className="polysemy-tip">{kaoyanIntel.polysemy.tip}</p>}
          </aside>
        )}

        {kaoyanIntel && kaoyanIntel.sentences.length > 0 && (
          <section className="block exam-block">
            <h3 className="eyebrow">考研真题高频语境例句</h3>
            <ul className="examples exam-examples">
              {kaoyanIntel.sentences.map((s, idx) => (
                <li key={idx}>
                  <span className="ex-tag is-exam">{s.source}</span>
                  <p className="ex-en" lang="en">
                    <Highlight text={s.en} word={entry.w} />
                    <Speak url={null} text={s.en} accent={accent} size="sm" showSlow className="ex-speak" />
                  </p>
                  <p className="ex-zh">{s.zh}</p>
                  {s.focus && <p className="ex-focus">考点：{s.focus}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {entry.ex.length > 0 && (
          <section className="block">
            <h3 className="eyebrow">例句</h3>
            <ul className="examples">
              {entry.ex.map((x, i) => (
                <li key={i} className={seqActive && i === 0 && playback.stepIndex === 1 ? "is-speaking" : ""}>
                  {entry.ex.length > 1 && <span className={`ex-tag ${i ? "is-ielts" : ""}`}>{i ? "考试语境" : "日常"}</span>}
                  <p className="ex-en" lang="en">
                    <Highlight text={x.en} word={entry.w} />
                    <Speak url={exUrls[i] ?? null} text={x.en} accent={i === 1 && exUrls[1] ? "us" : accent} size="sm" showSlow className="ex-speak" />
                  </p>
                  <p className="ex-zh">{x.zh}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {entry.col.length > 0 && (
          <section className="block">
            <h3 className="eyebrow">常用搭配</h3>
            <ul className="collocations">
              {entry.col.map((c) => {
                const { en, zh } = splitPair(c);
                return (
                  <li key={c}>
                    <div className="col-copy">
                      <span lang="en">{en}</span>
                      {zh && <small>{zh}</small>}
                    </div>
                    <Speak url={null} text={en} accent={accent} size="sm" className="col-speak" />
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {(famLinks.length > 0 || synLinks.length > 0 || antLinks.length > 0) && (
          <section className="block relations">
            {famLinks.length > 0 && (
              <div>
                <h3 className="eyebrow">词族</h3>
                <p>
                  {famLinks.map((f) =>
                    f.id && mode === "detail" ? (
                      <button key={f.label} className="link" onClick={() => openWord(f.id!)}>
                        {f.label}
                      </button>
                    ) : (
                      <span key={f.label}>{f.label}</span>
                    ),
                  )}
                </p>
              </div>
            )}
            {synLinks.length > 0 && (
              <div>
                <h3 className="eyebrow">近义</h3>
                <p>
                  {synLinks.map((s) =>
                    s.id && mode === "detail" ? (
                      <button key={s.label} className="link" onClick={() => openWord(s.id!)}>
                        {s.label}
                      </button>
                    ) : (
                      <span key={s.label}>{s.label}</span>
                    ),
                  )}
                </p>
              </div>
            )}
            {antLinks.length > 0 && (
              <div>
                <h3 className="eyebrow">反义</h3>
                <p>
                  {antLinks.map((s) =>
                    s.id && mode === "detail" ? (
                      <button key={s.label} className="link" onClick={() => openWord(s.id!)}>
                        {s.label}
                      </button>
                    ) : (
                      <span key={s.label}>{s.label}</span>
                    ),
                  )}
                </p>
              </div>
            )}
          </section>
        )}

        {entry.tip && (
          <aside className="tip">
            <Lightbulb size={17} strokeWidth={1.8} />
            <p>{entry.tip}</p>
          </aside>
        )}

        {entry.note && <p className="usage-note">用法提醒：{entry.note}</p>}

        {mode === "detail" && card && (
          <p className="memory-note">
            {card.due <= Date.now() ? "现在可以复习" : `下次复习 ${formatInterval(card.due - Date.now())}后`} · 记忆稳定度 {card.s < 1 ? "<1" : Math.round(card.s)} 天 · 已复习 {card.reps} 次
          </p>
        )}
      </div>
    </article>
  );
}
