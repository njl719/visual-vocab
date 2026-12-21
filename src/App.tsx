import { BookOpen, ChevronLeft, ChevronRight, Compass, Github, Keyboard, Moon, Search, Sun, User, X } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { auth } from "@appdeploy/client";
import { AtlasContext, useAtlas, useEntry } from "./atlas/context";
import {
  type BootProgress,
  FullCatalogAuthRequiredError,
  FullCatalogCapacityError,
  isNetworkTransportError,
  loadFullRedbookAtlas,
  loadPrivateAtlas,
  readOfflineEntitlement,
} from "./atlas/data";
import { ensureOfflineWorker } from "./lib/offline";
import { requestPersistentStorage } from "./lib/nativeBridge";
import type { Atlas } from "./atlas/types";
import { IS_PUBLIC_FULL_SITE, REPO_URL } from "./config";
import { closeWord, currentLocation, go, openWord, useLocation, type Route } from "./lib/router";
import { Today } from "./pages/Today";
import { cue } from "./lib/sound";
import { play, playSequence, playSlow, preloadAudio, setAudioPreferences, stopAudio, unlockAudio, warmVoices } from "./lib/audio";
import { mergeCustomWordsIntoAtlas } from "./store/customWords";
import { store, useStore } from "./store/store";
import { signIn, startCloudSync, useCloud } from "./store/cloud";
import { EntryView } from "./ui/EntryView";
import { AmbienceController, AmbiencePicker } from "./ui/Ambience";
import { ConstellationBackdrop } from "./ui/ConstellationBackdrop";
import { Logo } from "./ui/Logo";
import { ScrollProgressBar, SlidingPill } from "./ui/motion";
import { Palette } from "./ui/Palette";
import { Sheet } from "./ui/Sheet";
import { shouldShowSplash, Splash } from "./ui/Splash";
import { toast, Toasts } from "./ui/Toast";

const AtlasPage = lazy(() => import("./pages/Atlas").then((m) => ({ default: m.AtlasPage })));
const About = lazy(() => import("./pages/About").then((m) => ({ default: m.About })));
const Learn = lazy(() => import("./pages/Learn").then((m) => ({ default: m.Learn })));
const Me = lazy(() => import("./pages/Me").then((m) => ({ default: m.Me })));
const Onboarding = lazy(() => import("./pages/Onboarding").then((m) => ({ default: m.Onboarding })));
const Practice = lazy(() => import("./pages/Practice").then((m) => ({ default: m.Practice })));
const QaReview = import.meta.env.DEV
  ? lazy(() => import("./pages/QaReview").then((m) => ({ default: m.QaReview })))
  : null;

const NAV: { page: Route["page"]; label: string; icon: typeof Compass }[] = [
  { page: "today", label: "今日", icon: Compass },
  { page: "atlas", label: "图鉴", icon: BookOpen },
  { page: "practice", label: "练习", icon: Keyboard },
  { page: "me", label: "我的", icon: User },
];

function useTheme() {
  const theme = useStore((s) => s.settings.theme);
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : false,
  );
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSystemDark(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const dark = theme === "dark" || (theme === "system" && systemDark);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0D1120" : "#F6F1E7");
  }, [theme, dark]);
  return { theme, dark };
}

