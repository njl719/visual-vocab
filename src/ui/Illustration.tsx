import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, MouseEvent } from "react";
import { createPortal } from "react-dom";
import {
  buildImageCandidateUrls,
  onPackedArchiveReady,
  parsePackedMediaUrl,
  peekPackedMediaUrl,
  recordWinningImageMirror,
  resolvePackedMediaUrl,
} from "../lib/media";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type IllustrationStatus = "empty" | "loading" | "ok" | "error";
export type IllustrationOrientation = "square" | "landscape" | "portrait";
export type PlateMotif = "compass" | "botanical" | "arch" | "waves" | "prism" | "folio";

export interface IllustrationProps {
  src: string | null;
  word: string;
  topic?: number;
  className?: string;
  eager?: boolean;
  alt?: string;
  /** Optional secondary image URL tried automatically if primary src fails. */
  fallbackSrc?: string | null;
  /** Optional part-of-speech tag shown subtly on full-size editorial fallback plates. */
  pos?: string;
  /** Optional concise Chinese gloss shown subtly on full-size editorial fallback plates. */
  meaning?: string;
  /** Optional subtle caption badge rendered in the corner (e.g. visual status). */
  badge?: string;
  /** Hide the headword on fallback plates so picture/recall quizzes never leak the answer. */
  concealWord?: boolean;
  /** Enable click-to-preview lightbox once the illustration has loaded. */
  zoomable?: boolean;
  /** Custom click-to-preview handler; overrides the built-in lightbox when provided. */
  onInspect?: (resolvedSrc: string) => void;
  /** Optional aspect hint exposed as data-aspect for container framing rules. */
  aspect?: "square" | "landscape" | "auto";
}

/** Curated editorial bookplate pigment pairs [primary ink, soft accent]. */
const PALETTE: readonly [string, string][] = [
  ["#C4573A", "#E29578"], // terracotta
  ["#5E825E", "#96B492"], // botanical sage
  ["#BD862A", "#DFB86B"], // ochre gold
  ["#4F7299", "#89A7C7"], // slate cobalt
  ["#965D7E", "#C492AE"], // plum rose
  ["#3E7570", "#76A9A4"], // deep teal
  ["#AF603D", "#D69474"], // burnt sienna
  ["#6B7C47", "#9DB079"], // herbarium olive
  ["#576396", "#8B97C7"], // archival indigo
  ["#A35263", "#CF8896"], // rosewood
  ["#B4772E", "#D9A868"], // amber umber
  ["#467360", "#7AA694"], // pine verdigris
];

const MOTIFS: readonly PlateMotif[] = ["compass", "botanical", "arch", "waves", "prism", "folio"];
const MAX_AUTO_RETRIES = 1;
const RETRY_DELAY_MS = 280;
const EAGER_STALL_TIMEOUT_MS = 5500;
const MAX_LOADED_CACHE = 4000;

/** Session-wide LRU of decoded image URLs so virtualized remounts paint immediately with zero shimmer flash. */
const loadedImageCache = new Map<string, IllustrationOrientation | undefined>();

export function recordLoadedImage(url: string, orient?: IllustrationOrientation): void {
  if (!url) return;
  if (loadedImageCache.has(url)) loadedImageCache.delete(url);
  loadedImageCache.set(url, orient);
  if (loadedImageCache.size > MAX_LOADED_CACHE) {
    const oldest = loadedImageCache.keys().next().value;
    if (oldest) loadedImageCache.delete(oldest);
  }
}

export function clearLoadedImageCache(): void {
  loadedImageCache.clear();
}

