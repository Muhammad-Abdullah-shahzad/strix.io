/**
 * The 18 pixel places. Each builder draws static parallax layers once (sky, far, mid, ground, optional
 * glow) and returns an `anim` function that draws the small moving parts for an animation tick.
 * Rows: 0 is the actors' ground line, negative is up. Outdoor floors start at row BACK; interior back
 * walls stand on row WALL.
 */
import type { CartoonSet } from "@strix/shared";
import { withEverydaySets } from "@strix/shared";
import { drawFlame } from "./held";
import { LIGHT, MAT, darken, desat, lighten, mix } from "./palette";
import { type Grid, bayer, cid, hash01 } from "./raster";
import {
  backWall,
  bush,
  celestial,
  clouds,
  craters,
  door,
  floor,
  glowDisc,
  hazed,
  hills,
  lamp,
  layerGrid,
  masonry,
  mountains,
  palm,
  pine,
  roof,
  roundTree,
  shimmer,
  sky,
  skyWindow,
  temple,
  treeline,
  twinkle,
  wallBox,
  water,
  win,
  type FloorKind,
  type SCtx,
} from "./setkit";

export type Layers = { sky?: Grid; far?: Grid; mid?: Grid; ground?: Grid; fore?: Grid; glow?: Grid };
export type Built = Layers & {
  sky: Grid;
  ground: Grid;
  depth?: { far?: number; mid?: number };
  anim?: (tick: number) => Layers;
};

const BACK = -3;
const WALL = -5;
const HORIZON = -16;

/** Columns spread across the world box every `step`, starting near x0, jittered. */
function spots(c: SCtx, step: number, salt: string, jitter = 0.3): number[] {
  const out: number[] = [];
  for (let x = c.geo.x0 + Math.round(step / 2); x < c.geo.x1; x += step)
    out.push(x + Math.round((c.rnd(`${salt}${x}`) - 0.5) * step * jitter));
  return out;
}

/** Standard outdoor sky with clouds and stars. */
function outdoorSky(
  c: SCtx,
  horizon = HORIZON,
  cloudCount = 5,
): { g: Grid; anim: (tick: number, l: Layers) => void } {
  const g = layerGrid(c.geo);
  sky(c, g, horizon);
  celestial(c, g, horizon);
  const top = c.geo.fy0;
  return {
    g,
    anim: (tick, l) => {
      const s = layerGrid(c.geo);
      twinkle(c, s, horizon, tick);
      if (cloudCount)
        clouds(
          c,
          s,
          tick,
          [Math.round(top + 4), Math.round(Math.min(horizon - 10, top + (c.geo.portrait ? 30 : 18)))],
          cloudCount,
        );
      l.sky = s;
    },
  };
}

function birds(c: SCtx, g: Grid, tick: number, n: number, rowTop: number): void {
  if (c.night) return;
  const { x0, x1 } = c.geo;
  const span = x1 - x0;
  const col = cid(c.time === "sunset" ? "#3A2238" : "#2A2E40");
  for (let i = 0; i < n; i++) {
    const x = x0 + ((Math.floor(c.rnd(`b${i}`) * span) + Math.floor(tick * 0.5)) % span);
    const y = rowTop + Math.round(c.rnd(`by${i}`) * 8) + Math.round(Math.sin(tick * 0.2 + i) * 1);
    const up = (tick + i * 3) % 6 < 3;
    g.set(x, y, col);
    g.set(x + 2, y, col);
    g.set(x + 1, y + 1, col);
    g.set(x - 1, y + (up ? -1 : 1), col);
    g.set(x + 3, y + (up ? -1 : 1), col);
  }
}

/** Rising, growing, thinning smoke puffs (rounded blobs, dithered away as they rise). */
function smokePuffs(g: Grid, x: number, y: number, tick: number, col: number, n = 4, rise = 14): void {
  for (let i = 0; i < n; i++) {
    const k = (tick + i * Math.round(rise / n) * 2) % (rise * 2);
    const f = k / (rise * 2);
    const yy = y - Math.floor(k / 2);
    const xx = x + Math.round(Math.sin((tick + i * 7) * 0.15) * 1.5) + Math.floor(k / 8);
    const r = 1 + Math.floor(f * 3);
    for (let j = -r; j <= r; j++)
      for (let q = -r; q <= r; q++) {
        if (q * q + j * j > r * r + r) continue;
        if (bayer(xx + q, yy + j) < f * 0.8) continue;
        g.set(xx + q, yy + j, col);
      }
  }
}

function flame(g: Grid, x: number, y: number, tick: number): void {
  drawFlame(g, x, y, Math.floor(tick / 2) + x);
}

/* ---------------------------------------------------------------- outdoor sets */

function ancientCity(c: SCtx): Built {
  const s = outdoorSky(c);
  const far = layerGrid(c.geo);
  const fc = hazed(c, 0.45);
  hills(fc, far, HORIZON + 4, 6, 0.06, fc.r({ d: "#6A7A4A", b: "#8A9A5E", l: "#A8B676" }), "ach");
  for (const x of spots(c, 34, "act"))
    temple(fc, far, x, HORIZON + 2 + Math.round(c.rnd(`tt${x}`) * 3), 12, 13, fc.r(MAT.cream));
  const mid = layerGrid(c.geo);
  const mc = hazed(c, 0.12);
  const stone = mc.r(MAT.cream);
  const terra = mc.r({ d: "#8E3A26", b: "#BC5A36", l: "#DA7E52" });
  const wall = mc.r({ d: "#C8B490", b: "#E6D6B4", l: "#F6EAD0" });
  const cyp = mc.r({ d: "#1E3A26", b: "#2E5434", l: "#4A7240" });
  const xs = spots(c, 30, "acm", 0.2);
  xs.forEach((x, i) => {
    if (i % 3 === 1) temple(mc, mid, x - 13, BACK + 1, 26, 30, stone);
    else {
      const w = 14 + Math.round(c.rnd(`hw${x}`) * 6);
      const h = 14 + Math.round(c.rnd(`hh${x}`) * 8);
      wallBox(mid, x - Math.round(w / 2), BACK + 1 - h, w, h, wall);
      roof(mid, x - Math.round(w / 2) - 1, BACK + 1 - h, w + 2, terra, 0.35);
      for (let k = 0; k < 2; k++)
        win(mc, mid, x - Math.round(w / 2) + 3 + k * (w - 8), BACK + 1 - h + 3, 2, 3, wall.d, true, false);
      door(mid, x - 2, BACK + 1, 4, 7, mc.r(MAT.darkwood));
    }
    const cx = x + 15;
    for (let j = 0; j < 22; j++) {
      const hw = Math.round(Math.sin((j / 22) * Math.PI) * 2.4);
      for (let k = -hw; k <= hw; k++) mid.set(cx + k, BACK - j, k < 0 ? cyp.l : k > 0 ? cyp.d : cyp.b);
    }
  });
  const ground = layerGrid(c.geo);
  floor(c, ground, "pavers", BACK);
  return {
    sky: s.g,
    far,
    mid,
    ground,
    anim: (t) => withSky(s, t, (l) => (l.far = birdLayer(c, t, 3, HORIZON - 22))),
  };
}

function withSky(
  s: { anim: (t: number, l: Layers) => void },
  t: number,
  extra?: (l: Layers) => void,
): Layers {
  const l: Layers = {};
  s.anim(t, l);
  extra?.(l);
  return l;
}
function birdLayer(c: SCtx, t: number, n: number, row: number): Grid {
  const g = layerGrid(c.geo);
  birds(c, g, t, n, row);
  return g;
}

