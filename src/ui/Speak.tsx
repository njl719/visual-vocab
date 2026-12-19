import { Volume2 } from "lucide-react";
import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import {
  getAudioPreferences,
  getPlaybackState,
  playDetailed,
  stopAudio,
  subscribePlayback,
  unlockAudio,
  type Accent,
  type PlaybackSource,
  type PlaybackState,
  type PlayResult,
} from "../lib/audio";

const LONG_PRESS_MS = 450;

export function usePlaybackState(): PlaybackState {
  return useSyncExternalStore(subscribePlayback, getPlaybackState, getPlaybackState);
}

export interface SpeakProps {
  url?: string | null;
  fallbackUrls?: (string | null | undefined)[];
  text: string;
  accent?: Accent;
  label?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  /** Explicit speed multiplier; omit to follow global audio preference rate. */
  rate?: number;
  /** Play this button in slow mode (default slowRate = 0.72x). */
  slow?: boolean;
  /** Custom slow speed used by slow mode, Shift+Click, long-press, or inline slow button. */
  slowRate?: number;
  /** Render an inline compact slow-speed button beside the main button. */
  showSlow?: boolean;
  /** Allow long-press (450ms) or Shift+Click on the main button to trigger slow playback (default: true). */
  longPressSlow?: boolean;
  /** Tap while this control is active to stop playback instead of restarting (default: true). */
  tapToStop?: boolean;
  /** Optional stable playback ID for external state coordination. */
  playbackId?: string;
  className?: string;
  kbd?: string;
  /** Called when playback finishes with the playback source ("recorded" | "device" | "stopped" | "unsupported"). */
  onPlayEnd?: (source: PlaybackSource) => void;
  /** Called when playback finishes with full structured result metadata. */
  onPlayResult?: (result: PlayResult) => void;
}

export function Speak({
  url,
  fallbackUrls,
  text,
  accent,
  label,
  size = "md",
  rate,
  slow = false,
  slowRate,
  showSlow = false,
  longPressSlow = true,
  tapToStop = true,
  playbackId,
  className = "",
  kbd,
  onPlayEnd,
  onPlayResult,
}: SpeakProps) {
  const autoId = useId();
  const mainId = playbackId ?? autoId;
  const slowId = `${mainId}:slow`;
  const playback = usePlaybackState();
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);

  const isMainActive = playback.playing && playback.id === mainId;
  const isSlowActive = playback.playing && playback.id === slowId;

  useEffect(() => {
    return () => {
      if (pressTimer.current) {
        clearTimeout(pressTimer.current);
        pressTimer.current = null;
      }
    };
  }, []);

  const clearPressTimer = () => {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };

  const triggerPlay = async (useSlow: boolean, targetId: string) => {
    const prefs = getAudioPreferences();
    const resolvedRate = useSlow ? (slowRate ?? prefs.slowRate) : rate;
    const result = await playDetailed({
      url: url ?? null,
      fallbackUrls,
      text,
      accent: accent ?? prefs.accent,
      rate: resolvedRate,
      slow: useSlow,
      id: targetId,
    });
    onPlayResult?.(result);
    onPlayEnd?.(result.source);
  };

  const onMainClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    unlockAudio();
    if (longPressed.current) {
      longPressed.current = false;
      return;
    }
    if (tapToStop && isMainActive) {
      stopAudio();
      return;
    }
    const useSlow = slow || (longPressSlow && e.shiftKey);
    void triggerPlay(useSlow, mainId);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    unlockAudio();
    if (!longPressSlow || slow) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    longPressed.current = false;
    clearPressTimer();
    pressTimer.current = setTimeout(() => {
      pressTimer.current = null;
      longPressed.current = true;
      void triggerPlay(true, mainId);
    }, LONG_PRESS_MS);
  };

  const onPointerCancelOrUp = () => {
    clearPressTimer();
  };

  const onSlowClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    unlockAudio();
    if (tapToStop && isSlowActive) {
      stopAudio();
      return;
    }
    void triggerPlay(true, slowId);
  };

  const spokenLabel = typeof label === "string" ? label : text;
  const baseTitle = slow
    ? kbd
      ? `慢速朗读（${kbd}）`
      : "慢速朗读"
    : kbd
      ? longPressSlow
        ? `朗读（${kbd}，长按或 Shift+点击慢速）`
        : `朗读（${kbd}）`
      : longPressSlow
        ? "朗读（长按或 Shift+点击慢速）"
        : "朗读";

  const mainButton = (
    <button
      type="button"
      className={`speak speak-${size} ${isMainActive ? "is-on" : ""} ${isMainActive && playback.slow ? "is-slow" : ""} ${label ? "has-label" : ""} ${showSlow ? "" : className}`.trim()}
      onClick={onMainClick}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerCancelOrUp}
      onPointerLeave={onPointerCancelOrUp}
      onPointerCancel={onPointerCancelOrUp}
      aria-pressed={isMainActive}
      aria-label={isMainActive ? `停止朗读 ${spokenLabel}` : `${slow ? "慢速朗读" : "朗读"} ${spokenLabel}`}
      title={isMainActive ? "点击停止朗读" : baseTitle}
      data-source={isMainActive && playback.source ? playback.source : undefined}
    >
      <span className="speak-icon">
        <Volume2 size={size === "lg" ? 22 : size === "sm" ? 15 : 18} strokeWidth={1.8} />
        <span className="speak-waves" />
      </span>
      {label && <span className="speak-label">{label}</span>}
    </button>
  );

  if (!showSlow) return mainButton;

  return (
    <span className={`speak-group speak-group-${size} ${className}`.trim()}>
      {mainButton}
      <button
        type="button"
        className={`speak-slow speak-slow-${size} ${isSlowActive ? "is-on" : ""}`.trim()}
        onClick={onSlowClick}
        aria-pressed={isSlowActive}
        aria-label={isSlowActive ? `停止慢速朗读 ${spokenLabel}` : `慢速朗读 ${spokenLabel}`}
        title={isSlowActive ? "点击停止慢速朗读" : "慢速朗读（0.7×）"}
        data-source={isSlowActive && playback.source ? playback.source : undefined}
      >
        慢速
      </button>
    </span>
  );
}
