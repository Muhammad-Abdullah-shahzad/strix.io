/**
 * Interior sets: palace (throne hall), office, classroom, lab, factory, home.
 * Layers: sky + far (the view through the windows) · back wall with window holes and the furniture
 * against it (depth 0.75) · floor (depth 1) · foreground corners.
 */
import React from "react";
import { buildSky, flame, hangingBanner, smoke } from "./anim";
import { backWall, floor, windowView, type Opening } from "./common";
import { INK, mixHex, mod, n1, polyD, range, type Pt } from "./kit";
import { bush, column, vGrad, type Ctx } from "./shapes";
import type { Built, SetBuilder } from "./types";

const WALL_DEPTH = 0.75;
const ink = (c: Ctx, w = 1) => ({
  stroke: INK,
  strokeWidth: n1(c.g.sw * w),
  strokeLinejoin: "round" as const,
  strokeLinecap: "round" as const,
});

/** The view outside is only seen through the windows: paint the sky and far layers down to just below them. */
const viewClip = (c: Ctx, lowestWindowBottom: number) => ({
  sky: lowestWindowBottom + c.g.pp * 0.45,
  far: lowestWindowBottom + c.g.pp * 0.45,
});

/** Room metrics: floor line on the wall (F), furniture scale (K), ceiling. */
function room(c: Ctx, ceilingPP = 2.7) {
  const { g } = c;
  const F = g.back;
  const K = g.pp * 0.86;
  const ceil = F - g.pp * ceilingPP;
  return { F, K, ceil, showCeil: ceil > g.y0 + g.pp * 0.05 };
}

/** Evenly placed openings across the wall, skipping the centre band if asked. */
function windowRow(
  c: Ctx,
  top: number,
  bottom: number,
  w: number,
  gap: number,
  o: { arch?: boolean; skipCentre?: number } = {},
): Opening[] {
  const { g } = c;
  const out: Opening[] = [];
  const step = w + gap;
  const n = Math.ceil((g.x1 - g.x0) / step) + 2;
  for (let i = -n; i <= n; i++) {
    const x = g.cx + i * step - w / 2;
    if (x + w < g.x0 || x > g.x1) continue;
    if (o.skipCentre && Math.abs(x + w / 2 - g.cx) < o.skipCentre) continue;
    out.push({ x, y: top, w, h: bottom - top, arch: o.arch });
  }
  return out;
}

/** A desk with a monitor (screen drawn separately so it can flicker). Returns the node and the screen rect. */
function desk(c: Ctx, key: string, x: number, F: number, K: number, d: number) {
  const { P } = c;
  const w = K * 0.75;
  const topY = F - K * 0.38;
  const scr = { x: x - K * 0.17, y: topY - K * 0.33, w: K * 0.34, h: K * 0.22 };
  const node = (
    <g key={key}>
      <rect
        x={n1(x - w / 2 + K * 0.03)}
        y={n1(topY)}
        width={n1(K * 0.035)}
        height={n1(K * 0.38 + 4)}
        fill={P.shd("#8E97A6", d)}
      />
      <rect
        x={n1(x + w / 2 - K * 0.065)}
        y={n1(topY)}
        width={n1(K * 0.035)}
        height={n1(K * 0.38 + 4)}
        fill={P.shd("#8E97A6", d)}
      />
      <rect
        x={n1(x + w * 0.05)}
        y={n1(topY + K * 0.03)}
        width={n1(w * 0.38)}
        height={n1(K * 0.25)}
        fill={P.lit("#C9CED6", d)}
      />
      <rect
        x={n1(x + w * 0.31)}
        y={n1(topY + K * 0.03)}
        width={n1(w * 0.12)}
        height={n1(K * 0.25)}
        fill={P.shd("#C9CED6", d)}
      />
      <path
        d={`M${n1(x + w * 0.12)},${n1(topY + K * 0.11)}h${n1(w * 0.14)}M${n1(x + w * 0.12)},${n1(topY + K * 0.2)}h${n1(w * 0.14)}`}
        stroke={P.shd("#C9CED6", d)}
        strokeWidth={n1(K * 0.012)}
      />
      <rect
        x={n1(x - w / 2)}
        y={n1(topY - K * 0.03)}
        width={n1(w)}
        height={n1(K * 0.04)}
        fill={P.lit("#E8DCC8", d)}
      />
      <rect
        x={n1(x - w / 2)}
        y={n1(topY + K * 0.01)}
        width={n1(w)}
        height={n1(K * 0.015)}
        fill={P.shd("#E8DCC8", d)}
      />
      <rect
        x={n1(x - K * 0.02)}
        y={n1(topY - K * 0.1)}
        width={n1(K * 0.04)}
        height={n1(K * 0.08)}
        fill={P.shd("#3E4654", d)}
      />
      <rect
        x={n1(x - K * 0.08)}
        y={n1(topY - K * 0.045)}
        width={n1(K * 0.16)}
        height={n1(K * 0.018)}
        fill={P.shd("#3E4654", d)}
      />
      <rect
        x={n1(scr.x - K * 0.015)}
        y={n1(scr.y - K * 0.015)}
        width={n1(scr.w + K * 0.03)}
        height={n1(scr.h + K * 0.03)}
        rx={n1(K * 0.01)}
        fill={P.lit("#2E3440", d)}
      />
      {/* chair */}
      <rect
        x={n1(x - w * 0.36)}
        y={n1(F - K * 0.52)}
        width={n1(K * 0.2)}
        height={n1(K * 0.24)}
        rx={n1(K * 0.04)}
        fill={P.lit("#3E4A5E", d)}
      />
      <rect
        x={n1(x - w * 0.4)}
        y={n1(F - K * 0.27)}
        width={n1(K * 0.26)}
        height={n1(K * 0.05)}
        rx={n1(K * 0.02)}
        fill={P.shd("#3E4A5E", d)}
      />
      <rect
        x={n1(x - w * 0.36 + K * 0.08)}
        y={n1(F - K * 0.22)}
        width={n1(K * 0.03)}
        height={n1(K * 0.2)}
        fill={P.shd("#3E4654", d)}
      />
    </g>
  );
  return { node, scr };
}

/** Glowing screen with lines that scroll; `kind` picks the content. */
function screen(
  c: Ctx,
  key: string,
  s: { x: number; y: number; w: number; h: number },
  f: number,
  fps: number,
  d: number,
  kind: "code" | "chart" | "wave",
  tint = "#5EC8E8",
) {
  const { P, r, accent } = c;
  const t = f / fps;
  const flick = 0.92 + 0.08 * Math.sin(t * 9 + r(`${key}p`) * 6) * Math.sin(t * 2.3);
  const bg = P.glow(mixHex("#18263A", tint, 0.18), d);
  const fg = P.glow(tint, d);
  const parts: React.ReactNode[] = [
    <rect key="bg" x={n1(s.x)} y={n1(s.y)} width={n1(s.w)} height={n1(s.h)} fill={bg} />,
  ];
  if (kind === "code") {
    const lines = 6;
    const off = mod(t * 0.6, 1);
    for (let i = 0; i < lines; i++) {
      const y = s.y + s.h * ((i + 1 - off) / (lines + 0.5));
      if (y < s.y + s.h * 0.08 || y > s.y + s.h * 0.92) continue;
      const row = Math.floor(t * 0.6) + i;
      const w = s.w * (0.25 + 0.55 * r(`${key}l${row}`));
      parts.push(
        <rect
          key={`l${i}`}
          x={n1(s.x + s.w * (0.08 + 0.08 * (row % 3)))}
          y={n1(y)}
          width={n1(w)}
          height={n1(Math.max(1.5, s.h * 0.06))}
          rx={n1(s.h * 0.03)}
          fill={i % 3 === 1 ? P.glow(accent, d) : fg}
          opacity={0.85}
        />,
      );
    }
  } else if (kind === "chart") {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const hgt = s.h * (0.25 + 0.5 * r(`${key}b${i}`) + 0.06 * Math.sin(t * 1.5 + i));
      parts.push(
        <rect
          key={`b${i}`}
          x={n1(s.x + s.w * (0.1 + i * 0.17))}
          y={n1(s.y + s.h * 0.88 - hgt)}
          width={n1(s.w * 0.11)}
          height={n1(hgt)}
          fill={i === 3 ? P.glow(accent, d) : fg}
          opacity={0.9}
        />,
      );
    }
  } else {
    const pts: string[] = [];
    for (let i = 0; i <= 24; i++) {
      const k = i / 24;
      pts.push(
        `${n1(s.x + s.w * (0.05 + 0.9 * k))},${n1(s.y + s.h * (0.5 - 0.3 * Math.sin(k * 9 - t * 3) * Math.sin(k * 3.1)))}`,
      );
    }
    parts.push(
      <polyline
        key="w"
        points={pts.join(" ")}
        fill="none"
        stroke={fg}
        strokeWidth={n1(Math.max(1.5, s.h * 0.05))}
      />,
    );
    const sx = s.x + s.w * mod(t * 0.25, 1);
    parts.push(
      <rect
        key="scan"
        x={n1(sx)}
        y={n1(s.y)}
        width={n1(Math.max(1.5, s.w * 0.01))}
        height={n1(s.h)}
        fill={P.glow(accent, d)}
        opacity={0.7}
      />,
    );
  }
  return (
    <g key={key} opacity={n1(flick * 100) / 100}>
      {parts}
      {P.night ? (
        <rect
          x={n1(s.x - s.w * 0.3)}
          y={n1(s.y - s.h * 0.4)}
          width={n1(s.w * 1.6)}
          height={n1(s.h * 1.8)}
          fill={`url(#${c.uid}-gc)`}
          opacity={0.5}
        />
      ) : null}
    </g>
  );
}

