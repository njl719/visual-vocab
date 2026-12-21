import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

/** Editorial field-guide pigments used by the delicate celebration burst. */
export const PIGMENT_COLORS = ["#c4573a", "#cb922c", "#6a8c63", "#5f88a8", "#e5b869"] as const;

export interface SpotlightCoords {
  xPct: number;
  yPct: number;
  xPx: number;
  yPx: number;
}

export interface TiltResult {
  rx: number;
  ry: number;
  gx: number;
  gy: number;
}

export interface MagneticOffset {
  dx: number;
  dy: number;
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return (min + max) / 2;
  return Math.max(min, Math.min(max, n));
}

/** Pure helper: normalized pointer coordinates inside an element box (0..100%). */
export function computeSpotlightCoords(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): SpotlightCoords {
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  const xPx = clamp(clientX - rect.left, 0, w);
  const yPx = clamp(clientY - rect.top, 0, h);
  return {
    xPct: Number(((xPx / w) * 100).toFixed(2)),
    yPct: Number(((yPx / h) * 100).toFixed(2)),
    xPx: Math.round(xPx),
    yPx: Math.round(yPx),
  };
}

/** Pure helper: subtle 3D tilt angles (deg) and specular glare position (%) for illustration cards. */
export function computeTiltAngles(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  maxDeg = 4.5,
): TiltResult {
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  const nx = clamp((clientX - rect.left) / w, 0, 1) * 2 - 1; // -1..1
  const ny = clamp((clientY - rect.top) / h, 0, 1) * 2 - 1; // -1..1
  return {
    rx: Number((-ny * maxDeg).toFixed(2)),
    ry: Number((nx * maxDeg).toFixed(2)),
    gx: Number((((nx + 1) / 2) * 100).toFixed(1)),
    gy: Number((((ny + 1) / 2) * 100).toFixed(1)),
  };
}

/** Pure helper: gentle magnetic cursor offset (px) for high-priority CTA buttons. */
export function computeMagneticOffset(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  maxPx = 4.5,
): MagneticOffset {
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  const nx = clamp(((clientX - rect.left) / w) * 2 - 1, -1, 1);
  const ny = clamp(((clientY - rect.top) / h) * 2 - 1, -1, 1);
  return {
    dx: Number((nx * maxPx).toFixed(2)),
    dy: Number((ny * maxPx).toFixed(2)),
  };
}

