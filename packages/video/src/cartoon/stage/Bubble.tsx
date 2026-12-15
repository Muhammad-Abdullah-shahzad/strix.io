import React from "react";
import type { Theme } from "@strix/shared";
import type { Rect } from "../../layout";
import { fitText, type FitResult } from "../../lib/fit";
import { FONT_INFO, fontStack, isBundledFont } from "../../font-families";
import { displayType, type TypeSpec } from "../../lib/typography";
import { FittedText } from "../../ui/text";
import { INK } from "./World";

export type BubbleKind = "say" | "think";

/** Head of an actor on screen (px). */
export type HeadAnchor = {
  /** Centre x of the head. */
  x: number;
  /** Top of the head. */
  top: number;
  /** Head radius. */
  r: number;
  /** Centre y of the head (default top + r; lower when headwear raises the top). */
  cy?: number;
  /** Which side the bubble leans to first (-1 left, 1 right). */
  lean: -1 | 1;
};

export type BubbleSize = { fit: FitResult; type: TypeSpec; w: number; h: number; padX: number; padY: number };
export type BubbleGeom = {
  box: Rect;
  tip: { x: number; y: number };
  base: { x: number; y: number };
  edge: "h" | "v";
  candidate: number;
};
export type Obstacle = { rect: Rect; weight: number };

/**
 * Bubble lettering: the theme's display face, or the look's own font (ArtPack.bubbleFont) set the way that
 * font is set for display (FONT_INFO: Inter is 800 and mixed case, Anton is capitals). The same spec is used
 * to measure and to draw.
 */
export function bubbleType(theme: Theme, fontFamily: string | null): TypeSpec {
  if (!fontFamily) return displayType(theme, { lineHeight: 1.08 });
  if (isBundledFont(fontFamily)) {
    const info = FONT_INFO[fontFamily];
    return {
      fontFamily: fontStack(fontFamily),
      fontWeight: info.displayWeight,
      letterSpacingEm: info.displayLetterSpacingEm,
      lineHeight: 1.08,
      uppercase: info.displayUppercase,
    };
  }
  return {
    fontFamily: fontStack(fontFamily),
    fontWeight: 700,
    letterSpacingEm: 0,
    lineHeight: 1.08,
    uppercase: false,
  };
}

/** Fit the bubble text and size the bubble around it. */
export function measureBubble(
  text: string,
  kind: BubbleKind,
  theme: Theme,
  opts: { maxWidth: number; maxFontSize: number; u: number; fontFamily: string | null },
): BubbleSize {
  const { u } = opts;
  const type = bubbleType(theme, opts.fontFamily);
  const padX = (kind === "think" ? 40 : 28) * u;
  const padY = (kind === "think" ? 30 : 18) * u;
  const fit = fitText({
    text,
    type,
    maxWidth: opts.maxWidth - padX * 2,
    maxHeight: opts.maxFontSize * 1.08 * 3,
    maxFontSize: opts.maxFontSize,
    minFontSize: 22 * u,
    maxLines: 3,
  });
  const h = fit.height + padY * 2;
  const w = Math.max(fit.width + padX * 2, h * 1.35);
  return { fit, type, w, h, padX, padY };
}

const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

const CANDIDATES = 5;