export default function App() {
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bootProgress, setBootProgress] = useState<BootProgress>({
    stage: "cache",
    percent: 6,
    detail: "正在准备词光词库…",
  });
  const [catalogUpdated, setCatalogUpdated] = useState(false);
  const { dark } = useTheme();
  const accent = useStore((s) => s.settings.accent);
  const speechRate = useStore((s) => s.settings.speechRate);
  const autoplay = useStore((s) => s.settings.autoplay);
  const customWords = useStore((s) => s.progress.customWords);
  const effectiveAtlas = useMemo(
    () => (atlas ? mergeCustomWordsIntoAtlas(atlas, customWords) : null),
    [atlas, customWords],
  );

  useEffect(() => {
    warmVoices();
    void requestPersistentStorage();
  }, []);

  useEffect(() => {
    setAudioPreferences({ accent, rate: speechRate, autoplay });
  }, [accent, speechRate, autoplay]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        // Register the offline worker in the background so slow ZIP/SW install never stalls app boot.
        void ensureOfflineWorker();
        let user: { userId?: string } | null = null;
        let offlineFallback = false;
        let activeUid: string | null = null;
        if (!import.meta.env.DEV && !IS_PUBLIC_FULL_SITE) {
          try {
            user = (await auth.getUser()) as { userId?: string } | null;
            activeUid = user?.userId ?? null;
          } catch (authError) {
            const ent = isNetworkTransportError(authError) ? readOfflineEntitlement() : null;
            if (ent) {
              offlineFallback = true;
              activeUid = ent.uid;
            } else {
              throw authError;
            }
          }
        }
        let selected: Atlas;
        try {
          selected = await loadFullRedbookAtlas(IS_PUBLIC_FULL_SITE || !!user, {
            userId: activeUid,
            offlineFallback,
            onProgress: (p) => {
              if (!alive) return;
              setBootProgress((prev) =>
                p.percent >= prev.percent ? p : { ...p, percent: prev.percent },
              );
            },
            onCatalogUpdated: () => {
              if (alive) setCatalogUpdated(true);
            },
          });
        } catch (loadError) {
          if (
            !(loadError instanceof FullCatalogAuthRequiredError) &&
            !(loadError instanceof FullCatalogCapacityError)
          ) throw loadError;
          selected = await loadPrivateAtlas();
        }
        if (!alive) return;
        if (store.get().settings.dataset !== "private") {
          store.settings({ dataset: "private" });
        }
        // Full and 100-word sample deliberately share the stable dataset ID:
        // existing card IDs and cloud progress therefore carry forward unchanged.
        store.useDataset(selected.id, activeUid);
        if (!IS_PUBLIC_FULL_SITE) void startCloudSync(selected.id);
        setAtlas(selected);
      } catch (bootError) {
        const message = bootError instanceof Error ? bootError.message : "未知错误";
        if (alive) setError("词库加载失败：" + message);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (error)
    return (
      <div className="boot">
        <Logo />
        <p>{error}</p>
        <button className="btn btn-primary" onClick={() => location.reload()}>
          重新加载
        </button>
      </div>
    );
  if (!effectiveAtlas)
    return (
      <div className="boot" aria-busy="true">
        <Logo />
        <div
          className="boot-progress"
          role="progressbar"
          aria-label="词库加载进度"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={bootProgress.percent}
        >
          <div className="boot-bar">
            <span className="boot-bar-fill" style={{ width: `${bootProgress.percent}%` }} />
          </div>
          <p className="boot-detail">
            {bootProgress.detail} {bootProgress.percent}%
          </p>
        </div>
      </div>
    );
  return (
    <AtlasContext.Provider value={effectiveAtlas}>
      <Shell
        dark={dark}
        catalogUpdated={catalogUpdated}
        onDismissUpdate={() => setCatalogUpdated(false)}
      />
    </AtlasContext.Provider>
  );
}

