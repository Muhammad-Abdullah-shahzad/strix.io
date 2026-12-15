"use client";
/**
 * Section 4, "Real videos, on the AI you already use", laid out like akai.run's models section: a one-line
 * title, then a wide field of six marks scattered across it, each drawn as a dotted
 * outline of glittering particles (Gemini's in its own blue-to-rose colours), and the three blocks in a
 * column on the right. The marks assemble when the section comes into view, their dots move a little away
 * from the cursor and spring back, and each has a card on hover or focus.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Screen } from "./screen";
import { SplitChars } from "./split-chars";
import { MODEL_ICONS } from "./models-icons";
import { mountField, sampleIcon, type Placed } from "./particle-field";
import { useMedia } from "./how-media";
import "./models.css";

const BLOCKS = [
  {
    title: "Runs on your own AI",
    body: "Strix writes and plans every video through the Claude Code, Codex or Gemini account you already have, so there's no second AI subscription to pay for. Switch to another one in Settings at any time.",
  },
  {
    title: "Posts itself to YouTube",
    body: "Connect your channel once. Strix writes the title, description and tags, uploads on the day you planned, and marks it on your calendar. A month of Shorts goes out without you opening YouTube.",
  },
  {
    title: "Every frame made for your script",
    body: "No stock clips or recycled footage. Strix's seven styles, from motion graphics to 3D cartoons, are drawn in code to match what each line says, so every video is your own.",
  },
];

export function Models() {
  return (
    <Screen id="ai" label="ai-title" className="models-screen">
      <div className="models-grid">
        <div className="models-head">
          <h2 id="ai-title" className="models-title lp-h2 lp-title lp-reveal">
            <SplitChars text="Real videos, on the AI you already use" />
          </h2>
        </div>
        <ParticleField />
        <div className="models-blocks">
          {BLOCKS.map((b, i) => (
            <div
              key={b.title}
              data-reveal
              style={{ "--reveal-delay": `${0.15 + i * 0.14}s` } as CSSProperties}
            >
              <h3 className="models-block-title">{b.title}</h3>
              <p className="lp-body models-block-body">{b.body}</p>
            </div>
          ))}
        </div>
      </div>
    </Screen>
  );
}

type Layout = {
  size: number;
  height: number;
  /** Centres in px, and where each mark's card opens. */
  at: { x: number; y: number; below: boolean; edge: "" | "start" | "end" }[];
};

/**
 * Where the marks sit on wide screens, as shares of the field's width (x) and height (y): scattered like
 * akai.run's model logos rather than in rows, in the order of MODEL_ICONS (YouTube, Claude, the play
 * ring, Codex, the clapper, Gemini).
 */
const SCATTER: Record<string, [number, number]> = {
  codex: [0.16, 0.27],
  gemini: [0.47, 0.19],
  youtube: [0.82, 0.29],
  clapper: [0.57, 0.59],
  claude: [0.3, 0.75],
  play: [0.86, 0.78],
};
/** The field's height as a share of its width. */
const ASPECT = 0.64;

/** Wide screens: the scatter above. Phones: an even 2 x 3 grid, centred. */
function layout(width: number, phone: boolean): Layout {
  if (!phone) {
    const size = Math.round(Math.min(240, Math.max(120, width * 0.22)));
    const height = Math.round(width * ASPECT);
    return {
      size,
      height,
      at: MODEL_ICONS.map((icon) => {
        const [fx, fy] = SCATTER[icon.id] ?? [0.5, 0.5];
        return {
          x: fx * width,
          y: fy * height,
          below: fy < 0.5,
          edge: fx < 0.25 ? "start" : fx > 0.75 ? "end" : "",
        };
      }),
    };
  }
  const gap = 0.32;
  const size = Math.round(Math.min(130, width / (2 + gap) - 8));
  const cell = size * (1 + gap);
  const left = (width - cell - size) / 2;
  return {
    size,
    height: Math.round(2 * cell + size + 32),
    at: MODEL_ICONS.map((_, i) => ({
      x: left + size / 2 + (i % 2) * cell,
      y: 16 + size / 2 + Math.floor(i / 2) * cell,
      below: i < 2,
      edge: i % 2 ? "end" : "start",
    })),
  };
}

