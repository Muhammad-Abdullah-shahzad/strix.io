/**
 * Scene props and held props for the pixel pack, on the same art-pixel grid as the characters
 * (one art pixel = PX stage units). Base centre at (0, 0). Lights (fire, torch, bulb, windows) animate in
 * flame frames and glow at night; other colours take the set's time-of-day palette swap.
 */
import React from "react";
import { withEverydayProps } from "@strix/shared";
import { SCENE_PROPS, type SceneProp, type TimeOfDay } from "@strix/shared";
import type { HeldPropProps, PropArtProps } from "../../types";
import { PX, pixelShadow } from "./character";
import { drawFlame, drawHeld } from "./held";
import { INK_ID, LIGHT, MAT, darken, lighten, mix, tod } from "./palette";
import { tickOf } from "./poses";
import { Grid, cid, gridPaths, hash01, Lru, PixelPaths, type PathPart } from "./raster";

/** Nominal size in art pixels (outline included). */
export const ART_SIZE: Record<SceneProp, [number, number]> = withEverydayProps({
  "coin-pile": [12, 6],
  "money-bag": [10, 12],
  "treasure-chest": [16, 13],
  scroll: [10, 12],
  books: [10, 9],
  crown: [10, 8],
  sword: [8, 15],
  shield: [10, 12],
  "test-tubes": [14, 12],
  hourglass: [10, 15],
  flag: [18, 42],
  torch: [8, 30],
  cart: [24, 15],
  throne: [18, 28],
  table: [24, 14],
  computer: [26, 26],
  "chart-board": [22, 32],
  globe: [14, 22],
  map: [24, 30],
  lightbulb: [10, 16],
  clock: [14, 40],
  wheat: [16, 20],
  barrel: [10, 13],
  fire: [14, 16],
  rock: [18, 10],
  ship: [56, 56],
  tent: [36, 28],
  column: [12, 52],
  statue: [18, 46],
  tree: [34, 50],
  house: [40, 42],
  tower: [24, 70],
  wall: [58, 28],
  gate: [46, 48],
  rocket: [28, 74],
  planet: [62, 36],
});

export const PROP_SIZE: Record<SceneProp, { width: number; height: number }> = Object.fromEntries(
  SCENE_PROPS.map((k) => [k, { width: ART_SIZE[k][0] * PX, height: ART_SIZE[k][1] * PX }]),
) as Record<SceneProp, { width: number; height: number }>;

export const PROP_LAYER: Record<SceneProp, "back" | "mid" | "front"> = withEverydayProps({
  "coin-pile": "front",
  "money-bag": "front",
  "treasure-chest": "front",
  scroll: "front",
  books: "front",
  crown: "front",
  sword: "mid",
  shield: "front",
  "test-tubes": "front",
  hourglass: "mid",
  flag: "mid",
  torch: "mid",
  cart: "mid",
  throne: "mid",
  table: "mid",
  computer: "mid",
  "chart-board": "mid",
  globe: "mid",
  map: "mid",
  lightbulb: "mid",
  clock: "mid",
  wheat: "mid",
  barrel: "mid",
  fire: "mid",
  rock: "mid",
  ship: "back",
  tent: "back",
  column: "back",
  statue: "back",
  tree: "back",
  house: "back",
  tower: "back",
  wall: "back",
  gate: "back",
  rocket: "back",
  planet: "back",
});

/** Props that give light (glow at night, flame frames). */
const LIGHTS: Partial<Record<SceneProp, { x: number; y: number; r: number }>> = {
  fire: { x: 0, y: -9, r: 14 },
  torch: { x: 0, y: -27, r: 11 },
  lightbulb: { x: 0, y: -10, r: 11 },
};

/** Animation cycle length in ticks (0 = static). */
const CYCLE: Partial<Record<SceneProp, number>> = {
  fire: 6,
  torch: 6,
  flag: 8,
  ship: 8,
  tent: 8,
  tower: 8,
  clock: 8,
  hourglass: 8,
  "test-tubes": 8,
  globe: 32,
  lightbulb: 8,
  "coin-pile": 16,
  "treasure-chest": 16,
  house: 12,
  rocket: 4,
  computer: 8,
  planet: 0,
};

/* ---------------------------------------------------------------- drawing context */

type Ctx = {
  g: Grid;
  /** Colour through the time-of-day swap. */
  k: (hex: string) => number;
  /** Light colour (never darkened). */
  lit: (hex: string) => number;
  t: number;
  time: TimeOfDay;
  accent: string;
  seed: number;
};
type Ramp3 = { d: number; b: number; l: number };
const rampOf = (c: Ctx, r: { d: string; b: string; l: string }): Ramp3 => ({
  d: c.k(r.d),
  b: c.k(r.b),
  l: c.k(r.l),
});
const art = (c: Ctx, rows: readonly string[], x: number, y: number, map: Record<string, number>) =>
  c.g.stamp(rows, x, y, map);

/** Shade a filled box: left column light, right column dark (light from the upper left). */
function box(c: Ctx, x: number, y: number, w: number, h: number, r: Ramp3): void {
  c.g.rect(x, y, w, h, r.b);
  c.g.vline(x + w - 1, y, y + h - 1, r.d);
  c.g.vline(x, y, y + h - 1, r.l);
}

function bricks(c: Ctx, x: number, y: number, w: number, h: number, r: Ramp3, bw = 4): void {
  c.g.rect(x, y, w, h, r.b);
  for (let j = 0; j < h; j++) {
    const yy = y + j;
    if (j % 3 === 2) c.g.hline(x, x + w - 1, yy, r.d);
    else {
      const off = Math.floor(j / 3) % 2 ? Math.floor(bw / 2) : 0;
      for (let i = 0; i < w; i++) if ((i + off) % bw === 0) c.g.set(x + i, yy, r.d);
      if (j % 3 === 0) for (let i = 0; i < w; i++) if ((i + off) % bw === 1) c.g.set(x + i, yy, r.l);
    }
  }
}