/** Potted plant standing on the floor line of the wall layer. */
function floorPlant(
  c: Ctx,
  key: string,
  x: number,
  F: number,
  K: number,
  d: number,
  o: { ink?: boolean } = {},
) {
  const { P } = c;
  const leaves: string[] = [];
  const shade: string[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (-150 + i * 20) * (Math.PI / 180);
    const len = K * (0.32 + 0.1 * Math.sin(i * 1.7));
    const bx = x;
    const by = F - K * 0.26;
    const tx = bx + Math.cos(a) * len;
    const ty = by + Math.sin(a) * len;
    const mx = (bx + tx) / 2;
    const my = (by + ty) / 2;
    const wq = len * 0.16;
    (i % 2 ? shade : leaves).push(
      `M${n1(bx)},${n1(by)}Q${n1(mx - wq)},${n1(my - wq)} ${n1(tx)},${n1(ty)}Q${n1(mx + wq)},${n1(my + wq)} ${n1(bx)},${n1(by)}Z`,
    );
  }
  const potW = K * 0.22;
  const inkP = o.ink ? ink(c) : {};
  return (
    <g key={key}>
      <path d={leaves.join("")} fill={P.lit("#4E9A44", d)} {...inkP} />
      <path d={shade.join("")} fill={P.shd("#4E9A44", d)} {...inkP} />
      <path
        d={polyD([
          [x - potW / 2, F - K * 0.27],
          [x + potW / 2, F - K * 0.27],
          [x + potW * 0.38, F + 3],
          [x - potW * 0.38, F + 3],
        ])}
        fill={P.lit("#E8E2D6", d)}
        {...inkP}
      />
      <path
        d={polyD([
          [x + potW * 0.12, F - K * 0.27],
          [x + potW / 2, F - K * 0.27],
          [x + potW * 0.38, F + 3],
          [x + potW * 0.06, F + 3],
        ])}
        fill={P.shd("#E8E2D6", d)}
      />
    </g>
  );
}

/** Wall clock; hands follow the absolute frame (seconds tick). */
function clock(c: Ctx, key: string, x: number, y: number, rad: number, f: number, fps: number, d: number) {
  const { P } = c;
  const t = f / fps;
  const sec = Math.floor(t) % 60;
  const minA = ((10 + t / 60) / 60) * Math.PI * 2;
  const hrA = ((10.2 + t / 3600) / 12) * Math.PI * 2;
  const secA = (sec / 60) * Math.PI * 2;
  const hand = (a: number, len: number, w: number, col: string, k: string) => (
    <path
      key={k}
      d={`M${n1(x)},${n1(y)}L${n1(x + Math.sin(a) * len)},${n1(y - Math.cos(a) * len)}`}
      stroke={col}
      strokeWidth={n1(w)}
      strokeLinecap="round"
    />
  );
  return (
    <g key={key}>
      <circle cx={n1(x)} cy={n1(y)} r={n1(rad * 1.12)} fill={P.shd("#3E4654", d)} />
      <circle cx={n1(x)} cy={n1(y)} r={n1(rad)} fill={P.lit("#FBF8F0", d)} />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <circle
            key={i}
            cx={n1(x + Math.sin(a) * rad * 0.8)}
            cy={n1(y - Math.cos(a) * rad * 0.8)}
            r={n1(rad * 0.05)}
            fill={P.shd("#3E4654", d)}
          />
        );
      })}
      {hand(hrA, rad * 0.5, rad * 0.1, P.shd("#2E3440", d), "h")}
      {hand(minA, rad * 0.72, rad * 0.07, P.shd("#2E3440", d), "m")}
      {hand(secA, rad * 0.78, rad * 0.03, P.lit("#D9463A", d), "s")}
    </g>
  );
}

/** Light falling from the windows onto the floor (day/sunset). */
function lightShafts(c: Ctx, openings: Opening[], F: number, d: number) {
  const { P, g } = c;
  if (P.night) return null;
  const col = P.sunset ? "#FFC890" : "#FFF6D8";
  const dx = g.pp * (P.sunset ? 1.4 : 0.7);
  return (
    <g fillOpacity={P.sunset ? 0.2 : 0.14}>
      {openings.map((o, i) => (
        <path
          key={i}
          d={polyD([
            [o.x, o.y + o.h * 0.3],
            [o.x + o.w, o.y + o.h * 0.3],
            [o.x + o.w + dx, F + g.pp * 0.1],
            [o.x + dx, F + g.pp * 0.1],
          ])}
          fill={col}
        />
      ))}
    </g>
  );
  void d;
}

/** Foreground desk corner (bottom-right) with a mug, kept below the actors' feet. */
function deskCorner(c: Ctx, side: 1 | -1, top: string, extras: "mug" | "books" | "apple" | "flask") {
  const { g, P, accent } = c;
  const s = g.pp * 0.6;
  const x = side > 0 ? g.W - s * 0.55 : s * 0.55;
  const y = g.H - s * 0.32;
  const edge = side > 0 ? g.W + s : -s;
  const parts: React.ReactNode[] = [];
  parts.push(
    <path
      key="top"
      d={polyD([
        [x - side * s * 0.05, y],
        [edge, y],
        [edge, y + s * 0.1],
        [x - side * s * 0.05, y + s * 0.1],
      ])}
      fill={P.lit(top, 0)}
      {...ink(c)}
    />,
  );
  parts.push(
    <path
      key="front"
      d={polyD([
        [x - side * s * 0.05, y + s * 0.1],
        [edge, y + s * 0.1],
        [edge, g.H + s],
        [x - side * s * 0.05, g.H + s],
      ])}
      fill={P.shd(top, 0)}
      {...ink(c)}
    />,
  );
  const ox = x + side * s * 0.25;
  if (extras === "mug") {
    parts.push(
      <path
        key="h"
        d={`M${n1(ox + s * 0.08)},${n1(y - s * 0.17)}a${n1(s * 0.05)},${n1(s * 0.05)} 0 1 1 0,${n1(s * 0.1)}`}
        fill="none"
        {...ink(c, 2.6)}
      />,
    );
    parts.push(
      <path
        key="h2"
        d={`M${n1(ox + s * 0.08)},${n1(y - s * 0.17)}a${n1(s * 0.05)},${n1(s * 0.05)} 0 1 1 0,${n1(s * 0.1)}`}
        fill="none"
        stroke={P.lit(accent, 0)}
        strokeWidth={n1(g.sw * 1.1)}
      />,
    );
    parts.push(
      <rect
        key="m"
        x={n1(ox - s * 0.08)}
        y={n1(y - s * 0.24)}
        width={n1(s * 0.16)}
        height={n1(s * 0.24)}
        rx={n1(s * 0.03)}
        fill={P.lit(accent, 0)}
        {...ink(c)}
      />,
    );
    parts.push(
      <rect
        key="ms"
        x={n1(ox + s * 0.02)}
        y={n1(y - s * 0.24)}
        width={n1(s * 0.06)}
        height={n1(s * 0.24)}
        fill={P.shd(accent, 0)}
      />,
    );
  } else if (extras === "books") {
    ["#3E6AB0", accent, "#3E8F6A"].forEach((col, i) => {
      parts.push(
        <rect
          key={`b${i}`}
          x={n1(ox - s * 0.2 + i * s * 0.02)}
          y={n1(y - s * 0.07 * (i + 1))}
          width={n1(s * 0.38)}
          height={n1(s * 0.07)}
          rx={n1(s * 0.01)}
          fill={P.lit(col, 0)}
          {...ink(c)}
        />,
      );
    });
  } else if (extras === "apple") {
    parts.push(
      <circle
        key="a"
        cx={n1(ox)}
        cy={n1(y - s * 0.1)}
        r={n1(s * 0.1)}
        fill={P.lit("#D9463A", 0)}
        {...ink(c)}
      />,
    );
    parts.push(
      <path
        key="as"
        d={`M${n1(ox)},${n1(y - s * 0.19)}q${n1(s * 0.02)},${n1(-s * 0.06)} ${n1(s * 0.05)},${n1(-s * 0.07)}`}
        fill="none"
        {...ink(c)}
      />,
    );
    parts.push(
      <ellipse
        key="al"
        cx={n1(ox + s * 0.07)}
        cy={n1(y - s * 0.24)}
        rx={n1(s * 0.05)}
        ry={n1(s * 0.025)}
        fill={P.lit("#5FA843", 0)}
        {...ink(c, 0.8)}
      />,
    );
  } else {
    parts.push(
      <path
        key="f"
        d={`M${n1(ox - s * 0.04)},${n1(y - s * 0.34)}V${n1(y - s * 0.2)}L${n1(ox - s * 0.14)},${n1(y)}H${n1(ox + s * 0.14)}L${n1(ox + s * 0.04)},${n1(y - s * 0.2)}V${n1(y - s * 0.34)}Z`}
        fill={P.lit("#E8F4F8", 0)}
        {...ink(c)}
      />,
    );
    parts.push(
      <path
        key="fl"
        d={polyD([
          [ox - s * 0.1, y - s * 0.08],
          [ox + s * 0.1, y - s * 0.08],
          [ox + s * 0.14, y],
          [ox - s * 0.14, y],
        ])}
        fill={P.glow("#7AD07A", 0)}
      />,
    );
  }
  return <g>{parts}</g>;
}

/* ---------------------------------------------------------------- office */