/** Exponential ease-out curve for crisp, weighted numeric roll-ups. */
export function easeOutExpo(t: number): number {
  const x = clamp(t, 0, 1);
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

/** SSR-safe check for user reduced-motion preference. */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Skip hover-only pointer FX on coarse touch devices or when reduced motion is active. */
export function shouldSkipPointerFx(): boolean {
  if (prefersReducedMotion()) return true;
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
  return window.matchMedia("(hover: none), (pointer: coarse)").matches;
}

/** Zero-rerender pointer-move spotlight updater (Aceternity UI pattern) via CSS variables `--mx`/`--my`. */
export function useSpotlightHandlers<T extends HTMLElement = HTMLElement>() {
  return {
    onPointerMove(e: ReactPointerEvent<T>) {
      if (shouldSkipPointerFx()) return;
      const el = e.currentTarget;
      const { xPx, yPx } = computeSpotlightCoords(e.clientX, e.clientY, el.getBoundingClientRect());
      el.style.setProperty("--mx", `${xPx}px`);
      el.style.setProperty("--my", `${yPx}px`);
    },
    onPointerLeave(e: ReactPointerEvent<T>) {
      const el = e.currentTarget;
      el.style.removeProperty("--mx");
      el.style.removeProperty("--my");
    },
  };
}

/** Zero-rerender delegated spotlight updater for virtualized Atlas grids (`position: absolute` tiles). */
export function useDelegatedSpotlight(selector: string) {
  const activeRef = useRef<HTMLElement | null>(null);
  return {
    onPointerMove(e: ReactPointerEvent<HTMLElement>) {
      if (shouldSkipPointerFx()) return;
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(selector) ?? null;
      if (activeRef.current && activeRef.current !== target) {
        activeRef.current.removeAttribute("data-spot-active");
      }
      activeRef.current = target;
      if (!target) return;
      const { xPx, yPx } = computeSpotlightCoords(e.clientX, e.clientY, target.getBoundingClientRect());
      target.style.setProperty("--mx", `${xPx}px`);
      target.style.setProperty("--my", `${yPx}px`);
      target.setAttribute("data-spot-active", "1");
    },
    onPointerLeave() {
      if (activeRef.current) {
        activeRef.current.removeAttribute("data-spot-active");
        activeRef.current = null;
      }
    },
  };
}

/** Zero-rerender 3D card tilt + paper-glare updater (Aceternity + Cult UI pattern). */
export function useTiltHandlers<T extends HTMLElement = HTMLElement>(maxDeg = 4.5) {
  return {
    onPointerMove(e: ReactPointerEvent<T>) {
      if (shouldSkipPointerFx()) return;
      const el = e.currentTarget;
      const { rx, ry, gx, gy } = computeTiltAngles(e.clientX, e.clientY, el.getBoundingClientRect(), maxDeg);
      el.style.setProperty("--rx", `${rx}deg`);
      el.style.setProperty("--ry", `${ry}deg`);
      el.style.setProperty("--gx", `${gx}%`);
      el.style.setProperty("--gy", `${gy}%`);
      el.setAttribute("data-tilting", "1");
    },
    onPointerLeave(e: ReactPointerEvent<T>) {
      const el = e.currentTarget;
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
      el.removeAttribute("data-tilting");
    },
  };
}

/** Zero-rerender magnetic pull updater (Motion Primitives pattern) for flagship CTA buttons. */
export function useMagneticHandlers<T extends HTMLElement = HTMLElement>(maxPx = 4.5) {
  return {
    onPointerMove(e: ReactPointerEvent<T>) {
      if (shouldSkipPointerFx()) return;
      const el = e.currentTarget;
      const { dx, dy } = computeMagneticOffset(e.clientX, e.clientY, el.getBoundingClientRect(), maxPx);
      el.style.setProperty("--mag-x", `${dx}px`);
      el.style.setProperty("--mag-y", `${dy}px`);
    },
    onPointerLeave(e: ReactPointerEvent<T>) {
      const el = e.currentTarget;
      el.style.setProperty("--mag-x", "0px");
      el.style.setProperty("--mag-y", "0px");
    },
  };
}

/** Tabular rolling number counter (Motion Primitives `NumberTicker` pattern). */
export function NumberTicker({
  value,
  durationMs = 720,
  locale = true,
  className,
}: {
  value: number;
  durationMs?: number;
  locale?: boolean;
  className?: string;
}) {
  const safeValue = Number.isFinite(value) ? Math.round(value) : 0;
  const [display, setDisplay] = useState<number>(() => (prefersReducedMotion() ? safeValue : 0));
  const fromRef = useRef(0);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (prefersReducedMotion() || durationMs <= 0) {
      fromRef.current = safeValue;
      setDisplay(safeValue);
      return;
    }
    const startVal = hasMountedRef.current ? fromRef.current : Math.min(0, safeValue);
    hasMountedRef.current = true;
    if (startVal === safeValue) {
      setDisplay(safeValue);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / durationMs);
      const next = Math.round(startVal + (safeValue - startVal) * easeOutExpo(p));
      fromRef.current = next;
      setDisplay(next);
      if (p < 1) raf = requestAnimationFrame(tick);
      else fromRef.current = safeValue;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [safeValue, durationMs]);

  return (
    <span className={className ? `num-ticker ${className}` : "num-ticker"} data-target={safeValue}>
      {locale ? display.toLocaleString() : String(display)}
    </span>
  );
}