function glassWindow(c: Ctx, x: number, y: number, w: number, h: number, frame: Ramp3): void {
  const on = c.time !== "day";
  c.g.rect(x - 1, y - 1, w + 2, h + 2, frame.d);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const col = on
        ? j === 0 || i === 0
          ? c.lit(LIGHT.on)
          : c.lit(LIGHT.glow)
        : j + i < 2
          ? c.k("#E6F6FF")
          : c.k("#7EB8DA");
      c.g.set(x + i, y + j, col);
    }
  if (w >= 3) c.g.vline(x + Math.floor(w / 2), y, y + h - 1, frame.d);
  if (h >= 4) c.g.hline(x, x + w - 1, y + Math.floor(h / 2), frame.d);
}

/* ---------------------------------------------------------------- the props */

const DRAW: Record<SceneProp, (c: Ctx) => void> = withEverydayProps({
  "coin-pile": (c) => {
    const G = rampOf(c, MAT.gold);
    art(c, ["....YYGG....", "..YGGgGGGg..", ".YGgGGGgGGg.", "YGGGgGGGGgGg", "gGgggGggGggg"], -6, -6, {
      Y: G.l,
      G: G.b,
      g: G.d,
    });
    sparkle(c, [-2, -6], [3, -4]);
  },
  "money-bag": (c) => {
    const S = rampOf(c, { d: "#7E5E36", b: "#B08A56", l: "#CEAA72" });
    const G = rampOf(c, MAT.gold);
    art(
      c,
      [
        "...ZZZZ...",
        "....ss....",
        "...CCCC...",
        "..CLCCCC..",
        ".CLCCCCCc.",
        "CLCCYYCCCc",
        "CCCYCCCCCc",
        "CCCCYYCCCc",
        "CCCCCCYCcc",
        ".CCYYYCcc.",
        "..cccccc..",
      ],
      -5,
      -12,
      { Z: c.k("#8E2232"), s: S.d, C: S.b, c: S.d, L: S.l, Y: G.b },
    );
  },
  "treasure-chest": (c) => {
    const W = rampOf(c, MAT.wood);
    const G = rampOf(c, MAT.gold);
    // lid
    c.g.rect(-7, -12, 14, 4, W.b);
    c.g.hline(-6, 5, -13, W.l);
    c.g.hline(-7, 6, -9, W.d);
    // body
    box(c, -7, -8, 14, 6, W);
    c.g.hline(-7, 6, -6, W.d);
    for (const x of [-6, 4]) {
      c.g.rect(x, -13, 2, 11, G.b);
      c.g.vline(x + 1, -13, -3, G.d);
    }
    c.g.rect(-1, -9, 2, 3, G.l);
    c.g.set(0, -8, c.k("#2A2232"));
    // treasure peeking out
    c.g.hline(-5, 4, -14, G.l);
    c.g.set(-3, -15, G.b);
    c.g.set(2, -15, G.b);
    sparkle(c, [-3, -15], [3, -14]);
  },
  scroll: (c) => {
    const P = rampOf(c, MAT.paper);
    const W = rampOf(c, MAT.wood);
    c.g.rect(-5, -12, 10, 2, W.b);
    c.g.hline(-5, 4, -11, W.d);
    c.g.rect(-4, -10, 8, 7, P.b);
    c.g.vline(3, -10, -4, P.d);
    for (let y = -9; y <= -5; y += 2) c.g.hline(-3, y === -5 ? 0 : 2, y, c.k("#8A7A5E"));
    c.g.rect(-5, -3, 10, 2, W.b);
    c.g.hline(-5, 4, -2, W.d);
    c.g.rect(1, -5, 2, 2, c.k("#C8303A"));
  },
  books: (c) => {
    const cols = ["#C8383E", "#3A64C4", "#2F9A4C"];
    cols.forEach((h, i) => {
      const y = -3 - i * 2;
      const x = -4 + (i === 1 ? 1 : 0);
      const r = rampOf(c, { d: darken(h, 0.3), b: h, l: lighten(h, 0.3) });
      c.g.rect(x, y, 8, 2, r.b);
      c.g.hline(x, x + 7, y + 1, r.d);
      c.g.vline(x + 7, y, y + 1, c.k("#F2E6C8"));
      c.g.set(x + 2, y, c.k(MAT.gold.l));
    });
    // an open book on top
    const P = rampOf(c, MAT.paper);
    art(c, ["PPP.PPP", "PPPpPPP", "pppppp."], -3, -9, { P: P.l, p: P.d });
  },
  crown: (c) => {
    const G = rampOf(c, MAT.gold);
    const R = rampOf(c, { d: "#7E1E26", b: "#B8303A", l: "#E25A5A" });
    art(c, ["Y..Y..Y.", "GY.G.YG.", "GGGGGGG.", "GRGUGRG."], -4, -8, {
      Y: G.l,
      G: G.b,
      R: c.k("#E0405A"),
      U: c.k("#4A8AF0"),
    });
    c.g.rect(-5, -4, 10, 2, R.b);
    c.g.hline(-4, 4, -3, R.d);
    c.g.set(-5, -2, c.k(MAT.gold.b));
    c.g.set(4, -2, c.k(MAT.gold.b));
  },
  sword: (c) => {
    const S = rampOf(c, MAT.stone);
    const M = rampOf(c, MAT.steel);
    const G = rampOf(c, MAT.gold);
    // pommel, grip and guard at the top, blade going down into a stone
    c.g.rect(-1, -15, 2, 1, G.l);
    c.g.rect(-1, -14, 2, 2, c.k(MAT.leather.b));
    c.g.hline(-3, 2, -12, G.b);
    c.g.set(-3, -12, G.d);
    c.g.set(2, -12, G.d);
    for (let y = -11; y <= -5; y++) {
      c.g.set(-1, y, M.l);
      c.g.set(0, y, M.b);
    }
    c.g.ellipse(-4, -6, 8, 5, S.b);
    c.g.hline(-3, 2, -2, S.d);
    c.g.set(-3, -5, S.l);
    c.g.set(-2, -6, S.l);
    c.g.set(-1, -5, S.d);
    c.g.set(0, -5, S.d);
  },
  shield: (c) => {
    const M = rampOf(c, MAT.steel);
    const A = rampOf(c, { d: darken(c.accent, 0.35), b: c.accent, l: lighten(c.accent, 0.3) });
    const G = rampOf(c, MAT.gold);
    c.g.ellipse(-5, -12, 10, 11, M.b);
    c.g.ellipse(-4, -11, 8, 9, A.b);
    c.g.ellipse(-2, -9, 3, 3, A.l);
    c.g.rect(-1, -8, 2, 2, G.b);
    c.g.set(0, -7, G.d);
    c.g.rect(-1, -2, 2, 1, M.d);
  },
  "test-tubes": (c) => {
    const W = rampOf(c, MAT.wood);
    const liquids = ["#6EE06A", "#F05AA0", "#5AC8F0", "#F2C230"];
    liquids.forEach((h, i) => {
      const x = -5 + i * 3;
      const top = -11 + (i % 2);
      c.g.vline(x, top, -3, c.k("#CDEFF6"));
      c.g.vline(x + 1, top, -3, c.k("#9CD0E6"));
      const lv = -7 + (i % 2);
      c.g.rect(x, lv, 2, -3 - lv + 1, c.lit(h));
      if ((c.t + i * 3) % 8 < 4) c.g.set(x + (i % 2), lv - 1 - ((c.t + i) % 2), c.lit(lighten(h, 0.6)));
    });
    c.g.rect(-7, -6, 14, 1, W.b);
    c.g.rect(-7, -3, 14, 2, W.b);
    c.g.hline(-7, 6, -2, W.d);
    c.g.vline(-7, -6, -2, W.d);
    c.g.vline(6, -6, -2, W.d);
  },
  hourglass: (c) => {
    const W = rampOf(c, MAT.wood);
    const S = c.k(MAT.sand.b);
    const Sd = c.k(MAT.sand.d);
    const glass = c.k("#CDEFF6");
    c.g.rect(-5, -15, 10, 2, W.b);
    c.g.rect(-5, -3, 10, 2, W.b);
    c.g.hline(-5, 4, -14, W.d);
    c.g.hline(-5, 4, -2, W.d);
    c.g.vline(-5, -13, -4, W.d);
    c.g.vline(4, -13, -4, W.d);
    const shape = ["GGGGGG", ".GGGG.", "..GG..", "..GG..", ".GGGG.", "GGGGGG"];
    for (let j = 0; j < 10; j++) {
      const r = shape[Math.min(5, Math.floor((j * 6) / 10))] ?? "";
      for (let i = 0; i < 6; i++) if (r[i] === "G") c.g.set(-3 + i, -13 + j, glass);
    }
    const k = (c.t % 8) / 8;
    // sand: top shrinks, bottom grows (looping)
    for (let j = 0; j < 3; j++)
      if (j >= Math.round(k * 2)) c.g.hline(-2 + Math.floor(j / 2), 1 - Math.floor(j / 2), -11 + j, S);
    for (let j = 0; j < 2 + Math.round(k * 2); j++)
      c.g.hline(-2 + (j > 1 ? 1 : 0), 1 - (j > 1 ? 1 : 0), -4 - j, j === 0 ? Sd : S);
    if (c.t % 2 === 0) c.g.vline(-1, -8, -6, S);
    else c.g.vline(0, -8, -6, S);
  },
  flag: (c) => {
    const W = rampOf(c, MAT.darkwood);
    c.g.vline(-7, -41, -2, W.b);
    c.g.vline(-6, -41, -2, W.d);
    c.g.rect(-8, -43, 3, 2, c.k(MAT.gold.l));
    c.g.rect(-9, -3, 5, 2, W.d);
    const A = { d: c.k(darken(c.accent, 0.35)), b: c.k(c.accent), l: c.k(lighten(c.accent, 0.35)) };
    const ph = c.t % 8;
    for (let i = 0; i < 13; i++) {
      const off = Math.round(Math.sin((i - ph) * 0.8) * 1.2 * (i / 12));
      for (let j = 0; j < 11; j++) {
        const col = j === 0 ? A.l : j === 10 ? A.d : (i + ph) % 4 === 0 && i > 2 ? A.d : A.b;
        c.g.set(-5 + i, -40 + j + off, col);
      }
    }
    // emblem
    c.g.rect(-1 + 0, -37, 3, 3, c.k(MAT.gold.l));
  },
  torch: (c) => {
    const W = rampOf(c, MAT.darkwood);
    const M = rampOf(c, MAT.steel);
    c.g.vline(-1, -22, -2, W.b);
    c.g.vline(0, -22, -2, W.d);
    c.g.rect(-3, -3, 6, 2, W.d);
    c.g.rect(-3, -25, 6, 3, M.b);
    c.g.hline(-3, 2, -23, M.d);
    drawFlame(c.g, 0, -26, Math.floor(c.t / 2), true);
  },
  cart: (c) => {
    const W = rampOf(c, MAT.wood);
    const D = rampOf(c, MAT.darkwood);
    const H = rampOf(c, { d: "#B8902E", b: "#E2BE52", l: "#F6DC86" });
    // hay load
    for (let i = 0; i < 18; i++)
      c.g.vline(
        -10 + i,
        -14 + Math.round(Math.abs(Math.sin(i * 1.3)) * 1.5),
        -9,
        i % 3 === 0 ? H.d : i % 3 === 1 ? H.b : H.l,
      );
    box(c, -11, -9, 20, 4, W);
    c.g.hline(-11, 8, -8, W.d);
    c.g.hline(9, 11, -7, D.b);
    for (const wx of [-8, 3]) {
      c.g.ellipse(wx - 3, -7, 7, 7, D.b);
      c.g.ellipse(wx - 1, -5, 3, 3, D.l);
      c.g.set(wx, -4, D.d);
    }
  },
  throne: (c) => {
    const G = rampOf(c, MAT.gold);
    const R = rampOf(c, { d: "#5A1428", b: "#8E2240", l: "#B8405A" });
    // back
    c.g.rect(-6, -27, 12, 16, G.b);
    c.g.rect(-4, -25, 8, 13, R.b);
    c.g.vline(3, -25, -13, R.d);
    c.g.set(-6, -28, G.l);
    c.g.set(5, -28, G.l);
    c.g.rect(-1, -29, 2, 2, G.l);
    c.g.set(0, -24, c.k("#E0405A"));
    // seat and arms
    c.g.rect(-8, -14, 3, 6, G.b);
    c.g.rect(5, -14, 3, 6, G.d);
    c.g.rect(-6, -11, 12, 3, R.l);
    c.g.hline(-6, 5, -9, R.d);
    box(c, -7, -8, 14, 3, G);
    // legs
    c.g.rect(-7, -5, 2, 4, G.d);
    c.g.rect(5, -5, 2, 4, G.d);
  },
  table: (c) => {
    const W = rampOf(c, MAT.wood);
    c.g.rect(-12, -13, 24, 3, W.b);
    c.g.hline(-12, 11, -13, W.l);
    c.g.hline(-12, 11, -11, W.d);
    for (const x of [-11, 8]) {
      c.g.rect(x, -10, 3, 9, W.b);
      c.g.vline(x + 2, -10, -2, W.d);
    }
    c.g.hline(-8, 7, -6, W.d);
  },
  computer: (c) => {
    const D = rampOf(c, MAT.darkwood);
    const M = rampOf(c, { d: "#2A2834", b: "#46444E", l: "#6A6874" });
    // desk
    c.g.rect(-13, -12, 26, 2, D.l);
    c.g.hline(-13, 12, -11, D.d);
    c.g.rect(-12, -10, 4, 9, D.b);
    c.g.rect(8, -10, 4, 9, D.b);
    c.g.hline(-12, -9, -6, D.d);
    // monitor
    c.g.rect(-8, -26, 16, 12, M.b);
    c.g.rect(-7, -25, 14, 9, c.lit("#1E3A5A"));
    const bars = [3, 5, 4, 7];
    bars.forEach((h, i) => c.g.rect(-5 + i * 3, -17 - h, 2, h, c.lit(i === 3 ? c.accent : "#6AC8FF")));
    if (c.t % 8 < 4) c.g.set(5, -24, c.lit("#FFFFFF"));
    c.g.rect(-2, -14, 4, 2, M.d);
    // keyboard
    c.g.rect(-6, -13, 10, 1, M.l);
  },
  "chart-board": (c) => {
    const W = rampOf(c, MAT.wood);
    // easel legs
    c.g.line(-6, -8, -9, -2, W.d);
    c.g.line(5, -8, 8, -2, W.d);
    c.g.vline(-1, -12, -2, W.b);
    // board
    c.g.rect(-11, -31, 22, 23, W.b);
    c.g.rect(-10, -30, 20, 21, c.k("#F4F2EA"));
    c.g.vline(-8, -28, -11, c.k("#4A4858"));
    c.g.hline(-8, 8, -11, c.k("#4A4858"));
    const hs = [4, 7, 6, 11, 15];
    hs.forEach((h, i) => {
      const col = i === hs.length - 1 ? c.k(c.accent) : c.k("#5A8AE0");
      c.g.rect(-6 + i * 3, -12 - h, 2, h, col);
    });
    c.g.line(-6, -19, 7, -29, c.k("#C8303A"));
    c.g.set(8, -30, c.k("#C8303A"));
    c.g.set(7, -30, c.k("#C8303A"));
    c.g.set(8, -29, c.k("#C8303A"));
  },
  globe: (c) => {
    const W = rampOf(c, MAT.wood);
    const G = rampOf(c, MAT.gold);
    const sea = rampOf(c, { d: "#1E4E8A", b: "#2E78C8", l: "#6AAEE8" });
    const land = rampOf(c, { d: "#2E6E36", b: "#4E9A44", l: "#7EC060" });
    const cx = 0;
    const cy = -14;
    const R = 6;
    for (let y = -R; y < R; y++)
      for (let x = -R; x < R; x++) {
        const nx = (x + 0.5) / R;
        const ny = (y + 0.5) / R;
        if (nx * nx + ny * ny > 1) continue;
        const lon = Math.asin(nx / Math.sqrt(Math.max(0.01, 1 - ny * ny))) + (c.t / 32) * Math.PI * 2;
        const isLand = Math.sin(lon * 2) + Math.cos(ny * 4 + lon) * 0.8 > 0.6;
        const shade = nx > 0.5 || ny > 0.55 ? "d" : nx < -0.3 && ny < -0.2 ? "l" : "b";
        c.g.set(cx + x, cy + y, (isLand ? land : sea)[shade]);
      }
    // meridian ring and stand
    for (let y = -R - 1; y <= R; y++) c.g.set(cx + R + 1 - (Math.abs(y) > 4 ? 1 : 0), cy + y, G.b);
    c.g.vline(0, -7, -3, W.b);
    c.g.rect(-4, -3, 8, 2, W.d);
  },
  map: (c) => {
    const W = rampOf(c, MAT.wood);
    const P = rampOf(c, MAT.paper);
    c.g.line(-6, -8, -10, -2, W.d);
    c.g.line(5, -8, 9, -2, W.d);
    c.g.rect(-12, -29, 24, 20, W.b);
    c.g.rect(-11, -28, 22, 18, P.b);
    // coastline land
    for (let y = -27; y <= -11; y++)
      for (let x = -10; x <= 10; x++) {
        const v = Math.sin(x * 0.5) * 2 + Math.cos(y * 0.6) * 2 + x * 0.25;
        if (v > 1.4) c.g.set(x, y, c.k("#9CC27A"));
        else if (v > 1.0) c.g.set(x, y, c.k("#C8B48A"));
        else c.g.set(x, y, c.k("#9CC8E0"));
      }
    // dotted route and the X
    const route: [number, number][] = [
      [-8, -13],
      [-6, -15],
      [-4, -16],
      [-2, -18],
      [0, -19],
      [2, -21],
    ];
    for (const [x, y] of route) c.g.set(x, y, c.k("#8E2232"));
    for (const [x, y] of [
      [4, -24],
      [6, -24],
      [5, -23],
      [4, -22],
      [6, -22],
    ] as const)
      c.g.set(x, y, c.k("#C8303A"));
  },
  lightbulb: (c) => {
    const M = rampOf(c, MAT.steel);
    const on = c.lit("#FFE87A");
    const hi = c.lit("#FFFBE0");
    art(
      c,
      [
        "..YYYY..",
        ".YWWYYY.",
        "YWWYYYYY",
        "YWYYYYYY",
        "YYYYYYYY",
        ".YYYYYY.",
        "..YYYY..",
        "...YY...",
        "..MMMM..",
        "..mmmm..",
        "..MMMM..",
        "...mm...",
      ],
      -4,
      -14,
      {
        Y: on,
        W: hi,
        M: M.b,
        m: M.d,
      },
    );
    c.g.vline(-1, -9, -8, c.lit("#E8A830"));
    c.g.vline(0, -9, -8, c.lit("#E8A830"));
    sparkle(c, [-6, -14], [5, -11]);
  },
  clock: (c) => {
    const W = rampOf(c, MAT.darkwood);
    const G = rampOf(c, MAT.gold);
    // case
    c.g.rect(-6, -38, 12, 36, W.b);
    c.g.vline(5, -38, -3, W.d);
    c.g.vline(-6, -38, -3, W.l);
    c.g.rect(-7, -40, 14, 3, W.d);
    c.g.rect(-7, -3, 14, 2, W.d);
    // face
    c.g.ellipse(-4, -36, 8, 8, c.k("#F4ECD6"));
    c.g.set(0, -32, c.k("#2A2232"));
    c.g.vline(0, -35, -32, c.k("#2A2232"));
    c.g.hline(0, 2, -32, c.k("#2A2232"));
    // pendulum window
    c.g.rect(-3, -26, 6, 20, c.k("#2A2032"));
    const sw = [0, 1, 1, 0, 0, -1, -1, 0][c.t % 8] ?? 0;
    c.g.line(0, -26, sw, -12, G.b);
    c.g.rect(sw - 1, -12, 3, 3, G.l);
  },
  wheat: (c) => {
    const S = rampOf(c, { d: "#B8902E", b: "#E2BE52", l: "#F6DC86" });
    for (let i = 0; i < 9; i++) {
      const x = -6 + i * 1.5;
      const top = -19 + Math.round(Math.abs(i - 4) * 0.6);
      const bx = Math.round(x);
      const lean = Math.round((i - 4) * 0.5);
      c.g.line(bx, top + 4, Math.round(bx * 0.4), -2, S.d);
      c.g.rect(bx + lean - 1, top, 2, 5, i % 2 ? S.l : S.b);
      c.g.set(bx + lean, top - 1, S.l);
    }
    c.g.rect(-3, -9, 6, 2, c.k("#8A5A34"));
  },
  barrel: (c) => {
    const W = rampOf(c, MAT.wood);
    const M = rampOf(c, MAT.steel);
    for (let y = -13; y <= -2; y++) {
      const bulge = y > -11 && y < -4 ? 1 : 0;
      c.g.hline(-4 - bulge, 3 + bulge, y, W.b);
      c.g.set(3 + bulge, y, W.d);
      c.g.set(-4 - bulge, y, W.l);
      c.g.set(-1, y, W.d);
    }
    for (const y of [-12, -7, -3]) c.g.hline(-5, 4, y, M.d);
    c.g.hline(-3, 2, -13, W.l);
  },
  fire: (c) => {
    const S = rampOf(c, MAT.stone);
    const W = rampOf(c, MAT.darkwood);
    c.g.line(-6, -3, 5, -5, W.b);
    c.g.line(-5, -5, 6, -3, W.d);
    for (let i = -7; i <= 6; i += 3) c.g.rect(i, -3, 2, 2, (i & 1) === 0 ? S.b : S.d);
    drawFlame(c.g, 0, -5, Math.floor(c.t / 2), true);
    if (c.t % 3 === 0) c.g.set(3, -15 - (c.t % 2), c.lit(LIGHT.on));
  },
  rock: (c) => {
    const S = rampOf(c, MAT.stone);
    c.g.ellipse(-9, -10, 18, 10, S.b);
    c.g.rect(-9, -4, 18, 2, S.b);
    for (let y = -10; y <= -2; y++)
      for (let x = -9; x <= 8; x++) {
        if (!c.g.get(x, y)) continue;
        if (x + y > -4 && hash01(x, y, 3) > 0.3) c.g.set(x, y, S.d);
        else if (x - y < 2 && y < -6 && hash01(x, y, 4) > 0.5) c.g.set(x, y, S.l);
      }
    c.g.hline(-6, -2, -9, c.k("#5E8A3E"));
    c.g.set(-5, -10, c.k("#5E8A3E"));
  },
  ship: (c) => {
    const W = rampOf(c, MAT.wood);
    const D = rampOf(c, MAT.darkwood);
    const S = rampOf(c, MAT.cream);
    // hull
    for (let y = -16; y <= -2; y++) {
      const k = (y + 16) / 14;
      const a = -26 + Math.round(k * k * 8);
      const b = 26 - Math.round(k * 6);
      c.g.hline(a, b, y, y === -16 ? W.l : y > -6 ? D.b : W.b);
    }
    c.g.hline(-26, 27, -17, D.d);
    c.g.hline(-22, 20, -11, c.k(c.accent));
    for (let x = -14; x <= 14; x += 7) c.g.rect(x, -14, 2, 2, c.k("#2A2032"));
    // masts
    c.g.vline(-8, -52, -17, D.b);
    c.g.vline(8, -46, -17, D.b);
    // sails
    const sail = (cx: number, top: number, w: number, h: number) => {
      for (let j = 0; j < h; j++) {
        const bulge = Math.round(Math.sin((j / h) * Math.PI) * 2);
        c.g.hline(cx - w + 1, cx + w + bulge, top + j, j === 0 ? S.d : S.b);
        c.g.set(cx + w + bulge, top + j, S.d);
      }
    };
    sail(-8, -48, 8, 12);
    sail(-8, -33, 9, 13);
    sail(8, -42, 7, 10);
    sail(8, -30, 8, 11);
    c.g.vline(-8, -48, -18, D.b);
    c.g.vline(8, -42, -18, D.b);
    // pennant
    const ph = c.t % 8;
    for (let i = 0; i < 6; i++) c.g.set(-7 + i, (ph + i) % 4 < 2 ? -53 : -52, c.k(c.accent));
    c.g.line(-26, -17, -30, -24, D.b);
  },
  tent: (c) => {
    const A = rampOf(c, {
      d: darken(c.accent, 0.4),
      b: mix(c.accent, "#F0E6D0", 0.35),
      l: mix(c.accent, "#FFFFFF", 0.55),
    });
    const C = rampOf(c, MAT.cream);
    for (let y = -24; y <= -2; y++) {
      const k = (y + 24) / 22;
      const half = Math.round(2 + k * 15);
      for (let x = -half; x <= half; x++) {
        const stripe = Math.floor((x + 40) / 4) % 2 === 0;
        c.g.set(x, y, x > half - 2 ? (stripe ? A.d : C.d) : stripe ? A.b : C.b);
      }
    }
    // door flap
    for (let y = -12; y <= -2; y++) {
      const w = Math.round((y + 12) * 0.5);
      c.g.hline(-w, w, y, c.k("#2A2032"));
    }
    c.g.vline(0, -28, -24, c.k(MAT.darkwood.b));
    const ph = c.t % 8;
    for (let i = 0; i < 5; i++) c.g.set(1 + i, -28 + ((i + ph) % 4 < 2 ? 0 : 1), c.k(c.accent));
  },
  column: (c) => {
    const S = rampOf(c, MAT.cream);
    c.g.rect(-6, -52, 12, 3, S.b);
    c.g.hline(-6, 5, -50, S.d);
    c.g.rect(-5, -49, 10, 2, S.l);
    for (let y = -47; y <= -6; y++) {
      c.g.hline(-4, 3, y, S.b);
      c.g.set(-2, y, S.d);
      c.g.set(1, y, S.d);
      c.g.set(3, y, S.d);
      c.g.set(-4, y, S.l);
    }
    c.g.rect(-5, -5, 10, 2, S.l);
    c.g.rect(-6, -3, 12, 2, S.b);
    c.g.hline(-6, 5, -2, S.d);
  },
  statue: (c) => {
    const S = rampOf(c, MAT.stone);
    // pedestal
    box(c, -8, -12, 16, 11, S);
    c.g.rect(-9, -13, 18, 2, S.l);
    c.g.rect(-9, -3, 18, 2, S.d);
    // a robed figure holding up a torch (stone)
    const F = rampOf(c, { d: "#6E7A70", b: "#9AA89C", l: "#C6D0C4" });
    c.g.rect(-3, -38, 6, 6, F.b);
    c.g.set(2, -36, F.d);
    for (let y = -32; y <= -14; y++) {
      const half = 3 + Math.floor((y + 32) / 6);
      c.g.hline(-half, half - 1, y, F.b);
      c.g.set(half - 1, y, F.d);
      if ((y + 32) % 4 === 0) c.g.set(-1, y, F.d);
    }
    c.g.line(3, -31, 5, -40, F.b);
    c.g.rect(4, -44, 3, 4, F.l);
    c.g.line(-3, -31, -5, -24, F.b);
  },
  tree: (c) => {
    const T = rampOf(c, MAT.wood);
    const Lf = rampOf(c, MAT.leaf);
    c.g.rect(-3, -18, 6, 16, T.b);
    c.g.vline(2, -18, -3, T.d);
    c.g.vline(-3, -18, -3, T.l);
    c.g.rect(-5, -3, 10, 1, T.d);
    const blobs: [number, number, number][] = [
      [0, -38, 10],
      [-9, -32, 8],
      [9, -32, 8],
      [-5, -24, 7],
      [6, -24, 7],
      [0, -28, 9],
    ];
    for (const [bx, by, r] of blobs) c.g.ellipse(bx - r, by - r, r * 2, r * 2, Lf.b);
    for (let y = -48; y <= -16; y++)
      for (let x = -17; x <= 16; x++) {
        if (c.g.get(x, y) !== Lf.b) continue;
        const above = c.g.get(x, y - 2) === Lf.b;
        const right = c.g.get(x + 2, y + 1) === Lf.b;
        if (!right && hash01(x, y, 7) > 0.25) c.g.set(x, y, Lf.d);
        else if (!above && hash01(x, y, 8) > 0.35) c.g.set(x, y, Lf.l);
        else if ((x * 3 + y * 5) % 11 === 0) c.g.set(x, y, Lf.d);
      }
  },
  house: (c) => {
    const Wl = rampOf(c, { d: "#B8A07A", b: "#E2CEA2", l: "#F4E6C4" });
    const R = rampOf(c, { d: "#7E2A22", b: "#B0423A", l: "#D2685A" });
    const D = rampOf(c, MAT.darkwood);
    // chimney + smoke
    c.g.rect(9, -40, 5, 10, rampOf(c, MAT.stone).b);
    const ph = c.t % 12;
    for (let i = 0; i < 3; i++) {
      const y = -43 - ((ph + i * 4) % 12);
      const x = 11 + Math.round(Math.sin((ph + i * 4) * 0.5));
      c.g.rect(x, y, 2 + (i === 1 ? 1 : 0), 2, c.k("#E6E6EE"));
    }
    // roof
    for (let y = -36; y <= -21; y++) {
      const half = 4 + Math.round((y + 36) * 1.2);
      for (let x = -half; x <= half; x++) c.g.set(x, y, (y + 36) % 3 === 2 ? R.d : x + y > 0 ? R.b : R.l);
    }
    // walls
    box(c, -16, -20, 32, 18, Wl);
    for (let y = -20; y <= -3; y += 4) c.g.hline(-16, 15, y, Wl.d);
    c.g.hline(-17, 16, -21, R.d);
    // door + windows
    c.g.rect(-3, -13, 7, 11, D.b);
    c.g.vline(0, -13, -3, D.d);
    c.g.set(2, -8, c.k(MAT.gold.b));
    glassWindow(c, -12, -15, 5, 5, D);
    glassWindow(c, 8, -15, 5, 5, D);
    glassWindow(c, -2, -31, 4, 4, D);
  },
  tower: (c) => {
    const S = rampOf(c, MAT.stone);
    const D = rampOf(c, MAT.darkwood);
    bricks(c, -10, -60, 20, 58, S, 5);
    c.g.vline(9, -60, -3, S.d);
    // battlements
    for (let x = -12; x <= 10; x += 4) c.g.rect(x, -66, 3, 5, S.b);
    c.g.rect(-12, -62, 24, 3, S.l);
    c.g.hline(-12, 11, -60, S.d);
    glassWindow(c, -2, -52, 3, 5, D);
    glassWindow(c, -2, -36, 3, 5, D);
    c.g.rect(-4, -14, 8, 12, D.b);
    c.g.hline(-3, 2, -15, D.d);
    // banner
    const ph = c.t % 8;
    c.g.vline(0, -70, -66, D.b);
    for (let i = 0; i < 6; i++) c.g.rect(1 + i, -70 + ((i + ph) % 4 < 2 ? 0 : 1), 1, 2, c.k(c.accent));
  },
  wall: (c) => {
    const S = rampOf(c, MAT.stone);
    bricks(c, -29, -22, 58, 20, S, 6);
    for (let x = -29; x <= 25; x += 6) {
      c.g.rect(x, -27, 4, 5, S.b);
      c.g.hline(x, x + 3, -27, S.l);
    }
    c.g.hline(-29, 28, -22, S.l);
    for (let x = -26; x <= 26; x += 13) {
      c.g.set(x, -14, c.k("#5E8A3E"));
      c.g.set(x + 1, -13, c.k("#5E8A3E"));
    }
  },
  gate: (c) => {
    const S = rampOf(c, MAT.stone);
    const D = rampOf(c, MAT.darkwood);
    const M = rampOf(c, MAT.steel);
    bricks(c, -23, -40, 46, 38, S, 6);
    for (let x = -23; x <= 19; x += 6) c.g.rect(x, -46, 4, 6, S.b);
    // arch opening with doors
    for (let y = -30; y <= -2; y++) {
      const k = y < -22 ? Math.sqrt(Math.max(0, 1 - ((y + 22) / 9) ** 2)) : 1;
      const half = Math.round(10 * k);
      for (let x = -half; x < half; x++)
        c.g.set(x, y, x === -1 || x === 0 ? D.d : (x + 20) % 4 === 0 ? D.d : D.b);
    }
    for (const y of [-24, -12]) c.g.hline(-9, 8, y, M.d);
    c.g.rect(-3, -16, 2, 2, M.l);
    c.g.rect(1, -16, 2, 2, M.l);
    // keystone
    c.g.rect(-2, -33, 4, 3, S.l);
  },
  rocket: (c) => {
    const Wt = rampOf(c, { d: "#A8B0BE", b: "#E8ECF2", l: "#FFFFFF" });
    const R = rampOf(c, { d: "#8E2232", b: "#D23A40", l: "#F06A60" });
    const M = rampOf(c, MAT.steel);
    // pad
    c.g.rect(-13, -4, 26, 3, M.d);
    c.g.hline(-13, 12, -4, M.l);
    // body
    for (let y = -68; y <= -10; y++) {
      const k = y < -56 ? Math.sqrt(Math.max(0, 1 - ((y + 56) / 13) ** 2)) : 1;
      const half = Math.max(1, Math.round(7 * k));
      for (let x = -half; x < half; x++) c.g.set(x, y, x >= half - 2 ? Wt.d : x <= -half + 1 ? Wt.l : Wt.b);
      if (y < -60) for (let x = -half; x < half; x++) c.g.set(x, y, x >= half - 1 ? R.d : R.b);
    }
    c.g.hline(-7, 6, -30, R.b);
    c.g.hline(-7, 6, -29, R.d);
    // porthole
    c.g.ellipse(-3, -50, 6, 6, M.b);
    c.g.ellipse(-2, -49, 4, 4, c.lit(c.time === "day" ? "#6AC8FF" : LIGHT.on));
    // fins
    for (const s of [-1, 1]) {
      for (let j = 0; j < 12; j++) {
        const w = Math.round(j * 0.5);
        for (let i = 0; i <= w; i++) c.g.set(s < 0 ? -7 - i : 6 + i, -21 + j, R.b);
      }
    }
    c.g.rect(-4, -10, 8, 3, M.b);
    c.g.hline(-4, 3, -8, M.d);
    // vapour puffs
    if (c.t % 4 < 2) {
      c.g.rect(-10, -7, 3, 2, c.k("#E6E8EE"));
      c.g.rect(8, -7, 3, 2, c.k("#E6E8EE"));
    } else {
      c.g.rect(-11, -8, 3, 2, c.k("#E6E8EE"));
      c.g.rect(9, -8, 3, 2, c.k("#E6E8EE"));
    }
  },
  planet: (c) => {
    const P = rampOf(c, { d: "#A8582E", b: "#E08A4A", l: "#F6B47A" });
    const Rg = rampOf(c, { d: "#9A8A6A", b: "#D8C8A0", l: "#F4E8C8" });
    const cx = 0;
    const cy = -18;
    // back half of the ring
    for (let x = -30; x <= 29; x++) {
      const y = Math.round(Math.sqrt(Math.max(0, 1 - (x / 30) ** 2)) * -5);
      if (y < 0) c.g.rect(cx + x, cy + y, 1, 2, Rg.d);
    }
    const R = 15;
    for (let y = -R; y < R; y++)
      for (let x = -R; x < R; x++) {
        const nx = (x + 0.5) / R;
        const ny = (y + 0.5) / R;
        const d2 = nx * nx + ny * ny;
        if (d2 > 1) continue;
        const band = Math.floor((ny + 1) * 4) % 2 === 0;
        const lightV = -nx * 0.6 - ny * 0.6 + 0.3;
        const col =
          lightV > 0.55 ? P.l : lightV < -0.25 ? P.d : band ? P.b : c.k(mix("#E08A4A", "#C8683A", 0.6));
        c.g.set(cx + x, cy + y, col);
      }
    // front half of the ring
    for (let x = -30; x <= 29; x++) {
      const y = Math.round(Math.sqrt(Math.max(0, 1 - (x / 30) ** 2)) * 5);
      c.g.rect(cx + x, cy + y, 1, 2, Math.abs(x) > 24 ? Rg.d : x < 0 ? Rg.l : Rg.b);
    }
  },
});