export const office: SetBuilder = (c) => {
  const { g, P, accent } = c;
  const { F, K, ceil, showCeil } = room(c, 2.7);
  const winTop = F - g.pp * 2.25;
  const winBot = F - g.pp * 1.05;
  const openings = windowRow(c, winTop, winBot, g.pp * 0.62, g.pp * 0.1);
  const far = windowView(c, "wv", "city", winBot + g.pp * 0.25);
  const deskL = desk(c, "dl", g.bandL - g.pp * 0.05, F, K, 0);
  const deskR = desk(c, "dr", g.bandR + g.pp * 0.55, F, K, 0);
  const cabinet = (x: number) => (
    <g key="cab">
      <rect
        x={n1(x)}
        y={n1(F - K * 0.62)}
        width={n1(K * 0.28)}
        height={n1(K * 0.62 + 4)}
        fill={P.lit("#B8C0CC", 0)}
      />
      <rect
        x={n1(x + K * 0.2)}
        y={n1(F - K * 0.62)}
        width={n1(K * 0.08)}
        height={n1(K * 0.62 + 4)}
        fill={P.shd("#B8C0CC", 0)}
      />
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={n1(x + K * 0.07)}
          y={n1(F - K * (0.52 - i * 0.2))}
          width={n1(K * 0.1)}
          height={n1(K * 0.025)}
          fill={P.shd("#B8C0CC", 0)}
        />
      ))}
    </g>
  );
  const board = (
    <g key="board">
      <rect
        x={n1(g.x0 + g.W * 0.08)}
        y={n1(F - K * 1.5)}
        width={n1(K * 1.0)}
        height={n1(K * 0.62)}
        fill={P.lit("#F7F8FA", 0)}
      />
      <rect
        x={n1(g.x0 + g.W * 0.08)}
        y={n1(F - K * 0.9)}
        width={n1(K * 1.0)}
        height={n1(K * 0.03)}
        fill={P.shd("#B8C0CC", 0)}
      />
      <polyline
        points={[0.1, 0.7, 0.3, 0.5, 0.5, 0.55, 0.7, 0.3, 0.9, 0.2]
          .reduce<string[]>(
            (acc, v, i, arr) =>
              i % 2
                ? acc
                : [
                    ...acc,
                    `${n1(g.x0 + g.W * 0.08 + K * v)},${n1(F - K * 1.5 + K * 0.62 * (arr[i + 1] ?? 0))}`,
                  ],
            [],
          )
          .join(" ")}
        fill="none"
        stroke={P.lit(accent, 0)}
        strokeWidth={n1(K * 0.02)}
      />
    </g>
  );
  const ceilingLights = showCeil
    ? Array.from({ length: 7 }, (_, i) => {
        const x = g.cx + (i - 3) * g.pp * 1.1;
        return (
          <rect
            key={`cl${i}`}
            x={n1(x - g.pp * 0.3)}
            y={n1(ceil + g.u * 3)}
            width={n1(g.pp * 0.6)}
            height={n1(g.u * 2)}
            rx={n1(g.u)}
            fill={P.glow("#FFF8E6", 0)}
            opacity={P.night ? 1 : 0.85}
          />
        );
      })
    : null;
  const wallStatic = (
    <g>
      {backWall(c, "wall", {
        color: "#DCE3EA",
        openings,
        frame: "#F4F6F8",
        mullions: 0,
        transoms: 0,
        ceiling: showCeil ? { y: ceil, color: "#EEF1F4" } : undefined,
      })}
      <rect
        x={n1(g.x0)}
        y={n1(F - K * 0.98)}
        width={n1(g.x1 - g.x0)}
        height={n1(K * 0.025)}
        fill={P.lit(accent, 0)}
        opacity={0.85}
      />
      {lightShafts(c, openings, F, 0)}
      {ceilingLights}
      {board}
      {cabinet(g.bandR - g.pp * 0.02)}
      {floorPlant(c, "pl1", g.bandL + g.pp * 0.45, F, K, 0)}
      {floorPlant(c, "pl2", g.x1 - g.W * 0.1, F, K, 0)}
      {deskL.node}
      {deskR.node}
    </g>
  );
  const mid = (f: number, fps: number) => (
    <>
      {wallStatic}
      {screen(c, "s1", deskL.scr, f, fps, 0, "code")}
      {screen(c, "s2", deskR.scr, f, fps, 0, "chart")}
    </>
  );
  const ground = floor(c, "fl", { color: "#A3ADBB", kind: "tiles", base: "#F4F6F8" });
  const fore = (
    <g>
      {deskCorner(c, 1, "#E8DCC8", "mug")}
      {floorPlant(c, "fp", g.pp * 0.05, g.H + g.pp * 0.04, g.pp * 0.75, 0, { ink: true })}
    </g>
  );
  return {
    sky: buildSky(c, { horizon: winBot + g.pp * 0.1, birds: false, clouds: 3 }),
    far,
    mid,
    ground,
    fore,
    depth: { mid: WALL_DEPTH },
    clip: viewClip(c, winBot),
  };
};

/* ---------------------------------------------------------------- classroom */

export const classroom: SetBuilder = (c) => {
  const { g, P, r, accent } = c;
  const { F, K, ceil, showCeil } = room(c, 2.6);
  const bw = Math.min(g.pp * 2.4, g.W * 0.82);
  const bTop = F - g.pp * 1.95;
  const bBot = F - g.pp * 1.0;
  const bx = g.cx - bw / 2;
  const winTop = F - g.pp * 2.1;
  const winBot = F - g.pp * 0.75;
  const openings: Opening[] = [];
  for (let i = 0; i < 4; i++) {
    const x = bx - g.pp * (0.75 + i * 0.95);
    openings.push({ x: x - g.pp * 0.55, y: winTop, w: g.pp * 0.55, h: winBot - winTop });
  }
  const far = windowView(c, "wv", "trees", winBot + g.pp * 0.2);
  // chalk scribbles: a formula, a triangle, wavy "text" lines
  const chalk = P.lit("#F2F2EA", 0);
  const scrib: string[] = [];
  const lineY = [0.22, 0.38, 0.54];
  lineY.forEach((ky, i) => {
    const y = bTop + (bBot - bTop) * ky;
    const x0 = bx + bw * 0.07;
    const len = bw * (0.32 - i * 0.05);
    let d = `M${n1(x0)},${n1(y)}`;
    for (let k = 1; k <= 14; k++)
      d += `L${n1(x0 + (len * k) / 14)},${n1(y + (k % 2 ? -1 : 1) * g.u * (0.8 + r(`cs${i}${k}`)))}`;
    scrib.push(d);
  });
  const tx = bx + bw * 0.62;
  const ty = bBot - (bBot - bTop) * 0.2;
  const ts = (bBot - bTop) * 0.5;
  scrib.push(`M${n1(tx)},${n1(ty)}L${n1(tx + ts * 1.1)},${n1(ty)}L${n1(tx)},${n1(ty - ts)}Z`);
  scrib.push(`M${n1(tx + g.u * 3)},${n1(ty)}v${n1(-g.u * 3)}h${n1(-g.u * 3)}`);
  const fx = bx + bw * 0.08;
  const fy = bTop + (bBot - bTop) * 0.78;
  const fs = g.u * 3.2;
  scrib.push(
    `M${n1(fx)},${n1(fy)}h${n1(fs * 1.6)}M${n1(fx + fs * 0.8)},${n1(fy - fs * 0.8)}v${n1(fs * 1.6)}`,
  );
  scrib.push(
    `M${n1(fx + fs * 2.6)},${n1(fy - fs * 0.35)}h${n1(fs * 1.6)}M${n1(fx + fs * 2.6)},${n1(fy + fs * 0.35)}h${n1(fs * 1.6)}`,
  );
  scrib.push(`M${n1(fx + fs * 5)},${n1(fy - fs * 0.8)}a${n1(fs * 0.7)},${n1(fs * 0.8)} 0 1 0 0.1,0`);
  const board = (
    <g key="board">
      <rect
        x={n1(bx - g.u * 2.2)}
        y={n1(bTop - g.u * 2.2)}
        width={n1(bw + g.u * 4.4)}
        height={n1(bBot - bTop + g.u * 4.4)}
        rx={n1(g.u)}
        fill={P.lit("#A8743E", 0)}
      />
      <rect x={n1(bx)} y={n1(bTop)} width={n1(bw)} height={n1(bBot - bTop)} fill={P.lit("#2F5A48", 0)} />
      <path
        d={polyD([
          [bx, bTop],
          [bx + bw * 0.3, bTop],
          [bx, bTop + (bBot - bTop) * 0.5],
        ])}
        fill={P.hi("#2F5A48", 0)}
        opacity={0.35}
      />
      <path
        d={scrib.join("")}
        fill="none"
        stroke={chalk}
        strokeWidth={n1(g.u * 0.55)}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.85}
      />
      <rect
        x={n1(bx - g.u * 3)}
        y={n1(bBot + g.u * 1.2)}
        width={n1(bw + g.u * 6)}
        height={n1(g.u * 1.8)}
        fill={P.shd("#A8743E", 0)}
      />
      <rect
        x={n1(bx + bw * 0.8)}
        y={n1(bBot + g.u * 0.2)}
        width={n1(g.u * 4)}
        height={n1(g.u * 1.2)}
        fill={P.lit("#F2F2EA", 0)}
      />
    </g>
  );
  const posters = [bx + bw + g.pp * 0.35, bx + bw + g.pp * 0.95].map((px, i) => (
    <g key={`po${i}`}>
      <rect
        x={n1(px)}
        y={n1(F - g.pp * 1.55)}
        width={n1(g.pp * 0.38)}
        height={n1(g.pp * 0.5)}
        fill={P.lit(i ? "#F6F1E6" : accent, 0)}
      />
      <circle
        cx={n1(px + g.pp * 0.19)}
        cy={n1(F - g.pp * 1.38)}
        r={n1(g.pp * 0.09)}
        fill={P.lit(i ? accent : "#F6F1E6", 0)}
      />
      <rect
        x={n1(px + g.pp * 0.06)}
        y={n1(F - g.pp * 1.2)}
        width={n1(g.pp * 0.26)}
        height={n1(g.u * 1.4)}
        fill={P.lit(i ? "#3E4654" : "#F6F1E6", 0)}
      />
    </g>
  ));
  const shelf = (() => {
    const sx = bx + bw + g.pp * 1.55;
    const parts: React.ReactNode[] = [
      <rect
        key="sh"
        x={n1(sx)}
        y={n1(F - K * 1.15)}
        width={n1(K * 0.7)}
        height={n1(K * 1.15 + 4)}
        fill={P.lit("#B98656", 0)}
      />,
    ];
    for (let k = 0; k < 3; k++) {
      const y = F - K * (1.05 - k * 0.34);
      for (let b = 0; b < 6; b++) {
        const col = ["#D9463A", "#3E6AB0", "#E8B83E", "#3E8F6A", "#7A4AA0"][(b + k) % 5] ?? "#D9463A";
        const h = K * (0.2 + 0.06 * r(`bk${k}${b}`));
        parts.push(
          <rect
            key={`b${k}${b}`}
            x={n1(sx + K * (0.06 + b * 0.1))}
            y={n1(y + K * 0.28 - h)}
            width={n1(K * 0.08)}
            height={n1(h)}
            fill={P.lit(col, 0)}
          />,
        );
      }
      parts.push(
        <rect
          key={`s${k}`}
          x={n1(sx)}
          y={n1(y + K * 0.28)}
          width={n1(K * 0.7)}
          height={n1(K * 0.03)}
          fill={P.shd("#B98656", 0)}
        />,
      );
    }
    return <g key="shelf">{parts}</g>;
  })();
  const wallStatic = (
    <g>
      {backWall(c, "wall", {
        color: "#F1E6C6",
        openings,
        frame: "#F7F2E6",
        mullions: 1,
        transoms: 2,
        wainscot: { h: K * 0.42 - (g.midBase - F), color: "#C8955E" },
        ceiling: showCeil ? { y: ceil, color: "#F6F0E0" } : undefined,
      })}
      {lightShafts(c, openings, F, 0)}
      {board}
      {posters}
      {shelf}
    </g>
  );
  const mid = (f: number, fps: number) => {
    const t = f / fps;
    return (
      <>
        {wallStatic}
        {clock(c, "clk", g.cx, bTop - g.pp * 0.22, g.pp * 0.11, f, fps, 0)}
        {!P.night
          ? Array.from({ length: 10 }, (_, i) => {
              const x = range(r, `dx${i}`, bx - g.pp * 2, bx) + Math.sin(t * 0.3 + i) * g.u * 4;
              const y = range(r, `dy${i}`, winTop, F) + Math.sin(t * 0.25 + i * 2) * g.u * 5;
              return (
                <circle
                  key={`d${i}`}
                  cx={n1(x)}
                  cy={n1(y)}
                  r={n1(g.u * 0.35)}
                  fill="#FFF6D8"
                  opacity={0.4 + 0.4 * Math.sin(t + i)}
                />
              );
            })
          : null}
      </>
    );
  };
  const ground = floor(c, "fl", { color: "#C49A68", kind: "planks", base: "#8E6A44" });
  const fore = (
    <g>
      {deskCorner(c, -1, "#D9B07A", "apple")}
      {deskCorner(c, 1, "#D9B07A", "books")}
    </g>
  );
  return {
    sky: buildSky(c, { horizon: winBot + g.pp * 0.1, clouds: 3 }),
    far,
    mid,
    ground,
    fore,
    depth: { mid: WALL_DEPTH },
    clip: viewClip(c, winBot),
  };
};

