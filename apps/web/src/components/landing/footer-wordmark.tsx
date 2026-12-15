"use client";

/**
 * The footer's giant "strix": the word rendered in Inter to an offscreen canvas, sampled into thousands of
 * tiny white specks (denser on the letters' edges, each nudged a little) that twinkle on their own clocks.
 * When it first comes into view the specks assemble from a scattered cloud; after that the cursor pushes
 * nearby specks away and they spring back (particle-field.ts `stepDots`). The bottom of the word fades
 * into the black (CSS mask). It only animates while on screen; with reduced motion it is drawn once, still.
 */
import { useEffect, useRef } from "react";
import { Dots, Pixels, assembled, stepDots, type Physics } from "./particle-field";

const WORD = "strix";
const MAX_SPECKS = 16000;

function sample(width: number, family: string): { dots: Dots; height: number } {
  const probe = document.createElement("canvas").getContext("2d")!;
  let size = 100;
  probe.font = `500 ${size}px ${family}`;
  const m0 = probe.measureText(WORD);
  const ink0 = m0.actualBoundingBoxRight + m0.actualBoundingBoxLeft;
  size = (size * width * 0.985) / ink0;
  probe.font = `500 ${size}px ${family}`;
  const m = probe.measureText(WORD);
  const ascent = Math.ceil(m.actualBoundingBoxAscent);
  const descent = Math.ceil(Math.max(0, m.actualBoundingBoxDescent));
  const height = ascent + descent + 4;

  const off = document.createElement("canvas");
  off.width = Math.ceil(width);
  off.height = height;
  const ctx = off.getContext("2d", { willReadFrequently: true })!;
  ctx.font = `500 ${size}px ${family}`;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "alphabetic";
  const left = (width - (m.actualBoundingBoxRight + m.actualBoundingBoxLeft)) / 2 + m.actualBoundingBoxLeft;
  ctx.fillText(WORD, left, ascent + 2);
  const { data } = ctx.getImageData(0, 0, off.width, off.height);
  const filled = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < off.width && y < off.height && data[(y * off.width + x) * 4 + 3]! > 120;

  // A step that keeps the count near MAX_SPECKS whatever the width.
  const step = Math.max(2, Math.round(width / 520));
  const edgeReach = step * 2;
  const out: number[] = [];
  for (let y = 0; y < off.height; y += step) {
    for (let x = 0; x < off.width; x += step) {
      if (!filled(x, y)) continue;
      const edge =
        !filled(x - edgeReach, y) ||
        !filled(x + edgeReach, y) ||
        !filled(x, y - edgeReach) ||
        !filled(x, y + edgeReach);
      if (!edge && Math.random() > 0.6) continue;
      out.push(
        x + (Math.random() - 0.5) * step * 1.6,
        y + (Math.random() - 0.5) * step * 1.6,
        (edge ? 0.9 : 0.7) + Math.random() * (edge ? 1.1 : 0.9),
        (edge ? 0.7 : 0.45) + Math.random() * 0.3,
        Math.random() * Math.PI * 2,
        0.6 + Math.random() * 2.2,
      );
    }
  }
  // Too many on a huge screen: thin evenly.
  const total = out.length / 6;
  const keep = Math.min(1, MAX_SPECKS / total);
  const picked: number[] = [];
  for (let k = 0; k < total; k++) if (keep === 1 || Math.random() < keep) picked.push(k);
  const dots = new Dots(picked.length);
  picked.forEach((k, i) => {
    dots.hx[i] = out[k * 6]!;
    dots.hy[i] = out[k * 6 + 1]!;
    dots.r[i] = out[k * 6 + 2]!;
    dots.a[i] = out[k * 6 + 3]!;
    dots.phase[i] = out[k * 6 + 4]!;
    dots.speed[i] = out[k * 6 + 5]!;
  });
  // The assembly: each speck starts up to ~a third of the width away and leaves a little after the
  // ones to its left, so the word gathers in a soft sweep.
  dots.scatter(Math.random, width * 0.04, width * 0.3, 0.25);
  for (let i = 0; i < dots.n; i++) dots.delay[i] = dots.delay[i]! + (dots.hx[i]! / width) * 0.45;
  return { dots, height };
}