function battlefield(c: SCtx): Built {
  const s = outdoorSky(c, HORIZON, 3);
  const far = layerGrid(c.geo);
  const fc = hazed(c, 0.4);
  hills(fc, far, HORIZON + 4, 7, 0.05, fc.r({ d: "#5A5A3E", b: "#7A7650", l: "#969066" }), "bfh");
  const tentR = fc.r({ d: "#9A8A6A", b: "#C8B890", l: "#E2D4B0" });
  for (const x of spots(c, 16, "bft")) {
    const base = HORIZON + 3;
    for (let j = 0; j < 5; j++) far.hline(x - j, x + j, base - 5 + j, j === 4 ? tentR.d : tentR.b);
    far.vline(x, base - 8, base - 5, fc.k("#3A2A20"));
    far.set(x + 1, base - 8, c.k(c.accent));
  }
  const mid = layerGrid(c.geo);
  const mc = hazed(c, 0.1);
  const wood = mc.r(MAT.wood);
  const smokeAt: [number, number][] = [];
  spots(c, 24, "bfp").forEach((x, i) => {
    // palisade segment
    for (let k = 0; k < 9; k++) {
      const sx = x - 9 + k * 2;
      const h = 9 + Math.round(c.rnd(`ps${sx}`) * 3) - (i % 3 === 2 && k > 4 ? 5 : 0);
      mid.rect(sx, BACK + 1 - h, 2, h, k % 2 ? wood.b : wood.l);
      mid.set(sx, BACK - h, wood.d);
      mid.set(sx + 1, BACK - h, wood.d);
    }
    mid.hline(x - 9, x + 8, BACK - 5, wood.d);
    // banner
    if (i % 2 === 0) {
      mid.vline(x + 11, BACK - 22, BACK, mc.k(MAT.darkwood.b));
      const A = { b: mc.k(c.accent), d: mc.k(darken(c.accent, 0.3)) };
      mid.rect(x + 12, BACK - 21, 5, 7, A.b);
      mid.vline(x + 16, BACK - 21, BACK - 15, A.d);
      mid.set(x + 13, BACK - 14, A.b);
      mid.set(x + 15, BACK - 14, A.b);
    }
    if (i % 3 === 1) smokeAt.push([x + 2, BACK - 10]);
  });
  const ground = layerGrid(c.geo);
  floor(c, ground, "dirt", BACK);
  for (let x = c.geo.x0; x < c.geo.x1; x += 5) {
    const r = c.rnd(`ar${x}`);
    if (r > 0.7) {
      const y = BACK + 3 + Math.floor(r * 14);
      ground.line(x, y, x + 2, y - 3, c.k(MAT.wood.d));
      ground.set(x + 2, y - 4, c.k("#E6E6EE"));
    } else if (r < 0.2) ground.rect(x, BACK + 2 + Math.floor(r * 40), 2, 1, c.k(MAT.stone.l));
  }
  const smoke = c.k(c.night ? "#3A3A4A" : "#9A9498");
  return {
    sky: s.g,
    far,
    mid,
    ground,
    anim: (t) =>
      withSky(s, t, (l) => {
        const g = layerGrid(c.geo);
        for (const [x, y] of smokeAt) smokePuffs(g, x, y, t, smoke, 6, 26);
        l.mid = g;
      }),
  };
}

function countryside(c: SCtx): Built {
  const s = outdoorSky(c);
  const far = layerGrid(c.geo);
  const f1 = hazed(c, 0.5);
  hills(f1, far, HORIZON + 2, 7, 0.045, f1.r({ d: "#5E8A4A", b: "#7EA85A", l: "#9AC26E" }), "cs1");
  const f2 = hazed(c, 0.25);
  const g2 = layerGrid(c.geo);
  hills(f2, g2, HORIZON + 8, 6, 0.07, f2.r({ d: "#4A7A36", b: "#62983E", l: "#84B652" }), "cs2");
  // field patches
  for (let y = HORIZON + 6; y < BACK; y++)
    for (let x = c.geo.x0; x < c.geo.x1; x++) {
      if (!g2.get(x, y)) continue;
      const band = Math.floor((x + 400) / 22) % 3;
      if (band === 1 && (x + y) % 2 === 0) g2.set(x, y, f2.k("#C8B44E"));
      if (band === 2 && y % 2 === 0) g2.set(x, y, f2.k("#7A9A3E"));
    }
  far.blit(g2);
  const mid = layerGrid(c.geo);
  const mc = hazed(c, 0.1);
  const leaf = mc.r(MAT.leaf);
  const wood = mc.r(MAT.wood);
  const millX = Math.round(c.geo.fx1 * 0.82);
  spots(c, 28, "ctr").forEach((x, i) => {
    if (Math.abs(x - millX) < 14) return;
    if (i % 3 !== 2) roundTree(mc, mid, x, BACK + 1, 6 + Math.round(c.rnd(`rt${x}`) * 3), leaf);
    else {
      // haystack
      const hy = mc.r({ d: "#B8902E", b: "#E2BE52", l: "#F6DC86" });
      mid.ellipse(x - 5, BACK - 7, 10, 9, hy.b);
      for (let k = 0; k < 10; k += 2) mid.vline(x - 4 + k, BACK - 5, BACK, hy.d);
    }
  });
  // windmill
  const mw = mc.r({ d: "#B8A07A", b: "#E2CEA2", l: "#F4E6C4" });
  for (let j = 0; j < 24; j++) {
    const hw = 3 + Math.round((j / 24) * 3);
    mid.hline(millX - hw, millX + hw - 1, BACK - 24 + j, j % 6 === 5 ? mw.d : mw.b);
  }
  roof(mid, millX - 5, BACK - 24, 10, mc.r({ d: "#7E2A22", b: "#B0423A", l: "#D2685A" }), 0.6);
  door(mid, millX - 1, BACK + 1, 3, 5, mc.r(MAT.darkwood));
  // fence
  for (let x = c.geo.x0; x < c.geo.x1; x++) {
    if (x % 6 === 0) mid.vline(x, BACK - 4, BACK, wood.b);
    else {
      mid.set(x, BACK - 3, wood.l);
      mid.set(x, BACK - 1, wood.l);
    }
  }
  const ground = layerGrid(c.geo);
  floor(c, ground, "grass", BACK);
  const blade = mc.k("#F4ECD6");
  const bladeD = mc.k("#8A6A4A");
  return {
    sky: s.g,
    far,
    mid,
    ground,
    anim: (t) =>
      withSky(s, t, (l) => {
        const g = layerGrid(c.geo);
        const a = (t * 0.12) % (Math.PI / 2);
        const cx = millX;
        const cy = BACK - 26;
        for (let k = 0; k < 4; k++) {
          const ang = a + (k * Math.PI) / 2;
          const ex = cx + Math.round(Math.cos(ang) * 11);
          const ey = cy + Math.round(Math.sin(ang) * 11);
          g.line(cx, cy, ex, ey, bladeD);
          const px = cx + Math.round(Math.cos(ang) * 6) + Math.round(Math.cos(ang + Math.PI / 2) * 2);
          const py = cy + Math.round(Math.sin(ang) * 6) + Math.round(Math.sin(ang + Math.PI / 2) * 2);
          g.line(
            px,
            py,
            ex + Math.round(Math.cos(ang + Math.PI / 2) * 2),
            ey + Math.round(Math.sin(ang + Math.PI / 2) * 2),
            blade,
          );
        }
        g.rect(cx - 1, cy - 1, 2, 2, bladeD);
        l.mid = g;
        l.far = birdLayer(c, t, 4, HORIZON - 24);
      }),
  };
}

function village(c: SCtx): Built {
  const s = outdoorSky(c);
  const far = layerGrid(c.geo);
  const fc = hazed(c, 0.4);
  hills(fc, far, HORIZON + 3, 5, 0.05, fc.r({ d: "#4E7A3E", b: "#6A9850", l: "#86B464" }), "vh");
  treeline(fc, far, HORIZON + 8, 4, fc.r(MAT.leaf), "vt");
  const mid = layerGrid(c.geo);
  const mc = hazed(c, 0.1);
  const wall = mc.r({ d: "#B8A07A", b: "#E2CEA2", l: "#F4E6C4" });
  const timber = mc.r(MAT.darkwood);
  const thatch = mc.r({ d: "#9A7430", b: "#C89A44", l: "#E2BC62" });
  const stone = mc.r(MAT.stone);
  const chimneys: [number, number][] = [];
  spots(c, 26, "vc", 0.25).forEach((x, i) => {
    if (i % 4 === 3) {
      // well
      masonry(mid, x - 4, BACK - 4, 8, 5, stone, 3, 2);
      mid.vline(x - 4, BACK - 11, BACK - 5, timber.b);
      mid.vline(x + 3, BACK - 11, BACK - 5, timber.b);
      roof(mid, x - 6, BACK - 11, 12, thatch, 0.4);
      return;
    }
    const w = 16 + Math.round(c.rnd(`vw${x}`) * 6);
    const h = 12 + Math.round(c.rnd(`vhh${x}`) * 5);
    const left = x - Math.round(w / 2);
    wallBox(mid, left, BACK + 1 - h, w, h, wall);
    for (let k = 0; k <= w; k += Math.max(4, Math.round(w / 3)))
      mid.vline(left + Math.min(k, w - 1), BACK + 1 - h, BACK, timber.b);
    mid.hline(left, left + w - 1, BACK + 1 - h, timber.b);
    roof(mid, left - 2, BACK + 1 - h, w + 4, thatch, 0.55);
    mid.rect(left + w - 6, BACK - h - 9, 3, 6, stone.b);
    chimneys.push([left + w - 5, BACK - h - 10]);
    door(mid, left + 2, BACK + 1, 4, 7, timber);
    win(mc, mid, left + w - 7, BACK + 1 - h + 4, 3, 3, timber.d, c.rnd(`vl${x}`) > 0.25);
  });
  const ground = layerGrid(c.geo);
  floor(c, ground, "dirt", BACK);
  for (let x = c.geo.x0; x < c.geo.x1; x++) {
    ground.set(x, BACK, c.k("#6A9850"));
    if (hash01(x, 0, 7) > 0.5) ground.set(x, BACK + 1, c.k("#4E7A3E"));
  }
  const smoke = c.k(c.night ? "#4A5276" : "#E6E6EE");
  return {
    sky: s.g,
    far,
    mid,
    ground,
    anim: (t) =>
      withSky(s, t, (l) => {
        const g = layerGrid(c.geo);
        for (const [x, y] of chimneys) smokePuffs(g, x, y, t, smoke, 4, 14);
        l.mid = g;
      }),
  };
}