/** Gemini's dots run blue to violet to rose, bottom-left to top-right, as in its logo (0xBBGGRR). */
function geminiTint(x: number, y: number): number {
  const t = Math.min(1, Math.max(0, 0.5 + (x - y) * 0.9));
  const stops = [
    [0x4f, 0x7c, 0xff],
    [0x9b, 0x72, 0xcb],
    [0xe0, 0x6c, 0x8a],
  ];
  const k = t * 2;
  const i = Math.min(1, Math.floor(k));
  const f = k - i;
  const [a, b] = [stops[i]!, stops[i + 1]!];
  const c = a.map((v, j) => Math.round(v + (b[j]! - v) * f));
  return (c[2]! << 16) | (c[1]! << 8) | c[0]!;
}

function ParticleField() {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const placed = useRef<Placed[]>([]);
  const field = useRef<ReturnType<typeof mountField> | null>(null);
  const phone = useMedia("(max-width: 767px)");
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const grid = useMemo(() => layout(width, phone), [width, phone]);

  // Sample every mark once and start drawing.
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    placed.current = MODEL_ICONS.map((icon, i) => ({
      cx: 0,
      cy: 0,
      size: 0,
      dots: sampleIcon(icon.draw, 11 + i * 97, {
        outline: true,
        tint: icon.id === "gemini" ? geminiTint : undefined,
      }),
      seed: i * 1.7,
      lit: 0,
      breathe: 0,
    }));
    const f = mountField(c, placed.current, still);
    field.current = f;
    return () => {
      f.stop();
      field.current = null;
    };
  }, [still]);

  // The marks follow the field's width.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Positions, sizes, the hovered mark's glow and the focused mark's breathing go to the canvas.
  useEffect(() => {
    MODEL_ICONS.forEach((icon, i) => {
      const p = placed.current[i];
      const at = grid.at[i];
      if (!p || !at) return;
      p.cx = at.x;
      p.cy = at.y;
      p.size = grid.size;
      p.lit = hover === icon.id || focus === icon.id ? 1 : 0;
      p.breathe = focus === icon.id ? 1 : 0;
    });
    field.current?.redraw();
  }, [grid, hover, focus, still]);

  const open = hover ?? focus;
  return (
    <div
      ref={box}
      className="models-field"
      style={width ? { height: grid.height } : undefined}
      onPointerMove={(e) => field.current?.point(e.clientX, e.clientY)}
      onPointerLeave={() => field.current?.point(NaN, NaN)}
    >
      <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
      {MODEL_ICONS.map((icon, i) => {
        const at = grid.at[i]!;
        const below = at.below;
        const edge = at.edge ? `models-tip-${at.edge}` : "";
        return (
          <div
            key={icon.id}
            role="img"
            aria-label={`${icon.name}: ${icon.line}`}
            tabIndex={0}
            className="models-hot lp-focus"
            style={{ left: at.x, top: at.y, width: grid.size, height: grid.size }}
            onMouseEnter={() => setHover(icon.id)}
            onMouseLeave={() => setHover((h) => (h === icon.id ? null : h))}
            onFocus={() => setFocus(icon.id)}
            onBlur={() => setFocus((h) => (h === icon.id ? null : h))}
          >
            <AnimatePresence>
              {open === icon.id && (
                <motion.div
                  aria-hidden
                  className={`models-tip ${below ? "models-tip-below" : "models-tip-above"} ${edge}`}
                  initial={{ opacity: 0, y: below ? -6 : 6, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: below ? -4 : 4, filter: "blur(4px)" }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span className="flex items-center gap-2">
                    <icon.Logo />
                    <span className="text-[14px] text-[var(--lp-paper)]">{icon.name}</span>
                  </span>
                  <span className="mt-1.5 block text-[13px] leading-snug text-[var(--lp-ink-55)]">
                    {icon.line}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
