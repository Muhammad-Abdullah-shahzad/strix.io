/**
 * Held props as pixel art: compact items are string sprites drawn upright on top of the hand; long items
 * (sword, spear, torch, flag) are drawn procedurally along a direction so swings stay pixel-clean.
 */
import type { HandheldProp } from "@strix/shared";
import { withEverydayHeld } from "@strix/shared";
import { CLOTH, INK, MAT, WHITE, darken, lighten } from "./palette";
import { type Grid, cid } from "./raster";

export type PropDir = "up" | "fwd" | "diag" | "down" | "back";
const DIRV: Record<PropDir, readonly [number, number]> = {
  up: [0, -1],
  fwd: [1, 0],
  diag: [1, -1],
  down: [1, 1],
  back: [-1, -1],
};

const C = {
  gold: cid(MAT.gold.b),
  goldD: cid(MAT.gold.d),
  goldL: cid(MAT.gold.l),
  steel: cid(MAT.steel.b),
  steelD: cid(MAT.steel.d),
  steelL: cid(MAT.steel.l),
  wood: cid(MAT.wood.b),
  woodD: cid(MAT.wood.d),
  woodL: cid(MAT.wood.l),
  leather: cid(MAT.leather.b),
  paper: cid(MAT.paper.b),
  paperD: cid(MAT.paper.d),
  paperL: cid(MAT.paper.l),
  burlap: cid("#B08A56"),
  burlapD: cid("#7E5E36"),
  burlapL: cid("#CEAA72"),
  red: cid(CLOTH.red.b),
  redD: cid(CLOTH.red.d),
  blue: cid(CLOTH.blue.b),
  dark: cid("#2A2734"),
  screen: cid("#7CE0F0"),
  screenL: cid("#D8FBFF"),
  glass: cid("#CDEFF6"),
  glassD: cid("#8EC4D4"),
  liquid: cid("#6EE06A"),
  liquidD: cid("#36A848"),
  cork: cid("#9A6A3A"),
  bulb: cid("#FFE87A"),
  bulbL: cid("#FFFBE0"),
  bread: cid("#D89A4E"),
  breadD: cid("#A86A2E"),
  breadL: cid("#F2C27A"),
  white: cid(WHITE),
  fire0: cid(MAT.fire.d),
  fire1: cid(MAT.fire.b),
  fire2: cid(MAT.fire.l),
  ink: cid(INK),
};

/** Compact held items, drawn upright with the bottom-centre on the hand. */
const ART: Partial<Record<HandheldProp, { art: readonly string[]; map: Record<string, number> }>> = {
  coin: { art: [".YY.", "YGGg", "YGGg", ".gg."], map: { Y: C.goldL, G: C.gold, g: C.goldD } },
  "money-bag": {
    art: ["..ZZ..", ".s..s.", "..CC..", ".CCCCc", "CLYCCc", "CCYCCc", "CCCCcc", ".cccc."],
    map: { Z: C.redD, s: C.burlapD, C: C.burlap, c: C.burlapD, L: C.burlapL, Y: C.gold },
  },
  scroll: {
    art: [".WW.", "WPPw", ".PP.", ".Pp.", ".PP.", ".Pp.", ".PP.", "WPPw", ".WW."],
    map: { W: C.paperL, w: C.paperD, P: C.paper, p: C.paperD },
  },
  book: {
    art: ["CCCCCP", "CYYCCP", "CCCCCP", "CCYCCP", "CCCCCP", "CCCCCP", "cccccp"],
    map: { C: C.red, c: C.redD, Y: C.gold, P: C.paperL, p: C.paper },
  },
  crown: {
    art: ["Y..Y..Y", "GY.G.YG", "GGGGGGG", "GRGUGRG", "ggggggg"],
    map: { Y: C.goldL, G: C.gold, g: C.goldD, R: C.red, U: C.blue },
  },
  phone: {
    art: ["DDDD", "DQQD", "DQqD", "DQQD", "DqQD", "DDDD", ".DD."],
    map: { D: C.dark, Q: C.screen, q: C.screenL },
  },
  "test-tube": {
    art: [".N.", "qQq", "q.q", "q.q", "qVq", "qVq", "qVq", ".v."],
    map: { N: C.cork, Q: C.glass, q: C.glassD, ".": 0, V: C.liquid, v: C.liquidD },
  },
  lightbulb: {
    art: [".YYY.", "YWYYY", "YWYYY", "YYYYY", ".YYY.", "..M..", ".MMM.", ".mmm."],
    map: { Y: C.bulb, W: C.bulbL, M: C.steel, m: C.steelD },
  },
  bread: { art: [".BBBBB.", "BLBLBLb", "BBBBBBb", ".bbbbb."], map: { B: C.bread, L: C.breadL, b: C.breadD } },
  shield: {
    art: [
      "..MMMM..",
      ".MCCCCM.",
      "MCCDCCCM",
      "MCCYYCCM",
      "MCCYYCCM",
      "MCCCCCCM",
      "MCCCCCcM",
      ".MCCCcM.",
      "..MCcM..",
      "...MM...",
    ],
    map: { M: C.steel, C: C.red, c: C.redD, D: cid(CLOTH.red.l), Y: C.gold },
  },
};

/** Test tube interior pixels need a colour so the outline doesn't run through them. */
ART["test-tube"] = {
  art: [".N.", "qQq", "qGq", "qGq", "qVq", "qVq", "qVq", ".v."],
  map: { N: C.cork, Q: C.glass, q: C.glassD, G: C.glass, V: C.liquid, v: C.liquidD },
};