function desert(c: SCtx): Built {
  const s = outdoorSky(c, HORIZON, 2);
  const far = layerGrid(c.geo);
  const fc = hazed(c, 0.4);
  const sand = fc.r(MAT.sand);
  hills(fc, far, HORIZON + 3, 4, 0.04, sand, "dd1");
  // pyramids
  for (const x of spots(c, 60, "dp", 0.4)) {
    const h = 10 + Math.round(c.rnd(`ph${x}`) * 6);
    const base = HORIZON + 2;
    for (let j = 0; j < h; j++) {
      for (let i = -j; i <= j; i++) far.set(x + i, base - h + j, i < 0 ? fc.k(MAT.sand.l) : fc.k(MAT.sand.d));
      if (j % 3 === 2)
        for (let i = -j; i <= j; i += 2) far.set(x + i, base - h + j, fc.k(darken(MAT.sand.d, 0.1)));
    }
  }
  const mid = layerGrid(c.geo);
  const mc = hazed(c, 0.1);
  hills(mc, mid, BACK - 1, 5, 0.06, mc.r({ d: "#C09A5A", b: "#D8B472", l: "#ECCE90" }), "dd2");
  for (let y = c.geo.y0; y < c.geo.y1; y++)
    for (let x = c.geo.x0; x < c.geo.x1; x++) if (y > BACK + 1) mid.set(x, y, 0);
  spots(c, 34, "dpm").forEach((x, i) => {
    if (i % 2 === 0) palm(mc, mid, x, BACK + 1, 16 + Math.round(c.rnd(`pl${x}`) * 6));
    else {
      const rock = mc.r({ d: "#8A6A4A", b: "#B08A60", l: "#CCA87A" });
      mid.ellipse(x - 4, BACK - 4, 8, 6, rock.b);
      mid.hline(x - 3, x + 1, BACK - 4, rock.l);
    }
  });
  const ground = layerGrid(c.geo);
  floor(c, ground, "sand", BACK);
  return { sky: s.g, far, mid, ground, anim: (t) => withSky(s, t) };
}

function ocean(c: SCtx): Built {
  const s = outdoorSky(c, HORIZON - 2, 4);
  const far = layerGrid(c.geo);
  const fc = hazed(c, 0.4);
  // island
  const ix = Math.round(c.geo.fx1 * 0.22);
  far.ellipse(ix - 12, HORIZON - 5, 24, 8, fc.k("#5E8A4A"));
  palm(fc, far, ix + 2, HORIZON - 3, 7);
  const mid = layerGrid(c.geo);
  water(c, mid, HORIZON - 2, BACK + 6);
  const ground = layerGrid(c.geo);
  floor(c, ground, "sand", BACK);
  for (let x = c.geo.x0; x < c.geo.x1; x++) ground.set(x, BACK, c.k(mix(MAT.sand.d, MAT.water.b, 0.4)));
  const boatX = Math.round(c.geo.fx1 * 0.68);
  const sail = c.k("#F4ECD6");
  const hull = c.k(MAT.wood.d);
  const foam = c.lit(c.night ? "#8EA8E0" : "#FFFFFF");
  return {
    sky: s.g,
    far,
    mid,
    ground,
    anim: (t) =>
      withSky(s, t, (l) => {
        const g = layerGrid(c.geo);
        shimmer(c, g, HORIZON - 1, BACK + 1, t);
        const bob = Math.round(Math.sin(t * 0.25));
        const bx = boatX + Math.floor(t / 40);
        g.hline(bx - 5, bx + 5, HORIZON + 4 + bob, hull);
        g.hline(bx - 4, bx + 4, HORIZON + 5 + bob, hull);
        for (let j = 0; j < 7; j++) g.hline(bx - Math.round(j / 2), bx, HORIZON - 3 + j + bob, sail);
        g.vline(bx + 1, HORIZON - 4 + bob, HORIZON + 3 + bob, hull);
        l.mid = g;
        const gr = layerGrid(c.geo);
        const k = t % 20;
        const reach = k < 10 ? k : 20 - k;
        for (let x = c.geo.x0; x < c.geo.x1; x++) {
          const w = Math.round(Math.sin(x * 0.3 + t * 0.1) * 1);
          if ((x + Math.floor(t / 4)) % 7 < 5) gr.set(x, BACK + Math.floor(reach / 4) + w, foam);
        }
        l.ground = gr;
        l.far = birdLayer(c, t, 3, HORIZON - 26);
      }),
  };
}

function harbor(c: SCtx): Built {
  const s = outdoorSky(c, HORIZON - 2, 4);
  const far = layerGrid(c.geo);
  const fc = hazed(c, 0.4);
  hills(fc, far, HORIZON + 1, 6, 0.05, fc.r({ d: "#4E6A4A", b: "#6A8A5E", l: "#86A676" }), "hh");
  const lhX = Math.round(c.geo.fx1 * 0.15);
  for (let j = 0; j < 16; j++) {
    const hw = 2 + Math.round((j / 16) * 1.5);
    far.hline(
      lhX - hw,
      lhX + hw - 1,
      HORIZON - 14 + j,
      Math.floor(j / 3) % 2 ? fc.k("#F2F0EA") : fc.k("#C8383E"),
    );
  }
  far.rect(lhX - 2, HORIZON - 17, 4, 3, c.lit(c.time === "day" ? "#E6EEF4" : LIGHT.on));
  far.rect(lhX - 3, HORIZON - 18, 6, 1, fc.k("#3A3A44"));
  const mid = layerGrid(c.geo);
  water(c, mid, HORIZON - 1, BACK + 6);
  const mc = hazed(c, 0.08);
  const wood = mc.r(MAT.darkwood);
  const sailR = mc.r(MAT.cream);
  spots(c, 40, "hs").forEach((x, i) => {
    if (i % 2) return;
    // moored ship
    for (let j = 0; j < 5; j++) mid.hline(x - 12 + j, x + 12 - j, BACK - 6 + j, j === 0 ? wood.l : wood.b);
    mid.hline(x - 10, x + 10, BACK - 4, mc.k(c.accent));
    for (const mx of [x - 4, x + 5]) {
      mid.vline(mx, BACK - 26, BACK - 7, wood.b);
      for (let j = 0; j < 3; j++) mid.hline(mx - 5 + j, mx + 5 - j, BACK - 24 + j * 7, sailR.b);
      mid.hline(mx - 5, mx + 5, BACK - 24, sailR.d);
    }
  });
  const ground = layerGrid(c.geo);
  floor(c, ground, "planks", BACK);
  for (let x = c.geo.x0; x < c.geo.x1; x += 10) ground.rect(x, BACK - 3, 2, 4, c.k(MAT.darkwood.b));
  for (let x = c.geo.x0; x < c.geo.x1; x++) ground.set(x, BACK - 2, c.k(MAT.wood.l));
  return {
    sky: s.g,
    far,
    mid,
    ground,
    anim: (t) =>
      withSky(s, t, (l) => {
        const g = layerGrid(c.geo);
        shimmer(c, g, HORIZON, BACK + 1, t);
        l.mid = g;
        const f = birdLayer(c, t, 4, HORIZON - 24);
        if (c.time !== "day") {
          const a = (t * 0.08) % (Math.PI * 2);
          const dir = Math.cos(a);
          const len = Math.round(Math.abs(dir) * 26);
          for (let i = 3; i < len; i++) {
            const x = lhX + Math.sign(dir) * i;
            const spread = Math.floor(i / 6);
            for (let k = -spread; k <= spread; k++)
              if (bayer(x, HORIZON - 16 + k) < 0.5) f.set(x, HORIZON - 16 + k, c.lit("#FFF0B0"));
          }
        }
        l.far = f;
      }),
  };
}