/** Geometry of one placement candidate: 0/1 above (leaning either way), 2/3 beside the head, 4 high above. */
export function bubbleGeom(
  c: number,
  size: BubbleSize,
  head: HeadAnchor,
  safe: Rect,
  tail: number,
): BubbleGeom & { shift: number } {
  const { w, h } = size;
  const lean = c === 1 || c === 3 ? -head.lean : head.lean;
  let x: number;
  let y: number;
  if (c === 2 || c === 3) {
    x = lean > 0 ? head.x + head.r * 1.1 + tail : head.x - head.r * 1.1 - tail - w;
    y = head.top + head.r * 0.4 - h * 0.85;
  } else {
    x = head.x - w / 2 + lean * w * 0.3;
    y = head.top - (c === 4 ? tail * 2.4 : tail) - h;
  }
  const cx = Math.min(Math.max(x, safe.x), safe.x + safe.width - w);
  const cy = Math.min(Math.max(y, safe.y), safe.y + safe.height - h);
  const box = { x: cx, y: cy, width: w, height: h };
  const hc = { x: head.x, y: head.cy ?? head.top + head.r };
  // Tail base: the point of the bubble's edge nearest the head, kept clear of the rounded corners.
  const rad = Math.min(h / 2, w / 2);
  const inX = hc.x > box.x + rad && hc.x < box.x + w - rad;
  const below = hc.y > box.y + h;
  let base: { x: number; y: number };
  let edge: "h" | "v";
  if (below || (inX && hc.y < box.y)) {
    const m = Math.min(rad * 0.9 + h * 0.18, w / 2 - 1);
    base = { x: Math.min(Math.max(hc.x, box.x + m), box.x + w - m), y: below ? box.y + h : box.y };
    edge = "h";
  } else {
    const m = Math.min(rad * 0.6, h / 2 - 1);
    base = { x: hc.x < box.x ? box.x : box.x + w, y: Math.min(Math.max(hc.y, box.y + m), box.y + h - m) };
    edge = "v";
  }
  const dx = base.x - hc.x;
  const dy = base.y - hc.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const reach = Math.min(d, head.r * 1.3);
  const tip = { x: hc.x + (dx / d) * reach, y: hc.y + (dy / d) * reach };
  return { box, tip, base, edge, candidate: c, shift: Math.hypot(cx - x, cy - y) };
}

/** Pick the candidate that keeps the bubble inside the safe area and off the obstacles (others' bubbles, faces, the card). */
export function chooseBubble(
  size: BubbleSize,
  head: HeadAnchor,
  safe: Rect,
  tail: number,
  obstacles: readonly Obstacle[],
): BubbleGeom {
  let best: (BubbleGeom & { shift: number }) | null = null;
  let bestScore = Infinity;
  for (let c = 0; c < CANDIDATES; c++) {
    const g = bubbleGeom(c, size, head, safe, tail);
    const area = size.w * size.h;
    let score = c * 0.06 + (g.shift / Math.max(1, size.h)) * 0.25;
    for (const o of obstacles) score += (overlap(g.box, o.rect) / area) * o.weight;
    const tailLen = Math.hypot(g.base.x - g.tip.x, g.base.y - g.tip.y);
    if (tailLen > tail * 3.2) score += (tailLen / (tail * 3.2) - 1) * 0.6;
    if (
      g.tip.x > g.box.x &&
      g.tip.x < g.box.x + g.box.width &&
      g.tip.y > g.box.y &&
      g.tip.y < g.box.y + g.box.height
    )
      score += 3;
    if (score < bestScore) {
      bestScore = score;
      best = g;
    }
  }
  return best as BubbleGeom;
}

const rr = (b: Rect, r: number) => {
  const { x, y, width: w, height: h } = b;
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
};