/* ---------------------------------------------------------------- lab */

/** A periodic-table chart and a DNA poster either side of the big screen. */
function labPosters(c: Ctx, scr: { x: number; y: number; w: number; h: number }) {
  const { g, P, accent } = c;
  const w = g.pp * 0.5;
  const h = g.pp * 0.38;
  const y = scr.y + g.pp * 0.06;
  const lx = scr.x - g.pp * 0.14 - w;
  const rx = scr.x + scr.w + g.pp * 0.14;
  const cells: React.ReactNode[] = [];
  const cols = ["#7FC8E8", "#F2C94C", "#9AD68A", "#F2A0B0", accent];
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 8; i++) {
      if (j === 0 && i > 0 && i < 7) continue;
      if (j === 1 && i > 1 && i < 6) continue;
      cells.push(
        <rect
          key={`${i}-${j}`}
          x={n1(lx + w * 0.06 + i * w * 0.11)}
          y={n1(y + h * 0.1 + j * h * 0.16)}
          width={n1(w * 0.095)}
          height={n1(h * 0.14)}
          fill={P.lit(cols[(i + j) % cols.length] ?? accent, 0)}
        />,
      );
    }
  }
  const dna: string[] = [];
  const rungs: string[] = [];
  const steps = 20;
  const a: string[] = [];
  const b: string[] = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const yy = y + h * (0.08 + 0.84 * t);
    const ph = t * Math.PI * 3;
    const xa = rx + w * (0.5 + 0.3 * Math.sin(ph));
    const xb = rx + w * (0.5 - 0.3 * Math.sin(ph));
    a.push(`${n1(xa)},${n1(yy)}`);
    b.push(`${n1(xb)},${n1(yy)}`);
    if (k % 2 === 1) rungs.push(`M${n1(xa)},${n1(yy)}L${n1(xb)},${n1(yy)}`);
  }
  void dna;
  return (
    <g key="posters">
      <rect x={n1(lx)} y={n1(y)} width={n1(w)} height={n1(h)} fill={P.lit("#FBFBF8", 0)} />
      {cells}
      <rect x={n1(rx)} y={n1(y)} width={n1(w)} height={n1(h)} fill={P.lit("#22304A", 0)} />
      <path d={rungs.join("")} stroke={P.lit("#9AD68A", 0)} strokeWidth={n1(g.u * 0.6)} />
      <polyline points={a.join(" ")} fill="none" stroke={P.lit(accent, 0)} strokeWidth={n1(g.u * 1)} />
      <polyline points={b.join(" ")} fill="none" stroke={P.lit("#7FC8E8", 0)} strokeWidth={n1(g.u * 1)} />
    </g>
  );
}

export const lab: SetBuilder = (c) => {
  const { g, P, r, accent } = c;
  const { F, K, ceil, showCeil } = room(c, 2.6);
  const wall = "#DDEDEE";
  const scr = { x: g.cx - g.pp * 0.55, y: F - g.pp * 1.95, w: g.pp * 1.1, h: g.pp * 0.62 };
  const openings = windowRow(c, F - g.pp * 2.1, F - g.pp * 1.2, g.pp * 0.5, g.pp * 1.6, {
    skipCentre: g.pp * 1.0,
  });
  const far = windowView(c, "wv", "city", F - g.pp * 0.9);
  // benches along the wall at the sides
  const benchTop = F - K * 0.45;
  const benches: React.ReactNode[] = [];
  const items: React.ReactNode[] = [];
  const bubblers: Pt[] = [];
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? g.x0 : g.bandR - g.pp * 0.15;
    const x1 = side < 0 ? g.bandL + g.pp * 0.15 : g.x1;
    benches.push(
      <rect
        key={`bb${side}`}
        x={n1(x0)}
        y={n1(benchTop)}
        width={n1(x1 - x0)}
        height={n1(K * 0.45 + 4)}
        fill={P.lit("#E8ECEF", 0)}
      />,
    );
    for (let x = x0 + K * 0.05; x < x1 - K * 0.3; x += K * 0.36)
      benches.push(
        <rect
          key={`bd${side}${n1(x)}`}
          x={n1(x)}
          y={n1(benchTop + K * 0.07)}
          width={n1(K * 0.32)}
          height={n1(K * 0.34)}
          fill={P.shd("#E8ECEF", 0)}
          opacity={0.6}
        />,
      );
    benches.push(
      <rect
        key={`bt${side}`}
        x={n1(x0)}
        y={n1(benchTop - K * 0.04)}
        width={n1(x1 - x0)}
        height={n1(K * 0.05)}
        fill={P.lit("#3E4654", 0)}
      />,
    );
    // shelves above with flasks
    const sy = F - K * 1.4;
    benches.push(
      <rect
        key={`sh${side}`}
        x={n1(x0)}
        y={n1(sy)}
        width={n1(x1 - x0)}
        height={n1(K * 0.03)}
        fill={P.shd("#C9CED6", 0)}
      />,
    );
    for (let k = 0; k < 200; k++) {
      const fx = side < 0 ? x1 - K * 0.15 - k * K * 0.2 : x0 + K * 0.15 + k * K * 0.2;
      if (fx < x0 || fx > x1) break;
      const col = [accent, "#7AD07A", "#B07CFF", "#5EC8E8"][k % 4] ?? accent;
      const h = K * (0.17 + 0.1 * r(`fl${side}${k}`));
      const round = k % 3 === 1;
      if (round) {
        items.push(
          <rect
            key={`fn${side}${k}`}
            x={n1(fx - K * 0.025)}
            y={n1(sy - h)}
            width={n1(K * 0.05)}
            height={n1(h * 0.5)}
            fill={P.lit("#E8F4F8", 0)}
          />,
        );
        items.push(
          <circle
            key={`f${side}${k}`}
            cx={n1(fx)}
            cy={n1(sy - h * 0.3)}
            r={n1(h * 0.3)}
            fill={P.lit("#E8F4F8", 0)}
          />,
        );
        items.push(
          <path
            key={`fl${side}${k}`}
            d={`M${n1(fx - h * 0.29)},${n1(sy - h * 0.25)}A${n1(h * 0.3)},${n1(h * 0.3)} 0 0 0 ${n1(fx + h * 0.29)},${n1(sy - h * 0.25)}Z`}
            fill={P.glow(col, 0.1)}
          />,
        );
      } else {
        items.push(
          <rect
            key={`f${side}${k}`}
            x={n1(fx - K * 0.05)}
            y={n1(sy - h)}
            width={n1(K * 0.1)}
            height={n1(h)}
            rx={n1(K * 0.025)}
            fill={P.lit("#E8F4F8", 0)}
          />,
        );
        items.push(
          <rect
            key={`fl${side}${k}`}
            x={n1(fx - K * 0.05)}
            y={n1(sy - h * 0.55)}
            width={n1(K * 0.1)}
            height={n1(h * 0.55)}
            rx={n1(K * 0.025)}
            fill={P.glow(col, 0.1)}
            opacity={0.9}
          />,
        );
      }
      items.push(
        <rect
          key={`fh${side}${k}`}
          x={n1(fx - K * 0.025)}
          y={n1(sy - h * 0.9)}
          width={n1(K * 0.018)}
          height={n1(h * 0.5)}
          fill="#FFFFFF"
          opacity={0.5}
        />,
      );
    }
    // bench items: rack of test tubes, a flask that bubbles, a microscope
    const ix = side < 0 ? x1 - K * 0.35 : x0 + K * 0.3;
    for (let k = 0; k < 4; k++) {
      const col = [accent, "#7AD07A", "#5EC8E8", "#F2C94C"][k] ?? accent;
      items.push(
        <rect
          key={`tt${side}${k}`}
          x={n1(ix + k * K * 0.05)}
          y={n1(benchTop - K * 0.2)}
          width={n1(K * 0.03)}
          height={n1(K * 0.18)}
          rx={n1(K * 0.015)}
          fill={P.lit("#E8F4F8", 0)}
        />,
      );
      items.push(
        <rect
          key={`tl${side}${k}`}
          x={n1(ix + k * K * 0.05)}
          y={n1(benchTop - K * 0.1)}
          width={n1(K * 0.03)}
          height={n1(K * 0.08)}
          rx={n1(K * 0.015)}
          fill={P.glow(col, 0)}
        />,
      );
    }
    items.push(
      <rect
        key={`tr${side}`}
        x={n1(ix - K * 0.02)}
        y={n1(benchTop - K * 0.1)}
        width={n1(K * 0.23)}
        height={n1(K * 0.03)}
        fill={P.shd("#8E97A6", 0)}
      />,
    );
    const fx = ix + side * -K * 0.32;
    items.push(
      <path
        key={`er${side}`}
        d={`M${n1(fx - K * 0.03)},${n1(benchTop - K * 0.3)}V${n1(benchTop - K * 0.2)}L${n1(fx - K * 0.11)},${n1(benchTop - K * 0.04)}H${n1(fx + K * 0.11)}L${n1(fx + K * 0.03)},${n1(benchTop - K * 0.2)}V${n1(benchTop - K * 0.3)}Z`}
        fill={P.lit("#E8F4F8", 0)}
      />,
    );
    items.push(
      <path
        key={`erl${side}`}
        d={polyD([
          [fx - K * 0.085, benchTop - K * 0.09],
          [fx + K * 0.085, benchTop - K * 0.09],
          [fx + K * 0.11, benchTop - K * 0.04],
          [fx - K * 0.11, benchTop - K * 0.04],
        ])}
        fill={P.glow(side < 0 ? "#7AD07A" : accent, 0)}
      />,
    );
    bubblers.push([fx, benchTop - K * 0.09]);
  }
  // microscope on the right bench
  const mx = g.bandR + g.pp * 0.6;
  items.push(
    <g key="micro">
      <rect
        x={n1(mx - K * 0.1)}
        y={n1(benchTop - K * 0.05)}
        width={n1(K * 0.2)}
        height={n1(K * 0.05)}
        fill={P.lit("#3E4654", 0)}
      />
      <path
        d={`M${n1(mx + K * 0.05)},${n1(benchTop - K * 0.05)}Q${n1(mx + K * 0.1)},${n1(benchTop - K * 0.22)} ${n1(mx)},${n1(benchTop - K * 0.3)}`}
        fill="none"
        stroke={P.lit("#E8ECEF", 0)}
        strokeWidth={n1(K * 0.04)}
      />
      <rect
        x={n1(mx - K * 0.05)}
        y={n1(benchTop - K * 0.36)}
        width={n1(K * 0.05)}
        height={n1(K * 0.2)}
        transform={`rotate(-20 ${n1(mx)} ${n1(benchTop - K * 0.26)})`}
        fill={P.lit("#3E4654", 0)}
      />
    </g>,
  );
  const ceilingLights = showCeil
    ? Array.from({ length: 6 }, (_, i) => (
        <rect
          key={`cl${i}`}
          x={n1(g.cx + (i - 2.5) * g.pp * 1.2 - g.pp * 0.3)}
          y={n1(ceil + g.u * 3)}
          width={n1(g.pp * 0.6)}
          height={n1(g.u * 2)}
          rx={n1(g.u)}
          fill={P.glow("#F2FBFF", 0)}
        />
      ))
    : null;
  const wallStatic = (
    <g>
      {backWall(c, "wall", {
        color: wall,
        openings,
        frame: "#F4F8F8",
        mullions: 1,
        transoms: 0,
        wainscot: { h: K * 0.5 - (g.midBase - F), color: "#F4F8F8" },
        ceiling: showCeil ? { y: ceil, color: "#EEF4F4" } : undefined,
      })}
      {ceilingLights}
      {labPosters(c, scr)}
      <rect
        x={n1(scr.x - g.u * 1.6)}
        y={n1(scr.y - g.u * 1.6)}
        width={n1(scr.w + g.u * 3.2)}
        height={n1(scr.h + g.u * 3.2)}
        rx={n1(g.u)}
        fill={P.lit("#2E3440", 0)}
      />
      <rect
        x={n1(g.cx - g.u * 0.8)}
        y={n1(scr.y + scr.h + g.u * 1.6)}
        width={n1(g.u * 1.6)}
        height={n1(g.u * 3)}
        fill={P.shd("#8E97A6", 0)}
      />
      {benches}
      {items}
    </g>
  );
  const mid = (f: number, fps: number) => {
    const t = f / fps;
    return (
      <>
        {wallStatic}
        {screen(c, "big", scr, f, fps, 0, "wave", "#5EE8C8")}
        {bubblers.map(([bx, by], i) => (
          <g key={`bu${i}`} fill={P.lit("#FFFFFF", 0)} opacity={0.85}>
            {Array.from({ length: 5 }, (_, k) => {
              const p = mod(t * 0.7 + k / 5 + i * 0.37, 1);
              return (
                <circle
                  key={k}
                  cx={n1(bx + Math.sin(p * 9 + k) * K * 0.015)}
                  cy={n1(by - p * K * 0.26)}
                  r={n1(K * (0.008 + 0.012 * p))}
                  opacity={1 - p}
                />
              );
            })}
          </g>
        ))}
        {/* blinking status LEDs on the screen frame */}
        {[0, 1, 2].map((k) => (
          <circle
            key={`led${k}`}
            cx={n1(scr.x + scr.w - k * g.u * 2.2)}
            cy={n1(scr.y + scr.h + g.u * 0.8)}
            r={n1(g.u * 0.45)}
            fill={k === 0 && Math.sin(t * 4) > 0 ? "#FF6A5A" : "#6AE08A"}
          />
        ))}
      </>
    );
  };
  const ground = floor(c, "fl", { color: "#CDD5DA", kind: "tiles", base: "#F4F8F8" });
  const fore = deskCorner(c, 1, "#E8ECEF", "flask");
  return {
    sky: buildSky(c, { horizon: F - g.pp * 1.1, birds: false, clouds: 3 }),
    far,
    mid,
    ground,
    fore,
    depth: { mid: WALL_DEPTH },
    clip: viewClip(c, F - g.pp * 1.2),
  };
};

