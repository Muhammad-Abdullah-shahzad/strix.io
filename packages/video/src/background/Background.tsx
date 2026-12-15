import React, { useLayoutEffect, useMemo, useRef } from "react";
import { AbsoluteFill, random, useCurrentFrame, useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import type { Theme } from "@strix/shared";
import { alpha, mix } from "../lib/color";

/**
 * Scene background: base gradient, aurora blobs (noise-driven), a faint pattern, drifting particles,
 * animated film grain and a vignette. A pure function of (absolute frame, seed, theme, size), so it
 * flows continuously across scene cuts while staying deterministic per frame.
 */
export const Background: React.FC<{
  theme: Theme;
  seed: number;
  /** Override the frame (thumbnails). Defaults to the absolute composition frame. */
  frame?: number;
  /** 0..1 — how strong the aurora is (thumbnails go a bit brighter). */
  intensity?: number;
  grain?: boolean;
  particles?: boolean;
}> = ({ theme, seed, frame: frameOverride, intensity = 1, grain = true, particles = true }) => {
  const current = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const frame = frameOverride ?? current;
  const t = frame / fps;
  const scale = Math.min(width, height) / 1080;
  const big = Math.max(width, height);

  const pattern = Math.floor(random(`bg-pattern-${seed}`) * 3);
  const angle = 140 + Math.round(random(`bg-angle-${seed}`) * 80);

  // Aurora: two bright blobs drift along the top, a deep tinted one at the bottom, one small accent
  // spark — the middle (where text sits) stays darker for contrast.
  const blobs = useMemo(
    () =>
      [
        { color: theme.accent, size: 0.46, a: 0.3, y: [0.0, 0.32] },
        { color: theme.accentAlt, size: 0.34, a: 0.13, y: [0.05, 0.4] },
        { color: mix(theme.backgroundAlt, theme.accent, 0.3), size: 0.62, a: 0.5, y: [0.72, 1.0] },
        { color: mix(theme.accent, theme.background, 0.25), size: 0.3, a: 0.16, y: [0.45, 0.8] },
      ].map((b, i) => ({
        ...b,
        x0: 0.1 + random(`blob-x-${seed}-${i}`) * 0.8,
        y0: (b.y[0] ?? 0) + random(`blob-y-${seed}-${i}`) * ((b.y[1] ?? 1) - (b.y[0] ?? 0)),
      })),
    [theme.accent, theme.accentAlt, theme.backgroundAlt, theme.background, seed],
  );

  const gradients = blobs.map((b, i) => {
    const x = b.x0 + noise2D(`bx-${seed}-${i}`, t * 0.045, i * 3.1) * 0.28;
    const y = b.y0 + noise2D(`by-${seed}-${i}`, t * 0.04, i * 7.7) * 0.22;
    const pulse = 1 + noise2D(`bs-${seed}-${i}`, t * 0.06, i) * 0.18;
    const r = Math.round(b.size * big * pulse);
    return `radial-gradient(circle ${r}px at ${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%, ${alpha(
      b.color,
      b.a * intensity,
    )} 0%, ${alpha(b.color, b.a * intensity * 0.4)} 34%, transparent 66%)`;
  });

  const grid = 56 * scale;
  const patternStyle: React.CSSProperties =
    pattern === 0
      ? {
          backgroundImage: `radial-gradient(${alpha(theme.text, 0.09)} ${1.4 * scale}px, transparent ${1.9 * scale}px)`,
          backgroundSize: `${grid}px ${grid}px`,
          backgroundPosition: `0px ${(-t * 6 * scale) % grid}px`,
        }
      : pattern === 1
        ? {
            backgroundImage: `linear-gradient(${alpha(theme.text, 0.045)} 1px, transparent 1px), linear-gradient(90deg, ${alpha(
              theme.text,
              0.045,
            )} 1px, transparent 1px)`,
            backgroundSize: `${grid * 1.5}px ${grid * 1.5}px`,
            backgroundPosition: `0px ${(-t * 8 * scale) % (grid * 1.5)}px`,
          }
        : {
            backgroundImage: `repeating-linear-gradient(135deg, ${alpha(theme.text, 0.03)} 0px, ${alpha(theme.text, 0.03)} 1px, transparent 1px, transparent ${grid / 2}px)`,
          };

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(${angle}deg, ${theme.background} 0%, ${theme.backgroundAlt} 100%)`,
        overflow: "hidden",
      }}
    >
      <AbsoluteFill style={{ backgroundImage: gradients.join(", ") }} />
      <AbsoluteFill
        style={{
          ...patternStyle,
          WebkitMaskImage: "radial-gradient(ellipse 75% 60% at 50% 42%, black 0%, transparent 100%)",
          maskImage: "radial-gradient(ellipse 75% 60% at 50% 42%, black 0%, transparent 100%)",
        }}
      />
      {particles ? (
        <Particles theme={theme} seed={seed} t={t} width={width} height={height} scale={scale} />
      ) : null}
      {grain ? <Grain seed={seed} frame={frame} scale={scale} /> : null}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 95% 75% at 50% 45%, transparent 55%, ${alpha("#000000", 0.55)} 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};

const Particles: React.FC<{
  theme: Theme;
  seed: number;
  t: number;
  width: number;
  height: number;
  scale: number;
}> = ({ theme, seed, t, width, height, scale }) => {
  const count = 16;
  return (
    <AbsoluteFill>
      {Array.from({ length: count }, (_, i) => {
        const r = (k: string) => random(`p-${k}-${seed}-${i}`);
        const speed = 0.012 + r("s") * 0.025; // fraction of height per second
        const size = (3 + r("z") * 7) * scale;
        const x = (r("x") + noise2D(`px-${seed}`, i, t * 0.08) * 0.04) * width;
        const yFrac = (r("y") - t * speed) % 1;
        const y = (yFrac < 0 ? yFrac + 1 : yFrac) * (height + 40) - 20;
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.8 + r("w") * 1.6) + r("p") * 6.28));
        const color = r("c") > 0.75 ? theme.accentAlt : r("c") > 0.3 ? theme.accent : theme.text;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: size,
              height: size,
              borderRadius: "50%",
              opacity: 0.22 * twinkle,
              background: `radial-gradient(circle, ${color} 0%, ${alpha(color, 0)} 70%)`,
              boxShadow: `0 0 ${size * 2}px ${alpha(color, 0.5)}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** Small deterministic PRNG (mulberry32) for the grain texture — seeded, never Math.random. */
function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Film grain: one noise canvas drawn once per mount (synchronously, before paint), shifted by a seeded
 * offset every 2 frames. Canvas instead of a data-URL background so the first frame never misses it.
 */
const Grain: React.FC<{ seed: number; frame: number; scale: number }> = ({ seed, frame, scale }) => {
  const { width, height } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const px = Math.max(1, Math.round(2 * scale));
  const margin = 96;
  const cw = Math.ceil(width / px) + margin;
  const ch = Math.ceil(height / px) + margin;
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(cw, ch);
    const rnd = mulberry32(Math.floor(random(`grain-${seed}`) * 2 ** 31));
    for (let i = 0; i < cw * ch; i++) {
      const v = rnd();
      const c = v > 0.5 ? 255 : 0;
      img.data[i * 4] = c;
      img.data[i * 4 + 1] = c;
      img.data[i * 4 + 2] = c;
      img.data[i * 4 + 3] = Math.round(Math.abs(v - 0.5) * 2 * 30);
    }
    ctx.putImageData(img, 0, 0);
  }, [cw, ch, seed]);
  const step = Math.floor(frame / 2);
  const ox = Math.floor(random(`gx-${seed}-${step}`) * margin) * px;
  const oy = Math.floor(random(`gy-${seed}-${step}`) * margin) * px;
  return (
    <canvas
      ref={ref}
      width={cw}
      height={ch}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: cw * px,
        height: ch * px,
        transform: `translate(${-ox}px, ${-oy}px)`,
        imageRendering: "pixelated",
        opacity: 0.6,
        pointerEvents: "none",
      }}
    />
  );
};