function forest(c: SCtx): Built {
  const s = outdoorSky(c, HORIZON, 3);
  const far = layerGrid(c.geo);
  const f1 = hazed(c, 0.5);
  treeline(f1, far, HORIZON + 4, 6, f1.r({ d: "#2E5A3A", b: "#3E7046", l: "#5A8A56" }), "ft1");
  const f2 = hazed(c, 0.25);
  const g2 = layerGrid(c.geo);
  for (const x of spots(c, 9, "fp"))
    pine(
      f2,
      g2,
      x,
      BACK - 2,
      22 + Math.round(c.rnd(`fph${x}`) * 10),
      f2.r({ d: "#1E4228", b: "#2C5A34", l: "#447A44" }),
    );
  far.blit(g2);
  const mid = layerGrid(c.geo);
  const mc = hazed(c, 0.06);
  const bark = mc.r({ d: "#3A2A20", b: "#5A402C", l: "#7A5A3E" });
  const leaf = mc.r({ d: "#1E4A2A", b: "#2E6234", l: "#4A8240" });
  spots(c, 22, "ftr", 0.35).forEach((x) => {
    const w = 5 + Math.round(c.rnd(`tw${x}`) * 3);
    for (let y = c.geo.y0; y <= BACK; y++) {
      const flare = y > BACK - 4 ? BACK - 4 - y + 4 : 0;
      for (let i = -flare; i < w + flare; i++)
        mid.set(x + i, y, i <= 0 ? bark.l : i >= w - 1 ? bark.d : (y + i * 3) % 7 === 0 ? bark.d : bark.b);
    }
    // canopy clumps high up
    const cy = c.geo.fy0 + 8 + Math.round(c.rnd(`cy${x}`) * 6);
    for (let k = 0; k < 4; k++) mid.ellipse(x - 10 + k * 5, cy - 6 + (k % 2) * 4, 12, 9, leaf.b);
    bush(mc, mid, x + 12, BACK + 1, 8, leaf);
    if (c.rnd(`mu${x}`) > 0.5) {
      mid.rect(x - 4, BACK - 1, 1, 2, mc.k("#E6DCC8"));
      mid.hline(x - 5, x - 3, BACK - 2, mc.k("#C8383E"));
    }
  });
  // canopy shading: lit tops, dark undersides, a little leaf texture
  for (let y = c.geo.y0; y < BACK - 12; y++)
    for (let x = c.geo.x0; x < c.geo.x1; x++) {
      if (mid.get(x, y) !== leaf.b) continue;
      const up = mid.get(x, y - 1);
      const down = mid.get(x, y + 1);
      if (up !== leaf.b && up !== leaf.l && up !== leaf.d) mid.set(x, y, leaf.l);
      else if (down !== leaf.b && down !== leaf.l && down !== leaf.d) mid.set(x, y, leaf.d);
      else if (hash01(x, y, 31) > 0.86) mid.set(x, y, hash01(x, y, 32) > 0.5 ? leaf.l : leaf.d);
    }
  const ground = layerGrid(c.geo);
  floor(c, ground, "forest", BACK);
  const fly = c.lit("#E6FF8A");
  const leafC = c.k("#C88A3A");
  return {
    sky: s.g,
    far,
    mid,
    ground,
    anim: (t) =>
      withSky(s, t, (l) => {
        const g = layerGrid(c.geo);
        const span = c.geo.x1 - c.geo.x0;
        for (let i = 0; i < 10; i++) {
          const x = c.geo.x0 + Math.floor(c.rnd(`ff${i}`) * span) + Math.round(Math.sin(t * 0.07 + i) * 6);
          if (c.night) {
            const y =
              BACK - 4 - Math.floor(c.rnd(`fy${i}`) * 22) + Math.round(Math.cos(t * 0.09 + i * 2) * 3);
            if ((t + i * 5) % 14 < 9) g.set(x, y, fly);
          } else {
            const y = c.geo.fy0 + 14 + ((Math.floor(c.rnd(`fl${i}`) * 60) + Math.floor(t * 0.4)) % 60);
            if (y < BACK) g.set(x + Math.round(Math.sin(t * 0.3 + i) * 2), y, leafC);
          }
        }
        l.mid = g;
      }),
  };
}

function mountainsSet(c: SCtx): Built {
  const s = outdoorSky(c, HORIZON - 4, 5);
  const far = layerGrid(c.geo);
  const f1 = hazed(c, 0.55);
  mountains(
    f1,
    far,
    HORIZON + 2,
    30,
    f1.r({ d: "#5A6A8A", b: "#7A8AA8", l: "#9AA8C2" }),
    c.k("#F4F8FF"),
    "m1",
    34,
  );
  const f2 = hazed(c, 0.3);
  mountains(
    f2,
    far,
    HORIZON + 8,
    20,
    f2.r({ d: "#4E5A6A", b: "#6A7686", l: "#8A96A4" }),
    c.k("#E6EEF8"),
    "m2",
    24,
  );
  const mid = layerGrid(c.geo);
  const mc = hazed(c, 0.08);
  hills(mc, mid, BACK - 2, 3, 0.08, mc.r({ d: "#3E6A3A", b: "#548A46", l: "#72A85A" }), "mh");
  for (const x of spots(c, 8, "mp", 0.5))
    if (c.rnd(`mpp${x}`) > 0.3)
      pine(
        mc,
        mid,
        x,
        BACK - 1,
        12 + Math.round(c.rnd(`mph${x}`) * 10),
        mc.r({ d: "#1E4228", b: "#2C5A34", l: "#447A44" }),
      );
  for (let y = BACK + 2; y < c.geo.y1; y++) mid.hline(c.geo.x0, c.geo.x1 - 1, y, 0);
  const ground = layerGrid(c.geo);
  floor(c, ground, "snowrock", BACK);
  return {
    sky: s.g,
    far,
    mid,
    ground,
    anim: (t) => withSky(s, t, (l) => (l.far = birdLayer(c, t, 2, HORIZON - 34))),
  };
}