/* ---------------------------------------------------------------- factory */

export const factory: SetBuilder = (c) => {
  const { g, P, r, accent } = c;
  const { F, K, ceil, showCeil } = room(c, 3.0);
  const winTop = F - g.pp * 2.75;
  const winBot = F - g.pp * 1.5;
  const openings = windowRow(c, winTop, winBot, g.pp * 0.75, g.pp * 0.3);
  const far = windowView(c, "wv", "city", winBot + g.pp * 0.3);
  const brickTop = F - g.pp * 1.05;
  // bricks
  const bricks: string[] = [];
  const bh = g.u * 3.2;
  const bwid = g.u * 8;
  for (let y = brickTop, row = 0; y < F + g.pp * 0.3; y += bh, row++) {
    bricks.push(`M${n1(g.x0)},${n1(y)}H${n1(g.x1)}`);
    for (let x = g.x0 + (row % 2) * bwid * 0.5; x < g.x1; x += bwid)
      bricks.push(`M${n1(x)},${n1(y)}v${n1(bh)}`);
  }
  // pipes
  const pipeY = F - g.pp * 1.25;
  const pipes = (
    <g key="pipes">
      <rect
        x={n1(g.x0)}
        y={n1(pipeY)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.u * 3)}
        fill={P.lit("#8C96A4", 0)}
      />
      <rect
        x={n1(g.x0)}
        y={n1(pipeY + g.u * 2)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.u * 1)}
        fill={P.shd("#8C96A4", 0)}
      />
      <rect
        x={n1(g.x0)}
        y={n1(pipeY - g.u * 4.5)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.u * 2)}
        fill={P.lit("#B0644A", 0)}
      />
      {[-1.4, -0.4, 0.9, 1.8].map((k, i) => {
        const x = g.cx + k * g.pp;
        return (
          <g key={i}>
            <rect
              x={n1(x - g.u * 1.5)}
              y={n1(pipeY)}
              width={n1(g.u * 3)}
              height={n1(F - pipeY)}
              fill={P.lit("#8C96A4", 0)}
            />
            <rect
              x={n1(x + g.u * 0.5)}
              y={n1(pipeY)}
              width={n1(g.u * 1)}
              height={n1(F - pipeY)}
              fill={P.shd("#8C96A4", 0)}
            />
            <rect
              x={n1(x - g.u * 2)}
              y={n1(pipeY - g.u * 0.5)}
              width={n1(g.u * 4)}
              height={n1(g.u * 4)}
              fill={P.shd("#8C96A4", 0)}
            />
            {i % 2 ? (
              <circle
                cx={n1(x)}
                cy={n1(pipeY + g.u * 12)}
                r={n1(g.u * 2.6)}
                fill="none"
                stroke={P.lit("#D9463A", 0)}
                strokeWidth={n1(g.u * 0.9)}
              />
            ) : null}
          </g>
        );
      })}
    </g>
  );
  // machines: a press with a gauge (left), a boiler tank with a vent (right)
  const pressX = g.bandL - g.pp * 0.55;
  const tankX = g.bandR + g.pp * 0.45;
  const machines = (
    <g key="mach">
      <rect
        x={n1(pressX - K * 0.45)}
        y={n1(F - K * 1.15)}
        width={n1(K * 0.9)}
        height={n1(K * 1.15 + 4)}
        fill={P.lit("#5E8A7A", 0)}
      />
      <rect
        x={n1(pressX + K * 0.2)}
        y={n1(F - K * 1.15)}
        width={n1(K * 0.25)}
        height={n1(K * 1.15 + 4)}
        fill={P.shd("#5E8A7A", 0)}
      />
      <rect
        x={n1(pressX - K * 0.35)}
        y={n1(F - K * 0.85)}
        width={n1(K * 0.4)}
        height={n1(K * 0.3)}
        fill={P.shd("#3E4654", 0)}
      />
      <circle cx={n1(pressX - K * 0.15)} cy={n1(F - K * 0.7)} r={n1(K * 0.09)} fill={P.lit("#F4F0E8", 0)} />
      <rect
        x={n1(pressX - K * 0.45)}
        y={n1(F - K * 0.12)}
        width={n1(K * 0.9)}
        height={n1(K * 0.05)}
        fill={P.lit("#F2C230", 0)}
      />
      <rect
        x={n1(tankX - K * 0.35)}
        y={n1(F - K * 1.2)}
        width={n1(K * 0.7)}
        height={n1(K * 1.2 + 4)}
        rx={n1(K * 0.3)}
        fill={P.lit("#B8C0CC", 0)}
      />
      <path
        d={`M${n1(tankX + K * 0.1)},${n1(F - K * 1.2)}H${n1(tankX + K * 0.05)}A${n1(K * 0.3)},${n1(K * 0.3)} 0 0 1 ${n1(tankX + K * 0.35)},${n1(F - K * 0.9)}V${n1(F + 4)}H${n1(tankX + K * 0.1)}Z`}
        fill={P.shd("#B8C0CC", 0)}
      />
      {[0.35, 0.75].map((k, i) => (
        <rect
          key={i}
          x={n1(tankX - K * 0.35)}
          y={n1(F - K * 1.2 * k)}
          width={n1(K * 0.7)}
          height={n1(K * 0.03)}
          fill={P.shd("#B8C0CC", 0)}
        />
      ))}
      <rect
        x={n1(tankX + K * 0.15)}
        y={n1(F - K * 1.45)}
        width={n1(K * 0.07)}
        height={n1(K * 0.3)}
        fill={P.shd("#8C96A4", 0)}
      />
    </g>
  );
  // conveyor behind the actors (boxes move)
  const convY = F - K * 0.36;
  const convX0 = g.x0;
  const convX1 = g.x1;
  const lamps = showCeil
    ? [-1.2, 0, 1.2].map((k, i) => {
        const x = g.cx + k * g.pp * 1.1;
        const y = ceil + g.pp * 0.45;
        return (
          <g key={`la${i}`}>
            <rect
              x={n1(x - g.u * 0.3)}
              y={n1(ceil)}
              width={n1(g.u * 0.6)}
              height={n1(y - ceil)}
              fill={P.shd("#3E4654", 0)}
            />
            <path
              d={polyD([
                [x - g.pp * 0.14, y + g.pp * 0.08],
                [x - g.pp * 0.05, y],
                [x + g.pp * 0.05, y],
                [x + g.pp * 0.14, y + g.pp * 0.08],
              ])}
              fill={P.lit("#4E5A6A", 0)}
            />
            <ellipse
              cx={n1(x)}
              cy={n1(y + g.pp * 0.08)}
              rx={n1(g.pp * 0.1)}
              ry={n1(g.u * 1.2)}
              fill={P.glow("#FFF2C0", 0)}
            />
            {P.night ? (
              <circle
                cx={n1(x)}
                cy={n1(y + g.pp * 0.15)}
                r={n1(g.pp * 0.45)}
                fill={`url(#${c.uid}-gw)`}
                opacity={0.5}
              />
            ) : null}
          </g>
        );
      })
    : null;
  const wallStatic = (
    <g>
      {backWall(c, "wall", {
        color: "#A3ACB6",
        openings,
        frame: "#6E7884",
        frameW: g.u * 1.4,
        mullions: 2,
        transoms: 3,
        ceiling: showCeil ? { y: ceil, color: "#7E8894" } : undefined,
      })}
      <rect
        x={n1(g.x0)}
        y={n1(brickTop)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.y1 - brickTop)}
        fill={P.lit("#B5654A", 0)}
      />
      <path
        d={bricks.join("")}
        stroke={P.shd("#B5654A", 0)}
        strokeWidth={n1(Math.max(1, g.u * 0.35))}
        opacity={0.7}
      />
      <rect
        x={n1(g.x0)}
        y={n1(brickTop - g.u * 1.2)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.u * 1.6)}
        fill={P.shd("#A3ACB6", 0)}
      />
      {lightShafts(c, openings, F, 0)}
      {pipes}
      {machines}
      {lamps}
      <rect
        x={n1(g.cx - g.pp * 0.2)}
        y={n1(brickTop - g.pp * 0.5)}
        width={n1(g.pp * 0.4)}
        height={n1(g.pp * 0.18)}
        rx={n1(g.u)}
        fill={P.lit(accent, 0)}
      />
      <rect
        x={n1(g.cx - g.pp * 0.14)}
        y={n1(brickTop - g.pp * 0.44)}
        width={n1(g.pp * 0.28)}
        height={n1(g.u * 1.4)}
        fill={P.lit("#FFFFFF", 0)}
        opacity={0.85}
      />
    </g>
  );
  const boxN = Math.ceil((convX1 - convX0) / (K * 0.6));
  const mid = (f: number, fps: number) => {
    const t = f / fps;
    const speed = K * 0.16;
    const off = mod(t * speed, K * 0.6);
    const gearA = (t * 40) % 360;
    const gx = pressX + K * 0.2;
    const gy = F - K * 1.15;
    const gear = (
      <g transform={`rotate(${n1(gearA)} ${n1(gx)} ${n1(gy)})`}>
        <circle cx={n1(gx)} cy={n1(gy)} r={n1(K * 0.14)} fill={P.lit("#C9A24A", 0)} />
        {Array.from({ length: 8 }, (_, k) => (
          <rect
            key={k}
            x={n1(gx - K * 0.03)}
            y={n1(gy - K * 0.19)}
            width={n1(K * 0.06)}
            height={n1(K * 0.38)}
            fill={P.lit("#C9A24A", 0)}
            transform={`rotate(${k * 22.5} ${n1(gx)} ${n1(gy)})`}
          />
        ))}
        <circle cx={n1(gx)} cy={n1(gy)} r={n1(K * 0.05)} fill={P.shd("#C9A24A", 0)} />
      </g>
    );
    const needle = (Math.sin(t * 0.7) * 0.6 - 0.4) * Math.PI;
    return (
      <>
        {wallStatic}
        {gear}
        <path
          d={`M${n1(pressX - K * 0.15)},${n1(F - K * 0.7)}l${n1(Math.cos(needle) * K * 0.07)},${n1(Math.sin(needle) * K * 0.07)}`}
          stroke={P.lit("#D9463A", 0)}
          strokeWidth={n1(K * 0.012)}
        />
        {smoke(c, "steam", tankX + K * 0.185, F - K * 1.45, K * 0.06, f, fps, 0, { rise: K * 0.6 })}
        {/* conveyor */}
        <rect
          x={n1(convX0)}
          y={n1(convY)}
          width={n1(convX1 - convX0)}
          height={n1(K * 0.07)}
          rx={n1(K * 0.035)}
          fill={P.lit("#3E4654", 0)}
        />
        <path
          d={Array.from(
            { length: Math.ceil((convX1 - convX0) / (K * 0.12)) + 1 },
            (_, k) =>
              `M${n1(convX0 + k * K * 0.12 - mod(t * speed, K * 0.12))},${n1(convY + K * 0.015)}h${n1(K * 0.05)}`,
          ).join("")}
          stroke={P.lit("#6E7884", 0)}
          strokeWidth={n1(K * 0.012)}
        />
        {Array.from({ length: boxN }, (_, k) => {
          const x = convX0 + k * K * 0.6 + off;
          if (r(`bx${k}`) < 0.25) return null;
          const s = K * (0.16 + 0.05 * r(`bs${k}`));
          return (
            <g key={`bx${k}`}>
              <rect
                x={n1(x - s / 2)}
                y={n1(convY - s)}
                width={n1(s)}
                height={n1(s)}
                fill={P.lit("#C99A5A", 0)}
              />
              <rect
                x={n1(x + s * 0.15)}
                y={n1(convY - s)}
                width={n1(s * 0.35)}
                height={n1(s)}
                fill={P.shd("#C99A5A", 0)}
              />
              <rect
                x={n1(x - s * 0.08)}
                y={n1(convY - s)}
                width={n1(s * 0.16)}
                height={n1(s * 0.3)}
                fill={P.hi("#C99A5A", 0)}
              />
            </g>
          );
        })}
        <path
          d={Array.from(
            { length: Math.ceil((convX1 - convX0) / (K * 0.4)) + 1 },
            (_, k) => `M${n1(convX0 + k * K * 0.4)},${n1(convY + K * 0.07)}V${n1(F + 4)}`,
          ).join("")}
          stroke={P.shd("#3E4654", 0)}
          strokeWidth={n1(K * 0.03)}
        />
      </>
    );
  };
  const hazard = (() => {
    const y0 = g.back + g.pp * 0.02;
    const h = g.u * 2.6;
    const stripes: string[] = [];
    for (let x = g.x0; x < g.x1; x += h * 2)
      stripes.push(
        polyD([
          [x, y0 + h],
          [x + h, y0],
          [x + h * 2, y0],
          [x + h, y0 + h],
        ]),
      );
    return (
      <g key="hz">
        <rect x={n1(g.x0)} y={n1(y0)} width={n1(g.x1 - g.x0)} height={n1(h)} fill={P.lit("#F2C230", 0)} />
        <path d={stripes.join("")} fill={P.lit("#2E3440", 0)} />
      </g>
    );
  })();
  const ground = (
    <g>
      {floor(c, "fl", { color: "#A8A49C", kind: "plain", base: "#6E7884" })}
      {hazard}
      <rect
        x={n1(g.x0)}
        y={n1(g.gy + g.pp * 0.18)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.u * 1.2)}
        fill={P.lit("#F2C230", 0)}
        opacity={0.8}
      />
    </g>
  );
  const s = g.pp * 0.42;
  const fore = (
    <g>
      <path
        d={`M${n1(-s * 0.1)},${n1(g.H + 4)}Q${n1(-s * 0.16)},${n1(g.H - s * 0.5)} ${n1(-s * 0.1)},${n1(g.H - s)}H${n1(s * 0.55)}Q${n1(s * 0.61)},${n1(g.H - s * 0.5)} ${n1(s * 0.55)},${n1(g.H + 4)}Z`}
        fill={P.lit("#3E6AB0", 0)}
        {...ink(c)}
      />
      <path
        d={`M${n1(s * 0.3)},${n1(g.H + 4)}V${n1(g.H - s)}H${n1(s * 0.55)}Q${n1(s * 0.61)},${n1(g.H - s * 0.5)} ${n1(s * 0.55)},${n1(g.H + 4)}Z`}
        fill={P.shd("#3E6AB0", 0)}
      />
      <path
        d={`M${n1(-s * 0.14)},${n1(g.H - s * 0.66)}H${n1(s * 0.6)}M${n1(-s * 0.14)},${n1(g.H - s * 0.33)}H${n1(s * 0.6)}`}
        stroke={INK}
        strokeWidth={n1(g.sw * 1.4)}
      />
      <path
        d={polyD([
          [g.W - s * 0.62, g.H + 2],
          [g.W - s * 0.38, g.H - s * 0.85],
          [g.W - s * 0.26, g.H - s * 0.85],
          [g.W - s * 0.02, g.H + 2],
        ])}
        fill={P.lit("#F07A2A", 0)}
        {...ink(c)}
      />
      <path
        d={polyD([
          [g.W - s * 0.5, g.H - s * 0.45],
          [g.W - s * 0.14, g.H - s * 0.45],
          [g.W - s * 0.1, g.H - s * 0.3],
          [g.W - s * 0.54, g.H - s * 0.3],
        ])}
        fill={P.lit("#F6F1E6", 0)}
      />
      <rect
        x={n1(g.W - s * 0.75)}
        y={n1(g.H - s * 0.04)}
        width={n1(s * 0.86)}
        height={n1(s * 0.1)}
        fill={P.lit("#F07A2A", 0)}
        {...ink(c)}
      />
    </g>
  );
  return {
    sky: buildSky(c, { horizon: winBot + g.pp * 0.2, birds: false, clouds: 3 }),
    far,
    mid,
    ground,
    fore,
    depth: { mid: WALL_DEPTH },
    clip: viewClip(c, winBot),
  };
};

