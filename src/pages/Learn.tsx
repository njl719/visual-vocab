import { ArrowRight, Check, FastForward, Keyboard, Lightbulb, RotateCcw, Share2, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { prefetch, useAtlas, useEntry } from "../atlas/context";
import type { Entry, WordRef } from "../atlas/types";
import { getPlaybackState, play, playSequence, playSlow, preloadAudio, stopAudio, subscribePlayback, unlockAudio } from "../lib/audio";
import { burst } from "../lib/burst";
import { spawnPigmentBurst } from "../ui/motion";
import { buildImageFallbackUrl, prefetchImagesBounded } from "../lib/media";
import { cue } from "../lib/sound";
import { go, openWord } from "../lib/router";
import { gap, normalize } from "../lib/text";
import { confusablePartner } from "../lib/confusables";
import {
  answer,
  advance,
  applyMutePreference,
  applySpellPreference,
  buildSession,
  gradeFor,
  markFeedbackEasy,
  rateIntro,
  sessionStats,
  skipIntroAsMastered,
} from "../store/session";
import { Rating } from "../store/srs";
import {
  pruneSessionMissingWords,
  store,
  useStore,
  withImageFeedback,
  type ActiveSession,
  type ImageFeedback,
  type IntroRating,
  type QuizKind,
  type Step,
} from "../store/store";
import { EntryView, Highlight } from "../ui/EntryView";
import { Illustration } from "../ui/Illustration";
import { LazyGalaxy as Galaxy } from "../galaxy/LazyGalaxy";
import { AmbiencePicker } from "../ui/Ambience";
import { MicroReadingCard } from "../ui/MicroReadingCard";
import { Ring } from "../ui/Ring";
import { Speak, usePlaybackState } from "../ui/Speak";
import { shareSession } from "../ui/shareSession";
import { toast } from "../ui/Toast";

function preloadImages(urls: readonly (string | null | undefined)[]) {
  prefetchImagesBounded(urls);
}

export function Learn() {
  const atlas = useAtlas();
  const session = useStore((s) => s.progress.session);
  const [ready, setReady] = useState(false);

  const leavingRef = useRef(false);
  const markLeaving = useCallback(() => {
    leavingRef.current = true;
  }, []);
  const finishAndLeave = useCallback(() => {
    leavingRef.current = true;
    stopAudio();
    store.progress((p) => ({ ...p, session: null }));
    go({ page: "today" });
  }, []);

  useEffect(() => {
    if (leavingRef.current) return;
    const { progress, settings } = store.get();
    if (!progress.session) {
      const s = buildSession(atlas, progress, settings);
      if (!s.steps.length) {
        leavingRef.current = true;
        go({ page: "today" }, null, true);
        return;
      }
      store.progress((p) => ({ ...p, session: s }));
      return;
    }
    const pruned = pruneSessionMissingWords(progress.session, (id) => atlas.byId.has(id));
    if (pruned !== progress.session) {
      if (!pruned) leavingRef.current = true;
      store.progress((p) => ({ ...p, session: pruneSessionMissingWords(p.session, (id) => atlas.byId.has(id)) }));
      if (!pruned) go({ page: "today" }, null, true);
    }
  }, [atlas, session]);

  const ids = useMemo(
    () => [...new Set(session?.steps.map((s) => s.id) ?? [])].filter((id) => atlas.byId.has(id)),
    [atlas, session?.id, session?.steps],
  );
  useEffect(() => {
    if (!ids.length) {
      setReady(true);
      return;
    }
    let live = true;
    // Load the first chunk before rendering, the rest in the background.
    prefetch(atlas, ids.slice(0, 6)).then((entries) => {
      if (!live) return;
      setReady(true);
      const { accent } = store.get().settings;
      const alt = accent === "uk" ? "us" : "uk";
      const urls = entries.flatMap((e) =>
        e ? [atlas.audio(e, accent), atlas.audio(e, alt), atlas.audio(e, "ex")] : [],
      );
      preloadAudio(urls, { max: 18 });
      preloadImages(entries.map((e) => (e ? atlas.img(e) : null)));
    });
    void prefetch(atlas, ids).then((entries) => {
      if (!live) return;
      preloadImages(entries.map((e) => (e ? atlas.img(e) : null)));
    });
    return () => {
      live = false;
    };
  }, [atlas, ids]);

  useEffect(() => () => stopAudio(), []);

  if (!session || !ready) return <div className="learn learn-loading"><span className="spinner" /></div>;
  if (session.finished || session.index >= session.steps.length) return <Summary session={session} onDone={finishAndLeave} />;
  return <Runner session={session} onLeaving={markLeaving} />;
}

function Runner({ session, onLeaving }: { session: ActiveSession; onLeaving: () => void }) {
  const atlas = useAtlas();
  const step = session.steps[session.index];
  const stepRef = step ? atlas.byId.get(step.id) : undefined;
  const total = session.steps.length;
  const accent = useStore((s) => s.settings.accent);
  const spell = useStore((s) => s.settings.spell);
  const muteMode = useStore((s) => s.settings.muteMode);

  // Rolling lookahead preload: warm the next 4 steps' audio (including packed ZIPs & healthy CDN mirrors)
  // and artwork before the learner clicks "next", eliminating cold-fetch silence on long sessions.
  useEffect(() => {
    const upcomingIds = [
      ...new Set(session.steps.slice(session.index + 1, session.index + 5).map((s) => s.id)),
    ];
    if (!upcomingIds.length) return;
    let live = true;
    const alt = accent === "uk" ? "us" : "uk";
    const warmEntries = (entries: (Entry | null | undefined)[]) => {
      if (!live) return;
      const audioUrls = entries.flatMap((e) =>
        e ? [atlas.audio(e, accent), atlas.audio(e, alt)] : [],
      );
      preloadAudio(audioUrls, { max: 10 });
      preloadImages(entries.map((e) => (e ? atlas.img(e) : null)));
    };
    const peeked = upcomingIds.map((id) => atlas.peek(id));
    if (peeked.every(Boolean)) {
      warmEntries(peeked);
    } else {
      void prefetch(atlas, upcomingIds).then(warmEntries);
    }
    return () => {
      live = false;
    };
  }, [atlas, session.id, session.index, session.steps, accent]);
  const exit = () => {
    stopAudio();
    go({ page: "today" });
  };
  const toggleAccent = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = accent === "uk" ? "us" : "uk";
    store.settings({ accent: next });
    toast(`已切换为${next === "uk" ? "英式" : "美式"}发音`);
    if (e.detail > 0) e.currentTarget.blur();
  };
  const toggleSpell = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = !spell;
    const converted = applySpellPreference(atlas, next);
    toast(
      next
        ? "已开启拼写题，后续复习将穿插拼写练习"
        : converted
          ? "已开启免拼写模式，本轮剩余拼写题已转为选择题"
          : "已开启免拼写模式（纯认读）",
    );
    if (e.detail > 0) e.currentTarget.blur();
  };
  const toggleMute = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = !muteMode;
    if (next) stopAudio();
    const converted = applyMutePreference(atlas, next);
    toast(
      next
        ? converted
          ? "已开启静音/图书馆模式，剩余听辨题已转为选择题"
          : "已开启静音/图书馆模式（暂停自动发音与听辨题）"
        : "已退出静音模式",
    );
    if (e.detail > 0) e.currentTarget.blur();
  };
  return (
    <div className="learn">
      <header className="learn-top">
        <button className="icon-btn" onClick={exit} aria-label="暂停并返回">
          <X size={22} />
        </button>
        <div className="learn-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={session.index}>
          <span style={{ width: `${(session.index / total) * 100}%` }} />
        </div>
        <span className="learn-count">
          {session.index + 1}
          <small>/{total}</small>
        </span>
        <button
          className={`spell-toggle ${!spell ? "is-nospell" : ""}`}
          type="button"
          onClick={toggleSpell}
          aria-pressed={!spell}
          aria-label={spell ? "当前含拼写题，点击切换为免拼写纯认读" : "当前免拼写纯认读，点击开启拼写题"}
          title={spell ? "含拼写题 · 点击切换免拼写" : "免拼写模式 · 点击开启拼写题"}
        >
          <Keyboard size={14} strokeWidth={1.9} />
          <span>{spell ? "拼写" : "免拼"}</span>
        </button>
        <button
          className={`spell-toggle mute-toggle ${muteMode ? "is-nospell" : ""}`}
          type="button"
          onClick={toggleMute}
          aria-pressed={muteMode}
          aria-label={muteMode ? "当前静音图书馆模式，点击恢复声音" : "点击开启静音图书馆模式（跳过听辨题）"}
          title={muteMode ? "静音/图书馆模式已开启" : "开启静音/图书馆模式（无声跳过听辨题）"}
        >
          {muteMode ? <VolumeX size={14} strokeWidth={1.9} /> : <Volume2 size={14} strokeWidth={1.9} />}
          <span className="hide-xs">{muteMode ? "静音" : "有声"}</span>
        </button>
        <button
          className="accent-toggle"
          type="button"
          onClick={toggleAccent}
          aria-label={`当前${accent === "uk" ? "英式" : "美式"}发音，点击切换`}
          title={`当前${accent === "uk" ? "英式" : "美式"}发音，点击切换`}
        >
          <span className={accent === "uk" ? "is-on" : ""}>英</span>
          <span className={accent === "us" ? "is-on" : ""}>美</span>
        </button>
        <AmbiencePicker />
      </header>
      <main className="learn-stage" key={`${session.id}-${session.index}`}>
        {session.label && <p className="drill-banner">{session.label}</p>}
        {!step || !stepRef ? (
          <span className="spinner" />
        ) : step.kind === "intro" ? (
          <Intro step={step} />
        ) : (
          <Quiz step={step as Step & { kind: QuizKind }} session={session} onLeaving={onLeaving} />
        )}
      </main>
    </div>
  );
}

