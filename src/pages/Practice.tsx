import { ArrowRight, Eye, Headphones, Keyboard, Lightbulb, RotateCcw, SkipForward, Type, Volume2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { prefetch, useAtlas } from "../atlas/context";
import type { Entry } from "../atlas/types";
import { play, playSlow, preloadAudio, stopAudio, unlockAudio } from "../lib/audio";
import { cue } from "../lib/sound";
import { mediaUrl } from "../lib/media";
import { hashSeed, shuffle } from "../lib/text";
import { clean, correctCharacterCount, same, typingDelta, typingMetrics } from "../lib/typing";
import { store, useStore } from "../store/store";
import { AmbiencePicker } from "../ui/Ambience";
import { Illustration } from "../ui/Illustration";
import { toast } from "../ui/Toast";

type Mode = "word" | "sentence" | "dictation";
type Source = "recent" | "mistakes" | "saved" | "path";

const MODES: [Mode, string, string, typeof Type][] = [
  ["word", "单词", "看图写出单词", Type],
  ["sentence", "例句", "照着抄写，练出手感", Keyboard],
  ["dictation", "听写", "只听声音，写下整句", Headphones],
];
const SOURCES: [Source, string][] = [
  ["recent", "最近学过"],
  ["mistakes", "错词本"],
  ["saved", "收藏"],
  ["path", "学习路线"],
];

export function Practice() {
  const atlas = useAtlas();
  const progress = useStore((s) => s.progress);
  const startLevel = useStore((s) => s.settings.startLevel);
  const [mode, setMode] = useState<Mode>("word");
  const [source, setSource] = useState<Source>(() => (Object.keys(progress.cards).length ? "recent" : "path"));
  const [round, setRound] = useState<{ entries: Entry[]; key: number } | null>(null);

  const pool = useMemo(() => {
    const learned = Object.entries(progress.cards)
      .sort((a, b) => (b[1].last ?? 0) - (a[1].last ?? 0))
      .map(([id]) => id);
    const ids =
      source === "recent" ? learned : source === "mistakes" ? progress.mistakes : source === "saved" ? progress.bookmarks : atlas.words.filter((w) => w.cefr >= startLevel).slice(0, 400).map((w) => w.id);
    return ids.filter((id) => {
      if (!atlas.byId.has(id)) return false;
      if (mode === "word") return true;
      const cached = atlas.peek(id);
      return !cached || cached.ex.length > 0;
    });
  }, [atlas, progress.cards, progress.mistakes, progress.bookmarks, source, startLevel, mode]);

  const start = async () => {
    unlockAudio();
    const candidates = shuffle(pool.slice(0, 80), hashSeed(String(Date.now())));
    const batch = candidates.slice(0, mode === "word" ? 10 : 30);
    const entries = (await prefetch(atlas, batch))
      .filter((e): e is Entry => !!e && (mode === "word" || e.ex.length > 0))
      .slice(0, 10);
    if (!entries.length) {
      toast("当前词源里暂无可用例句，请切换模式或换个来源。", "warn");
      return;
    }
    setRound({ entries, key: Date.now() });
  };

  if (round) return <TypingRound key={round.key} mode={mode} entries={round.entries} onExit={() => setRound(null)} onAgain={start} />;

  const best = progress.typing.filter((t) => t.mode === mode).reduce((m, t) => Math.max(m, t.wpm), 0);
  return (
    <div className="page practice">
      <header className="page-head">
        <p className="eyebrow">练习 · Typing Studio</p>
        <h1 className="display">让手，也记住它们。</h1>
        <p className="lede">打字只练拼写和手感，不会改动记忆进度。</p>
      </header>
      <div className="practice-grid">
        <section className="panel">
          <h3 className="eyebrow">模式</h3>
          <div className="mode-cards">
            {MODES.map(([k, name, desc, Icon]) => (
              <button key={k} className={`mode-card ${mode === k ? "is-on" : ""}`} onClick={() => setMode(k)} aria-pressed={mode === k}>
                <Icon size={22} strokeWidth={1.7} />
                <b>{name}</b>
                <small>{desc}</small>
              </button>
            ))}
          </div>
          <h3 className="eyebrow">词来自</h3>
          <div className="segmented segmented-wide">
            {SOURCES.map(([k, label]) => (
              <button key={k} className={source === k ? "is-on" : ""} onClick={() => setSource(k)} aria-pressed={source === k}>
                {label}
              </button>
            ))}
          </div>
          <p className="muted">
            {pool.length
              ? source === "path"
                ? `从学习路线的前 400 个词里随机抽 10 个${mode === "word" ? "" : "（仅含例句）"}。`
                : `可练 ${pool.length} 个词，每轮随机 10 个。`
              : mode === "word"
                ? "这里还没有词，先去学几个，或换个来源。"
                : "当前词源里暂无带例句的词，可以换「单词」模式或切换来源。"}
          </p>
          <button className="btn btn-primary btn-xl" onClick={start} disabled={!pool.length}>
            开始一轮 <ArrowRight size={18} />
          </button>
        </section>
        <section className="panel practice-side">
          <img src={mediaUrl("brand/" + (mode === "dictation" ? "listen" : "typing") + ".webp") ?? undefined} alt="" />
          <dl className="mini-stats">
            <div>
              <dt>最佳速度</dt>
              <dd>
                {best}
                <small>WPM</small>
              </dd>
            </div>
            <div>
              <dt>完成轮次</dt>
              <dd>{progress.typing.length}</dd>
            </div>
          </dl>
          <p className="muted">WPM 按标准每 5 个字符计 1 词，只统计正确输入。</p>
        </section>
      </div>
    </div>
  );
}

function TypingRound({ mode, entries, onExit, onAgain }: { mode: Mode; entries: Entry[]; onExit: () => void; onAgain: () => void }) {
  const atlas = useAtlas();
  const settings = useStore((s) => s.settings);
  const [i, setI] = useState(0);
  const [value, setValue] = useState("");
  const [hintLen, setHintLen] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [skipped, setSkipped] = useState(0);
  // Running totals live in a ref so every keystroke is counted exactly once.
  const totalsRef = useRef({ typed: 0, correct: 0, accepted: 0, ms: 0 });
  const [totals, setTotals] = useState(totalsRef.current);
  const [done, setDone] = useState(false);
  const advancingRef = useRef(false);
  const timerRef = useRef<number | undefined>(undefined);
  const started = useRef<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const e = entries[i];
  const target = mode === "word" ? e.w : e.ex[0].en;
  const topicIdx = atlas.byId.get(e.id)?.topic ?? Math.max(0, atlas.topics.findIndex((t) => t[0] === e.topic));
  const altAccent = settings.accent === "uk" ? "us" : "uk";

  useEffect(() => {
    const urls = entries.flatMap((item) =>
      mode === "word"
        ? [atlas.audio(item, settings.accent), atlas.audio(item, altAccent)]
        : [atlas.audio(item, "ex")],
    );
    preloadAudio(urls, { max: 20 });
  }, [atlas, entries, mode, settings.accent, altAccent]);

  const replay = (slow = false) => {
    unlockAudio();
    if (mode === "word") {
      if (slow) {
        void playSlow(atlas.audio(e, settings.accent), e.w, settings.accent, {
          fallbackUrls: [atlas.audio(e, altAccent)],
        });
      } else {
        void play(atlas.audio(e, settings.accent), e.w, settings.accent, settings.speechRate, {
          fallbackUrls: [atlas.audio(e, altAccent)],
        });
      }
    } else if (slow) {
      void playSlow(atlas.audio(e, "ex"), e.ex[0].en, settings.accent);
    } else {
      void play(atlas.audio(e, "ex"), e.ex[0].en, settings.accent, settings.speechRate);
    }
  };

  useEffect(() => {
    advancingRef.current = false;
    setValue("");
    setHintLen(0);
    setRevealed(false);
    started.current = null;
    input.current?.focus();
    if (mode === "dictation") {
      void play(atlas.audio(e, "ex"), e.ex[0].en, settings.accent, settings.speechRate, { isAutoplay: true });
    } else if (mode === "word" && settings.autoplay && !settings.muteMode) {
      void play(atlas.audio(e, settings.accent), e.w, settings.accent, settings.speechRate, {
        fallbackUrls: [atlas.audio(e, altAccent)],
        isAutoplay: true,
      });
    } else if (mode === "sentence" && settings.autoplay && !settings.muteMode) {
      void play(atlas.audio(e, "ex"), e.ex[0].en, settings.accent, settings.speechRate, { isAutoplay: true });
    }
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => {
    window.clearTimeout(timerRef.current);
    stopAudio();
  }, []);

  const advanceRound = (nt: typeof totalsRef.current) => {
    if (i + 1 >= entries.length) {
      stopAudio();
      setDone(true);
      const m = typingMetrics(nt.correct, nt.typed, nt.accepted, nt.ms);
      store.progress((p) => ({ ...p, typing: [...p.typing, { at: Date.now(), mode, items: entries.length, wpm: m.wpm, accuracy: m.accuracy }].slice(-500) }));
    } else {
      advancingRef.current = true;
      timerRef.current = window.setTimeout(() => setI((n) => n + 1), 260);
    }
  };

  const onChange = (next: string) => {
    if (done || advancingRef.current) return;
    if (started.current === null && next) {
      unlockAudio();
      started.current = performance.now();
    }
    const d = typingDelta(value, next, target);
    if (settings.sfx && !settings.muteMode && d.total > 0) void cue("key");
    const t = totalsRef.current;
    totalsRef.current = { ...t, typed: t.typed + d.total, correct: t.correct + d.correct };
    setTotals(totalsRef.current);
    setValue(next);
    if (clean(next).length >= clean(target).length && same(next.trimEnd(), target)) finishItem(next);
  };

  const finishItem = (final: string) => {
    if (advancingRef.current) return;
    const ms = started.current ? performance.now() - started.current : 0;
    const accepted = correctCharacterCount(final, target);
    if (settings.sfx && !settings.muteMode) void cue("correct");
    const t = totalsRef.current;
    const nt = { ...t, accepted: t.accepted + accepted, ms: t.ms + ms };
    totalsRef.current = nt;
    setTotals(nt);
    advanceRound(nt);
  };

  const hintNextWord = () => {
    const start = Math.max(value.length, hintLen);
    let idx = start;
    while (idx < target.length && target[idx] === " ") idx++;
    while (idx < target.length && target[idx] !== " ") idx++;
    if (idx < target.length && target[idx] === " ") idx++;
    setHintLen(Math.min(target.length, idx));
    input.current?.focus();
  };

  const skipItem = () => {
    if (done || advancingRef.current) return;
    unlockAudio();
    stopAudio();
    setSkipped((n) => n + 1);
    const nt = totalsRef.current;
    if (i + 1 >= entries.length) {
      setDone(true);
      const m = typingMetrics(nt.correct, nt.typed, nt.accepted, nt.ms);
      store.progress((p) => ({ ...p, typing: [...p.typing, { at: Date.now(), mode, items: entries.length, wpm: m.wpm, accuracy: m.accuracy }].slice(-500) }));
    } else {
      setI((n) => n + 1);
    }
  };

  const m = typingMetrics(totals.correct, totals.typed, totals.accepted, totals.ms);
  const chars = Array.from(target);
  const typed = Array.from(value);

  if (done)
    return (
      <div className="page practice">
        <section className="panel typing-done">
          <p className="eyebrow">本轮完成</p>
          <h1 className="display">
            {m.wpm} <small>WPM</small>
          </h1>
          <p className="lede">
            准确率 {m.accuracy}% · {entries.length} 项{skipped > 0 ? `（跳过 ${skipped} 项）` : ""}
          </p>
          <div className="summary-actions">
            <button className="btn btn-ghost" onClick={onExit}>
              返回
            </button>
            <button className="btn btn-primary btn-xl" onClick={onAgain} autoFocus>
              <RotateCcw size={18} /> 再来一轮
            </button>
          </div>
        </section>
      </div>
    );

  return (
    <div className="page practice typing">
      <header className="typing-top">
        <button className="btn btn-ghost" onClick={onExit}>
          结束
        </button>
        <AmbiencePicker />
        <div className="learn-progress">
          <span style={{ width: `${(i / entries.length) * 100}%` }} />
        </div>
        <span className="typing-meter">
          <b>{m.wpm}</b> WPM · <b>{m.accuracy}%</b>
        </span>
      </header>
      <section className="typing-stage" onClick={() => input.current?.focus()}>
        {mode === "word" && (
          <div className="typing-cue">
            <Illustration src={atlas.img(e)} word={e.w} topic={topicIdx} eager />
            <p>
              <span className="pos">{e.senses[0].pos}</span> {e.senses[0].zh}
            </p>
          </div>
        )}
        {mode !== "word" && <p className="typing-zh">{e.ex[0].zh}</p>}
        <div className="typing-controls" onClick={(ev) => ev.stopPropagation()}>
          <button
            type="button"
            className="chip-btn"
            onClick={() => {
              replay(false);
              input.current?.focus();
            }}
          >
            <Volume2 size={15} /> {mode === "word" ? "听发音" : "再听一遍"} <kbd>Tab</kbd>
          </button>
          <button
            type="button"
            className="chip-btn"
            onClick={() => {
              replay(true);
              input.current?.focus();
            }}
          >
            慢速 0.72×
          </button>
          {mode === "dictation" && (
            <>
              <button type="button" className="chip-btn" onClick={hintNextWord} disabled={revealed || hintLen >= target.length}>
                <Lightbulb size={15} /> 提示一词
              </button>
              <button
                type="button"
                className={`chip-btn ${revealed ? "is-on" : ""}`}
                onClick={() => {
                  setRevealed((r) => !r);
                  input.current?.focus();
                }}
              >
                <Eye size={15} /> {revealed ? "隐藏原文" : "显示原文"}
              </button>
              <button type="button" className="chip-btn" onClick={skipItem}>
                <SkipForward size={15} /> 跳过
              </button>
            </>
          )}
        </div>
        <p className={`typing-text ${mode === "word" ? "is-word" : ""} ${mode === "dictation" ? "is-hidden" : ""}`} lang="en" aria-hidden="true">
          {chars.map((ch, k) => {
            const t = typed[k];
            const cls = t === undefined ? (k === typed.length ? "is-caret" : "") : same(t, ch) ? "is-ok" : "is-bad";
            const show = mode === "dictation" && !revealed && t === undefined && k >= hintLen ? (ch === " " ? " " : /[A-Za-z]/.test(ch) ? "·" : ch) : ch;
            return (
              <span key={k} className={cls}>
                {show}
              </span>
            );
          })}
        </p>
        <input
          ref={input}
          className="typing-input"
          value={value}
          onChange={(ev) => onChange(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === "Tab") {
              ev.preventDefault();
              replay(ev.shiftKey);
            }
          }}
          autoFocus
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          aria-label="在这里输入"
        />
        <p className="muted typing-help">
          {mode === "dictation"
            ? "按 Tab 重播，Shift+Tab 慢速；听不清可点「提示一词」「显示原文」或「跳过」。"
            : "直接开始输入，按 Tab 重播发音，全部正确后自动进入下一项。"}{" "}
          第 {i + 1}/{entries.length} 项
        </p>
      </section>
    </div>
  );
}