/* ---------------------------------------------------------------- home (living room) */

export const home: SetBuilder = (c) => {
  const { g, P, r, accent } = c;
  const { F, K, ceil, showCeil } = room(c, 2.5);
  const winW = g.pp * 1.0;
  const winX = g.cx - g.pp * 0.95 - winW / 2;
  const winTop = F - g.pp * 1.85;
  const winBot = F - g.pp * 0.95;
  const openings: Opening[] = [{ x: winX, y: winTop, w: winW, h: winBot - winTop }];
  const far = windowView(c, "wv", "trees", winBot + g.pp * 0.15);
  const paper = "#EAD9C2";
  const stripes: string[] = [];
  for (let x = g.x0; x < g.x1; x += g.u * 9) {
    if (x > winX - g.u * 3 && x < winX + winW + g.u * 3)
      stripes.push(`M${n1(x)},${n1(winBot + g.u * 4)}V${n1(F)}`);
    else stripes.push(`M${n1(x)},${n1(showCeil ? ceil : g.y0)}V${n1(F)}`);
  }
  const curtain = (x: number, w: number, side: number, key: string) => (
    <g key={key}>
      <path
        d={`M${n1(x)},${n1(winTop - g.u * 6)}H${n1(x + w)}Q${n1(x + w - side * w * 0.3)},${n1(winBot)} ${n1(x + w + side * w * 0.15)},${n1(winBot + g.pp * 0.25)}H${n1(x - side * w * 0.1)}Z`}
        fill={P.lit("#4E8A8A", 0)}
      />
      <path
        d={`M${n1(x + w * 0.45)},${n1(winTop - g.u * 6)}Q${n1(x + w * 0.4)},${n1(winBot)} ${n1(x + w * 0.5 + side * w * 0.1)},${n1(winBot + g.pp * 0.25)}`}
        fill="none"
        stroke={P.shd("#4E8A8A", 0)}
        strokeWidth={n1(w * 0.12)}
      />
    </g>
  );
  // sofa on the right
  const sx = g.bandR - g.pp * 0.35;
  const sw = K * 1.5;
  const sofa = (
    <g key="sofa">
      <rect
        x={n1(sx)}
        y={n1(F - K * 0.55)}
        width={n1(sw)}
        height={n1(K * 0.35)}
        rx={n1(K * 0.06)}
        fill={P.lit("#8E6AA8", 0)}
      />
      <rect
        x={n1(sx + K * 0.05)}
        y={n1(F - K * 0.27)}
        width={n1(sw - K * 0.1)}
        height={n1(K * 0.14)}
        rx={n1(K * 0.04)}
        fill={P.shd("#8E6AA8", 0)}
      />
      <rect
        x={n1(sx - K * 0.08)}
        y={n1(F - K * 0.38)}
        width={n1(K * 0.14)}
        height={n1(K * 0.28)}
        rx={n1(K * 0.05)}
        fill={P.lit("#8E6AA8", 0)}
      />
      <rect
        x={n1(sx + sw - K * 0.06)}
        y={n1(F - K * 0.38)}
        width={n1(K * 0.14)}
        height={n1(K * 0.28)}
        rx={n1(K * 0.05)}
        fill={P.shd("#8E6AA8", 0)}
      />
      <rect
        x={n1(sx + K * 0.12)}
        y={n1(F - K * 0.47)}
        width={n1(K * 0.22)}
        height={n1(K * 0.2)}
        rx={n1(K * 0.05)}
        transform={`rotate(-8 ${n1(sx + K * 0.23)} ${n1(F - K * 0.37)})`}
        fill={P.lit(accent, 0)}
      />
      <rect
        x={n1(sx + sw - K * 0.36)}
        y={n1(F - K * 0.47)}
        width={n1(K * 0.22)}
        height={n1(K * 0.2)}
        rx={n1(K * 0.05)}
        transform={`rotate(8 ${n1(sx + sw - K * 0.25)} ${n1(F - K * 0.37)})`}
        fill={P.lit("#F2C94C", 0)}
      />
      <rect
        x={n1(sx + K * 0.1)}
        y={n1(F - K * 0.12)}
        width={n1(K * 0.04)}
        height={n1(K * 0.12 + 4)}
        fill={P.shd("#5A3E2E", 0)}
      />
      <rect
        x={n1(sx + sw - K * 0.14)}
        y={n1(F - K * 0.12)}
        width={n1(K * 0.04)}
        height={n1(K * 0.12 + 4)}
        fill={P.shd("#5A3E2E", 0)}
      />
    </g>
  );
  const frames = [
    { x: sx + sw * 0.12, y: F - K * 1.3, w: K * 0.38, h: K * 0.3, art: "#7FB8D8" },
    { x: sx + sw * 0.6, y: F - K * 1.4, w: K * 0.3, h: K * 0.4, art: "#E8B85A" },
  ].map((fr, i) => (
    <g key={`fr${i}`}>
      <rect
        x={n1(fr.x - g.u)}
        y={n1(fr.y - g.u)}
        width={n1(fr.w + g.u * 2)}
        height={n1(fr.h + g.u * 2)}
        fill={P.lit("#8A5A3A", 0)}
      />
      <rect x={n1(fr.x)} y={n1(fr.y)} width={n1(fr.w)} height={n1(fr.h)} fill={P.lit(fr.art, 0)} />
      <path
        d={polyD([
          [fr.x, fr.y + fr.h],
          [fr.x + fr.w * 0.4, fr.y + fr.h * 0.45],
          [fr.x + fr.w * 0.65, fr.y + fr.h * 0.7],
          [fr.x + fr.w * 0.8, fr.y + fr.h * 0.55],
          [fr.x + fr.w, fr.y + fr.h],
        ])}
        fill={P.lit(i ? "#C9663A" : "#5E9A58", 0)}
      />
    </g>
  ));
  // bookshelf on the left beyond the lamp
  const bsx = winX - g.pp * 0.95;
  const bookshelf = (() => {
    const parts: React.ReactNode[] = [
      <rect
        key="b"
        x={n1(bsx)}
        y={n1(F - K * 1.45)}
        width={n1(K * 0.75)}
        height={n1(K * 1.45 + 4)}
        fill={P.lit("#9A6A44", 0)}
      />,
    ];
    parts.push(
      <rect
        key="bs"
        x={n1(bsx + K * 0.6)}
        y={n1(F - K * 1.45)}
        width={n1(K * 0.15)}
        height={n1(K * 1.45 + 4)}
        fill={P.shd("#9A6A44", 0)}
      />,
    );
    for (let k = 0; k < 4; k++) {
      const y = F - K * (1.35 - k * 0.33);
      parts.push(
        <rect
          key={`in${k}`}
          x={n1(bsx + K * 0.05)}
          y={n1(y)}
          width={n1(K * 0.55)}
          height={n1(K * 0.28)}
          fill={P.shd("#7A4E30", 0)}
        />,
      );
      for (let b = 0; b < 5; b++) {
        if (r(`hb${k}${b}`) < 0.2) continue;
        const col = ["#D9463A", "#3E6AB0", "#E8B83E", "#3E8F6A", "#F6F1E6"][(b + k * 2) % 5] ?? "#D9463A";
        const h = K * (0.18 + 0.08 * r(`hbh${k}${b}`));
        parts.push(
          <rect
            key={`bk${k}${b}`}
            x={n1(bsx + K * (0.07 + b * 0.1))}
            y={n1(y + K * 0.28 - h)}
            width={n1(K * 0.085)}
            height={n1(h)}
            fill={P.lit(col, 0)}
          />,
        );
      }
    }
    return <g key="bookshelf">{parts}</g>;
  })();
  const lampX = sx - K * 0.2;
  const lampOn = P.night || P.sunset;
  const tableTop = F - K * 0.42;
  const lamp = (
    <g key="lamp">
      <rect
        x={n1(lampX - K * 0.13)}
        y={n1(tableTop)}
        width={n1(K * 0.26)}
        height={n1(K * 0.04)}
        fill={P.lit("#8A5A3A", 0)}
      />
      <rect
        x={n1(lampX - K * 0.1)}
        y={n1(tableTop + K * 0.04)}
        width={n1(K * 0.03)}
        height={n1(F - tableTop)}
        fill={P.shd("#8A5A3A", 0)}
      />
      <rect
        x={n1(lampX + K * 0.07)}
        y={n1(tableTop + K * 0.04)}
        width={n1(K * 0.03)}
        height={n1(F - tableTop)}
        fill={P.shd("#8A5A3A", 0)}
      />
      <path
        d={`M${n1(lampX - K * 0.05)},${n1(tableTop)}Q${n1(lampX - K * 0.07)},${n1(tableTop - K * 0.08)} ${n1(lampX)},${n1(tableTop - K * 0.13)}Q${n1(lampX + K * 0.07)},${n1(tableTop - K * 0.08)} ${n1(lampX + K * 0.05)},${n1(tableTop)}Z`}
        fill={P.lit("#3E8F8A", 0)}
      />
      {lampOn ? (
        <circle
          cx={n1(lampX)}
          cy={n1(tableTop - K * 0.2)}
          r={n1(K * 0.6)}
          fill={`url(#${c.uid}-gw)`}
          opacity={P.night ? 0.8 : 0.45}
        />
      ) : null}
      <path
        d={polyD([
          [lampX - K * 0.11, tableTop - K * 0.12],
          [lampX - K * 0.07, tableTop - K * 0.3],
          [lampX + K * 0.07, tableTop - K * 0.3],
          [lampX + K * 0.11, tableTop - K * 0.12],
        ])}
        fill={lampOn ? P.glow("#FFE2A0", 0) : P.lit("#F2E6CC", 0)}
      />
    </g>
  );
  const wallStatic = (
    <g>
      {backWall(c, "wall", {
        color: paper,
        openings,
        frame: "#F7F2E8",
        mullions: 1,
        transoms: 1,
        ceiling: showCeil ? { y: ceil, color: "#F4ECDF" } : undefined,
      })}
      <path d={stripes.join("")} stroke={P.shd(paper, 0)} strokeWidth={n1(g.u * 2.2)} opacity={0.13} />
      {curtain(winX - g.pp * 0.22, g.pp * 0.3, -1, "cl")}
      {curtain(winX + winW - g.pp * 0.08, g.pp * 0.3, 1, "cr")}
      <rect
        x={n1(winX - g.pp * 0.3)}
        y={n1(winTop - g.u * 7.5)}
        width={n1(winW + g.pp * 0.6)}
        height={n1(g.u * 1.5)}
        rx={n1(g.u * 0.7)}
        fill={P.shd("#8A5A3A", 0)}
      />
      {lightShafts(c, openings, F, 0)}
      {bookshelf}
      {lamp}
      {frames}
      {sofa}
      {floorPlant(c, "pl", sx + sw + g.pp * 0.3, F, K * 1.1, 0)}
    </g>
  );
  const mid = (f: number, fps: number) => (
    <>
      {wallStatic}
      {clock(c, "clk", g.cx + g.pp * 0.1, F - g.pp * 1.45, g.pp * 0.09, f, fps, 0)}
    </>
  );
  const ground = floor(c, "fl", {
    color: "#B7865A",
    kind: "planks",
    base: "#F2EBDD",
    rug: { color: "#C46A5A", trim: "#F2D9A8", w: g.pp * 2.4 },
  });
  const fore = (
    <g>
      {floorPlant(c, "fp", g.pp * 0.02, g.H + g.pp * 0.05, g.pp * 0.8, 0, { ink: true })}
      {deskCorner(c, 1, "#9A6A44", "mug")}
    </g>
  );
  return {
    sky: buildSky(c, { horizon: winBot + g.pp * 0.1, clouds: 2 }),
    far,
    mid,
    ground,
    fore,
    depth: { mid: WALL_DEPTH },
    clip: viewClip(c, winBot),
  };
};