/** Active recall timer that pauses while tab is hidden or pronunciation audio is playing. */
function useStepTimer() {
  const accRef = useRef(0);
  const runningSinceRef = useRef<number | null>(
    typeof document !== "undefined" && document.visibilityState === "hidden" ? null : performance.now(),
  );
  useEffect(() => {
    const sync = () => {
      const paused =
        (typeof document !== "undefined" && document.visibilityState === "hidden") ||
        getPlaybackState().playing;
      const now = performance.now();
      if (paused) {
        if (runningSinceRef.current !== null) {
          accRef.current += Math.max(0, now - runningSinceRef.current);
          runningSinceRef.current = null;
        }
      } else if (runningSinceRef.current === null) {
        runningSinceRef.current = now;
      }
    };
    const unsubAudio = subscribePlayback(sync);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      unsubAudio();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return () => {
    const extra = runningSinceRef.current !== null ? Math.max(0, performance.now() - runningSinceRef.current) : 0;
    return (accRef.current + extra) / 1000;
  };
}

function Intro({ step }: { step: Step }) {
  const atlas = useAtlas();
  const { entry } = useEntry(step.id);
  const settings = useStore((s) => s.settings);
  const elapsed = useStepTimer();
  const altAccent = settings.accent === "uk" ? "us" : "uk";
  useEffect(() => {
    if (entry && settings.autoplay && !settings.muteMode) {
      void play(atlas.audio(entry, settings.accent), entry.w, settings.accent, settings.speechRate, {
        fallbackUrls: [atlas.audio(entry, altAccent)],
        isAutoplay: true,
      });
    }
  }, [entry, atlas, settings.autoplay, settings.muteMode, settings.accent, settings.speechRate, altAccent]);
  const choose = useCallback((rating: IntroRating) => {
    unlockAudio();
    stopAudio();
    const s = store.get().settings;
    if (s.sfx && !s.muteMode) void cue("flip");
    rateIntro(step.id, rating);
    advance(elapsed());
  }, [elapsed, step.id]);
  const known = useCallback(() => choose("known"), [choose]);
  const forgot = useCallback(() => choose("forgot"), [choose]);
  const masterSkip = useCallback(() => {
    unlockAudio();
    stopAudio();
    const s = store.get().settings;
    if (s.sfx && !s.muteMode) void cue("correct");
    spawnPigmentBurst(document.querySelector<HTMLElement>(".btn-skip-mastered"), 14);
    skipIntroAsMastered(step.id);
    toast("已标记掌握，本词将跳过后续测验");
    advance(elapsed());
  }, [elapsed, step.id]);
  const replayNormal = useCallback(() => {
    if (entry) {
      void play(atlas.audio(entry, settings.accent), entry.w, settings.accent, settings.speechRate, {
        fallbackUrls: [atlas.audio(entry, altAccent)],
      });
    }
  }, [atlas, entry, settings.accent, settings.speechRate, altAccent]);
  const replaySlow = useCallback(() => {
    if (entry) {
      void playSlow(atlas.audio(entry, settings.accent), entry.w, settings.accent, {
        fallbackUrls: [atlas.audio(entry, altAccent)],
      });
    }
  }, [atlas, entry, settings.accent, altAccent]);
  const replaySequence = useCallback(() => {
    if (!entry || !entry.ex.length) return;
    void playSequence(
      [
        { url: atlas.audio(entry, settings.accent), fallbackUrls: [atlas.audio(entry, altAccent)], text: entry.w, accent: settings.accent, kind: "word" },
        { url: atlas.audio(entry, "ex"), text: entry.ex[0].en, accent: settings.accent, kind: "example" },
      ],
      { id: `entry-seq:${entry.id}`, accent: settings.accent, rate: settings.speechRate, gapMs: 360 },
    );
  }, [atlas, entry, settings.accent, settings.speechRate, altAccent]);
  useKeys({
    Enter: known,
    " ": known,
    "1": known,
    "2": forgot,
    "3": masterSkip,
    r: replayNormal,
    R: replayNormal,
    s: replaySlow,
    S: replaySlow,
    e: replaySequence,
    E: replaySequence,
  });
  if (!entry) return <span className="spinner" />;
  return (
    <div
      className="intro"
      onClick={(e) => {
        if (e.detail > 0 && (e.target as HTMLElement).closest(".speak, .speak-slow, .seq-btn")) {
          (document.activeElement as HTMLElement | null)?.blur();
        }
      }}
    >
      <p className="stage-label">
        <span className="dot dot-new" /> 初次见面
      </p>
      <EntryView entry={entry} mode="intro" />
      <footer className="learn-actions">
        <div className="intro-rating-actions">
          <button type="button" className="btn btn-sage btn-xl" onClick={known}>
            <Check size={19} /> 认识
          </button>
          <button type="button" className="btn btn-terra btn-xl" onClick={forgot}>
            <X size={19} /> 记错了
          </button>
          <button type="button" className="btn btn-ghost btn-skip-mastered" onClick={masterSkip} title="很熟的词，直接标为已掌握并跳过本轮测验（3）">
            <FastForward size={16} /> 已掌握 · 跳过
          </button>
        </div>
        <span className="hint-keys">
          <kbd>1</kbd> 认识 <kbd>2</kbd> 记错了 <kbd>3</kbd> 跳过 <kbd>R</kbd> 发音 <kbd>S</kbd> 慢速{entry.ex.length > 0 && <> <kbd>E</kbd> 连读</>}
        </span>
      </footer>
    </div>
  );
}

const KIND_LABEL: Record<QuizKind, string> = {
  meaning: "它是什么意思？",
  picture: "看图，补全这句话",
  listen: "听，是哪个词？",
  spell: "拼出这个词",
  recall: "看图，写出这个词",
};

function Quiz({ step, session, onLeaving }: { step: Step & { kind: QuizKind }; session: ActiveSession; onLeaving: () => void }) {
  const atlas = useAtlas();
  const ref = atlas.byId.get(step.id);
  const { entry } = useEntry(ref ? step.id : null);
  const settings = useStore((s) => s.settings);
  const pending = session.pending;
  const elapsed = useStepTimer();
  const playback = usePlaybackState();
  const altAccent = settings.accent === "uk" ? "us" : "uk";
  const [hints, setHints] = useState(0);
  const options = useMemo(
    () => (step.options ?? []).map((id) => atlas.byId.get(id)).filter((w): w is WordRef => Boolean(w)),
    [atlas, step.options],
  );
  const isChoiceStep = step.kind !== "spell" && step.kind !== "recall";
  const stepMalformed = !ref || (isChoiceStep && options.length < 2);

  useEffect(() => {
    if (!stepMalformed) return;
    let emptied = false;
    const previewPruned = pruneSessionMissingWords(store.get().progress.session, (id) => atlas.byId.has(id));
    if (!previewPruned) onLeaving();
    store.progress((p) => {
      const pruned = pruneSessionMissingWords(p.session, (id) => atlas.byId.has(id));
      emptied = !pruned;
      return { ...p, session: pruned };
    });
    if (emptied) go({ page: "today" }, null, true);
  }, [stepMalformed, atlas, onLeaving]);

  const submit = useCallback(
    (value: string, correct: boolean) => {
      if (pending) return;
      unlockAudio();
      const ms = elapsed() * 1000;
      if (correct) {
        const el = document.querySelector<HTMLElement>(step.kind === "spell" || step.kind === "recall" ? ".slots" : `[data-option="${value}"]`);
        const r = el?.getBoundingClientRect();
        if (r) burst(r.left + r.width / 2, r.top + r.height / 2);
      }
      if (settings.sfx && !settings.muteMode) void cue(correct ? "correct" : "wrong");
      answer(atlas, step, correct, gradeFor(step.kind, correct, ms, hints > 0), value);
      if (entry && settings.autoplay && !settings.muteMode) {
        void play(atlas.audio(entry, settings.accent), entry.w, settings.accent, settings.speechRate, {
          fallbackUrls: [atlas.audio(entry, altAccent)],
          isAutoplay: true,
        });
      }
    },
    [pending, elapsed, settings, atlas, step, hints, entry, altAccent],
  );

  const next = useCallback(() => {
    unlockAudio();
    stopAudio();
    advance(elapsed());
  }, [elapsed]);

  const listenOrbPlaying = playback.playing && playback.id === "listen-orb";

  const replayNormal = useCallback(() => {
    if (!entry) return;
    unlockAudio();
    const isListen = step.kind === "listen" && !pending;
    if (isListen && playback.playing && playback.id === "listen-orb") {
      stopAudio();
      return;
    }
    void play(atlas.audio(entry, settings.accent), entry.w, settings.accent, settings.speechRate, {
      fallbackUrls: [atlas.audio(entry, altAccent)],
      id: isListen ? "listen-orb" : undefined,
    });
  }, [atlas, entry, settings.accent, settings.speechRate, altAccent, step.kind, pending, playback.playing, playback.id]);

  const replaySlow = useCallback(() => {
    if (!entry) return;
    unlockAudio();
    void playSlow(atlas.audio(entry, settings.accent), entry.w, settings.accent, {
      fallbackUrls: [atlas.audio(entry, altAccent)],
      id: step.kind === "listen" && !pending ? "listen-orb" : undefined,
    });
  }, [atlas, entry, settings.accent, altAccent, step.kind, pending]);

  useEffect(() => {
    if (!entry || pending || settings.muteMode) return;
    // Auto-play pronunciation on listen prompts (always when unmuted) and on meaning/spell prompts
    // (when autoplay is enabled). Picture and recall prompts stay silent to preserve blind-quiz integrity (G2).
    const shouldAutoplay =
      step.kind === "listen" ||
      (settings.autoplay && (step.kind === "meaning" || step.kind === "spell"));
    if (!shouldAutoplay) return;
    void play(atlas.audio(entry, settings.accent), entry.w, settings.accent, settings.speechRate, {
      fallbackUrls: [atlas.audio(entry, altAccent)],
      id: step.kind === "listen" ? "listen-orb" : undefined,
      isAutoplay: true,
    });
  }, [step.kind, entry, atlas, settings.autoplay, settings.accent, settings.speechRate, settings.muteMode, altAccent, pending]);

  const keys: Record<string, () => void> = {};
  if (pending) {
    keys.Enter = next;
    keys[" "] = next;
    keys.r = replayNormal;
    keys.R = replayNormal;
    keys.s = replaySlow;
    keys.S = replaySlow;
  } else if (ref && step.kind !== "spell" && step.kind !== "recall") {
    options.forEach((o, i) => (keys[String(i + 1)] = () => submit(o.id, o.id === ref.id)));
    if (step.kind === "listen" || step.kind === "meaning") {
      keys.r = replayNormal;
      keys.R = replayNormal;
      keys.s = replaySlow;
      keys.S = replaySlow;
    }
  }
  useKeys(keys);

  if (!ref || !entry || stepMalformed) return <span className="spinner" />;
  const sentence = entry.ex[0] ? gap(entry.ex[0].en, entry.w) : null;
  // 易混词对的配对词（如有）：答错选了它时在反馈里点明，帮助形成辨析。
  const partnerWord = confusablePartner(entry.w);
  const partner = partnerWord ? (atlas.byWord?.get(partnerWord) ?? atlas.words.find((w) => normalize(w.word) === partnerWord)) : undefined;

  return (
    <div
      className={`quiz quiz-${step.kind} ${pending ? (pending.correct ? "is-right" : "is-wrong") : ""}`}
      onClick={(e) => {
        if (e.detail > 0 && (e.target as HTMLElement).closest(".speak, .speak-slow, .listen-orb")) {
          (document.activeElement as HTMLElement | null)?.blur();
        }
      }}
    >
      <p className="stage-label">
        <span className={`dot ${step.retry ? "dot-retry" : "dot-review"}`} />
        {step.retry ? "再见一面 · " : ""}
        {KIND_LABEL[step.kind]}
      </p>

      <section className="prompt">
        {step.kind === "meaning" && (
          <div className="prompt-word">
            <h2 className="headword" lang="en">
              {entry.w}
            </h2>
            <Speak
              url={atlas.audio(entry, settings.accent)}
              fallbackUrls={[atlas.audio(entry, altAccent)]}
              text={entry.w}
              accent={settings.accent}
              showSlow
              kbd="R"
              label={<span className="ipa">{settings.accent === "us" ? entry.us || entry.uk : entry.uk || entry.us}</span>}
            />
          </div>
        )}
        {step.kind === "picture" && (
          <div className="prompt-picture">
            <Illustration
              src={atlas.img(entry)}
              fallbackSrc={buildImageFallbackUrl(atlas.img(entry))}
              word={entry.w}
              topic={ref.topic}
              eager
              concealWord
            />
            <p className="cloze" lang="en">
              {sentence ? (
                <>
                  {sentence.before}
                  <span className="blank">{pending ? sentence.hidden : "　　　"}</span>
                  {sentence.after}
                </>
              ) : (
                entry.senses[0].zh
              )}
            </p>
            {sentence && pending && <p className="cloze-zh">{entry.ex[0].zh}</p>}
          </div>
        )}
        {step.kind === "listen" && (
          <div className="prompt-listen">
            <button
              className={`listen-orb ${listenOrbPlaying ? "is-playing" : ""}`}
              onClick={replayNormal}
              aria-pressed={listenOrbPlaying}
              aria-label={listenOrbPlaying ? "停止播放" : "再听一遍（R）"}
              title={listenOrbPlaying ? "点击停止" : "再听一遍（R）"}
            >
              <Volume2 size={40} strokeWidth={1.6} />
              <span />
            </button>
            <button className="link" onClick={replaySlow}>
              慢速再听（S）
            </button>
          </div>
        )}
        {step.kind === "spell" && <SpellPrompt entry={entry} refw={ref} hints={hints} />}
        {step.kind === "recall" && <RecallPrompt entry={entry} refw={ref} />}
      </section>

      {step.kind === "spell" || step.kind === "recall" ? (
        <SpellInput entry={entry} pending={pending} hints={hints} onHint={() => setHints((h) => Math.min(entry.w.length - 1, h + 1))} onSubmit={(v) => submit(v, normalize(v) === normalize(entry.w))} />
      ) : (
        <ul className={`options ${step.kind === "meaning" ? "options-zh" : "options-en"}`}>
          {options.map((o, i) => {
            const isAnswer = o.id === ref.id;
            const chosen = pending?.value === o.id;
            const cls = pending ? (isAnswer ? "is-answer" : chosen ? "is-chosen" : "is-dim") : "";
            return (
              <li key={o.id}>
                <button className={`option ${cls}`} data-option={o.id} onClick={() => submit(o.id, isAnswer)} disabled={!!pending}>
                  <kbd>{i + 1}</kbd>
                  <span lang={step.kind === "meaning" ? "zh" : "en"}>{step.kind === "meaning" ? o.zh : o.word}</span>
                  {pending && isAnswer && <Check size={20} className="option-mark" />}
                  {pending && chosen && !isAnswer && <X size={20} className="option-mark" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {pending && (
        <Feedback
          entry={entry}
          refw={ref}
          correct={pending.correct}
          onNext={next}
          showImageFeedback={step.kind === "picture" || step.kind === "recall"}
          confusedWith={
            !pending.correct && partner && pending.value === partner.id ? partner : undefined
          }
        />
      )}
    </div>
  );
}

/** 看图回忆：只给图，不给词头、释义和例句，要求默写英文词。 */
function RecallPrompt({ entry, refw }: { entry: Entry; refw: WordRef }) {
  const atlas = useAtlas();
  return (
    <div className="prompt-spell prompt-recall">
      <Illustration src={atlas.img(entry)} word={entry.w} topic={refw.topic} eager concealWord className="spell-art" />
    </div>
  );
}

function SpellPrompt({ entry, refw, hints }: { entry: Entry; refw: WordRef; hints: number }) {
  const atlas = useAtlas();
  const accent = useStore((s) => s.settings.accent);
  const altAccent = accent === "uk" ? "us" : "uk";
  const sentence = entry.ex[0] ? gap(entry.ex[0].en, entry.w) : null;
  void hints;
  return (
    <div className="prompt-spell">
      <Illustration src={atlas.img(entry)} word={entry.w} topic={refw.topic} eager concealWord className="spell-art" />
      <div>
        <p className="spell-zh">
          <span className="pos">{entry.senses[0].pos}</span> {entry.senses[0].zh}
        </p>
        {sentence && (
          <p className="cloze cloze-sm" lang="en">
            {sentence.before}
            <span className="blank">　　　</span>
            {sentence.after}
          </p>
        )}
        <Speak
          url={atlas.audio(entry, accent)}
          fallbackUrls={[atlas.audio(entry, altAccent)]}
          text={entry.w}
          accent={accent}
          size="sm"
          showSlow
          label="听发音"
        />
      </div>
    </div>
  );
}

function SpellInput({ entry, pending, hints, onHint, onSubmit }: { entry: Entry; pending?: { correct: boolean; value: string }; hints: number; onHint: () => void; onSubmit: (v: string) => void }) {
  const [value, setValue] = useState("");
  const composingRef = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const target = entry.w;
  const prefix = target.slice(0, hints);
  useEffect(() => {
    if (hints && !normalize(value).startsWith(normalize(prefix))) setValue(prefix);
    input.current?.focus();
  }, [hints]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = pending ? pending.value : value;
  return (
    <form
      className="spell"
      onSubmit={(e) => {
        e.preventDefault();
        if (composingRef.current) return;
        if (!pending && value.trim()) onSubmit(value);
      }}
    >
      <div className="slots" aria-hidden="true" onClick={() => input.current?.focus()}>
        {Array.from(target).map((ch, i) => {
          const typed = shown[i];
          const ok = typed !== undefined && typed.toLowerCase() === ch.toLowerCase();
          return (
            <span key={i} className={`slot ${ch === " " ? "slot-space" : ""} ${typed !== undefined ? (pending ? (ok ? "is-ok" : "is-bad") : "is-filled") : ""} ${!pending && i === shown.length ? "is-caret" : ""}`}>
              {pending && !pending.correct ? ch : typed ?? ""}
            </span>
          );
        })}
      </div>
      <input
        ref={input}
        className="spell-input"
        value={shown}
        onChange={(e) => !pending && setValue(e.target.value.slice(0, target.length + 6))}
        onCompositionStart={() => { composingRef.current = true; }}
        onCompositionEnd={() => { composingRef.current = false; }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.nativeEvent.isComposing || composingRef.current || e.keyCode === 229)) {
            e.preventDefault();
          }
        }}
        autoFocus
        inputMode="text"
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        aria-label={`拼写，${target.length} 个字符`}
        readOnly={!!pending}
      />
      {!pending && (
        <div className="spell-actions">
          <button type="button" className="btn btn-ghost" onClick={onHint} disabled={hints >= target.length - 1}>
            <Lightbulb size={17} /> 提示字母
          </button>
          <button type="submit" className="btn btn-primary" disabled={!value.trim()}>
            确认 <kbd>Enter</kbd>
          </button>
        </div>
      )}
    </form>
  );
}

function Feedback({ entry, refw, correct, onNext, showImageFeedback = false, confusedWith }: { entry: Entry; refw: WordRef; correct: boolean; onNext: () => void; showImageFeedback?: boolean; confusedWith?: WordRef }) {
  const atlas = useAtlas();
  const accent = useStore((s) => s.settings.accent);
  const altAccent = accent === "uk" ? "us" : "uk";
  const btn = useRef<HTMLButtonElement>(null);
  const imageRating = useStore((s) => s.progress.imageFeedback[entry.id]);
  const graded = useStore((s) => s.progress.session?.graded[entry.id]);
  const rateImage = (rating: ImageFeedback) => {
    store.progress((p) => withImageFeedback(p, entry.id, rating));
    btn.current?.focus({ preventScroll: true });
  };
  const markEasy = () => {
    markFeedbackEasy(entry.id);
    toast("已调为「太简单」，下次复习间隔将拉长");
    btn.current?.focus({ preventScroll: true });
  };
  useEffect(() => btn.current?.focus({ preventScroll: true }), []);
  const ipa = accent === "us" ? entry.us || entry.uk : entry.uk || entry.us;
  const entryThumb = atlas.img(entry, "thumb");
  const partnerThumb = confusedWith ? atlas.img(confusedWith, "thumb") : null;
  return (
    <div className={`feedback ${correct ? "is-right" : "is-wrong"}`} role="status">
      <div className="feedback-inner">
        <Illustration
          src={entryThumb}
          fallbackSrc={buildImageFallbackUrl(entryThumb)}
          word={entry.w}
          topic={refw.topic}
          eager
          className="feedback-art"
        />
        <div className="feedback-text">
          <div className="feedback-head-row">
            <p className="feedback-verdict">{correct ? "答对了" : "没关系，记住它"}</p>
            {correct && graded !== Rating.Easy && (
              <button type="button" className="feedback-easy-btn" onClick={markEasy}>
                <Sparkles size={13} /> 太简单 · 拉长间隔
              </button>
            )}
            {correct && graded === Rating.Easy && <span className="feedback-easy-badge">已调为太简单</span>}
          </div>
          <p className="feedback-word">
            <b lang="en">{entry.w}</b>
            {ipa && <span className="ipa">{ipa}</span>}
            <Speak
              url={atlas.audio(entry, accent)}
              fallbackUrls={[atlas.audio(entry, altAccent)]}
              text={entry.w}
              accent={accent}
              size="sm"
              showSlow
              kbd="R"
            />
          </p>
          <p className="feedback-zh">
            {entry.senses
              .slice(0, 2)
              .map((s) => `${s.pos} ${s.zh}`)
              .join("　")}
          </p>
          {confusedWith && (
            <div className="confuse-compare" aria-label="易混词视觉对比">
              <p className="confuse-compare-title">易混词同屏辨析</p>
              <div className="confuse-compare-grid">
                <div className="confuse-card is-target">
                  <Illustration
                    src={entryThumb}
                    fallbackSrc={buildImageFallbackUrl(entryThumb)}
                    word={entry.w}
                    topic={refw.topic}
                    eager
                    className="confuse-card-art"
                  />
                  <div className="confuse-card-copy">
                    <span className="confuse-tag">本题目标</span>
                    <b lang="en">{entry.w}</b>
                    <small>{entry.senses[0] ? `${entry.senses[0].pos} ${entry.senses[0].zh}` : refw.zh}</small>
                  </div>
                </div>
                <button
                  type="button"
                  className="confuse-card is-partner"
                  onClick={() => openWord(confusedWith.id)}
                  title={`查看 ${confusedWith.word} 详情`}
                >
                  <Illustration
                    src={partnerThumb}
                    fallbackSrc={buildImageFallbackUrl(partnerThumb)}
                    word={confusedWith.word}
                    topic={confusedWith.topic}
                    eager
                    className="confuse-card-art"
                  />
                  <div className="confuse-card-copy">
                    <span className="confuse-tag">误选易混词</span>
                    <b lang="en">{confusedWith.word}</b>
                    <small>{confusedWith.zh}</small>
                  </div>
                </button>
              </div>
            </div>
          )}
          {entry.ex[0] && (
            <p className="feedback-ex" lang="en">
              <Highlight text={entry.ex[0].en} word={entry.w} />
              <Speak url={atlas.audio(entry, "ex")} text={entry.ex[0].en} accent={accent} size="sm" className="ex-speak" />
            </p>
          )}
        </div>
        {showImageFeedback && (
          <div className="image-feedback" aria-label="图片质量反馈">
            <span>这张图好记吗？</span>
            <div className="image-feedback-options">
              {([
                ["clear", "清楚易记"],
                ["unclear", "不够直观"],
                ["misleading", "容易误解"],
              ] as const).map(([value, label]) => (
                <button key={value} type="button" className={imageRating === value ? "is-selected" : ""} aria-pressed={imageRating === value} onClick={() => rateImage(value)}>
                  {label}
                </button>
              ))}
            </div>
            <small>仅用于改进图片，不影响答题评分</small>
          </div>
        )}
        <button ref={btn} className={`btn btn-xl ${correct ? "btn-sage" : "btn-terra"}`} onClick={onNext}>
          继续 <ArrowRight size={20} />
        </button>
      </div>
    </div>
  );
}

function Summary({ session, onDone }: { session: ActiveSession; onDone: () => void }) {
  const atlas = useAtlas();
  const accent = useStore((s) => s.settings.accent);
  const altAccent = accent === "uk" ? "us" : "uk";
  useEffect(() => {
    if (store.get().settings.sfx) void cue("complete");
  }, []);
  const stats = sessionStats(session);
  const words = [...new Set(session.steps.map((s) => s.id))]
    .map((id) => atlas.byId.get(id))
    .filter((w): w is WordRef => Boolean(w));
  const wrong = words.filter((w) => session.graded[w.id] === Rating.Again);
  const selfRatings = Object.values(session.selfRated ?? {});
  const knownCount = selfRatings.filter((rating) => rating === "known").length;
  const forgotCount = selfRatings.filter((rating) => rating === "forgot").length;
  const minutes = Math.max(1, Math.round(((session.finished ?? Date.now()) - session.started) / 60000));
  const done = () => {
    onDone();
  };
  const again = () => {
    const { progress, settings } = store.get();
    store.progress((p) => ({ ...p, session: buildSession(atlas, progress, settings, { ids: wrong.map((w) => w.id) }) }));
  };
  return (
    <div className="learn summary">
      <div className="summary-card">
        <div className="summary-sky">
          <Galaxy mode="mini" highlight={words.map((w) => w.id)} ignite />
          <p>今天点亮了 {words.length} 颗星</p>
        </div>
        <p className="eyebrow">这一程结束了</p>
        <h1 className="display">{stats.accuracy >= 90 ? "漂亮的一程。" : stats.accuracy >= 60 ? "稳稳向前。" : "错过的，会再相遇。"}</h1>
        <div className="summary-stats">
          <Ring value={stats.accuracy / 100} size={128} tone={stats.accuracy >= 60 ? "sage" : "terra"}>
            <b>{stats.accuracy}%</b>
            <small>首次正确</small>
          </Ring>
          <dl>
            <div>
              <dt>新词</dt>
              <dd>{session.newIds.length}</dd>
            </div>
            <div>
              <dt>复习</dt>
              <dd>{session.reviewIds.length}</dd>
            </div>
            <div>
              <dt>用时</dt>
              <dd>
                {minutes}
                <small>分钟</small>
              </dd>
            </div>
          </dl>
        </div>
        {selfRatings.length > 0 && (
          <div className="summary-self-ratings" aria-label="初见自评统计">
            <span><b>{knownCount}</b> 认识</span>
            <span><b>{forgotCount}</b> 记错了</span>
            <small>初见自评，不计入测验正确率</small>
          </div>
        )}
        <ul className="summary-words">
          {words.map((w) => (
            <li key={w.id} className={session.graded[w.id] === Rating.Again ? "is-wrong" : ""}>
              <button type="button" className="summary-word-btn" onClick={() => openWord(w.id)} aria-label={`查看 ${w.word} 词条`}>
                <Illustration src={atlas.img(w, "thumb")} word={w.word} topic={w.topic} />
                <span lang="en">{w.word}</span>
                <small>{w.zh}</small>
              </button>
              <Speak
                url={atlas.audio(w, accent)}
                fallbackUrls={[atlas.audio(w, altAccent)]}
                text={w.word}
                accent={accent}
                size="sm"
                className="summary-word-speak"
              />
            </li>
          ))}
        </ul>
        <p className="summary-note">FSRS 已为每个词排好下次相遇的时间。答错的词，会更早回来。</p>
        <MicroReadingCard session={session} words={words} />
        <div className="summary-actions">
          {wrong.length > 0 && (
            <button className="btn btn-ghost" onClick={again}>
              <RotateCcw size={18} /> 再练 {wrong.length} 个错词
            </button>
          )}
          <button className="btn btn-ghost" onClick={() => shareSession(atlas, session)}>
            <Share2 size={18} /> 分享成绩卡
          </button>
          <button className="btn btn-primary btn-xl" onClick={done} ref={(b) => b?.focus({ preventScroll: true })}>
            完成 <ArrowRight size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Page-level shortcuts that ignore IME composition, open modals, and typing in inputs. */
export function useKeys(map: Record<string, () => void>) {
  const ref = useRef(map);
  ref.current = map;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.isComposing || e.keyCode === 229) return;
      if (
        document.documentElement.classList.contains("is-locked") ||
        document.querySelector(".sheet-root, .palette-root, .onboard")
      ) {
        return;
      }
      const t = e.target as HTMLElement;
      const typing = t.tagName === "INPUT" || t.tagName === "TEXTAREA";
      if (typing && !(e.key === "Enter" && (t as HTMLInputElement).readOnly)) return;
      if (t.tagName === "BUTTON" && (e.key === "Enter" || e.key === " ")) return;
      const fn = ref.current[e.key];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
}