/** Little star glints (coins, gold, lightbulb). */
function sparkle(c: Ctx, a: readonly [number, number], b: readonly [number, number]): void {
  const k = c.t % 16;
  const p = k < 4 ? a : k >= 8 && k < 12 ? b : null;
  if (!p) return;
  const w = c.lit("#FFFFFF");
  c.g.set(p[0], p[1] - 1, w);
  if (k % 4 === 1 || k % 4 === 2) {
    c.g.set(p[0] - 1, p[1] - 1, w);
    c.g.set(p[0] + 1, p[1] - 1, w);
    c.g.set(p[0], p[1] - 2, w);
    c.g.set(p[0], p[1], w);
  }
}

/* ---------------------------------------------------------------- build + render */

const PG = { w: 96, h: 96, ox: 48, oy: 88 };
const CACHE = new Lru<{ body: PathPart[]; glow: PathPart[] | null }>(400);

function propTone(time: TimeOfDay, layer: "back" | "mid" | "front") {
  return (hex: string): number => {
    if (time === "day") return cid(hex);
    const full = tod(hex, time);
    return cid(layer === "back" ? full : mix(hex, full, 0.6));
  };
}

function buildProp(kind: SceneProp, time: TimeOfDay, t: number, accent: string, seed: number) {
  const g = new Grid(PG.w, PG.h, PG.ox, PG.oy);
  const c: Ctx = { g, k: propTone(time, PROP_LAYER[kind]), lit: (h) => cid(h), t, time, accent, seed };
  DRAW[kind](c);
  g.outline(INK_ID);
  const light = LIGHTS[kind];
  let glow: PathPart[] | null = null;
  if (light && time !== "day") {
    const gg = new Grid(PG.w, PG.h, PG.ox, PG.oy);
    const flick = t % 3 === 0 ? 1 : 0;
    const r = light.r + flick;
    const c1 = cid(LIGHT.glow);
    const c2 = cid(LIGHT.on);
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const d = Math.sqrt(x * x + y * y) / r;
        if (d > 1) continue;
        // dithered falloff
        const thr = ((x & 1) + 2 * (y & 1)) / 4 + 0.12;
        if (d < 0.55 || (d < 1 && 1 - d > thr * 0.9)) gg.set(light.x + x, light.y + y, d < 0.45 ? c2 : c1);
      }
    glow = gridPaths(gg);
  }
  return { body: gridPaths(g), glow };
}