function market(c: SCtx): Built {
  const s = outdoorSky(c, HORIZON, 3);
  const far = layerGrid(c.geo);
  const fc = hazed(c, 0.4);
  const bld = fc.r({ d: "#A89A84", b: "#C8BAA2", l: "#DED2BC" });
  for (const x of spots(c, 12, "mb", 0.2)) {
    const h = 14 + Math.round(c.rnd(`mbh${x}`) * 12);
    wallBox(far, x - 6, HORIZON + 6 - h, 12, h, bld);
    roof(far, x - 7, HORIZON + 6 - h, 14, fc.r({ d: "#8E3A26", b: "#BC5A36", l: "#DA7E52" }), 0.4);
    for (let k = 0; k < 2; k++) far.rect(x - 3 + k * 5, HORIZON + 9 - h, 2, 3, fc.k("#5A4A44"));
  }
  const townWall = fc.r({ d: "#8A7E6E", b: "#A89C88", l: "#C2B6A2" });
  masonry(far, c.geo.x0, HORIZON + 4, c.geo.x1 - c.geo.x0, c.geo.y1 - HORIZON - 4, townWall, 6, 3);
  const mid = layerGrid(c.geo);
  const mc = hazed(c, 0.08);
  const wood = mc.r(MAT.wood);
  const awnings = [c.accent, "#3A8AD0", "#E2A23A", "#C83A4A", "#3AA068"];
  const lanterns: [number, number][] = [];
  spots(c, 24, "ms", 0.15).forEach((x, i) => {
    const col = awnings[i % awnings.length]!;
    const A = { b: mc.k(col), l: mc.k(lighten(col, 0.6)) };
    // posts and counter
    mid.vline(x - 10, BACK - 18, BACK, wood.d);
    mid.vline(x + 9, BACK - 18, BACK, wood.d);
    mid.rect(x - 10, BACK - 8, 20, 3, wood.b);
    mid.hline(x - 10, x + 9, BACK - 8, wood.l);
    mid.rect(x - 9, BACK - 5, 18, 6, wood.d);
    // goods on the counter
    const goods = ["#E2483A", "#F2C230", "#6AC04A", "#F08A2A"];
    for (let k = 0; k < 8; k++)
      mid.rect(x - 8 + k * 2, BACK - 10 + (k % 2), 2, 2, mc.k(goods[(k + i) % goods.length]!));
    // striped awning with scalloped edge
    for (let j = 0; j < 5; j++)
      for (let k = -12 + j; k <= 11 - j + 0; k++)
        mid.set(x + k, BACK - 23 + j, Math.floor((k + 12) / 3) % 2 ? A.b : A.l);
    for (let k = -11; k <= 10; k += 3)
      mid.rect(x + k, BACK - 18, 2, 1, Math.floor((k + 12) / 3) % 2 ? A.b : A.l);
    lanterns.push([x + 13, BACK - 16]);
  });
  // bunting string
  const fc2 = [c.accent, c.accent2, "#F2E6C8"];
  for (let x = c.geo.x0; x < c.geo.x1; x++) {
    const y = BACK - 30 + Math.round(Math.abs(Math.sin((x * Math.PI) / 24)) * -3);
    mid.set(x, y, mc.k("#5A4A3A"));
    if (x % 4 === 0) {
      const col = mc.k(fc2[Math.abs(Math.floor(x / 4)) % 3]!);
      mid.hline(x, x + 2, y + 1, col);
      mid.set(x + 1, y + 2, col);
    }
  }
  const glow = layerGrid(c.geo);
  if (c.time !== "day") for (const [x, y] of lanterns) glowDisc(glow, x, y + 2, 6);
  const ground = layerGrid(c.geo);
  floor(c, ground, "cobble", BACK);
  return {
    sky: s.g,
    far,
    mid,
    ground,
    glow: c.time !== "day" ? glow : undefined,
    anim: (t) =>
      withSky(s, t, (l) => {
        const g = layerGrid(c.geo);
        for (const [x, y] of lanterns) {
          g.vline(x, y - 3, y - 1, c.k("#3A3036"));
          g.rect(
            x - 1,
            y,
            3,
            4,
            c.time === "day" ? c.k("#C83A3A") : c.lit((t + x) % 5 === 0 ? LIGHT.glow : LIGHT.on),
          );
          g.hline(x - 1, x + 1, y + 4, c.k("#3A3036"));
        }
        l.mid = g;
      }),
  };
}

function modernCity(c: SCtx): Built {
  const s = outdoorSky(c, HORIZON - 6, 4);
  const far = layerGrid(c.geo);
  const fc = hazed(c, 0.45);
  const towers: { x: number; w: number; h: number }[] = [];
  for (const x of spots(c, 9, "mt", 0.5)) {
    const w = 6 + Math.round(c.rnd(`mtw${x}`) * 6);
    const h = 18 + Math.round(c.rnd(`mth${x}`) * 26);
    towers.push({ x, w, h });
    const r = fc.r(
      c.rnd(`mtc${x}`) > 0.5
        ? { d: "#5A6A84", b: "#7488A4", l: "#94A8C2" }
        : { d: "#6A6A7A", b: "#8A8A9A", l: "#A6A6B6" },
    );
    wallBox(far, x, HORIZON + 4 - h, w, h, r);
    for (let y = HORIZON + 6 - h; y < HORIZON + 2; y += 3)
      for (let i = 1; i < w - 1; i += 2)
        far.set(x + i, y, c.time !== "day" && hash01(x + i, y, 5) > 0.45 ? c.lit(LIGHT.on) : r.d);
    if (c.rnd(`ant${x}`) > 0.7) far.vline(x + Math.floor(w / 2), HORIZON - h - 2, HORIZON + 3 - h, r.d);
  }
  const mid = layerGrid(c.geo);
  const mc = hazed(c, 0.08);
  const lamps: number[] = [];
  spots(c, 22, "mc", 0.15).forEach((x, i) => {
    const w = 20;
    const h = 22 + Math.round(c.rnd(`mch${x}`) * 10);
    const left = x - 10;
    const brick = mc.r(
      i % 2 ? { d: "#7A3A32", b: "#9A4E42", l: "#B8665A" } : { d: "#8A8274", b: "#ACA494", l: "#C8C0B0" },
    );
    masonry(mid, left, BACK + 1 - h, w, h, brick, 4, 2);
    mid.hline(left - 1, left + w, BACK - h, brick.d);
    // shop window + awning
    const awn = mc.k(i % 3 === 0 ? c.accent : i % 3 === 1 ? "#3A8AD0" : "#2E9A6A");
    mid.rect(left + 1, BACK - 12, w - 2, 2, awn);
    for (let k = 0; k < w - 2; k += 2) mid.set(left + 1 + k, BACK - 10, awn);
    win(mc, mid, left + 3, BACK - 8, 8, 6, mc.k("#2A2A34"), true, false);
    door(mid, left + w - 7, BACK + 1, 4, 8, mc.r({ d: "#2A2A34", b: "#3E3E4A", l: "#5A5A68" }));
    for (let k = 0; k < 3; k++)
      win(mc, mid, left + 2 + k * 6, BACK + 3 - h, 3, 4, brick.d, c.rnd(`mcw${x}${k}`) > 0.35);
    lamps.push(x + 11);
  });
  for (const x of lamps) lamp(mc, mid, x, BACK + 1, 14);
  const glow = layerGrid(c.geo);
  if (c.time !== "day") for (const x of lamps) glowDisc(glow, x + 1, BACK - 14, 7);
  const ground = layerGrid(c.geo);
  floor(c, ground, "concrete", BACK);
  for (let x = c.geo.x0; x < c.geo.x1; x++) ground.set(x, BACK, c.k("#B4B4BC"));
  return {
    sky: s.g,
    far,
    mid,
    ground,
    glow: c.time !== "day" ? glow : undefined,
    anim: (t) =>
      withSky(s, t, (l) => {
        if (c.time === "day") return;
        const g = layerGrid(c.geo);
        for (const tw of towers) {
          const y =
            HORIZON +
            6 -
            tw.h +
            3 *
              (Math.floor(hash01(tw.x, Math.floor(t / 20), 3) * (tw.h / 3)) %
                Math.max(1, Math.floor(tw.h / 3)));
          const i = 1 + 2 * Math.floor(hash01(tw.x, Math.floor(t / 20), 4) * Math.max(1, (tw.w - 2) / 2));
          if (y < HORIZON + 2)
            g.set(tw.x + i, y, c.lit(hash01(tw.x, Math.floor(t / 20), 6) > 0.5 ? LIGHT.on : "#3A4A6A"));
          if (tw.h > 36 && t % 10 < 5)
            g.set(tw.x + Math.floor(tw.w / 2), HORIZON - tw.h - 3, c.lit("#FF4A4A"));
        }
        l.far = g;
      }),
  };
}

