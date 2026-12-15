import React from "react";
import { Easing } from "remotion";
import type { Theme } from "@strix/shared";
import type { FitResult } from "../lib/fit";
import { blurFilter, lerp } from "../lib/motion";
import { mix } from "../lib/color";
import type { TypeSpec } from "../lib/typography";

export type WordInfo = { index: number; word: string; line: number; col: number };

/**
 * Renders a fitText() result: one nowrap row per line, one inline-block span per word, so every word
 * can be animated on its own without changing the layout.
 */
export const FittedText: React.FC<{
  fit: FitResult;
  type: TypeSpec;
  color?: string;
  align?: "left" | "center" | "right";
  wordStyle?: (w: WordInfo) => React.CSSProperties | undefined;
  /** Custom content for a word (defaults to the word itself). */
  renderWord?: (w: WordInfo) => React.ReactNode;
  style?: React.CSSProperties;
  lineStyle?: (line: number) => React.CSSProperties | undefined;
}> = ({ fit, type, color, align = "center", wordStyle, renderWord, style, lineStyle }) => (
  <div
    style={{
      fontFamily: type.fontFamily,
      fontWeight: type.fontWeight,
      fontSize: fit.fontSize,
      letterSpacing: `${type.letterSpacingEm}em`,
      lineHeight: `${fit.lineHeightPx}px`,
      color,
      textAlign: align,
      ...style,
    }}
  >
    {fit.lines.map((line, li) => (
      <div key={li} style={{ whiteSpace: "nowrap", height: fit.lineHeightPx, ...lineStyle?.(li) }}>
        {line.map((wi, col) => {
          const word = fit.words[wi] ?? "";
          return (
            <React.Fragment key={wi}>
              {col > 0 ? " " : null}
              <span style={{ display: "inline-block", ...wordStyle?.({ index: wi, word, line: li, col }) }}>
                {renderWord ? renderWord({ index: wi, word, line: li, col }) : word}
              </span>
            </React.Fragment>
          );
        })}
      </div>
    ))}
  </div>
);

/** React Bits-style "BlurText" entrance for one word, as a pure function of the frame. */
export function blurIn(
  frame: number,
  delay: number,
  opts: { distanceEm?: number; blurPx?: number; duration?: number } = {},
): React.CSSProperties {
  const f = frame - delay;
  const d = opts.duration ?? 10;
  const opacity = lerp(f, [0, d * 0.55], [0, 1]);
  const blur = lerp(f, [0, d], [opts.blurPx ?? 14, 0], Easing.out(Easing.cubic));
  const y = lerp(f, [0, d], [opts.distanceEm ?? 0.35, 0], Easing.out(Easing.back(1.6)));
  return { opacity, filter: blurFilter(blur), transform: `translateY(${y.toFixed(4)}em)` };
}

/**
 * Accent gradient text with a periodic "shiny" sweep (React Bits ShinyText/GradientText, frame-driven).
 * Padding keeps glyph overhangs inside the clipped background.
 */
export function shinyText(
  theme: Theme,
  frame: number,
  fps: number,
  opts: { start?: number; periodSec?: number; base?: string } = {},
): React.CSSProperties {
  const period = Math.round((opts.periodSec ?? 3.2) * fps);
  const sweep = Math.round(0.9 * fps);
  const t = Math.max(0, frame - (opts.start ?? 0));
  const cycle = t % period;
  const pos = lerp(cycle, [0, sweep], [100, 0], Easing.inOut(Easing.cubic));
  const base = opts.base ?? theme.accent;
  const hi = mix(base, "#ffffff", 0.6);
  const warm = mix(base, theme.accentAlt, 0.3);
  return {
    backgroundImage: `linear-gradient(100deg, ${base} 0%, ${warm} 30%, ${base} 42%, ${hi} 50%, ${base} 58%, ${warm} 75%, ${base} 100%)`,
    backgroundSize: "300% 100%",
    backgroundPosition: `${pos}% 50%`,
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    color: "transparent",
    WebkitTextFillColor: "transparent",
    padding: "0.1em 0.06em",
    margin: "-0.1em -0.06em",
  };
}

/** Index of the word to highlight in a title: the longest "content" word (ties → later). */
export function pickHighlightWord(words: readonly string[]): number {
  const stop = new Set([
    "the",
    "a",
    "an",
    "and",
    "or",
    "of",
    "to",
    "in",
    "on",
    "for",
    "with",
    "why",
    "how",
    "what",
    "is",
    "was",
    "it",
    "its",
    "this",
    "that",
    "really",
  ]);
  let best = -1;
  let bestLen = 0;
  words.forEach((w, i) => {
    const clean = w.replace(/[^\p{L}\p{N}]/gu, "");
    if (stop.has(clean.toLowerCase())) return;
    if (clean.length >= bestLen) {
      best = i;
      bestLen = clean.length;
    }
  });
  return best >= 0 ? best : Math.max(0, words.length - 1);
}