/** Bubble shape + text in screen px. `pop` scales it from the tail tip. */
export const BubbleView: React.FC<{
  kind: BubbleKind;
  size: BubbleSize;
  geom: BubbleGeom;
  theme: Theme;
  u: number;
  pop: number;
  opacity: number;
  width: number;
  height: number;
}> = ({ kind, size, geom, theme, u, pop, opacity, width, height }) => {
  const { box, tip, base, edge } = geom;
  const sw = 4.5 * u;
  const fill = "#FFFFFF";
  const shadow = { x: 5 * u, y: 7 * u };
  let outline: React.ReactNode;
  let body: React.ReactNode;
  let accent: React.ReactNode;
  if (kind === "say") {
    const r = Math.min(box.height / 2, 46 * u);
    const tw = Math.min(box.width, box.height) * 0.17;
    const e = edge === "h" ? { x: 1, y: 0 } : { x: 0, y: 1 };
    const b1 = { x: base.x - e.x * tw, y: base.y - e.y * tw };
    const b2 = { x: base.x + e.x * tw, y: base.y + e.y * tw };
    // Pull the tail's base inside the body so the fill pass covers the outline at the joint.
    const inward =
      edge === "h"
        ? { x: 0, y: base.y > box.y + box.height / 2 ? -sw * 1.5 : sw * 1.5 }
        : { x: base.x > box.x + box.width / 2 ? -sw * 1.5 : sw * 1.5, y: 0 };
    const ctrl = {
      x: (b1.x + tip.x) / 2 + (b2.x - b1.x) * 0.35,
      y: (b1.y + tip.y) / 2 + (b2.y - b1.y) * 0.35,
    };
    const tail = `M${b1.x + inward.x} ${b1.y + inward.y}Q${ctrl.x} ${ctrl.y} ${tip.x} ${tip.y}L${b2.x + inward.x} ${b2.y + inward.y}Z`;
    const rect = rr(box, r);
    accent = (
      <path d={`${rect}${tail}`} fill={theme.accent} transform={`translate(${shadow.x} ${shadow.y})`} />
    );
    outline = (
      <path d={`${rect}${tail}`} fill={INK} stroke={INK} strokeWidth={sw * 2} strokeLinejoin="round" />
    );
    body = <path d={`${rect}${tail}`} fill={fill} />;
  } else {
    // Cloud: bumps around the box perimeter, plus three shrinking dots trailing toward the head.
    const rb = Math.max(16 * u, Math.min(box.height * 0.3, 40 * u));
    const ins = rb * 0.62;
    const ix = box.x + ins;
    const iy = box.y + ins;
    const iw = Math.max(1, box.width - ins * 2);
    const ih = Math.max(1, box.height - ins * 2);
    const per = 2 * (iw + ih);
    const n = Math.max(8, Math.round(per / (rb * 1.25)));
    const bumps = Array.from({ length: n }, (_, i) => {
      let d = (i / n) * per;
      let p: { x: number; y: number };
      if (d < iw) p = { x: ix + d, y: iy };
      else if ((d -= iw) < ih) p = { x: ix + iw, y: iy + d };
      else if ((d -= ih) < iw) p = { x: ix + iw - d, y: iy + ih };
      else p = { x: ix, y: iy + ih - (d - iw) };
      return { ...p, r: rb * (0.88 + ((i * 7) % 3) * 0.1) };
    });
    const hc = tip;
    const dots = [0.18, 0.5, 0.82].map((t, i) => ({
      x: base.x + (hc.x - base.x) * t,
      y: base.y + (hc.y - base.y) * t,
      r: rb * [0.5, 0.36, 0.24][i]!,
    }));
    const circles = (extra: number, color: string, dx = 0, dy = 0) => (
      <g fill={color} transform={dx || dy ? `translate(${dx} ${dy})` : undefined}>
        <rect x={ix} y={iy} width={iw} height={ih} rx={rb * 0.4} />
        {bumps.map((b, i) => (
          <circle key={i} cx={b.x} cy={b.y} r={b.r + extra} />
        ))}
        {dots.map((b, i) => (
          <circle key={`d${i}`} cx={b.x} cy={b.y} r={b.r + extra} />
        ))}
      </g>
    );
    accent = circles(0, theme.accent, shadow.x, shadow.y);
    outline = circles(sw, INK);
    body = circles(0, fill);
  }
  const ox = tip.x;
  const oy = tip.y;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width,
        height,
        transform: `scale(${pop})`,
        transformOrigin: `${ox}px ${oy}px`,
        opacity,
      }}
    >
      <svg
        width={width}
        height={height}
        style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
      >
        {accent}
        {outline}
        {body}
      </svg>
      <div
        style={{
          position: "absolute",
          left: box.x,
          top: box.y,
          width: box.width,
          height: box.height,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <FittedText fit={size.fit} type={size.type} color={INK} />
      </div>
    </div>
  );
};
