"use client";

/**
 * The wave-text rings in the black half of log-in, sign-up and onboarding (the model and its motion are in
 * wave-rings-model.ts). One canvas at the display's frame rate, stopped while the tab is hidden or the panel
 * is off screen, the pixel ratio capped at 2. Each letter is drawn once per size and colour into a small
 * bitmap and then only stamped each frame (drawImage), which is far cheaper than fillText for every letter. Under reduced motion it draws one still frame with
 * every letter home. `heat` (0–1) brightens the rings, e.g. while a form is sending.
 */
import { useEffect, useRef } from "react";
import {
  ASSEMBLED,
  assembly,
  buildLetters,
  buildRings,
  driftEnvelope,
  inDrift,
  nextDrift,
  seeded,
  wave,
  type Drift,
  type Letter,
  type Ring,
} from "./wave-rings-model";

const WHITE = "#ffffff";
/** Letters on a wave's crest take a little of the brand blue. */
const CREST = "#b9c9ff";

/** A letter drawn once, in device pixels, centred on its middle. */
interface Glyph {
  img: HTMLCanvasElement;
  half: number;
  halfH: number;
}

export function WaveRings({ heat = 0.3, className }: { heat?: number; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heatRef = useRef(heat);
  useEffect(() => {
    heatRef.current = heat;
  }, [heat]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const family = getComputedStyle(canvas).fontFamily || "ui-monospace, monospace";
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rings: Ring[] = [];
    let letters: Letter[] = [];
    let drifts: Drift[] = [];
    const rand = seeded(23);
    let nextDriftAt = ASSEMBLED + 1.5;
    let t = 0;
    let glow = heatRef.current;
    let frame = 0;
    let last = 0;
    let onScreen = true;
    let glyphs = new Map<string, Glyph>();

    const glyph = (char: string, size: number, color: string): Glyph => {
      const key = `${size}|${color}|${char}`;
      let g = glyphs.get(key);
      if (g) return g;
      const font = `${size}px ${family}`;
      ctx.font = font;
      const w = Math.ceil((ctx.measureText(char).width + 4) * dpr);
      const h = Math.ceil(size * 1.5 * dpr);
      const img = document.createElement("canvas");
      img.width = Math.max(1, w);
      img.height = Math.max(1, h);
      const gctx = img.getContext("2d")!;
      gctx.scale(dpr, dpr);
      gctx.font = font;
      gctx.textAlign = "center";
      gctx.textBaseline = "middle";
      gctx.fillStyle = color;
      gctx.fillText(char, w / dpr / 2, h / dpr / 2);
      g = { img, half: img.width / 2, halfH: img.height / 2 };
      glyphs.set(key, g);
      return g;
    };

    const layout = () => {
      const box = canvas.getBoundingClientRect();
      width = box.width;
      height = box.height;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const widths = new Map<number, number>();
      rings = buildRings(width, height, (size) => {
        const key = Math.round(size * 10);
        let w = widths.get(key);
        if (w === undefined) {
          ctx.font = `${size}px ${family}`;
          w = ctx.measureText("M").width;
          widths.set(key, w);
        }
        return w;
      });
      // Spaces draw nothing: leave them out of the per-frame loop.
      letters = buildLetters(rings, width, height).filter((l) => rings[l.ring]!.chars[l.index] !== " ");
      drifts = [];
      glyphs = new Map();
    };

    const draw = (still: boolean) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cx = width / 2;
      const cy = height / 2;
      const time = still ? ASSEMBLED + 4 : t;
      glow += (heatRef.current - glow) * 0.08;
      const boost = 0.85 + 0.5 * glow;
      for (const l of letters) {
        const ring = rings[l.ring]!;
        const slots = ring.chars.length;
        const angle = ring.offset + (l.index / slots) * Math.PI * 2 + ring.spin * time;
        const w = wave(ring.radius, angle, time);
        const radius = ring.radius + w * (2 + 5 * ring.depth);
        let x = cx + Math.cos(angle) * radius;
        let y = cy + Math.sin(angle) * radius;
        let turn = angle + Math.PI / 2;
        let alpha = ring.alpha * (0.7 + 0.3 * (w + 1)) * boost;

        const home = still ? 1 : assembly(l, time);
        if (home < 1) {
          x += (1 - home) * l.sx;
          y += (1 - home) * l.sy;
          turn += (1 - home) * l.spin;
          alpha *= home;
        }
        if (!still)
          for (const d of drifts) {
            const along = inDrift(d, l.ring, l.index, slots);
            if (along === null) continue;
            // The run peels off in order and comes back in order.
            const e = driftEnvelope(((time - d.start) / d.duration - along * 0.18) / 0.82);
            if (e === 0) continue;
            const out = e * d.reach;
            x += Math.cos(angle + d.lean) * out;
            y += Math.sin(angle + d.lean) * out;
            turn += e * d.lean * 1.6;
            alpha *= 1 - 0.45 * e;
          }
        if (alpha < 0.01) continue;

        ctx.globalAlpha = Math.min(0.92, alpha);
        const g = glyph(ring.chars[l.index]!, ring.fontSize, w > 0.86 && ring.depth > 0.3 ? CREST : WHITE);
        const cos = Math.cos(turn);
        const sin = Math.sin(turn);
        ctx.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
        ctx.drawImage(g.img, -g.half, -g.halfH);
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      // A long gap (the tab was away) doesn't jump the motion ahead.
      t += last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (t >= nextDriftAt) {
        drifts = drifts.filter((d) => t < d.start + d.duration);
        const d = drifts.length < 3 ? nextDrift(rings, t, rand) : null;
        if (d) drifts.push(d);
        nextDriftAt = t + 1.4 + rand() * 2.6;
      }
      draw(false);
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    };
    const sync = () => {
      const still = motionQuery.matches;
      if (still || document.hidden || !onScreen) {
        stop();
        if (still) draw(true);
      } else if (!frame) frame = requestAnimationFrame(tick);
    };

    const resize = new ResizeObserver(() => {
      layout();
      draw(motionQuery.matches);
    });
    resize.observe(canvas);
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = !!entry?.isIntersecting;
      sync();
    });
    seen.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    motionQuery.addEventListener("change", sync);
    layout();
    sync();
    // Letters drawn before the web font arrived would keep the fallback face: draw them again once it has.
    void document.fonts?.ready.then(() => {
      glyphs = new Map();
    });

    return () => {
      stop();
      resize.disconnect();
      seen.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motionQuery.removeEventListener("change", sync);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className={className} />;
}