/* ---------------------------------------------------------------- palace (throne hall) */

export const palace: SetBuilder = (c): Built => {
  const { g, P, accent } = c;
  const { F, K, ceil, showCeil } = room(c, 3.4);
  const stone = "#E9DCC4";
  const bayW = g.pp * 1.05;
  const winW = g.pp * 0.46;
  const winTop = F - g.pp * 2.75;
  const winBot = F - g.pp * 1.35;
  const openings = windowRow(c, winTop, winBot, winW, bayW - winW, { arch: true, skipCentre: g.pp * 0.4 });
  const far = windowView(c, "wv", "hills", winBot + g.pp * 0.25);
  // pilasters between windows
  const pilasters: React.ReactNode[] = [];
  const torches: Pt[] = [];
  const n = Math.ceil((g.x1 - g.x0) / bayW) + 2;
  for (let i = -n; i <= n; i++) {
    const x = g.cx + (i + 0.5) * bayW;
    if (x < g.x0 - bayW || x > g.x1 + bayW) continue;
    pilasters.push(
      column(c, `pc${i}`, x, F + 4, K * 0.26, F - (showCeil ? ceil : g.y0) + 4, "#E2D2B4", 0, {}),
    );
    if (Math.abs(x - g.cx) > g.pp * 0.3) torches.push([x, F - g.pp * 1.05]);
  }
  // drape and emblem behind the centre (where a throne would stand)
  const drW = g.pp * 0.9;
  const drape = (
    <g key="drape">
      <path
        d={`M${n1(g.cx - drW / 2)},${n1(winTop - g.pp * 0.1)}H${n1(g.cx + drW / 2)}V${n1(F + 4)}H${n1(g.cx - drW / 2)}Z`}
        fill={P.lit("#8E2E3A", 0)}
      />
      {[0.2, 0.4, 0.6, 0.8].map((k, i) => (
        <rect
          key={i}
          x={n1(g.cx - drW / 2 + drW * k - g.u * 0.8)}
          y={n1(winTop - g.pp * 0.1)}
          width={n1(g.u * 1.6)}
          height={n1(F - winTop + g.pp * 0.1)}
          fill={P.shd("#8E2E3A", 0)}
        />
      ))}
      <rect
        x={n1(g.cx - drW / 2 - g.u)}
        y={n1(winTop - g.pp * 0.16)}
        width={n1(drW + g.u * 2)}
        height={n1(g.pp * 0.08)}
        fill={P.lit("#D9B45A", 0)}
      />
      <path
        d={`M${n1(g.cx - drW / 2)},${n1(winTop - g.pp * 0.08)}${Array.from({ length: 6 }, (_, k) => `Q${n1(g.cx - drW / 2 + (drW * (k + 0.5)) / 6)},${n1(winTop + g.pp * 0.04)} ${n1(g.cx - drW / 2 + (drW * (k + 1)) / 6)},${n1(winTop - g.pp * 0.08)}`).join("")}Z`}
        fill={P.lit("#A8384A", 0)}
      />
      <circle cx={n1(g.cx)} cy={n1(winTop + g.pp * 0.45)} r={n1(g.pp * 0.2)} fill={P.lit("#D9B45A", 0)} />
      <path
        d={polyD([
          [g.cx - g.pp * 0.11, winTop + g.pp * 0.52],
          [g.cx - g.pp * 0.12, winTop + g.pp * 0.38],
          [g.cx - g.pp * 0.06, winTop + g.pp * 0.45],
          [g.cx, winTop + g.pp * 0.34],
          [g.cx + g.pp * 0.06, winTop + g.pp * 0.45],
          [g.cx + g.pp * 0.12, winTop + g.pp * 0.38],
          [g.cx + g.pp * 0.11, winTop + g.pp * 0.52],
        ])}
        fill={P.lit("#8E2E3A", 0)}
      />
    </g>
  );
  const wallStatic = (
    <g>
      {backWall(c, "wall", {
        color: stone,
        openings,
        frame: "#D9C6A2",
        mullions: 0,
        transoms: 0,
        wainscot: { h: K * 0.5 - (g.midBase - F), color: "#CDB894" },
        ceiling: showCeil ? { y: ceil, color: "#C9B48E" } : undefined,
      })}
      {lightShafts(c, openings, F, 0)}
      {pilasters}
      {drape}
    </g>
  );
  const bannerXs = openings.map((o) => o.x + o.w / 2).filter((x) => Math.abs(x - g.cx) > g.pp * 0.8);
  const mid = (f: number, fps: number) => (
    <>
      {wallStatic}
      {bannerXs.map((x, i) =>
        hangingBanner(
          c,
          `bn${i}`,
          x,
          winBot + g.pp * 0.08,
          g.pp * 0.26,
          g.pp * 0.55,
          i % 2 ? accent : "#8E2E3A",
          f + i * 17,
          fps,
          0,
          { emblem: "#D9B45A", trim: "#D9B45A" },
        ),
      )}
      {torches.map(([x, y], i) => (
        <g key={`to${i}`}>
          <path
            d={polyD([
              [x - K * 0.06, y - K * 0.02],
              [x + K * 0.06, y - K * 0.02],
              [x + K * 0.025, y + K * 0.14],
              [x - K * 0.025, y + K * 0.14],
            ])}
            fill={P.shd("#6B4A33", 0)}
          />
          {P.night || P.sunset ? flame(c, `tf${i}`, x, y - K * 0.02, K * 0.16, f, fps) : null}
        </g>
      ))}
    </>
  );
  // floor: marble checker + a royal carpet runner from the back
  const vy = g.gy - g.pp * 0.95;
  const proj = (xb: number, y: number) => g.cx + (xb - g.cx) * ((y - vy) / Math.max(1, g.y1 - vy));
  const runW = g.pp * 1.1;
  const runner: Pt[] = [
    [proj(g.cx - runW / 2, g.back), g.back],
    [proj(g.cx + runW / 2, g.back), g.back],
    [proj(g.cx + runW / 2, g.y1), g.y1],
    [proj(g.cx - runW / 2, g.y1), g.y1],
  ];
  const trimIn = g.u * 2.2;
  const ground = (
    <g>
      {floor(c, "fl", { color: "#EDE3D2", kind: "checker", alt: "#CDBFA8", base: "#CDB894" })}
      <path d={polyD(runner)} fill={P.lit("#A8303E", 0)} />
      <path
        d={polyD([
          [proj(g.cx - runW / 2 + trimIn, g.back), g.back],
          [proj(g.cx - runW / 2 + trimIn * 1.6, g.back), g.back],
          [proj(g.cx - runW / 2 + trimIn * 1.6, g.y1), g.y1],
          [proj(g.cx - runW / 2 + trimIn, g.y1), g.y1],
        ])}
        fill={P.lit("#D9B45A", 0)}
      />
      <path
        d={polyD([
          [proj(g.cx + runW / 2 - trimIn * 1.6, g.back), g.back],
          [proj(g.cx + runW / 2 - trimIn, g.back), g.back],
          [proj(g.cx + runW / 2 - trimIn, g.y1), g.y1],
          [proj(g.cx + runW / 2 - trimIn * 1.6, g.y1), g.y1],
        ])}
        fill={P.lit("#D9B45A", 0)}
      />
      <rect
        x={n1(g.x0)}
        y={n1(g.back)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.u * 1.5)}
        fill={P.shd("#CDB894", 0)}
        opacity={0.6}
      />
    </g>
  );
  // foreground: column edges at both frame edges (outside the actors' band)
  const cw = g.pp * 0.24;
  const fore = (
    <g>
      {column(c, "fcl", -cw * 0.08, g.H + 4, cw, g.H - g.y0 + 8, "#E2D2B4", 0, { ink: true })}
      {column(c, "fcr", g.W + cw * 0.08, g.H + 4, cw, g.H - g.y0 + 8, "#E2D2B4", 0, { ink: true })}
    </g>
  );
  return {
    sky: buildSky(c, { horizon: winBot + g.pp * 0.15, clouds: 3 }),
    far,
    mid,
    ground,
    fore,
    depth: { mid: WALL_DEPTH },
    clip: viewClip(c, winBot),
  };
};

void vGrad;
void bush;