/** Shared-element sliding indicator pill measuring active item inside its parent container. */
export function SlidingPill({
  containerRef,
  activeKey,
  itemSelector = "a.is-on, button.is-on, span.is-on",
  className = "sliding-pill",
}: {
  containerRef?: RefObject<HTMLElement | null>;
  activeKey: string;
  itemSelector?: string;
  className?: string;
}) {
  const selfRef = useRef<HTMLElement>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number; ready: boolean }>({
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const root = selfRef.current?.parentElement ?? containerRef?.current ?? null;
    if (!root) return;
    const measure = () => {
      const active = root.querySelector<HTMLElement>(itemSelector);
      if (!active) {
        setBox((prev) => (prev.ready ? { ...prev, ready: false } : prev));
        return;
      }
      const next = {
        x: active.offsetLeft,
        y: active.offsetTop,
        w: active.offsetWidth,
        h: active.offsetHeight,
        ready: active.offsetWidth > 0,
      };
      setBox((prev) =>
        prev.x === next.x && prev.y === next.y && prev.w === next.w && prev.h === next.h && prev.ready === next.ready
          ? prev
          : next,
      );
    };
    measure();
    const raf = requestAnimationFrame(measure);
    let alive = true;
    void document.fonts?.ready.then(() => {
      if (alive) measure();
    });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(root);
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [containerRef, activeKey, itemSelector]);

  const style: CSSProperties = {
    width: `${box.w}px`,
    height: `${box.h}px`,
    transform: `translate3d(${box.x}px, ${box.y}px, 0)`,
    opacity: box.ready ? 1 : 0,
  };
  return <i ref={selfRef} className={className} style={style} aria-hidden="true" />;
}

/** Ultra-thin golden-terracotta reading/scroll progress bar pinned beneath the sticky topbar. */
export function ScrollProgressBar() {
  const barRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = Math.max(0, doc.scrollHeight - window.innerHeight);
      const ratio = max > 4 ? clamp(window.scrollY / max, 0, 1) : 0;
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
        barRef.current.style.opacity = window.scrollY > 24 && max > 4 ? "1" : "0";
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return <span ref={barRef} className="scroll-progress" aria-hidden="true" />;
}

/** Delicate, canvas-free museum-pigment confetti burst (React Bits + WAAPI). */
export function spawnPigmentBurst(anchor: HTMLElement | null | undefined, count = 14): void {
  if (typeof document === "undefined" || prefersReducedMotion()) return;
  const cx = anchor ? anchor.getBoundingClientRect().left + anchor.getBoundingClientRect().width / 2 : window.innerWidth / 2;
  const cy = anchor ? anchor.getBoundingClientRect().top + anchor.getBoundingClientRect().height / 2 : window.innerHeight * 0.38;

  const layer = document.createElement("div");
  layer.className = "pigment-burst";
  layer.setAttribute("aria-hidden", "true");
  layer.style.left = `${Math.round(cx)}px`;
  layer.style.top = `${Math.round(cy)}px`;
  document.body.appendChild(layer);

  let finished = 0;
  const done = () => {
    finished++;
    if (finished >= count) layer.remove();
  };

  for (let i = 0; i < count; i++) {
    const p = document.createElement("span");
    const color = PIGMENT_COLORS[i % PIGMENT_COLORS.length];
    const size = 4 + (i % 3) * 2;
    const angle = (-Math.PI * 0.88) + (Math.PI * 0.76 * (i / Math.max(1, count - 1))) + (Math.random() - 0.5) * 0.28;
    const dist = 42 + Math.random() * 58;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 14;
    const rot = (Math.random() - 0.5) * 300;
    p.style.backgroundColor = color;
    p.style.width = `${size}px`;
    p.style.height = i % 2 === 0 ? `${size}px` : `${Math.max(3, size - 2)}px`;
    p.style.borderRadius = i % 3 === 0 ? "50%" : "2px";
    layer.appendChild(p);

    if (typeof p.animate === "function") {
      const anim = p.animate(
        [
          { transform: "translate3d(0, 0, 0) scale(0.4) rotate(0deg)", opacity: 1 },
          { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1) rotate(${(rot * 0.6).toFixed(0)}deg)`, opacity: 1, offset: 0.45 },
          { transform: `translate3d(${(dx * 1.18).toFixed(1)}px, ${(dy + 44).toFixed(1)}px, 0) scale(0.25) rotate(${rot.toFixed(0)}deg)`, opacity: 0 },
        ],
        {
          duration: 620 + Math.round(Math.random() * 240),
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          fill: "forwards",
        },
      );
      anim.onfinish = done;
      anim.oncancel = done;
    } else {
      done();
    }
  }
  window.setTimeout(() => layer.remove(), 1200);
}