function space(c: SCtx): Built {
  const bands = ["#04040E", "#070A1A", "#0C1028", "#141838", "#1C2048"];
  const skyG = layerGrid(c.geo);
  sky(c, skyG, HORIZON, bands);
  // nebula
  for (let y = c.geo.y0; y < HORIZON; y++)
    for (let x = c.geo.x0; x < c.geo.x1; x++) {
      const v = Math.sin(x * 0.07 + y * 0.03) + Math.cos(y * 0.11 - x * 0.02);
      if (v > 1.2 && bayer(x, y) < (v - 1.2) * 1.5) skyG.set(x, y, cid(v > 1.6 ? "#5A3A7A" : "#3A2A5A"));
    }
  for (let y = c.geo.y0; y < HORIZON; y++)
    for (let x = c.geo.x0; x < c.geo.x1; x++) {
      const h = hash01(x, y, 61);
      if (h > 0.985) skyG.set(x, y, cid(h > 0.995 ? "#FFFFFF" : h > 0.99 ? "#C8D0FF" : "#FFE6C8"));
    }
  const far = layerGrid(c.geo);
  // a blue planet
  const px = Math.round(c.geo.fx1 * 0.72);
  const py = Math.round(c.geo.fy0 + (c.geo.portrait ? 26 : 16));
  const R = 11;
  for (let y = -R; y < R; y++)
    for (let x = -R; x < R; x++) {
      const nx = (x + 0.5) / R;
      const ny = (y + 0.5) / R;
      if (nx * nx + ny * ny > 1) continue;
      const land = Math.sin(nx * 5 + ny * 2) + Math.cos(ny * 6 - nx) > 0.9;
      const l = -nx * 0.7 - ny * 0.5;
      let col = land ? "#4E9A44" : "#2E78C8";
      if (l < -0.45) col = land ? "#2E5A2A" : "#1A3E7A";
      else if (l > 0.55) col = land ? "#7EC060" : "#6AAEE8";
      if (Math.abs(ny + 0.2 - nx * 0.3) < 0.12 && bayer(x, y) < 0.6) col = "#F4F8FF";
      far.set(px + x, py + y, cid(col));
    }
  // lunar hills
  hills(c, far, HORIZON + 6, 6, 0.05, { d: cid("#3A3A46"), b: cid("#4E4E5A"), l: cid("#6A6A76") }, "lh");
  const mid = layerGrid(c.geo);
  const domeX = Math.round(c.geo.fx1 * 0.2);
  mid.ellipse(domeX - 9, BACK - 9, 18, 18, cid("#B8C0CC"));
  for (let y = BACK + 1; y < BACK + 12; y++) mid.hline(domeX - 10, domeX + 10, y, 0);
  mid.ellipse(domeX - 7, BACK - 7, 8, 6, cid("#E6EEF8"));
  for (let k = -6; k <= 6; k += 4) mid.rect(domeX + k, BACK - 3, 2, 2, cid(LIGHT.on));
  mid.vline(domeX + 12, BACK - 16, BACK, cid("#8A92A0"));
  mid.rect(domeX + 10, BACK - 19, 5, 3, cid("#B8C0CC"));
  const ground = layerGrid(c.geo);
  floor(c, ground, "lunar", BACK);
  craters(c, ground, BACK);
  return {
    sky: skyG,
    far,
    mid,
    ground,
    anim: (t) => {
      const g = layerGrid(c.geo);
      for (let y = c.geo.y0; y < HORIZON; y++)
        for (let x = c.geo.x0; x < c.geo.x1; x++) {
          const h = hash01(x, y, 61);
          if (h > 0.997 && hash01(x, y, Math.floor((t + h * 50) / 5)) > 0.5) {
            g.set(x - 1, y, cid("#8A9AFF"));
            g.set(x + 1, y, cid("#8A9AFF"));
            g.set(x, y - 1, cid("#8A9AFF"));
            g.set(x, y + 1, cid("#8A9AFF"));
          }
        }
      // comet
      const k = t % 120;
      if (k < 40) {
        const cx = c.geo.x0 + 20 + k * 3;
        const cy = c.geo.fy0 + 8 + Math.floor(k / 2);
        g.rect(cx, cy, 2, 2, cid("#FFFFFF"));
        for (let i = 1; i < 8; i++)
          if (bayer(cx - i * 2, cy) < 1 - i / 8)
            g.set(cx - i * 2, cy - Math.floor(i / 2) + 1, cid("#9AB8FF"));
      }
      const m = layerGrid(c.geo);
      if (t % 12 < 6) m.set(domeX + 12, BACK - 20, cid("#FF4A4A"));
      return { sky: g, mid: m };
    },
  };
}

/* ---------------------------------------------------------------- interiors */

/** Rooms are lamp-lit: night and sunset only shift the palette a little (the windows show the time). */
function indoors(c: SCtx): SCtx {
  const k = (h: string) =>
    cid(
      c.time === "night"
        ? mix(desat(h, 0.15), "#2E2A56", 0.3)
        : c.time === "sunset"
          ? mix(h, "#FF9A6A", 0.08)
          : h,
    );
  return { ...c, k, r: (ramp) => ({ d: k(ramp.d), b: k(ramp.b), l: k(ramp.l) }) };
}

function interior(
  c: SCtx,
  wallR: { d: string; b: string; l: string },
  pattern: Parameters<typeof backWall>[4],
  fl: FloorKind,
): { mid: Grid; ground: Grid; mc: SCtx } {
  const mid = layerGrid(c.geo);
  const mc = hazed(c, 0.04);
  backWall(mc, mid, WALL, mc.r(wallR), pattern);
  const ground = layerGrid(c.geo);
  floor(c, ground, fl, WALL);
  // shadow line where the floor meets the wall
  for (let x = c.geo.x0; x < c.geo.x1; x++) ground.set(x, WALL, c.k("#2A2230"));
  return { mid, ground, mc };
}
const blankSky = (c: SCtx): Grid => {
  const g = layerGrid(c.geo);
  g.rect(c.geo.x0, c.geo.y0, c.geo.x1 - c.geo.x0, c.geo.y1 - c.geo.y0, c.k("#2A2230"));
  return g;
};

function palace(c: SCtx): Built {
  const { mid, ground, mc } = interior(c, { d: "#B89A8A", b: "#E2CCBC", l: "#F4E6DA" }, "marble", "checker");
  const gold = mc.r(MAT.gold);
  const torches: [number, number][] = [];
  const top = Math.round(c.geo.fy0);
  spots(c, 26, "pc", 0).forEach((x, i) => {
    // column
    mid.rect(x - 3, top - 10, 6, WALL - top + 8, mc.k("#F4ECE0"));
    mid.vline(x - 3, top - 10, WALL - 3, mc.k("#FFFFFF"));
    mid.vline(x + 2, top - 10, WALL - 3, mc.k("#C8B8A8"));
    mid.vline(x, top - 10, WALL - 3, mc.k("#DCD0C0"));
    mid.rect(x - 4, WALL - 4, 8, 2, gold.b);
    mid.rect(x - 4, Math.round(top * 0.5 + WALL * 0.5) - 26, 8, 2, gold.b);
    // between columns: arched window or banner
    const bx = x + 13;
    if (i % 2 === 0)
      skyWindow(mc, mid, bx - 4, WALL - 34, 8, 20, mc.r({ d: "#8A6A4A", b: "#B89A6A", l: "#D8BC8A" }), true);
    else {
      const A = { b: mc.k(c.accent), d: mc.k(darken(c.accent, 0.3)), l: mc.k(lighten(c.accent, 0.3)) };
      mid.hline(bx - 6, bx + 5, WALL - 38, gold.d);
      for (let j = 0; j < 24; j++) mid.hline(bx - 4, bx + 3, WALL - 37 + j, j === 0 ? A.l : A.b);
      for (let j = 0; j < 3; j++) mid.hline(bx - 4 + j, bx + 3 - j, WALL - 13 + j, A.b);
      mid.rect(bx - 1, WALL - 31, 2, 4, gold.l);
      mid.vline(bx + 3, WALL - 37, WALL - 14, A.d);
      torches.push([x - 7, WALL - 22]);
      torches.push([x + 33 - 26, WALL - 22]);
    }
  });
  for (const [x, y] of torches) {
    mid.rect(x - 1, y, 3, 2, gold.d);
    mid.vline(x, y + 2, y + 4, gold.d);
  }
  // carpet runner
  const red = c.r({ d: "#6A1626", b: "#A42A3A", l: "#C8404E" });
  for (let y = -2; y <= 4; y++)
    ground.hline(c.geo.x0, c.geo.x1 - 1, y, y === -2 || y === 4 ? c.k(MAT.gold.b) : y === 3 ? red.d : red.b);
  const glow = layerGrid(c.geo);
  for (const [x, y] of torches) glowDisc(glow, x, y - 2, c.night ? 7 : 5);
  return {
    sky: blankSky(c),
    mid,
    ground,
    glow,
    depth: { mid: 0.75 },
    anim: (t) => {
      const g = layerGrid(c.geo);
      for (const [x, y] of torches) flame(g, x, y - 1, t);
      return { mid: g };
    },
  };
}