/** Flame (3 frames), bottom-centre anchored, 3–4 px wide. */
const FLAME = [
  ["..a..", ".aba.", ".bcb.", "abccb", ".bcb."],
  [".a...", ".ab..", ".bba.", "abccb", ".bcb."],
  ["...a.", "..ba.", ".abb.", "abccb", ".bcb."],
];
export function drawFlame(g: Grid, x: number, y: number, t: number, big = false): void {
  const art = FLAME[((t % 3) + 3) % 3] ?? FLAME[0]!;
  const map = { a: C.fire0, b: C.fire1, c: C.fire2 };
  if (!big) g.stamp(art, x - 2, y - art.length + 1, map);
  else
    for (let r = 0; r < art.length; r++) {
      const row = art[r] ?? "";
      for (let i = 0; i < row.length; i++) {
        const ch = row[i] as "a" | "b" | "c" | ".";
        if (ch === ".") continue;
        g.rect(x - 4 + i * 2, y - (art.length - r) * 2 + 1, 2, 2, map[ch]);
      }
    }
}

/**
 * Draw a held prop with its grip at (x, y) (the pixel the hand covers). Long items follow `dir`;
 * compact ones sit upright on the hand. `accent` colours flags.
 */
export function drawHeld(
  g: Grid,
  kind: HandheldProp,
  x: number,
  y: number,
  dir: PropDir,
  t: number,
  accent: string,
): void {
  const [dx, dy] = DIRV[dir];
  const along = (n: number): [number, number] => [x + dx * n, y + dy * n];
  const perp: [number, number] = [-dy, dx];
  switch (kind) {
    case "sword": {
      const [px, py] = along(-2);
      g.set(px, py, C.gold);
      const [hx, hy] = along(-1);
      g.set(hx, hy, C.leather);
      g.set(x, y, C.leather);
      const [gx, gy] = along(1);
      for (let k = -2; k <= 2; k++)
        g.set(gx + perp[0] * k, gy + perp[1] * k, Math.abs(k) === 2 ? C.goldD : C.gold);
      const second: [number, number] = dir === "up" ? [1, 0] : dir === "fwd" ? [0, 1] : [1, 0];
      for (let n = 2; n <= 12; n++) {
        const [bx, by] = along(n);
        g.set(bx, by, C.steelL);
        if (n < 12) g.set(bx + second[0], by + second[1], n === 11 ? C.steelL : C.steel);
      }
      return;
    }
    case "spear": {
      for (let n = -6; n <= 17; n++) {
        const [sx, sy] = along(n);
        g.set(sx, sy, n % 5 === 0 ? C.woodD : C.wood);
      }
      const [tx, ty] = along(18);
      g.set(tx, ty, C.steel);
      g.set(tx + perp[0], ty + perp[1], C.steelD);
      g.set(tx - perp[0], ty - perp[1], C.steelL);
      const [ux, uy] = along(19);
      g.set(ux, uy, C.steel);
      g.set(ux - perp[0], uy - perp[1], C.steelL);
      const [vx, vy] = along(20);
      g.set(vx, vy, C.steelL);
      const [wx, wy] = along(21);
      g.set(wx, wy, C.steelL);
      return;
    }
    case "torch": {
      for (let n = -2; n <= 5; n++) {
        const [sx, sy] = along(n);
        g.set(sx, sy, C.wood);
        g.set(sx + (dir === "up" ? 1 : 0), sy + (dir === "up" ? 0 : 1), C.woodD);
      }
      const [hx, hy] = along(6);
      g.rect(hx - 1, hy - 1, 3, 2, C.leather);
      drawFlame(g, hx, hy - 2, t);
      return;
    }
    case "flag": {
      const fd: PropDir = dir === "down" || dir === "fwd" ? "diag" : dir;
      const [fx, fy] = DIRV[fd];
      for (let n = -3; n <= 16; n++) g.set(x + fx * n, y + fy * n, C.woodD);
      const tx = x + fx * 17;
      const ty = y + fy * 17;
      g.set(tx, ty, C.goldL);
      const cloth = cid(accent);
      const clothD = cid(darken(accent, 0.3));
      const clothL = cid(lighten(accent, 0.3));
      const wave = ((t % 4) + 4) % 4;
      for (let r = 0; r < 5; r++)
        for (let c = 1; c <= 8; c++) {
          const off = Math.round(Math.sin((c + wave * 1.5) * 0.9) * 0.8);
          const px = tx + fx * -(r + 1) - c;
          const py = ty + 1 + r + fy * -0 + off;
          g.set(px, py, r === 4 || c === 8 ? clothD : r === 0 ? clothL : cloth);
        }
      return;
    }
    default: {
      const a = ART[kind];
      if (!a) return;
      const w = Math.max(...a.art.map((r) => r.length));
      if (kind === "shield") g.stamp(a.art, x - Math.floor(w / 2) + 1, y - 5, a.map);
      else g.stamp(a.art, x - Math.floor(w / 2) + 1, y - a.art.length, a.map);
    }
  }
}

/** Height in art pixels a held item reaches above the grip when upright (for the HeldProp preview box). */
export const HELD_EXTENT: Record<HandheldProp, number> = withEverydayHeld({
  coin: 4,
  "money-bag": 8,
  scroll: 9,
  book: 7,
  sword: 13,
  shield: 6,
  spear: 22,
  torch: 12,
  flag: 18,
  crown: 5,
  phone: 7,
  "test-tube": 8,
  lightbulb: 8,
  bread: 4,
});
