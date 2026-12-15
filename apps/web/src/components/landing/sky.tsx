"use client";

/**
 * The landing page's night sky (after akai.run), drawn behind every section: sparse faint stars that
 * twinkle slowly, and now and then one thin streak of light gliding diagonally and fading out. One 2d
 * canvas per section, so it stays cheap: about 1 star per 9000px², ~30fps, and no frames at all while the
 * section is off-screen or the tab is hidden. Under reduced motion it draws one still frame.
 */
import { useEffect, useRef } from "react";

type Star = { x: number; y: number; s: number; a: number; phase: number; speed: number };
type Streak = { x: number; y: number; dx: number; dy: number; len: number; born: number; life: number };

const AREA_PER_STAR = 9000;
const FRAME_MS = 33;

function makeStars(w: number, h: number): Star[] {
  const n = Math.round((w * h) / AREA_PER_STAR);
  return Array.from({ length: n }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    s: 0.5 + Math.random() * 0.9,
    a: 0.15 + Math.random() * 0.45,
    phase: Math.random() * Math.PI * 2,
    speed: 0.25 + Math.random() * 0.9,
  }));
}

function makeStreak(w: number, h: number, now: number): Streak {
  const angle = (18 + Math.random() * 22) * (Math.PI / 180);
  const dir = Math.random() < 0.5 ? 1 : -1;
  return {
    x: w * (0.15 + Math.random() * 0.7),
    y: h * (0.05 + Math.random() * 0.45),
    dx: Math.cos(angle) * dir,
    dy: Math.sin(angle),
    len: 90 + Math.random() * 140,
    born: now,
    life: 1100 + Math.random() * 700,
  };
}

export function Sky() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let stars: Star[] = [];
    let streak: Streak | null = null;
    let nextStreak = performance.now() + 2500 + Math.random() * 5000;
    let raf = 0;
    let last = 0;
    let visible = false;

    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      const t = now / 1000;
      ctx.fillStyle = "#f5f5f5";
      for (const s of stars) {
        const tw = reduce ? 0.8 : 0.55 + 0.45 * Math.sin(t * s.speed + s.phase);
        ctx.globalAlpha = s.a * tw;
        // The whole sky drifts slowly sideways (nearer, brighter stars a little faster), wrapping round.
        const x = reduce ? s.x : (((s.x + t * (2.5 + s.speed * 3)) % w) + w) % w;
        ctx.fillRect(x, s.y, s.s, s.s);
      }
      if (streak) {
        const k = (now - streak.born) / streak.life;
        if (k >= 1) {
          streak = null;
        } else {
          const travel = 260 * k;
          const hx = streak.x + streak.dx * travel;
          const hy = streak.y + streak.dy * travel;
          const tx = hx - streak.dx * streak.len;
          const ty = hy - streak.dy * streak.len;
          const g = ctx.createLinearGradient(tx, ty, hx, hy);
          g.addColorStop(0, "rgb(143 176 255 / 0)");
          g.addColorStop(1, "rgb(234 241 255 / 0.9)");
          ctx.globalAlpha = Math.sin(Math.PI * k) * 0.7;
          ctx.strokeStyle = g;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(hx, hy);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      raf = requestAnimationFrame(loop);
      if (now - last < FRAME_MS) return;
      last = now;
      if (!streak && now >= nextStreak) {
        streak = makeStreak(w, h, now);
        nextStreak = now + 4000 + Math.random() * 5000;
      }
      draw(now);
    };
    const start = () => {
      if (!reduce && !raf && visible && !document.hidden) raf = requestAnimationFrame(loop);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = makeStars(w, h);
      draw(performance.now());
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      start();
    });
    io.observe(canvas);
    const onVis = () => start();
    document.addEventListener("visibilitychange", onVis);
    resize();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