/** Deterministic FNV-1a 32-bit hash so every word keeps a stable bookplate identity. */
export function hashWord(word: string): number {
  const s = word.trim().toLowerCase();
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Compute deterministic, dark/light-safe editorial palette & motif (never returns undefined even for topic < 0). */
export function plateStyleFor(word: string, topic = 0): {
  hue: string;
  accent: string;
  motif: PlateMotif;
  hash: number;
} {
  const hash = hashWord(word);
  const safeTopic = Number.isFinite(topic) && topic >= 0 ? Math.floor(topic) : 0;
  const pair = PALETTE[(safeTopic * 3 + hash) % PALETTE.length];
  const motif = MOTIFS[hash % MOTIFS.length];
  return { hue: pair[0], accent: pair[1], motif, hash };
}

/** Deduplicated ordered candidate URL list (primary -> optional fallback). */
export function buildCandidateSources(src: string | null, fallbackSrc?: string | null): string[] {
  const out: string[] = [];
  for (const candidate of [src, fallbackSrc]) {
    if (typeof candidate !== "string") continue;
    const trimmed = candidate.trim();
    if (trimmed && !out.includes(trimmed)) out.push(trimmed);
  }
  return out;
}

/** Whether a URL can safely accept a cache-busting retry query parameter. */
export function isRetryableUrl(url: string): boolean {
  return !/^(blob|data):/i.test(url.trim());
}

/** Append a non-invasive cache-busting retry token for transient network failures. */
export function buildAttemptUrl(url: string, retryCount: number): string {
  if (retryCount <= 0 || !isRetryableUrl(url)) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}_r=${retryCount}`;
}

/** Classify natural image aspect ratio so CSS can avoid awkward letterboxing on 1:1 vs 4:3 assets. */
export function classifyOrientation(width: number, height: number): IllustrationOrientation | undefined {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return undefined;
  const ratio = width / height;
  if (ratio >= 0.9 && ratio <= 1.12) return "square";
  return ratio > 1.12 ? "landscape" : "portrait";
}

export interface LoadState {
  key: string;
  index: number;
  retry: number;
  manualAttempt: number;
  status: IllustrationStatus;
  orient?: IllustrationOrientation;
}

export function initialLoadState(key: string, candidates: readonly string[]): LoadState {
  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i];
    if (loadedImageCache.has(c)) {
      return {
        key,
        index: i,
        retry: 0,
        manualAttempt: 0,
        status: "ok",
        orient: loadedImageCache.get(c),
      };
    }
  }
  return {
    key,
    index: 0,
    retry: 0,
    manualAttempt: 0,
    status: candidates.length > 0 ? "loading" : "empty",
  };
}

/** Pure state transition when an <img> fails to load. Skip duplicate same-host retries when advancing across multi-mirror Word Atlas hosts (prevents double HTTP 403 storms). */
export function advanceLoadFailure(state: LoadState, candidates: readonly string[], skipSameHostRetry = false): LoadState {
  const current = candidates[state.index];
  if (!skipSameHostRetry && current && isRetryableUrl(current) && state.retry < MAX_AUTO_RETRIES) {
    return { ...state, retry: state.retry + 1, status: "loading" };
  }
  if (state.index + 1 < candidates.length) {
    return { ...state, index: state.index + 1, retry: 0, status: "loading" };
  }
  return { ...state, status: "error" };
}

/** Subtle monochrome vector bookplate artwork rendered behind typographic fallback plates. */
function PlateArtwork({ motif }: { motif: PlateMotif }) {
  const common = {
    className: "plate-art",
    viewBox: "0 0 240 240",
    fill: "none",
    "aria-hidden": true as const,
    style: {
      position: "absolute",
      inset: 0,
      width: "100%",
      height: "100%",
      pointerEvents: "none",
    } as CSSProperties,
  };

  if (motif === "compass") {
    return (
      <svg {...common}>
        <circle cx="120" cy="120" r="78" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
        <circle cx="120" cy="120" r="56" stroke="currentColor" strokeOpacity="0.09" strokeWidth="1" strokeDasharray="3 5" />
        <path d="M120 26 V52 M120 188 V214 M26 120 H52 M188 120 H214" stroke="currentColor" strokeOpacity="0.15" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M120 56 L128 112 L184 120 L128 128 L120 184 L112 128 L56 120 L112 112 Z" fill="currentColor" fillOpacity="0.045" stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" />
      </svg>
    );
  }
  if (motif === "botanical") {
    return (
      <svg {...common}>
        <path d="M56 196 C78 156, 118 114, 184 52" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M98 148 C78 118, 92 84, 128 84 C126 118, 114 138, 98 148 Z" fill="currentColor" fillOpacity="0.055" stroke="currentColor" strokeOpacity="0.13" strokeWidth="1" />
        <path d="M132 108 C154 96, 178 106, 184 132 C156 134, 138 124, 132 108 Z" fill="currentColor" fillOpacity="0.05" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
        <path d="M84 166 C66 154, 58 134, 68 112 C86 124, 92 146, 84 166 Z" fill="currentColor" fillOpacity="0.04" stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" />
        <circle cx="176" cy="64" r="22" stroke="currentColor" strokeOpacity="0.08" strokeWidth="1" />
      </svg>
    );
  }
  if (motif === "arch") {
    return (
      <svg {...common}>
        <path d="M56 196 V112 A64 64 0 0 1 184 112 V196" stroke="currentColor" strokeOpacity="0.13" strokeWidth="1.2" />
        <path d="M74 196 V116 A46 46 0 0 1 166 116 V196" fill="currentColor" fillOpacity="0.035" stroke="currentColor" strokeOpacity="0.09" strokeWidth="1" />
        <path d="M120 36 L126 48 L120 60 L114 48 Z" fill="currentColor" fillOpacity="0.1" />
        <path d="M44 196 H196" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
      </svg>
    );
  }
  if (motif === "waves") {
    return (
      <svg {...common}>
        <circle cx="158" cy="76" r="26" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
        <path d="M24 156 Q68 136 112 156 T216 156" stroke="currentColor" strokeOpacity="0.13" strokeWidth="1.2" />
        <path d="M24 176 Q72 156 120 176 T216 176" stroke="currentColor" strokeOpacity="0.1" strokeWidth="1.2" />
        <path d="M36 196 Q84 180 132 196 T204 196" stroke="currentColor" strokeOpacity="0.08" strokeWidth="1" />
      </svg>
    );
  }
  if (motif === "prism") {
    return (
      <svg {...common}>
        <polygon points="120,38 190,120 120,202 50,120" fill="currentColor" fillOpacity="0.04" stroke="currentColor" strokeOpacity="0.13" strokeWidth="1.1" />
        <polygon points="120,66 164,120 120,174 76,120" stroke="currentColor" strokeOpacity="0.09" strokeWidth="1" />
        <circle cx="120" cy="38" r="3" fill="currentColor" fillOpacity="0.18" />
        <circle cx="190" cy="120" r="3" fill="currentColor" fillOpacity="0.18" />
        <circle cx="120" cy="202" r="3" fill="currentColor" fillOpacity="0.18" />
        <circle cx="50" cy="120" r="3" fill="currentColor" fillOpacity="0.18" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M44 68 C74 58, 102 62, 120 76 C138 62, 166 58, 196 68 V176 C166 166, 138 170, 120 184 C102 170, 74 166, 44 176 Z" fill="currentColor" fillOpacity="0.04" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1.1" />
      <path d="M120 76 V184" stroke="currentColor" strokeOpacity="0.11" strokeWidth="1" />
      <path d="M62 96 H102 M62 114 H98 M138 96 H178 M142 114 H178" stroke="currentColor" strokeOpacity="0.09" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

/** Square / adaptive illustration with smooth loading, retry/fallback recovery, editorial bookplate, and optional lightbox preview. */
export function Illustration({
  src,
  word,
  topic = 0,
  className = "",
  eager = false,
  alt,
  fallbackSrc = null,
  pos,
  meaning,
  badge,
  concealWord = false,
  zoomable = false,
  onInspect,
  aspect,
}: IllustrationProps) {
  const isPackedSrc = Boolean(parsePackedMediaUrl(src));
  const [packedRetrySeq, setPackedRetrySeq] = useState(0);
  const [packedResolved, setPackedResolved] = useState<{ src: string | null; url: string | null; failed: boolean; seq: number }>(
    () => ({
      src,
      url: isPackedSrc ? peekPackedMediaUrl(src) : null,
      failed: false,
      seq: 0,
    }),
  );
  const effectivePackedUrl = isPackedSrc
    ? (peekPackedMediaUrl(src) ?? (packedResolved.src === src && packedResolved.seq === packedRetrySeq ? packedResolved.url : null))
    : null;
  const packedFailed = isPackedSrc && packedResolved.src === src && packedResolved.seq === packedRetrySeq && packedResolved.failed;

  useEffect(() => {
    if (!isPackedSrc || !src) return;
    const parsed = parsePackedMediaUrl(src);
    const force = packedRetrySeq > 0;
    const immediate = force ? null : peekPackedMediaUrl(src);
    if (immediate) {
      setPackedResolved({ src, url: immediate, failed: false, seq: packedRetrySeq });
      return;
    }
    let alive = true;
    const unsub = parsed
      ? onPackedArchiveReady(parsed.packUrl, () => {
          if (!alive) return;
          const readyUrl = peekPackedMediaUrl(src);
          if (readyUrl) setPackedResolved({ src, url: readyUrl, failed: false, seq: packedRetrySeq });
        })
      : null;
    void resolvePackedMediaUrl(src, force).then((blobUrl) => {
      if (!alive) return;
      setPackedResolved({ src, url: blobUrl, failed: !blobUrl, seq: packedRetrySeq });
    });
    return () => {
      alive = false;
      unsub?.();
    };
  }, [isPackedSrc, src, packedRetrySeq]);

  const resolvedPrimarySrc = isPackedSrc ? effectivePackedUrl : src;
  const candidates = useMemo(
    () => (isPackedSrc ? buildCandidateSources(resolvedPrimarySrc, fallbackSrc) : buildImageCandidateUrls(resolvedPrimarySrc, fallbackSrc)),
    [isPackedSrc, resolvedPrimarySrc, fallbackSrc],
  );
  const sourceKey = isPackedSrc && !effectivePackedUrl && !packedFailed ? `pack-loading:${src}#${packedRetrySeq}` : candidates.join("||");

  const [loadState, setLoadState] = useState<LoadState>(() =>
    isPackedSrc && !effectivePackedUrl && !packedFailed
      ? { key: sourceKey, index: 0, retry: 0, manualAttempt: 0, status: "loading" }
      : initialLoadState(sourceKey, candidates),
  );
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const retryTimer = useRef<number | null>(null);

  // Synchronously derive reset state on src change so there is zero stale-frame flash.
  const effective =
    isPackedSrc && !effectivePackedUrl
      ? {
          key: sourceKey,
          index: 0,
          retry: 0,
          manualAttempt: 0,
          status: (packedFailed ? "error" : "loading") as IllustrationStatus,
        }
      : loadState.key === sourceKey
        ? loadState
        : initialLoadState(sourceKey, candidates);

  // Sync internal state & clear pending timers whenever sourceKey changes.
  useEffect(() => {
    if (retryTimer.current !== null) {
      window.clearTimeout(retryTimer.current);
      retryTimer.current = null;
    }
    setLightboxOpen(false);
    setLoadState((prev) => (prev.key === sourceKey ? prev : initialLoadState(sourceKey, candidates)));
    return () => {
      if (retryTimer.current !== null) {
        window.clearTimeout(retryTimer.current);
        retryTimer.current = null;
      }
    };
  }, [sourceKey, candidates]);

  const rawUrl = candidates[effective.index] ?? null;
  const activeUrl = rawUrl ? buildAttemptUrl(rawUrl, effective.retry + effective.manualAttempt) : null;
  const showImg = Boolean(activeUrl && effective.status !== "error" && effective.status !== "empty");

  const markLoaded = useCallback(
    (img: HTMLImageElement) => {
      const orient = classifyOrientation(img.naturalWidth, img.naturalHeight);
      if (rawUrl) {
        recordLoadedImage(rawUrl, orient);
        recordWinningImageMirror(rawUrl);
      }
      setLoadState((prev) => {
        const base = prev.key === sourceKey ? prev : initialLoadState(sourceKey, candidates);
        if (base.status === "ok" && base.orient === orient) return base;
        return { ...base, status: "ok", orient };
      });
    },
    [sourceKey, candidates, rawUrl],
  );

  const handleError = useCallback(() => {
    if (retryTimer.current !== null) {
      window.clearTimeout(retryTimer.current);
      retryTimer.current = null;
    }
    const base = loadState.key === sourceKey ? loadState : initialLoadState(sourceKey, candidates);
    const currentUrl = candidates[base.index] ?? "";
    const isMirroredAtlas = /word-atlas[@/]/i.test(currentUrl) && candidates.length > 1;
    const next = advanceLoadFailure(base, candidates, isMirroredAtlas && base.index + 1 < candidates.length);
    if (next.status === "loading" && next.retry > base.retry) {
      // Short backoff before transient network retry so fast loops never thrash.
      retryTimer.current = window.setTimeout(() => {
        retryTimer.current = null;
        setLoadState((prev) => (prev.key === sourceKey ? next : prev));
      }, RETRY_DELAY_MS);
    } else {
      setLoadState(next);
    }
  }, [loadState, sourceKey, candidates]);

  // Catch synchronously cached images (e.g. blob: URLs from vocab-media.zip or memory/disk cache)
  // before first paint so card transitions never flash or stall on an invisible opacity-0 box.
  useIsoLayoutEffect(() => {
    if (!showImg || effective.status !== "loading") return;
    const img = imgRef.current;
    if (!img || !img.complete) return;
    if (img.naturalWidth > 0) {
      markLoaded(img);
    } else {
      handleError();
    }
  }, [showImg, activeUrl, effective.status, markLoaded, handleError]);

  // Safety watchdog: promote cached images whose onLoad missed and fail over silently hung sockets across mirrors (even on lazy visible images).
  useEffect(() => {
    if (!showImg || effective.status !== "loading") return;
    let tStall: number | null = null;
    let observer: IntersectionObserver | null = null;
    const checkLoaded = () => {
      const img = imgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        markLoaded(img);
      }
    };
    const startStallTimer = () => {
      if (tStall !== null) return;
      tStall = window.setTimeout(() => {
        const img = imgRef.current;
        if (!img) return;
        if (img.complete && img.naturalWidth > 0) {
          markLoaded(img);
        } else {
          handleError();
        }
      }, EAGER_STALL_TIMEOUT_MS);
    };
    const t1 = window.setTimeout(checkLoaded, 250);
    const t2 = window.setTimeout(checkLoaded, 1200);
    if (eager) {
      startStallTimer();
    } else if (typeof IntersectionObserver !== "undefined" && imgRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            startStallTimer();
            observer?.disconnect();
          }
        },
        { rootMargin: "120px" },
      );
      observer.observe(imgRef.current);
    }
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (tStall !== null) window.clearTimeout(tStall);
      observer?.disconnect();
    };
  }, [showImg, activeUrl, effective.status, eager, markLoaded, handleError]);

  // Close built-in lightbox on Escape.
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  const canInspect = Boolean(showImg && effective.status === "ok" && activeUrl && (zoomable || onInspect));

  const triggerInspect = useCallback(
    (e: MouseEvent) => {
      if (!canInspect || !activeUrl) return;
      e.stopPropagation();
      if (onInspect) onInspect(activeUrl);
      else setLightboxOpen(true);
    },
    [canInspect, activeUrl, onInspect],
  );

  const handleManualRetry = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (isPackedSrc) {
        setPackedRetrySeq((n) => n + 1);
        return;
      }
      if (!candidates.length) return;
      setLoadState((prev) => ({
        key: sourceKey,
        index: 0,
        retry: 0,
        manualAttempt: (prev.key === sourceKey ? prev.manualAttempt : 0) + 1,
        status: "loading",
      }));
    },
    [isPackedSrc, sourceKey, candidates.length],
  );

  const plate = useMemo(() => plateStyleFor(word, topic), [word, topic]);
  const initial = concealWord ? "?" : (word.trim().slice(0, 1) || "·").toUpperCase();
  const displayWord = concealWord ? "· · ·" : word;

  const stateClasses = [
    "illo",
    showImg && effective.status === "loading" ? "is-loading" : "",
    showImg && effective.status === "ok" ? "is-loaded" : "",
    !showImg ? "is-plate" : "",
    effective.status === "error" ? "is-error" : "",
    canInspect ? "is-zoomable" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <figure
        className={stateClasses}
        data-state={effective.status}
        data-orient={effective.orient}
        data-aspect={aspect}
      >
        {showImg && activeUrl ? (
          <>
            {effective.status === "loading" && <span className="illo-shimmer" aria-hidden="true" />}
            <img
              key={`${sourceKey}#${effective.index}#${effective.retry}#${effective.manualAttempt}`}
              ref={imgRef}
              src={activeUrl}
              alt={alt ?? ""}
              loading={eager ? "eager" : "lazy"}
              decoding="async"
              draggable={false}
              onClick={canInspect ? triggerInspect : undefined}
              onLoad={(e) => markLoaded(e.currentTarget)}
              onError={handleError}
            />
            {canInspect && (
              <button
                type="button"
                className="illo-zoom"
                onClick={triggerInspect}
                aria-label={`放大查看 ${word} 插画`}
                title="点击查看大图"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="15 3 21 3 21 9" />
                  <polyline points="9 21 3 21 3 15" />
                  <line x1="21" y1="3" x2="14" y2="10" />
                  <line x1="3" y1="21" x2="10" y2="14" />
                </svg>
              </button>
            )}
          </>
        ) : (
          <div
            className="plate"
            data-motif={plate.motif}
            style={
              {
                "--hue": plate.hue,
                "--hue-2": plate.accent,
                "--len": Math.max(4, displayWord.length),
              } as CSSProperties
            }
            aria-hidden={effective.status !== "error"}
          >
            <PlateArtwork motif={plate.motif} />
            {!concealWord && pos && <span className="plate-pos">{pos}</span>}
            <span className="plate-initial">{initial}</span>
            <span className="plate-word">{displayWord}</span>
            {!concealWord && meaning && <span className="plate-zh">{meaning}</span>}
            <i className="plate-rule" />
            {effective.status === "error" && (candidates.length > 0 || isPackedSrc) && (
              <button type="button" className="plate-retry" onClick={handleManualRetry} aria-label={`重试加载 ${word} 插画`}>
                重试加载
              </button>
            )}
          </div>
        )}
        {badge && <span className="illo-badge">{badge}</span>}
      </figure>

      {lightboxOpen &&
        activeUrl &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="illo-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`${word} 插画预览`}
            onClick={() => setLightboxOpen(false)}
          >
            <div className="illo-lightbox-panel" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="illo-lightbox-close"
                onClick={() => setLightboxOpen(false)}
                aria-label="关闭大图预览"
              >
                ✕
              </button>
              <img className="illo-lightbox-img" src={activeUrl} alt={alt || `${word} 插画`} />
              <div className="illo-lightbox-caption">
                <strong lang="en">{word}</strong>
                {pos && <span className="illo-lightbox-pos">{pos}</span>}
                {meaning && <span className="illo-lightbox-zh">{meaning}</span>}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
