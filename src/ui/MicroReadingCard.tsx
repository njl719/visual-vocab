import { BookOpen, Check, Eye, EyeOff, RefreshCw, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { prefetch, useAtlas } from "../atlas/context";
import type { Entry, WordRef } from "../atlas/types";
import { stopAudio } from "../lib/audio";
import { getKaoyanIntel } from "../lib/kaoyanExam";
import { conciseGloss, generateMicroReading, tokenizePassage, type MicroReadingWord } from "../lib/microReading";
import { openWord } from "../lib/router";
import { Rating } from "../store/srs";
import { useStore, type ActiveSession } from "../store/store";
import { Speak } from "./Speak";

export function MicroReadingCard({
  session,
  words,
}: {
  session: ActiveSession;
  words: WordRef[];
}) {
  const atlas = useAtlas();
  const accent = useStore((s) => s.settings.accent);
  const altAccent = accent === "uk" ? "us" : "uk";
  const [entries, setEntries] = useState<Entry[]>([]);
  const [variant, setVariant] = useState(0);
  const [showZh, setShowZh] = useState(false);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const wordIdKey = useMemo(() => words.map((w) => w.id).join(","), [words]);
  const priorityIds = useMemo(() => {
    const wrong = words.filter((w) => session.graded[w.id] === Rating.Again).map((w) => w.id);
    const fresh = session.newIds.filter((id) => !wrong.includes(id));
    return [...wrong, ...fresh];
  }, [words, session.graded, session.newIds]);

  useEffect(() => {
    let live = true;
    const ids = wordIdKey.split(",").filter(Boolean);
    if (!ids.length) {
      setEntries([]);
      return;
    }
    const immediate = ids.map((id) => atlas.peek(id)).filter((e): e is Entry => Boolean(e));
    if (immediate.length === ids.length) {
      setEntries(immediate);
      return;
    }
    void prefetch(atlas, ids).then((loaded) => {
      if (!live) return;
      setEntries(loaded.filter((e): e is Entry => Boolean(e)));
    });
    return () => {
      live = false;
    };
  }, [atlas, wordIdKey]);

  const distractorPool = useMemo(() => {
    const sample = atlas.words.slice(0, 60);
    return sample.map((w) => {
      const peeked = atlas.peek(w.id);
      const firstSense = peeked?.senses[0];
      return {
        id: w.id,
        w: w.word,
        senses: [{ pos: firstSense?.pos ?? "", zh: conciseGloss(firstSense?.zh ?? w.zh, 18), en: "" }],
      };
    });
  }, [atlas]);

  const passage = useMemo(() => {
    if (!entries.length) return null;
    return generateMicroReading(entries, {
      seed: session.started + variant * 137,
      priorityIds,
      targetWords: 150,
      distractorPool,
    });
  }, [entries, session.started, variant, priorityIds, distractorPool]);

  useEffect(() => {
    setSelectedWordId(null);
    setAnswers({});
  }, [passage?.id]);

  if (!passage) return null;

  const wordMap = new Map<string, MicroReadingWord>(passage.coveredWords.map((w) => [w.id, w]));
  const selectedWord = selectedWordId ? wordMap.get(selectedWordId) ?? null : null;
  const selectedEntry = selectedWordId ? atlas.peek(selectedWordId) : undefined;
  const selectedIntel = selectedWord ? getKaoyanIntel(selectedWord.word, selectedEntry) : null;
  const fullPassageText = passage.paragraphs.map((p) => p.en).join(" ");

  return (
    <section className="micro-reading" aria-label="今日词串文考研微阅读">
      <div className="mr-head">
        <div>
          <p className="eyebrow">
            <BookOpen size={13} /> 今日词串文 · 考研微阅读
          </p>
          <h2 className="mr-title" lang="en">
            {passage.title}
          </h2>
          <p className="mr-subtitle">
            {passage.titleZh} · <b>{passage.wordCount}</b> 词 · 串入本轮 <b>{passage.coveredWords.length}</b>/{passage.totalCandidates} 词
          </p>
        </div>
        <div className="mr-tools">
          <Speak url={null} text={fullPassageText} accent={accent} size="sm" label="听全文" />
          <button
            type="button"
            className={`chip-btn ${showZh ? "is-on" : ""}`}
            onClick={() => setShowZh((v) => !v)}
            aria-pressed={showZh}
          >
            {showZh ? <EyeOff size={14} /> : <Eye size={14} />}
            {showZh ? "隐藏译文" : "对照译文"}
          </button>
          <button
            type="button"
            className="chip-btn"
            onClick={() => {
              stopAudio();
              setVariant((v) => v + 1);
            }}
            title="换一篇主题与词句组合"
          >
            <RefreshCw size={14} /> 换一篇
          </button>
        </div>
      </div>

      <div className="mr-body">
        {passage.paragraphs.map((para, pIdx) => {
          const segs = tokenizePassage(para.en, passage.coveredWords);
          return (
            <div key={pIdx} className="mr-para">
              <p className="mr-en" lang="en">
                {segs.map((seg, sIdx) => {
                  if (!seg.wordId) return <span key={sIdx}>{seg.text}</span>;
                  const meta = wordMap.get(seg.wordId);
                  const active = selectedWordId === seg.wordId;
                  return (
                    <button
                      key={sIdx}
                      type="button"
                      className={`mr-mark ${meta?.isPolysemy ? "is-poly" : ""} ${active ? "is-active" : ""}`}
                      onClick={() => setSelectedWordId(active ? null : seg.wordId!)}
                      title={meta ? `${meta.word} · ${meta.zh}` : seg.text}
                    >
                      {seg.text}
                    </button>
                  );
                })}
              </p>
              {showZh && <p className="mr-zh">{para.zh}</p>}
            </div>
          );
        })}
      </div>

      {selectedWord && (
        <div className="mr-popover" role="status">
          <div className="mr-popover-head">
            <div className="mr-popover-title">
              <b lang="en">{selectedWord.word}</b>
              {selectedWord.pos && <span className="pos">{selectedWord.pos}</span>}
              {selectedWord.isPolysemy && <span className="chip chip-poly">熟词僻义</span>}
              <Speak
                url={selectedEntry ? atlas.audio(selectedEntry, accent) : null}
                fallbackUrls={selectedEntry ? [atlas.audio(selectedEntry, altAccent)] : undefined}
                text={selectedWord.word}
                accent={accent}
                size="sm"
              />
            </div>
            <div className="mr-popover-actions">
              <button type="button" className="link" onClick={() => openWord(selectedWord.id)}>
                查看完整词条
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSelectedWordId(null)}
                aria-label="收起释义"
              >
                <X size={15} />
              </button>
            </div>
          </div>
          <p className="mr-popover-zh">{selectedWord.zh}</p>
          {selectedIntel?.polysemy && (
            <p className="mr-popover-poly">
              常见义：{selectedIntel.polysemy.common} → <b>考研僻义：{selectedIntel.polysemy.exam}</b>
            </p>
          )}
        </div>
      )}

      <div className="mr-word-strip" aria-label="本篇覆盖的本轮词汇">
        {passage.coveredWords.map((w) => (
          <button
            key={w.id}
            type="button"
            className={`mr-pill ${w.isPolysemy ? "is-poly" : ""} ${selectedWordId === w.id ? "is-active" : ""}`}
            onClick={() => setSelectedWordId(selectedWordId === w.id ? null : w.id)}
          >
            <span lang="en">{w.word}</span>
            {w.isPolysemy && <Sparkles size={11} />}
          </button>
        ))}
      </div>

      {passage.questions.length > 0 && (
        <div className="mr-quiz" aria-label="微阅读语境自测">
          <h3 className="eyebrow">读后即测 · 语境义核验</h3>
          <ol className="mr-quiz-list">
            {passage.questions.map((q) => {
              const picked = answers[q.id];
              const answered = picked !== undefined;
              return (
                <li key={q.id} className="mr-q">
                  <p className="mr-q-prompt">{q.prompt}</p>
                  <div className="mr-q-options">
                    {q.options.map((opt, idx) => {
                      const isRight = idx === q.answerIndex;
                      const isPicked = picked === idx;
                      const cls = answered
                        ? isRight
                          ? "is-right"
                          : isPicked
                            ? "is-wrong"
                            : "is-dim"
                        : "";
                      return (
                        <button
                          key={idx}
                          type="button"
                          className={`mr-q-opt ${cls}`}
                          disabled={answered}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                        >
                          <span className="mr-q-letter">{String.fromCharCode(65 + idx)}</span>
                          <span>{opt}</span>
                          {answered && isRight && <Check size={15} />}
                          {answered && isPicked && !isRight && <X size={15} />}
                        </button>
                      );
                    })}
                  </div>
                  {answered && <p className="mr-q-explain">{q.explanation}</p>}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
