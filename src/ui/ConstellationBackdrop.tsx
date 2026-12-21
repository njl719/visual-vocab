import { useEffect, useRef } from "react";

export interface StarNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
  hue: "gold" | "ivory" | "sky";
}

/** Pure helper: compute opacity for a constellation filament given distance and max radius. */
export function computeLinkAlpha(dist: number, maxDist: number, peak = 0.28): number {
  if (!Number.isFinite(dist) || !Number.isFinite(maxDist) || maxDist <= 0 || dist >= maxDist) return 0;
  const ratio = 1 - dist / maxDist;
  return Number((ratio * ratio * peak).toFixed(4));
}

/** Pure helper: advance a particle position with soft toroidal screen wrap. */
export function stepStarNode(node: StarNode, width: number, height: number): void {
  node.x += node.vx;
  node.y += node.vy;
  node.phase += 0.018;
  if (node.x < -12) node.x = width + 12;
  else if (node.x > width + 12) node.x = -12;
  if (node.y < -12) node.y = height + 12;
  else if (node.y > height + 12) node.y = -12;
}

function seedStars(count: number, w: number, h: number): StarNode[] {
  const hues: StarNode["hue"][] = ["gold", "ivory", "sky"];
  const nodes: StarNode[] = [];
  for (let i = 0; i < count; i++) {
    const speed = 0.14 + Math.random() * 0.26;
    const angle = Math.random() * Math.PI * 2;
    nodes.push({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 0.9 + Math.random() * 1.9,
      alpha: 0.35 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      hue: hues[i % hues.length],
    });
  }
  return nodes;
}

/** Full-viewport interactive constellation particle canvas (React Bits / Aceternity ambiance). */
export function ConstellationBackdrop({ dark }: { dark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const darkRef = useRef(dark);
  darkRef.current = dark;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
    let w = 0;
    let h = 0;
    let stars: StarNode[] = [];
    const pointer = { x: -9999, y: -9999, active: false };

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const targetCount = coarse || w < 640 ? 34 : w < 1100 ? 54 : 74;
      stars = seedStars(targetCount, w, h);
    };

    const drawFrame = (stepMotion: boolean) => {
      const isDark = darkRef.current;
      ctx.clearRect(0, 0, w, h);

      const linkDist = coarse || w < 640 ? 115 : 148;
      const mouseDist = 195;

      // Update star positions
      if (stepMotion) {
        for (const s of stars) stepStarNode(s, w, h);
      }

      // Draw delicate star-to-star constellation filaments
      ctx.lineWidth = isDark ? 0.85 : 0.7;
      for (let i = 0; i < stars.length; i++) {
        const a = stars[i];
        for (let j = i + 1; j < stars.length; j++) {
          const b = stars[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < linkDist) {
            const alpha = computeLinkAlpha(dist, linkDist, isDark ? 0.24 : 0.14);
            if (alpha > 0.008) {
              ctx.strokeStyle = isDark
                ? `rgba(255, 224, 166, ${alpha})`
                : `rgba(148, 108, 42, ${alpha})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
        // Interactive mouse constellation lines
        if (pointer.active) {
          const md = Math.hypot(a.x - pointer.x, a.y - pointer.y);
          if (md < mouseDist) {
            const alpha = computeLinkAlpha(md, mouseDist, isDark ? 0.48 : 0.26);
            ctx.strokeStyle = isDark
              ? `rgba(255, 215, 138, ${alpha})`
              : `rgba(196, 87, 58, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
      }

      // Draw twinkling star nodes
      for (const s of stars) {
        const twinkle = 0.72 + Math.sin(s.phase) * 0.28;
        const a = Number((s.alpha * twinkle * (isDark ? 0.92 : 0.46)).toFixed(3));
        const color = isDark
          ? s.hue === "gold"
            ? `rgba(255, 215, 140, ${a})`
            : s.hue === "sky"
              ? `rgba(176, 210, 245, ${a})`
              : `rgba(250, 242, 226, ${a})`
          : s.hue === "gold"
            ? `rgba(196, 136, 36, ${a})`
            : s.hue === "sky"
              ? `rgba(82, 122, 158, ${a})`
              : `rgba(182, 86, 58, ${a})`;

        if (isDark && s.r > 1.8) {
          ctx.fillStyle = `rgba(255, 220, 150, ${(a * 0.16).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.active = false;
    };

    resize();
    drawFrame(false);

    let raf = 0;
    let hidden = document.hidden;
    const loop = () => {
      if (hidden) return;
      drawFrame(true);
      raf = requestAnimationFrame(loop);
    };
    const onVisibility = () => {
      hidden = document.hidden;
      if (hidden && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!hidden && !reduce && !raf) {
        raf = requestAnimationFrame(loop);
      }
    };

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    if (!reduce) raf = requestAnimationFrame(loop);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="constellation-canvas" aria-hidden="true" />;
}