/** The wordmark: a gentle push (owner, 2026-12-15), a little wider than the icons'; the letters stay readable. */
const PHYS: Physics = { radius: 70, force: 2200, spring: 90, damping: 10 };
const ASSEMBLE = 1.6;

export function FooterWordmark() {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = wrap.current;
    const cv = canvas.current;
    if (!box || !cv) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let dots = new Dots(0);
    const pixels = new Pixels();
    let raf = 0;
    let visible = false;
    let alive = true;
    let born = NaN;
    let last = 0;
    let px = NaN;
    let py = NaN;

    const draw = (now: number) => {
      // A canvas this wide is drawn at up to 1.5x: the specks look the same and it stays at 60fps.
      if (!pixels.begin(cv, 1.5)) return;
      const s = now / 1000;
      const dt = Math.min(1 / 30, Math.max(0, s - last));
      last = s;
      let mx = NaN;
      let my = NaN;
      if (!still && !Number.isNaN(px)) {
        const r = cv.getBoundingClientRect();
        mx = px - r.left;
        my = py - r.top;
      }
      if (!still) stepDots(dots, 0, 0, 1, mx, my, dt, PHYS);
      const since = still ? Infinity : Number.isNaN(born) ? -1 : s - born;
      const done = since > ASSEMBLE + 0.8;
      for (let i = 0; i < dots.n; i++) {
        const e = done ? 1 : assembled(dots, i, since, ASSEMBLE);
        if (e <= 0) continue;
        const ox = dots.ox[i]!;
        const oy = dots.oy[i]!;
        const tw = still
          ? 0.8
          : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s * dots.speed[i]! + dots.phase[i]!)) ** 2;
        const flare = ox === 0 && oy === 0 ? 0 : Math.min(0.5, (Math.abs(ox) + Math.abs(oy)) / 60);
        const x = dots.hx[i]! + ox + dots.sx[i]! * (1 - e);
        const y = dots.hy[i]! + oy + dots.sy[i]! * (1 - e);
        pixels.dot(x, y, dots.r[i]!, Math.min(1, dots.a[i]! * (tw + flare) * e));
      }
      pixels.end();
    };
    const loop = (t: number) => {
      draw(t);
      if (visible && alive && !still && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      last = performance.now() / 1000;
      if (still) draw(0);
      else raf = requestAnimationFrame(loop);
    };

    const build = () => {
      const width = box.clientWidth;
      if (!width) return;
      const family = getComputedStyle(box).fontFamily || "sans-serif";
      const res = sample(width, family);
      dots = res.dots;
      cv.style.height = `${res.height}px`;
      start();
    };

    const move = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
    };
    const leave = () => {
      px = py = NaN;
    };
    const wake = () => {
      if (visible && !document.hidden) start();
    };

    let lastWidth = 0;
    const ro = new ResizeObserver(() => {
      if (box.clientWidth === lastWidth) return;
      lastWidth = box.clientWidth;
      build();
    });
    const io = new IntersectionObserver(
      ([e]) => {
        visible = Boolean(e?.isIntersecting);
        // The specks gather once, when enough of the word is on screen.
        if (e && e.intersectionRatio >= 0.35 && Number.isNaN(born)) born = performance.now() / 1000;
        if (visible) start();
        else cancelAnimationFrame(raf);
      },
      { threshold: [0, 0.35] },
    );
    void document.fonts.ready.then(() => {
      if (!alive) return;
      ro.observe(box);
      io.observe(cv);
    });
    if (!still) {
      box.addEventListener("pointermove", move);
      box.addEventListener("pointerleave", leave);
    }
    document.addEventListener("visibilitychange", wake);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", wake);
    };
  }, []);

  return (
    <div ref={wrap} aria-hidden className="lp-foot-word">
      <canvas ref={canvas} className="block w-full" />
    </div>
  );
}