function office(c: SCtx): Built {
  const { mid, ground, mc } = interior(c, { d: "#A8B0B8", b: "#CED4DA", l: "#E6EAEE" }, "panels", "carpet");
  const top = Math.round(c.geo.fy0);
  const frame = mc.r({ d: "#4A4E58", b: "#6A6E78", l: "#8A8E98" });
  spots(c, 34, "ow", 0).forEach((x, i) => {
    if (i % 2 === 0) {
      skyWindow(mc, mid, x - 10, WALL - 38, 20, 22, frame);
      // skyline inside the window: flat-topped blocks
      const sil = cid(c.time === "day" ? "#7A8CA8" : c.time === "sunset" ? "#4A2E4A" : "#1E2440");
      for (let k = 1; k < 20;) {
        const bw = 3 + Math.floor(hash01(x + k, 1, 3) * 3);
        const h = 4 + Math.round(hash01(x + k, 0, 3) * 9);
        for (let i = 0; i < bw && k + i < 20; i++)
          for (let j = 0; j < h; j++)
            mid.set(
              x - 10 + k + i,
              WALL - 17 - j,
              c.time !== "day" && i % 2 === 1 && j % 2 === 1 && hash01(k + i, j, 2) > 0.45
                ? cid(LIGHT.on)
                : sil,
            );
        k += bw + (hash01(x + k, 2, 3) > 0.6 ? 1 : 0);
      }
      mid.vline(x, WALL - 38, WALL - 17, frame.b);
    } else {
      // whiteboard with a chart
      mid.rect(x - 9, WALL - 34, 18, 13, frame.d);
      mid.rect(x - 8, WALL - 33, 16, 11, mc.k("#F6F8FA"));
      const hs = [3, 5, 4, 8];
      hs.forEach((h, k) =>
        mid.rect(x - 6 + k * 3, WALL - 23 - h, 2, h, mc.k(k === 3 ? c.accent : "#5A8AE0")),
      );
      // plant
      mid.rect(x + 12, WALL - 6, 4, 4, mc.k("#B85A3A"));
      bush(mc, mid, x + 14, WALL - 6, 7, mc.r(MAT.green));
    }
  });
  // ceiling lights
  for (let x = c.geo.x0; x < c.geo.x1; x += 18)
    mid.rect(x, top - 1, 8, 1, c.lit(c.night ? "#FFF6D8" : "#F4F8FF"));
  // clock
  const cx = Math.round(c.geo.fx1 * 0.5);
  mid.ellipse(cx - 3, WALL - 46, 6, 6, mc.k("#F6F8FA"));
  return {
    sky: blankSky(c),
    mid,
    ground,
    depth: { mid: 0.75 },
    anim: (t) => {
      const g = layerGrid(c.geo);
      const a = (t / 600) * Math.PI * 2;
      g.line(
        cx,
        WALL - 43,
        cx + Math.round(Math.sin(a) * 2),
        WALL - 43 - Math.round(Math.cos(a) * 2),
        cid("#2A2232"),
      );
      return { mid: g };
    },
  };
}

function classroom(c: SCtx): Built {
  const { mid, ground, mc } = interior(c, { d: "#C8B48A", b: "#E8DAB8", l: "#F6ECD4" }, "plain", "planks");
  // wooden wainscot
  const wood = mc.r(MAT.wood);
  for (let y = WALL - 10; y < WALL - 2; y++)
    mid.hline(c.geo.x0, c.geo.x1 - 1, y, y === WALL - 10 ? wood.l : y % 2 === 0 ? wood.b : wood.b);
  for (let x = c.geo.x0; x < c.geo.x1; x += 8) mid.vline(x, WALL - 9, WALL - 3, wood.d);
  const chalk = mc.k("#F2F4EE");
  spots(c, 46, "cl", 0).forEach((x, i) => {
    if (i % 2 === 0) {
      // chalkboard
      const bw = 34;
      mid.rect(x - bw / 2 - 1, WALL - 40, bw + 2, 24, wood.d);
      mid.rect(x - bw / 2, WALL - 39, bw, 22, mc.k("#2E5A44"));
      for (let y = WALL - 39; y < WALL - 17; y++)
        for (let k = 0; k < bw; k++) if (hash01(k, y, 9) > 0.96) mid.set(x - bw / 2 + k, y, mc.k("#3E6A52"));
      // doodles: a triangle, a + sign, wavy line
      mid.line(x - 13, WALL - 22, x - 8, WALL - 32, chalk);
      mid.line(x - 8, WALL - 32, x - 3, WALL - 22, chalk);
      mid.hline(x - 13, x - 3, WALL - 22, chalk);
      mid.hline(x + 1, x + 5, WALL - 30, chalk);
      mid.vline(x + 3, WALL - 32, WALL - 28, chalk);
      mid.hline(x + 8, x + 12, WALL - 31, chalk);
      mid.hline(x + 8, x + 12, WALL - 29, chalk);
      for (let k = 0; k < 12; k++)
        mid.set(x + 1 + k, WALL - 24 + Math.round(Math.sin(k * 0.8) * 1.5), mc.k(lighten(c.accent, 0.4)));
      mid.rect(x - bw / 2, WALL - 17, bw, 1, wood.l);
    } else {
      skyWindow(mc, mid, x - 6, WALL - 38, 12, 18, wood);
      // bookshelf
      const sx = x + 10;
      mid.rect(sx, WALL - 26, 10, 18, wood.d);
      for (let sh = 0; sh < 3; sh++) {
        const y = WALL - 25 + sh * 6;
        for (let k = 0; k < 8; k++)
          mid.rect(
            sx + 1 + k,
            y,
            1,
            5,
            mc.k(["#C8383E", "#3A64C4", "#2F9A4C", "#E2A23A", "#7440AE"][(k + sh * 2) % 5]!),
          );
        mid.hline(sx, sx + 9, y + 5, wood.l);
      }
    }
  });
  const cx = Math.round(c.geo.fx1 * 0.5) + 2;
  mid.ellipse(cx - 3, WALL - 48, 7, 7, mc.k("#F6F8FA"));
  return {
    sky: blankSky(c),
    mid,
    ground,
    depth: { mid: 0.75 },
    anim: (t) => {
      const g = layerGrid(c.geo);
      const a = (t / 600) * Math.PI * 2;
      g.line(
        cx,
        WALL - 45,
        cx + Math.round(Math.sin(a) * 2),
        WALL - 45 - Math.round(Math.cos(a) * 2),
        cid("#2A2232"),
      );
      g.set(cx, WALL - 46, cid("#C8303A"));
      return { mid: g };
    },
  };
}

function lab(c: SCtx): Built {
  const { mid, ground, mc } = interior(c, { d: "#A8BCC8", b: "#D2E0E8", l: "#EAF2F6" }, "tiles", "tiles");
  const steel = mc.r(MAT.steel);
  const flasks: [number, number, string][] = [];
  const lights: [number, number][] = [];
  spots(c, 30, "lb", 0).forEach((x, i) => {
    if (i % 2 === 0) {
      // shelves with flasks
      for (let sh = 0; sh < 2; sh++) {
        const y = WALL - 30 + sh * 10;
        mid.rect(x - 11, y, 22, 1, steel.d);
        for (let k = 0; k < 5; k++) {
          const col = ["#6EE06A", "#F05AA0", "#5AC8F0", "#F2C230", "#A07AF0"][(k + sh + i) % 5]!;
          const fx = x - 9 + k * 4;
          mid.rect(fx, y - 4, 2, 1, mc.k("#CDEFF6"));
          mid.rect(fx - 1, y - 3, 4, 3, c.lit(col));
          mid.set(fx - 1, y - 3, mc.k("#E6F8FF"));
          flasks.push([fx, y - 5, col]);
        }
      }
    } else {
      // wall screen with a graph
      mid.rect(x - 9, WALL - 36, 18, 12, mc.k("#2A2A34"));
      mid.rect(x - 8, WALL - 35, 16, 10, c.lit("#14304A"));
      for (let k = 0; k < 16; k++)
        mid.set(x - 8 + k, WALL - 30 + Math.round(Math.sin(k * 0.7) * 3), c.lit("#6AE8C8"));
      // machine with lights
      mid.rect(x - 7, WALL - 18, 14, 14, steel.b);
      mid.vline(x + 6, WALL - 18, WALL - 5, steel.d);
      mid.hline(x - 7, x + 6, WALL - 18, steel.l);
      mid.rect(x - 5, WALL - 15, 6, 4, mc.k("#2A2A34"));
      for (let k = 0; k < 3; k++) lights.push([x + 2 + k * 2 - 1, WALL - 15]);
    }
  });
  return {
    sky: blankSky(c),
    mid,
    ground,
    depth: { mid: 0.75 },
    anim: (t) => {
      const g = layerGrid(c.geo);
      flasks.forEach(([x, y, col], i) => {
        const k = (t + i * 3) % 9;
        if (k < 6) g.set(x + (i % 2), y - Math.floor(k / 2), c.lit(lighten(col, 0.5)));
      });
      lights.forEach(([x, y], i) =>
        g.set(
          x,
          y,
          c.lit(((t >> 2) + i) % 3 === 0 ? "#FF5A5A" : ((t >> 2) + i) % 3 === 1 ? "#6CFF8A" : "#FFD84A"),
        ),
      );
      return { mid: g };
    },
  };
}