export const PixelPropArt: React.FC<PropArtProps> = ({ kind, frame, fps, seed, theme, time }) => {
  const cyc = CYCLE[kind] ?? 0;
  const t = cyc ? (tickOf(frame, fps) + (seed % 7)) % cyc : 0;
  const key = `${kind}|${time}|${t}|${theme.accent}`;
  const built = CACHE.get(key) ?? CACHE.set(key, buildProp(kind, time, t, theme.accent, seed));
  return (
    <g transform={`scale(${PX})`} shapeRendering="crispEdges">
      {built.glow ? (
        <g opacity={time === "night" ? 0.34 : 0.2} style={{ mixBlendMode: "screen" }}>
          <PixelPaths parts={built.glow} />
        </g>
      ) : null}
      {PROP_LAYER[kind] !== "back" ? (
        <g opacity={0.28}>
          <PixelPaths parts={pixelShadow(Math.round(ART_SIZE[kind][0] * 0.9))} />
        </g>
      ) : null}
      <PixelPaths parts={built.body} />
    </g>
  );
};

/* ---------------------------------------------------------------- held props */

const HCACHE = new Lru<PathPart[]>(200);

/** A held prop on its own: grip at (0, 0), pointing up, same pixel size as the characters. */
export const PixelHeldProp: React.FC<HeldPropProps> = ({ kind, frame, fps, theme }) => {
  const t = kind === "torch" || kind === "flag" ? tickOf(frame, fps) % 12 : 0;
  const key = `${kind}|${t}|${theme.accent}`;
  let parts = HCACHE.get(key);
  if (!parts) {
    const g = new Grid(64, 64, 32, 40);
    drawHeld(g, kind, 0, 0, "up", t, theme.accent);
    g.outline(INK_ID);
    parts = HCACHE.set(key, gridPaths(g));
  }
  return (
    <g transform={`scale(${PX}) translate(-0.5 -0.5)`} shapeRendering="crispEdges">
      <PixelPaths parts={parts} />
    </g>
  );
};