function Shell({
  dark,
  catalogUpdated,
  onDismissUpdate,
}: {
  dark: boolean;
  catalogUpdated: boolean;
  onDismissUpdate: () => void;
}) {
  const { route, word } = useLocation();
  const onboarded = useStore((s) => s.settings.onboarded);
  const accent = useStore((s) => s.settings.accent);
  const cloud = useCloud();
  const [palette, setPalette] = useState(false);
  const [splash, setSplash] = useState(shouldShowSplash);
  const topnavRef = useRef<HTMLElement>(null);
  const tabbarRef = useRef<HTMLElement>(null);
  const accentRef = useRef<HTMLButtonElement>(null);
  const focus = route.page === "learn" || (route.page === "qa" && import.meta.env.DEV);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.tagName === "INPUT" || t.tagName === "TEXTAREA";
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      } else if (e.key === "/" && !typing && !focus) {
        e.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [focus]);

  useEffect(() => {
    if (!word) window.scrollTo({ top: 0 });
  }, [route.page]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleAccent = () => {
    const next = accent === "uk" ? "us" : "uk";
    store.settings({ accent: next });
    toast(`已切换为${next === "uk" ? "英式" : "美式"}发音`);
  };

  return (
    <div className={`app ${focus ? "is-focus" : ""}`}>
      <ConstellationBackdrop dark={dark} />
      {!focus && (
        <header className="topbar">
          <a className="topbar-logo" href="#/" aria-label="词光 Visual Vocab 首页">
            <Logo />
          </a>
          <nav ref={topnavRef} className="topnav has-sliding" aria-label="主导航">
            <SlidingPill containerRef={topnavRef} activeKey={route.page} itemSelector="a.is-on" className="nav-pill" />
            {NAV.map(({ page, label }) => (
              <a key={page} href={page === "today" ? "#/" : `#/${page}`} className={route.page === page ? "is-on" : ""} aria-current={route.page === page ? "page" : undefined}>
                {label}
              </a>
            ))}
          </nav>
          <div className="topbar-tools">
            <button className="search-pill" onClick={() => setPalette(true)} aria-label="搜索单词">
              <Search size={17} />
              <span>搜索单词</span>
              <kbd>⌘K</kbd>
            </button>
            <button
              ref={accentRef}
              className="accent-toggle has-sliding"
              type="button"
              onClick={toggleAccent}
              aria-label={`当前${accent === "uk" ? "英式" : "美式"}发音，点击切换`}
              title={`当前${accent === "uk" ? "英式" : "美式"}发音，点击切换`}
            >
              <SlidingPill containerRef={accentRef} activeKey={accent} itemSelector="span.is-on" className="accent-pill" />
              <span className={accent === "uk" ? "is-on" : ""}>英</span>
              <span className={accent === "us" ? "is-on" : ""}>美</span>
            </button>
            <AmbiencePicker />
            <button className="icon-btn theme-btn" onClick={() => store.settings({ theme: dark ? "light" : "dark" })} aria-label={dark ? "切换到浅色" : "切换到深色"}>
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <a className="icon-btn hide-sm" href="#/about" aria-label="关于与开源" title="关于与开源">
              <Github size={19} />
            </a>
            {!IS_PUBLIC_FULL_SITE &&
              (cloud.user ? (
                <a className="account-entry is-signed-in" href="#/me" title={cloud.user.email || "账号与同步设置"}>
                  <User size={16} />
                  <span>{cloud.user.name || "已登录"}</span>
                </a>
              ) : (
                <button
                  className="account-entry"
                  type="button"
                  onClick={() => void signIn()}
                  disabled={!cloud.ready}
                  aria-label={import.meta.env.DEV ? "登录并同步学习进度" : "登录并解锁完整 6,529 词词库"}
                >
                  <User size={16} />
                  <span>{cloud.ready ? (import.meta.env.DEV ? "登录同步进度" : "登录解锁全词库") : "检查账号…"}</span>
                </button>
              ))}
          </div>
          <ScrollProgressBar />
        </header>
      )}

      <main className="main" id="main">
        <Suspense fallback={<div className="route-fallback" aria-busy="true"><span className="spinner" /></div>}>
          {route.page === "today" && <Today />}
          {route.page === "atlas" && <AtlasPage route={route} />}
          {route.page === "learn" && <Learn />}
          {route.page === "practice" && <Practice />}
          {route.page === "me" && <Me />}
          {route.page === "about" && <About />}
          {route.page === "qa" && QaReview && <QaReview />}
        </Suspense>
      </main>

      {!focus && (
        <footer className="footer">
          <Logo compact />
          <p>
            按词库顺序学习 · 项目源码 ·{" "}
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              GitHub
            </a>{" "}
            · <a href="#/about">关于</a>
          </p>
        </footer>
      )}

      {!focus && (
        <nav ref={tabbarRef} className="tabbar has-sliding" aria-label="主导航">
          <SlidingPill containerRef={tabbarRef} activeKey={route.page} itemSelector="a.is-on" className="tab-pill" />
          {NAV.map(({ page, label, icon: Icon }) => (
            <a key={page} href={page === "today" ? "#/" : `#/${page}`} className={route.page === page ? "is-on" : ""} aria-current={route.page === page ? "page" : undefined}>
              <Icon size={22} strokeWidth={route.page === page ? 2.1 : 1.7} />
              <span>{label}</span>
            </a>
          ))}
        </nav>
      )}

      <WordSheet id={word} />
      <Palette open={palette} onClose={() => setPalette(false)} />
      {!onboarded && !word && route.page !== "about" && route.page !== "qa" && !splash && (
        <Suspense fallback={null}>
          <Onboarding />
        </Suspense>
      )}
      {splash && <Splash onDone={() => setSplash(false)} />}
      {catalogUpdated && !focus && (
        <div className="update-banner" role="status" aria-live="polite">
          <span>词库已静默更新至最新版</span>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            立即刷新
          </button>
          <button type="button" className="icon-btn" onClick={onDismissUpdate} aria-label="稍后刷新">
            <X size={16} />
          </button>
        </div>
      )}
      <Toasts />
      <AmbienceController />
    </div>
  );
}