const GEAR_TEETH = 10;
function gear(g: Grid, cx: number, cy: number, r: number, a: number, col: number, dark: number): void {
  g.ellipse(cx - r, cy - r, r * 2, r * 2, col);
  for (let k = 0; k < GEAR_TEETH; k++) {
    const ang = a + (k / GEAR_TEETH) * Math.PI * 2;
    const tx = cx + Math.round(Math.cos(ang) * (r + 1)) - 1;
    const ty = cy + Math.round(Math.sin(ang) * (r + 1)) - 1;
    g.rect(tx, ty, 2, 2, col);
  }
  g.ellipse(cx - Math.round(r / 2), cy - Math.round(r / 2), r, r, dark);
  g.rect(cx - 1, cy - 1, 2, 2, col);
}

function factory(c: SCtx): Built {
  const { mid, ground, mc } = interior(c, { d: "#6A3A32", b: "#8A4E42", l: "#A8665A" }, "bricks", "concrete");
  const pipe = mc.r({ d: "#4A5A5E", b: "#6A7E82", l: "#8AA0A4" });
  const top = Math.round(c.geo.fy0);
  // pipes
  for (const y of [top + 6, top + 10]) {
    mid.rect(c.geo.x0, y, c.geo.x1 - c.geo.x0, 2, pipe.b);
    mid.hline(c.geo.x0, c.geo.x1 - 1, y, pipe.l);
    for (let x = c.geo.x0; x < c.geo.x1; x += 16) mid.rect(x, y - 1, 2, 4, pipe.d);
  }
  const gears: [number, number, number][] = [];
  const lampsAt: number[] = [];
  spots(c, 36, "fg", 0).forEach((x, i) => {
    gears.push([x, WALL - 28, 7]);
    gears.push([x + 11, WALL - 22, 4]);
    mid.vline(x, top + 12, WALL - 36, pipe.d);
    if (i % 2) lampsAt.push(x + 18);
  });
  for (const x of lampsAt) {
    mid.vline(x, top, top + 14, mc.k("#2A2A34"));
    mid.rect(x - 3, top + 15, 7, 2, mc.k("#3E3E4A"));
  }
  // conveyor at the back
  const belt = WALL - 8;
  mid.rect(c.geo.x0, belt, c.geo.x1 - c.geo.x0, 3, mc.k("#2A2A34"));
  for (let x = c.geo.x0; x < c.geo.x1; x += 6) mid.ellipse(x, belt + 2, 3, 3, pipe.b);
  for (let x = c.geo.x0; x < c.geo.x1; x += 12) mid.vline(x, belt + 3, WALL - 3, pipe.d);
  // hazard stripes on the floor edge
  for (let x = c.geo.x0; x < c.geo.x1; x++)
    for (let y = WALL + 1; y <= WALL + 2; y++)
      ground.set(x, y, c.k(Math.floor((x + y) / 2) % 2 ? "#F2C230" : "#2A2A34"));
  const glow = layerGrid(c.geo);
  if (c.time !== "day") for (const x of lampsAt) glowDisc(glow, x, top + 18, 7);
  const gc = mc.k("#9AA4B4");
  const gd = mc.k("#5E6676");
  const box = mc.r({ d: "#8A6A3A", b: "#B88E54", l: "#D2AC74" });
  return {
    sky: blankSky(c),
    mid,
    ground,
    glow: c.time !== "day" ? glow : undefined,
    depth: { mid: 0.75 },
    anim: (t) => {
      const g = layerGrid(c.geo);
      gears.forEach(([x, y, r], i) =>
        gear(g, x, y, r, (i % 2 ? -1 : 1) * t * (0.12 * (7 / r)) * 0.5, gc, gd),
      );
      for (const x of lampsAt) g.rect(x - 2, top + 17, 5, 1, c.lit(c.time === "day" ? "#F4F8FF" : LIGHT.on));
      const span = c.geo.x1 - c.geo.x0;
      for (let b = c.geo.x0; b < c.geo.x1; b += 20) {
        const x = c.geo.x0 + ((b - c.geo.x0 + Math.floor(t / 2)) % span);
        g.rect(x, belt - 4, 5, 4, box.b);
        g.hline(x, x + 4, belt - 4, box.l);
        g.vline(x + 4, belt - 4, belt - 1, box.d);
      }
      return { mid: g };
    },
  };
}

function home(c: SCtx): Built {
  const { mid, ground, mc } = interior(c, { d: "#C89A7A", b: "#E6BC98", l: "#F4D4B4" }, "stripes", "planks");
  const wood = mc.r(MAT.wood);
  const lamps: [number, number][] = [];
  spots(c, 40, "hm", 0).forEach((x, i) => {
    if (i % 2 === 0) {
      skyWindow(mc, mid, x - 8, WALL - 36, 16, 16, mc.r({ d: "#D8D0C8", b: "#F4F0EA", l: "#FFFFFF" }));
      const cur = mc.r({
        d: darken(c.accent, 0.35),
        b: mix(c.accent, "#F4E6D0", 0.3),
        l: mix(c.accent, "#FFFFFF", 0.5),
      });
      for (let j = 0; j < 22; j++) {
        mid.rect(x - 12, WALL - 40 + j, 3, 1, j % 3 === 0 ? cur.d : cur.b);
        mid.rect(x + 9, WALL - 40 + j, 3, 1, j % 3 === 0 ? cur.d : cur.b);
      }
      mid.hline(x - 13, x + 12, WALL - 41, wood.d);
      // a low cabinet under the window
      mid.rect(x - 9, WALL - 10, 18, 7, wood.b);
      mid.hline(x - 9, x + 8, WALL - 10, wood.l);
      mid.vline(x, WALL - 9, WALL - 4, wood.d);
    } else {
      // pictures
      mid.rect(x - 6, WALL - 36, 9, 7, wood.d);
      mid.rect(x - 5, WALL - 35, 7, 5, mc.k("#8EC6E6"));
      mid.hline(x - 5, x + 1, WALL - 31, mc.k("#5A9A3E"));
      mid.rect(x + 5, WALL - 34, 6, 8, mc.k(MAT.gold.d));
      mid.rect(x + 6, WALL - 33, 4, 6, mc.k(lighten(c.accent, 0.2)));
      // floor lamp
      lamps.push([x + 16, WALL - 22]);
      mid.vline(x + 16, WALL - 20, WALL - 3, mc.k("#3A3036"));
      mid.rect(x + 14, WALL - 3, 5, 1, mc.k("#3A3036"));
      // plant
      mid.rect(x - 14, WALL - 6, 5, 4, mc.k("#B85A3A"));
      bush(mc, mid, x - 12, WALL - 6, 8, mc.r(MAT.green));
    }
  });
  for (const [x, y] of lamps) {
    for (let j = 0; j < 4; j++)
      mid.hline(
        x - 2 - Math.floor(j / 2),
        x + 2 + Math.floor(j / 2),
        y + j,
        c.time === "day" ? mc.k("#F4E6C8") : c.lit(LIGHT.on),
      );
  }
  // rug
  const rug = c.r({
    d: darken(c.accent, 0.45),
    b: mix(c.accent, "#8A3A3A", 0.5),
    l: mix(c.accent, "#F4E6D0", 0.4),
  });
  for (let y = -1; y <= 4; y++)
    ground.hline(c.geo.x0, c.geo.x1 - 1, y, y === -1 || y === 4 ? rug.l : y % 2 === 0 ? rug.b : rug.d);
  const glow = layerGrid(c.geo);
  if (c.time !== "day") for (const [x, y] of lamps) glowDisc(glow, x, y + 3, 8);
  return { sky: blankSky(c), mid, ground, glow: c.time !== "day" ? glow : undefined, depth: { mid: 0.75 } };
}

export const PLACES: Record<CartoonSet, (c: SCtx) => Built> = withEverydaySets({
  "ancient-city": ancientCity,
  palace: (c) => palace(indoors(c)),
  battlefield,
  countryside,
  village,
  desert,
  ocean,
  harbor,
  forest,
  mountains: mountainsSet,
  market,
  "modern-city": modernCity,
  office: (c) => office(indoors(c)),
  classroom: (c) => classroom(indoors(c)),
  lab: (c) => lab(indoors(c)),
  factory: (c) => factory(indoors(c)),
  space,
  home: (c) => home(indoors(c)),
});