function WordSheet({ id }: { id: string | null }) {
  const atlas = useAtlas();
  const accent = useStore((s) => s.settings.accent);
  const speechRate = useStore((s) => s.settings.speechRate);
  const autoplay = useStore((s) => s.settings.autoplay);
  const muteMode = useStore((s) => s.settings.muteMode);
  const altAccent = accent === "uk" ? "us" : "uk";
  const opened = id !== null;
  useEffect(() => {
    if (opened && store.get().settings.sfx) void cue("page");
  }, [opened]);
  useEffect(() => () => stopAudio(), [id]);
  const { entry, error } = useEntry(id);
  const ref = id ? atlas.byId.get(id) : undefined;
  useEffect(() => {
    if (!entry || !autoplay || muteMode) return;
    void play(atlas.audio(entry, accent), entry.w, accent, speechRate, {
      fallbackUrls: [atlas.audio(entry, altAccent)],
      isAutoplay: true,
    });
    return () => stopAudio();
  }, [entry, atlas, autoplay, muteMode, accent, altAccent, speechRate]);
  useEffect(() => {
    if (!ref) return;
    const neighbors = [1, 2]
      .map((offset) => atlas.words[ref.order + offset])
      .filter((next): next is NonNullable<typeof next> => Boolean(next));
    const urls = [
      ...neighbors.map((next) => atlas.audio(next, accent)),
      ...neighbors.map((next) => atlas.audio(next, altAccent)),
    ].filter((u): u is string => Boolean(u));
    if (urls.length > 0) preloadAudio(urls, { max: 4 });
  }, [atlas, ref, accent, altAccent]);
  const handleClose = useCallback(() => {
    stopAudio();
    closeWord();
  }, []);
  const neighbor = useCallback(
    (d: number) => {
      if (!ref) return;
      const n = atlas.words[ref.order + d];
      if (n) {
        unlockAudio();
        stopAudio();
        go(currentLocation().route, n.id, true);
      }
    },
    [atlas, ref],
  );
  useEffect(() => {
    if (!id) return;
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowLeft") neighbor(-1);
      else if (e.key === "ArrowRight") neighbor(1);
      else if (entry && (e.key === "r" || e.key === "R")) {
        e.preventDefault();
        unlockAudio();
        const alt = accent === "uk" ? "us" : "uk";
        void play(atlas.audio(entry, accent), entry.w, accent, speechRate, {
          fallbackUrls: [atlas.audio(entry, alt)],
        });
      } else if (entry && (e.key === "s" || e.key === "S")) {
        e.preventDefault();
        unlockAudio();
        const alt = accent === "uk" ? "us" : "uk";
        void playSlow(atlas.audio(entry, accent), entry.w, accent, {
          fallbackUrls: [atlas.audio(entry, alt)],
        });
      } else if (entry && entry.ex.length > 0 && (e.key === "e" || e.key === "E")) {
        e.preventDefault();
        unlockAudio();
        const alt = accent === "uk" ? "us" : "uk";
        void playSequence(
          [
            { url: atlas.audio(entry, accent), fallbackUrls: [atlas.audio(entry, alt)], text: entry.w, accent, kind: "word" },
            { url: atlas.audio(entry, "ex"), text: entry.ex[0].en, accent, kind: "example" },
          ],
          { id: `entry-seq:${entry.id}`, accent, rate: speechRate, gapMs: 360 },
        );
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [id, neighbor, entry, atlas, accent, speechRate]);
  return (
    <Sheet open={!!id} onClose={handleClose} label={ref ? `${ref.word} 词条` : "词条"} wide>
      {entry ? (
        <EntryView key={entry.id} entry={entry} />
      ) : error ? (
        <p className="sheet-error">{error}</p>
      ) : (
        <span className="spinner" />
      )}
      {ref && (
        <nav className="sheet-nav" aria-label="切换词条">
          <button className="icon-btn" onClick={() => neighbor(-1)} disabled={ref.order === 0} aria-label="上一个">
            <ChevronLeft size={20} />
          </button>
          <span>
            {(ref.order + 1).toLocaleString()} / {atlas.count.toLocaleString()}
          </span>
          <button className="icon-btn" onClick={() => neighbor(1)} disabled={ref.order >= atlas.count - 1} aria-label="下一个">
            <ChevronRight size={20} />
          </button>
        </nav>
      )}
    </Sheet>
  );
}

export { openWord };
