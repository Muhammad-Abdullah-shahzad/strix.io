/**
 * Pixel person sprite: composes a CastMember from parts (legs, lower garment, torso + outfit, head + hair +
 * headwear + face, arms, held prop) into one grid for one pose. Parts are layered back to front; each part
 * gets a soft internal line (a darker shade of what it covers) and the whole sprite a dark outline.
 * Local coordinates: art pixels, feet centre at x=0 (between columns -1 and 0), ground at y=0.
 */
import type { CastMember, Expression, HandheldProp } from "@strix/shared";
import { FACE, FACIAL_ART, GLASSES_ART, HAIR_ART, HEADWEAR_ART, HEAD_F, HEAD_S } from "./heads";
import { drawHeld, type PropDir } from "./held";
import { lookOf, type IdRamp, type Look } from "./look";
import { BLUSH, INK, INK_ID, MAT, MOUTH, TEAR, TONGUE, WHITE, mix } from "./palette";
import { Grid, cid, hexOf } from "./raster";

export type View = "front" | "side";
export type V2 = readonly [number, number];
export type ArmPose = { e: V2; h: V2; behind?: boolean; finger?: boolean };
/** Knee and ankle: x forward (side) / outward (front); y = lift above the straight leg. */
export type LegPose = { k: V2; f: V2 };
export type EyeKind = "open" | "wide" | "happy" | "closed" | "squint" | "up" | "down";
export type MouthKind = "flat" | "smile" | "frown" | "grit" | "o" | "wavy" | "smirk";
export type Fx = "tear" | "sweat" | "anger" | "shock" | "sparkle" | "steam";

export type Pose = {
  /** Whole body vertical offset (jump; negative is up). */
  dy?: number;
  /** Whole body horizontal offset (lunge, shake). */
  dx?: number;
  /** Torso and head pushed down (breathing, slump). */
  bob?: number;
  /** Legs bent: hip lowered by n. */
  crouch?: number;
  /** Torso top shifted forward by n (side view: run, bow). */
  lean?: number;
  /** Head offset from its rest position. */
  hx?: number;
  hy?: number;
  near: ArmPose;
  far: ArmPose;
  ln?: LegPose;
  lf?: LegPose;
  sit?: boolean;
  eyes?: EyeKind;
  mouth?: MouthKind;
  fx?: readonly Fx[];
  /** Which hand holds the prop and where it points. */
  hold?: { arm: "near" | "far"; dir: PropDir };
};

type Plan = {
  legH: number;
  torsoH: number;
  tw: number;
  tws: number;
  legW: number;
  arm: number;
  stoop: number;
};
const PLANS: Record<CastMember["build"], Plan> = {
  average: { legH: 10, torsoH: 9, tw: 10, tws: 8, legW: 3, arm: 2, stoop: 0 },
  slim: { legH: 10, torsoH: 9, tw: 8, tws: 6, legW: 3, arm: 2, stoop: 0 },
  broad: { legH: 10, torsoH: 9, tw: 12, tws: 10, legW: 4, arm: 3, stoop: 0 },
  child: { legH: 6, torsoH: 6, tw: 8, tws: 6, legW: 3, arm: 2, stoop: 0 },
  elder: { legH: 9, torsoH: 9, tw: 10, tws: 8, legW: 3, arm: 2, stoop: 1 },
};
const HEAD_H = 11;

/** Head box (top-left in sprite pixels) and torso top for a build, view and pose: drawPerson's own layout. */
export function headAt(
  build: CastMember["build"],
  view: View,
  P: Pose,
): { x: number; y: number; torsoTop: number } {
  const plan = PLANS[build];
  const side = view === "side";
  const dx = P.dx ?? 0;
  const crouch = P.sit ? 0 : (P.crouch ?? 0);
  const lean = (P.lean ?? 0) + (side ? plan.stoop : 0);
  const legH = P.sit ? 6 : plan.legH;
  const hipTop = -1 - legH + crouch + (P.dy ?? 0);
  const torsoTop = hipTop - 1 + (P.bob ?? 0) - plan.torsoH + 1;
  const headBot = torsoTop - 1 + (P.hy ?? 0);
  return { x: (side ? -4 : -5) + dx + (side ? lean : 0) + (P.hx ?? 0), y: headBot - HEAD_H + 1, torsoTop };
}

/**
 * The face pixels that must stay visible (eyes with their brows' gap, and the mouth), for a head whose
 * top-left is (hx, hy). Arms and held props that would cover any of them are drawn behind the head.
 */
export function faceFeatures(view: View, hx: number, hy: number): [number, number][] {
  const F = view === "side" ? FACE.side : FACE.front;
  const out: [number, number][] = [];
  const eyeCols =
    view === "side"
      ? [F.eyes[0], F.eyes[1]]
      : [F.eyes[0] - 1, F.eyes[0], F.eyes[0] + 1, F.eyes[1] - 1, F.eyes[1], F.eyes[1] + 1];
  for (const c of eyeCols) for (let r = F.eyeRow - 1; r <= F.eyeRow + 1; r++) out.push([hx + c, hy + r]);
  for (let c = F.mouthX - 1; c <= F.mouthX + 2; c++)
    for (let r = F.mouthRow; r <= F.mouthRow + 1; r++) out.push([hx + c, hy + r]);
  return out;
}

export const PERSON_GRID = { w: 72, h: 84, ox: 36, oy: 72 };
const newLayer = () => new Grid(PERSON_GRID.w, PERSON_GRID.h, PERSON_GRID.ox, PERSON_GRID.oy);

/* ---------------------------------------------------------------- helpers */

const DARK_CACHE = new Map<number, number>();
/** A darker shade of a colour id (internal part lines). */
function deep(c: number): number {
  let d = DARK_CACHE.get(c);
  if (d === undefined) {
    d = cid(mix(hexOf(c), INK, 0.55));
    DARK_CACHE.set(c, d);
  }
  return d;
}

/** Composite a part over the canvas; where the part borders something already drawn, darken that pixel. */
function comp(dst: Grid, src: Grid, line = true): void {
  if (line) {
    const { w, h, d } = src;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        if (d[j * w + i]) continue;
        const n = (a: number, b: number) => a >= 0 && b >= 0 && a < w && b < h && (d[b * w + a] ?? 0) !== 0;
        if (!(n(i - 1, j) || n(i + 1, j) || n(i, j - 1) || n(i, j + 1))) continue;
        const x = i - src.ox;
        const y = j - src.oy;
        const under = dst.get(x, y);
        if (under && under !== INK_ID) dst.set(x, y, deep(under));
      }
  }
  dst.blit(src);
}

/** Limb segment: horizontal spans for steep segments, vertical spans for flat ones (keeps thickness exact). */
function limb(g: Grid, x0: number, y0: number, x1: number, y1: number, c: number, b: number): void {
  const steep = Math.abs(y1 - y0) >= Math.abs(x1 - x0);
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (let n = 0; n < 64; n++) {
    if (steep) g.rect(x, y, b, 1, c);
    else g.rect(x, y, 1, b, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

/** Shade the right edge (away from the light) of a single-colour part with its ramp's dark tone. */
function shadeRight(g: Grid, r: IdRamp): void {
  const cells: [number, number][] = [];
  g.map((c, x, y) => {
    if (c === r.b && g.get(x + 1, y) === 0) cells.push([x, y]);
    return c;
  });
  for (const [x, y] of cells) g.set(x, y, r.d);
}

/* ---------------------------------------------------------------- expressions */

type FaceSpec = {
  brow: readonly [number, number, number, number];
  eyes: EyeKind;
  mouth: MouthKind;
  blush?: boolean;
};
const EXPR: Record<Expression, FaceSpec> = {
  neutral: { brow: [0, 0, 0, 0], eyes: "open", mouth: "flat" },
  happy: { brow: [0, -1, -1, 0], eyes: "open", mouth: "smile", blush: true },
  sad: { brow: [1, 0, 0, 1], eyes: "down", mouth: "frown" },
  angry: { brow: [0, 1, 1, 0], eyes: "open", mouth: "grit" },
  surprised: { brow: [-1, -1, -1, -1], eyes: "wide", mouth: "o" },
  worried: { brow: [1, -1, -1, 1], eyes: "open", mouth: "wavy" },
  smug: { brow: [0, 0, -1, -1], eyes: "squint", mouth: "smirk", blush: false },
};

/* ---------------------------------------------------------------- torso & outfits */

function paintTorso(
  g: Grid,
  m: CastMember,
  L: Look,
  view: View,
  x0: number,
  y0: number,
  w: number,
  h: number,
  shear: (j: number) => number,
): void {
  const c = (w - 1) / 2;
  const B = L.body;
  for (let j = 0; j < h; j++) {
    const sx = shear(j);
    for (let i = 0; i < w; i++) {
      if (j === 0 && (i === 0 || i === w - 1)) continue;
      const fc = Math.abs(i - c);
      let col = i === w - 1 || (j === h - 1 && i > 0) ? B.d : j <= 1 && i <= 1 ? B.l : B.b;
      const front = view === "side" ? i >= w - 3 : false;
      switch (m.outfit) {
        case "casual":
          if (view === "front" ? j === 0 && fc < 1.5 : j === 0 && i >= w - 3) col = L.skin.b;
          break;
        case "suit": {
          if (view === "front") {
            if (j <= 3 && fc < 2 - j * 0.45) col = WHITE_ID;
            if (j <= 1 && fc < 2.5 && fc >= 1.5) col = WHITE_ID;
            if (fc < 1 && j >= 1 && j <= h - 3) col = L.accent.b;
            if (fc < 1 && j === h - 3) col = L.accent.d;
            if (fc >= 1.5 && fc < 2.5 && j >= 2 && j <= 4) col = B.d;
          } else if (front) {
            if (j <= 3 && i >= w - 2) col = WHITE_ID;
            if (i === w - 1 && j >= 1 && j <= h - 3) col = L.accent.b;
          }
          break;
        }
        case "lab-coat": {
          if (view === "front") {
            if (fc < 1) col = j === 0 ? L.skin.b : L.cloth.b;
            else if (fc < 2 && j <= 3) col = L.white.d;
            if (i === 1 && j === 3) col = cid(MAT.denim.l);
            if ((i === 1 || i === 2) && j === 4) col = L.white.d;
          } else {
            if (i === w - 1) col = j === 0 ? L.skin.b : L.cloth.b;
            if (i === w - 2 && j <= 3) col = L.white.d;
          }
          break;
        }
        case "uniform": {
          if (j === h - 2) col = fc < 1 ? L.gold.b : L.dark.b;
          else if (view === "front" && fc < 1 && j > 0) col = (j === 2 || j === 4) && i < c ? L.gold.l : B.d;
          else if (view === "side" && i === w - 2 && j > 0 && j < h - 2) col = j % 2 === 0 ? L.gold.l : B.d;
          if (j === 0 && (view === "front" ? fc < 2 : i >= w - 3)) col = B.d;
          break;
        }
        case "tunic":
          if (j === h - 2) col = fc < 1 && view === "front" ? L.gold.b : L.leather.b;
          if (view === "front" && ((j === 0 && fc < 1.5) || (j === 1 && fc < 0.6))) col = L.skin.b;
          if (view === "side" && j <= 1 && i >= w - 2) col = L.skin.b;
          break;
        case "peasant":
          if (j === h - 2) col = i % 2 === 0 ? cid(MAT.sand.b) : cid(MAT.sand.d);
          if (view === "front" && j <= 2 && fc < 1) col = j === 0 ? L.skin.b : L.leather.b;
          if (i >= 1 && i <= 2 && j >= 3 && j <= 4) col = B.l;
          if (view === "side" && j === 0 && i >= w - 2) col = L.skin.b;
          break;
        case "toga": {
          const diag = view === "front" ? i - (j * (w - 1)) / Math.max(1, h - 2) : i - j * 0.5;
          if (Math.abs(diag - 0.5) < 1.1) col = L.cloth.b;
          else if (Math.abs(diag - 2.5) < 0.6 && j > 1) col = B.d;
          if (view === "front" && i >= w - 3 && j <= 1) col = L.skin.b;
          if (view === "side" && i >= w - 2 && j <= 1) col = L.skin.b;
          break;
        }
        case "armor": {
          if (j === 0) col = fc < 2 || (view === "side" && i >= w - 3) ? L.cloth.b : B.d;
          else if (j === h - 1) col = i % 3 === 1 ? L.gold.b : L.leather.b;
          else if (j % 3 === 0) col = B.d;
          else if (i <= 2 && j <= 3) col = B.l;
          break;
        }
        case "robe":
          if (j === h - 2) col = i % 2 === 0 ? L.gold.d : L.gold.b;
          if (view === "front" && j <= 2 && fc < 1.6 - j * 0.5) col = B.d;
          break;
        case "royal": {
          if (j <= 1) col = (i + j * 2) % 4 === 1 && j === 1 ? cid("#2A2232") : L.white.b;
          else if (view === "front" && fc < 1) col = L.gold.b;
          else if (view === "side" && i === w - 2) col = L.gold.b;
          if (j === h - 2) col = L.gold.d;
          break;
        }
        case "dress":
          if (view === "front" && ((j === 0 && fc < 2.5) || (j === 1 && fc < 1))) col = L.skin.b;
          if (view === "side" && j <= 1 && i >= w - 2) col = L.skin.b;
          if (j === h - 1) col = B.d;
          break;
        case "spacesuit": {
          if (j === 0) col = L.steel.b;
          if (j === h - 2) col = L.cloth.b;
          const panel = view === "front" ? fc < 2 && j >= 2 && j <= 4 : i >= w - 3 && j >= 2 && j <= 4;
          if (panel) {
            col = L.steel.d;
            if (j === 3) {
              const k = view === "front" ? Math.round(i - c + 1.5) : i - (w - 3);
              col = [cid("#FF5A5A"), cid("#6CFF8A"), cid("#FFD84A"), cid("#6AC8FF")][k] ?? L.steel.d;
            }
          }
          break;
        }
      }
      g.set(x0 + i + sx, y0 + j, col);
    }
  }
}
const WHITE_ID = cid(WHITE);

/* ---------------------------------------------------------------- the composer */

export type PersonInput = {
  member: CastMember;
  view: View;
  pose: Pose;
  expression: Expression;
  /** 0 closed, 1 open, 2 wide open. */
  mouth: 0 | 1 | 2;
  blink: boolean;
  holding?: HandheldProp;
  /** Animation tick (flames, fx). */
  t: number;
  accent: string;
};

export function drawPerson(inp: PersonInput): Grid {
  const { member: m, view, pose: P } = inp;
  const L = lookOf(m);
  const plan = PLANS[m.build];
  const side = view === "side";
  const tw = (side ? plan.tws : plan.tw) + L.bulk;
  const legW = plan.legW + (L.bulk ? 1 : 0);
  const armB = plan.arm + (L.bulk && plan.arm < 3 ? 1 : 0);
  const sA = plan.torsoH / 9;
  const dy = P.dy ?? 0;
  const dx = P.dx ?? 0;
  const crouch = P.sit ? 0 : (P.crouch ?? 0);
  const bob = P.bob ?? 0;
  const lean = (P.lean ?? 0) + (side ? plan.stoop : 0);

  // Vertical layout (rows, feet at -2, ground below -1).
  const legH = P.sit ? 6 : plan.legH;
  const hipTop = -1 - legH + crouch + dy;
  const torsoBot = hipTop - 1 + bob;
  const torsoTop = torsoBot - plan.torsoH + 1;
  const headTop = headAt(m.build, view, P).y;
  const tx0 = -Math.floor(tw / 2) + dx;
  const shear = (j: number) =>
    side ? Math.round((lean * (plan.torsoH - 1 - j)) / Math.max(1, plan.torsoH - 1)) : 0;
  const headX = headAt(m.build, view, P).x;

  const out = newLayer();
  const ink = INK_ID;

  /* --- arms (geometry) --- */
  const shoulder = (which: "near" | "far"): [number, number] => {
    if (!side) return [Math.floor(tw / 2) + 1 + (which === "near" ? dx : -dx), torsoTop];
    return [-1 + shear(0) + dx + (which === "far" ? -1 : 0) - (armB > 2 ? 1 : 0), torsoTop + 1];
  };
  /** Front view draws the screen-left (far) arm as a mirrored right arm, so both sides match exactly. */
  const mirrored = (which: "near" | "far") => !side && which === "far";
  const armGeo = (which: "near" | "far") => {
    const a = which === "near" ? P.near : P.far;
    const [sx, sy] = shoulder(which);
    // Reach is scaled vertically only: heads are the same size for every build, so a hand placed beside
    // the face must stay beside it on a child too.
    const ex = sx + a.e[0];
    const ey = sy + Math.round(a.e[1] * sA);
    const hx = sx + a.h[0];
    const hy = sy + Math.round(a.h[1] * sA);
    return { a, sx, sy, ex, ey, hx, hy };
  };
  const mirrorLayer = (g: Grid): Grid => {
    const m2 = newLayer();
    m2.blit(g, 0, 0, true);
    return m2;
  };
  const drawArm = (which: "near" | "far"): Grid => {
    const g = newLayer();
    const { a, sx, sy, ex, ey, hx, hy } = armGeo(which);
    limb(g, sx, sy, ex, ey, L.upper.b, armB);
    limb(g, ex, ey, hx, hy, L.lower.b, 2);
    if (!side) {
      // connect the shoulder to the torso across the gap column
      g.set(sx - 1, sy, L.upper.b);
      g.set(sx - 1, sy + 1, L.upper.b);
    }
    shadeRight(g, L.upper);
    if (L.lower !== L.upper) shadeRight(g, L.lower);
    g.rect(hx, hy, 2, 2, L.hand.b);
    g.set(hx + 1, hy + 1, L.hand.d);
    if (a.finger) g.set(hx + 2, hy, L.hand.b);
    return mirrored(which) ? mirrorLayer(g) : g;
  };
  /** Hand box (top-left) in sprite coordinates. */
  const handOf = (which: "near" | "far"): [number, number] => {
    const { hx, hy } = armGeo(which);
    return mirrored(which) ? [-2 - hx, hy] : [hx, hy];
  };
  const gripOf = (which: "near" | "far"): [number, number] => {
    const [hx, hy] = handOf(which);
    return [hx + 1, hy];
  };

  /* --- held prop --- */
  const holdArm = inp.holding ? (P.hold?.arm ?? "near") : null;
  const drawProp = (): Grid | null => {
    if (!inp.holding || !holdArm) return null;
    const g = newLayer();
    const dir = P.hold?.dir ?? "up";
    if (mirrored(holdArm) && dir !== "up") {
      // draw as the right hand, then mirror
      const { hx, hy } = armGeo(holdArm);
      drawHeld(g, inp.holding, hx + 1, hy, dir, inp.t, inp.accent);
      return outlined(mirrorLayer(g));
    }
    const [gx, gy] = gripOf(holdArm);
    drawHeld(g, inp.holding, gx, gy, dir, inp.t, inp.accent);
    return outlined(g);
  };
  const outlined = (g: Grid): Grid => {
    g.outline(ink);
    return g;
  };

  /* --- back layers: far arm (side), cape, back hair --- */
  if (side) {
    const fa = drawArm("far");
    comp(out, outlined(darkenLayer(fa)), false);
    if (holdArm === "far") comp(out, drawProp() ?? newLayer(), false);
  }
  if (m.accessory === "cape") {
    const g = newLayer();
    const capeC =
      m.outfitColor === "white" || m.outfitColor === "gray" || m.outfitColor === "gold"
        ? cidR("#B8303A", "#7E1E26")
        : { b: L.cloth.d, d: deep(L.cloth.d) };
    const top = torsoTop + 1;
    const bottom = Math.min(-3, hipTop + Math.round(legH * 0.65));
    for (let y = top; y <= bottom; y++) {
      const k = (y - top) / Math.max(1, bottom - top);
      if (side) {
        const back = tx0 + shear(Math.min(plan.torsoH - 1, y - torsoTop)) - 1 - Math.round(k * 3);
        g.hline(back, back + 3, y, y === bottom ? capeC.d : capeC.b);
      } else {
        const half = Math.floor(tw / 2) + 1 + Math.round(k * 2);
        g.hline(-half - 1, half, y, y === bottom || Math.abs(y) % 4 === 0 ? capeC.d : capeC.b);
      }
    }
    comp(out, outlined(g), false);
  }
  const wear = m.headwear === "none" ? null : HEADWEAR_ART[m.headwear];
  const hairArt = HAIR_ART[m.hair][side ? "side" : "front"];
  const hairHidden = wear?.hides === "all";
  const hx0 = headX;
  const hy0 = headTop;
  const fx0 = hx0 - 2;
  const fy0 = hy0 - 2;
  const hairMap = { H: L.hair.b, h: L.hair.d, L: L.hair.l, B: L.hair.b, b: L.hair.d, C: L.accent.b };
  if (!hairHidden && m.headwear !== "space-helmet") {
    const back = newLayer();
    back.stamp(hairArt, fx0, fy0, { B: L.hair.b, b: L.hair.d });
    if (m.hair === "long" && !side) {
      for (let y = hy0 + 9; y <= hy0 + 14; y++)
        back.hline(hx0 - 1, hx0 + 10, y, y === hy0 + 14 ? L.hair.d : L.hair.b);
    }
    comp(out, outlined(back), false);
  }

  /* --- legs --- */
  const pantsLen = legH - L.low.shoeH;
  const drawLeg = (which: "near" | "far", lp: LegPose, dark: boolean): Grid => {
    const g = newLayer();
    const hipX = side ? -1 + dx + (which === "far" ? -1 : 0) : which === "near" ? 1 + dx : -1 - legW + dx;
    const o = !side && which === "far" ? -1 : 1;
    const kneeY0 = hipTop + Math.floor(pantsLen / 2);
    const ankY0 = hipTop + pantsLen - 1;
    let kx = hipX + lp.k[0] * o;
    let ky = kneeY0 - lp.k[1];
    let ax = hipX + lp.f[0] * o;
    let ay = ankY0 - lp.f[1];
    if (P.sit) {
      if (side) {
        kx = hipX + 4;
        ky = hipTop;
        ax = kx + (which === "far" ? -1 : 0);
        ay = -2 - L.low.shoeH;
      } else {
        kx = hipX + o;
        ky = hipTop + 1;
        ax = kx;
        ay = -2 - L.low.shoeH;
      }
    }
    const pants = L.low.pants;
    const shin = L.low.shin ?? pants;
    limb(g, hipX, hipTop, kx, ky, pants.b, legW);
    limb(g, kx, ky, ax, ay, shin.b, legW);
    if (P.sit && side) g.rect(hipX, hipTop, 5, legW, pants.b);
    shadeRight(g, pants);
    if (shin !== pants) shadeRight(g, shin);
    // shoe
    const sh = L.low.shoeH;
    const sw = legW + (side ? 1 : 0);
    const sx = side ? ax : ax;
    g.rect(sx, ay + 1, sw, sh, L.low.shoe.b);
    g.hline(sx, sx + sw - 1, ay + sh, L.low.shoe.d);
    if (sh >= 2) g.set(sx + (side ? sw - 1 : o > 0 ? 0 : sw - 1), ay + 1, L.low.shoe.l);
    return dark ? darkenLayer(g) : g;
  };
  const stand: LegPose = { k: [0, 0], f: [0, 0] };
  const legs = newLayer();
  if (side) {
    comp(legs, drawLeg("far", P.lf ?? stand, true), false);
    comp(legs, drawLeg("near", P.ln ?? stand, false), true);
  } else {
    comp(legs, drawLeg("far", P.lf ?? stand, false), false);
    comp(legs, drawLeg("near", P.ln ?? stand, false), false);
  }
  if (P.sit) {
    // a small wooden stool under the seat
    const st = newLayer();
    const sx0 = side ? -4 + dx : -5 + dx;
    const sw = side ? 7 : 10;
    st.rect(sx0, hipTop + legW, sw, 2, cid(MAT.wood.b));
    st.hline(sx0, sx0 + sw - 1, hipTop + legW + 1, cid(MAT.wood.d));
    for (let y = hipTop + legW + 2; y <= -2; y++) {
      st.set(sx0 + 1, y, cid(MAT.wood.d));
      st.set(sx0 + sw - 2, y, cid(MAT.wood.d));
    }
    comp(out, outlined(st), false);
  }
  comp(out, outlined(legs), false);

  /* --- lower garment --- */
  const sk = L.low.skirt;
  if (sk) {
    const g = newLayer();
    const hemMax = -2 - (sk.len >= 99 ? 1 : L.low.shoeH);
    const hem = Math.min(hemMax, hipTop + sk.len - 1 + (sk.len >= 99 ? 0 : 0));
    const lnF = P.ln?.f[0] ?? 0;
    const lfF = P.lf?.f[0] ?? 0;
    const spread = side ? Math.abs(lnF - lfF) : 0;
    const mid = side ? Math.round((lnF + lfF) / 2) : 0;
    for (let y = hipTop; y <= hem; y++) {
      const k = (y - hipTop) / Math.max(1, hem - hipTop);
      const fl = Math.round(k * (sk.flare + spread / 2));
      const xa = tx0 - fl + (side ? Math.round(mid * k) : 0);
      const xb = tx0 + tw - 1 + fl + (side ? Math.round(mid * k) : 0);
      for (let x = xa; x <= xb; x++) {
        const i = x - xa;
        let col = x === xb ? sk.c.d : sk.c.b;
        if (sk.strips) col = i % 2 === 0 ? sk.c.b : sk.strips.b;
        if (y === hem) col = sk.trim ?? sk.c.d;
        if (sk.open && !side && Math.abs(x - dx + 0.5) < 1) continue;
        if (sk.open && side && x > xb - 2) continue;
        g.set(x, y, col);
      }
    }
    if (P.sit && side) {
      // the garment drapes over the thighs
      for (let y = hipTop; y <= hipTop + legW - 1; y++) g.hline(tx0, tx0 + tw + 3, y, sk.c.b);
    }
    comp(out, outlined(g), true);
  }

  /* --- torso --- */
  const torso = newLayer();
  paintTorso(torso, m, L, view, tx0, torsoTop, tw, plan.torsoH, shear);
  // accessories worn on the torso
  if (m.accessory === "sash") {
    const sc = m.outfitColor === "gold" ? L.accent : L.gold;
    for (let j = 1; j < plan.torsoH - 1; j++) {
      const i = side ? Math.round(tw - 2 - j * 0.6) : Math.round(tw - 1 - (j * (tw - 1)) / (plan.torsoH - 2));
      torso.paint(tx0 + i + shear(j), torsoTop + j, sc.b);
      torso.paint(tx0 + i + 1 + shear(j), torsoTop + j, sc.d);
    }
  } else if (m.accessory === "necklace") {
    const cx = side ? tx0 + tw - 2 + shear(1) : dx;
    for (const [ox, oy, c] of side
      ? ([
          [0, 1, L.gold.b],
          [0, 2, L.gold.l],
        ] as const)
      : ([
          [-2, 1, L.gold.b],
          [-1, 2, L.gold.b],
          [0, 2, L.gold.b],
          [1, 1, L.gold.b],
          [-1, 3, cid("#E0405A")],
        ] as const))
      torso.paint(cx + ox, torsoTop + oy, c);
  } else if (m.accessory === "scarf") {
    const scC = m.outfitColor === "red" ? cidR("#3A64C4", "#253F86") : cidR("#C8383E", "#8E2232");
    for (let i = 0; i < tw; i++) {
      torso.paint(tx0 + i + shear(0), torsoTop, scC.b);
      torso.paint(tx0 + i + shear(1), torsoTop + 1, i % 3 === 2 ? scC.d : scC.b);
    }
    const tx = side ? tx0 + shear(2) : tx0 + tw - 3;
    for (let j = 2; j <= 4; j++) {
      torso.paint(tx, torsoTop + j, scC.b);
      torso.paint(tx + 1, torsoTop + j, scC.d);
    }
  }
  comp(out, outlined(torso), true);
  if (m.accessory === "cape" && !side) {
    // clasp at the collar
    out.set(tx0 + 1, torsoTop, L.gold.b);
    out.set(tx0 + tw - 2, torsoTop, L.gold.b);
  }

  /* --- head --- */
  const head = newLayer();
  const mask = side ? HEAD_S : HEAD_F;
  head.stamp(mask, hx0, hy0, { X: L.skin.b, N: L.skin.b });
  // shading: right column and chin bottom
  for (let r = 0; r < HEAD_H; r++) {
    const row = mask[r] ?? "";
    const last = row.lastIndexOf("X");
    if (!side && last >= 0 && r >= 2) head.set(hx0 + last, hy0 + r, L.skin.d);
  }
  for (let i = 0; i < 10; i++)
    if (head.get(hx0 + i, hy0 + HEAD_H - 1)) head.set(hx0 + i, hy0 + HEAD_H - 1, L.skin.d);
  const showEars = !wear || wear.ears;
  const F = side ? FACE.side : FACE.front;
  if (showEars) for (const ex of F.ears) head.rect(hx0 + ex, hy0 + 5, 1, 2, side ? L.skin.d : L.skin.b);
  if (side && showEars) head.set(hx0 + 2, hy0 + 6, L.skin.b);
  if (m.headwear === "space-helmet") {
    // hair stays inside the glass
    const h2 = newLayer();
    h2.stamp(hairArt, fx0, fy0, hairMap);
    h2.map((c, x, y) => (x >= hx0 - 1 && x <= hx0 + 10 && y >= hy0 && y <= hy0 + 9 ? c : 0));
    head.blit(h2);
  } else if (!hairHidden) {
    const front = newLayer();
    front.stamp(hairArt, fx0, fy0, { H: L.hair.b, h: L.hair.d, L: L.hair.l, C: L.accent.b });
    if (wear?.hides === "top") front.map((c, _x, y) => (y < hy0 + 3 ? 0 : c));
    head.blit(front);
  }
  if (m.hair === "bald" && (!wear || wear.hides === "none")) {
    head.set(hx0 + 3, hy0 + 1, L.skin.l);
    head.set(hx0 + 4, hy0 + 1, L.skin.l);
  }
  // facial hair
  if (m.facialHair !== "none") {
    const fa = FACIAL_ART[m.facialHair][side ? "side" : "front"];
    head.stamp(fa, fx0, fy0, { H: L.hair.b, h: L.hair.d, s: L.skin.d });
  }
  // face
  const spec = EXPR[inp.expression];
  const eyes: EyeKind =
    inp.blink && P.eyes !== "happy" && P.eyes !== "closed" ? "closed" : (P.eyes ?? spec.eyes);
  drawFace(
    head,
    L,
    view,
    hx0,
    hy0,
    spec,
    eyes,
    P.mouth ?? spec.mouth,
    inp.mouth,
    m.facialHair === "beard" || m.facialHair === "mustache",
  );
  if (m.accessory === "glasses")
    head.stamp(GLASSES_ART[side ? "side" : "front"], fx0, fy0, { Z: cid("#2A2232"), Q: cid("#DFF6FF") });
  if (wear) {
    const wc =
      m.headwear === "hood" || m.headwear === "headscarf"
        ? L.cloth
        : m.headwear === "turban"
          ? m.outfitColor === "white"
            ? L.accent
            : ids3("#EEE6D2", "#C8BC9E", "#FFFFFF")
          : L.cloth;
    const hat = m.headwear === "hat" ? ids3("#6A4A30", "#4A3220", "#8A6444") : wc;
    head.stamp(wear[side ? "side" : "front"], fx0, fy0, {
      G: L.gold.b,
      g: L.gold.d,
      Y: L.gold.l,
      R: cid("#E0405A"),
      U: cid("#4A8AF0"),
      M: m.headwear === "space-helmet" ? cid("#E8ECF2") : L.steel.b,
      m: m.headwear === "space-helmet" ? cid("#A8B0BE") : L.steel.d,
      W: L.steel.l,
      C: hat.b,
      c: hat.d,
      D: hat.l,
      K: cid("#C8303A"),
      k: cid("#8E2232"),
      F: cid("#4E9A44"),
      f: cid("#2E6E36"),
      Q: cid("#FFFFFF"),
      A: cid("#F2C230"),
      a: cid("#C08A18"),
      Z: m.headwear === "cap" ? hat.d : cid("#2A2232"),
    });
  }
  /* --- arms in front (an arm, with its held prop, that would hide the eyes or mouth goes behind the head) --- */
  type Group = { prop: Grid | null; arm: Grid; line: boolean; hand: [number, number] | null };
  const groupOf = (which: "near" | "far"): Group => ({
    prop: holdArm === which ? drawProp() : null,
    arm: outlined(drawArm(which)),
    line: !(which === "near" ? P.near : P.far).behind,
    hand: holdArm === which ? handOf(which) : null,
  });
  const groups = side ? [groupOf("near")] : [groupOf("far"), groupOf("near")];
  const feats = faceFeatures(view, hx0, hy0);
  const hides = (gr: Group) =>
    feats.some(([x, y]) => gr.arm.get(x, y) !== 0 || (gr.prop?.get(x, y) ?? 0) !== 0);
  const put = (gr: Group) => {
    if (gr.prop) comp(out, gr.prop, true);
    comp(out, gr.arm, gr.line);
    if (gr.hand) redrawHand(out, gr.hand, L);
  };
  const behind = groups.map(hides);
  groups.forEach((gr, i) => behind[i] && put(gr));
  comp(out, outlined(head), true);
  groups.forEach((gr, i) => !behind[i] && put(gr));

  /* --- effects --- */
  if (P.fx?.length) {
    const fx = newLayer();
    for (const f of P.fx) drawFx(fx, f, hx0, hy0, side, inp.t);
    comp(out, outlined(fx), false);
  }

  out.outline(ink);
  return out;
}

function redrawHand(g: Grid, [hx, hy]: [number, number], L: Look): void {
  g.rect(hx, hy, 2, 2, L.hand.b);
  g.set(hx + 1, hy + 1, L.hand.d);
}

const cidR = (b: string, d: string) => ({ b: cid(b), d: cid(d) });
const ids3 = (b: string, d: string, l: string): IdRamp => ({ b: cid(b), d: cid(d), l: cid(l) });

/** Far limbs: one step darker so they read as behind. */
function darkenLayer(g: Grid): Grid {
  g.map((c) => cid(mix(hexOf(c), "#2A2040", 0.28)));
  return g;
}

/* ---------------------------------------------------------------- face */

function drawFace(
  g: Grid,
  L: Look,
  view: View,
  hx: number,
  hy: number,
  spec: FaceSpec,
  eyes: EyeKind,
  mouth: MouthKind,
  open: 0 | 1 | 2,
  hasMustache: boolean,
): void {
  const F = view === "side" ? FACE.side : FACE.front;
  const [eL, eR] = F.eyes;
  const ink = cid("#1A1424");
  const by = hy + F.browRow;
  const ey = hy + F.eyeRow;
  // brows
  const [o0, i0, i1, o1] = spec.brow;
  const brow = L.brow;
  g.set(hx + eL - 1, by + o0, brow);
  g.set(hx + eL, by + i0, brow);
  g.set(hx + eR, by + i1, brow);
  g.set(hx + eR + 1, by + o1, brow);
  // eyes
  for (const [k, ex] of [eL, eR].entries()) {
    const x = hx + ex;
    const out = k === 0 ? -1 : 1;
    switch (eyes) {
      case "open":
        g.set(x, ey, ink);
        g.set(x, ey + 1, ink);
        break;
      case "wide":
        g.set(x, ey - 1, ink);
        g.set(x, ey, ink);
        g.set(x, ey + 1, ink);
        g.set(x + (view === "front" ? out : -1), ey - 1, cid(WHITE));
        break;
      case "happy":
        g.set(x - 1, ey + 1, ink);
        g.set(x, ey, ink);
        g.set(x + 1, ey + 1, ink);
        break;
      case "closed":
        g.set(x, ey + 1, ink);
        g.set(x + out, ey + 1, ink);
        break;
      case "squint":
        g.set(x, ey + 1, ink);
        g.set(x, ey, L.skin.d);
        g.set(x + out, ey, L.skin.d);
        break;
      case "up":
        g.set(x, ey - 1, ink);
        g.set(x, ey, ink);
        break;
      case "down":
        g.set(x, ey + 1, ink);
        g.set(x, ey + 2, ink);
        g.set(x, ey, L.skin.d);
        break;
    }
  }
  if (spec.blush && eyes !== "closed") {
    g.set(hx + eL - (view === "front" ? 1 : 0), ey + 2, cid(BLUSH));
    if (view === "front") g.set(hx + eR + 1, ey + 2, cid(BLUSH));
  }
  // mouth
  const mx = hx + F.mouthX;
  const my = hy + F.mouthRow;
  const M = cid(MOUTH);
  const T = cid(TONGUE);
  const W = cid(WHITE);
  if (open > 0) {
    if (mouth === "smile" || open === 2) {
      g.hline(mx - 1, mx + 2, my, M);
      g.set(mx, my + 1, T);
      g.set(mx + 1, my + 1, T);
      if (mouth === "smile") {
        g.set(mx, my, W);
        g.set(mx + 1, my, W);
      }
    } else {
      g.set(mx, my, M);
      g.set(mx + 1, my, M);
      g.set(mx, my + 1, M);
      g.set(mx + 1, my + 1, T);
    }
    return;
  }
  const px = (pts: readonly (readonly [number, number, number?])[]) => {
    for (const [x, y, c] of pts) g.set(mx + x, my + y, c ?? M);
  };
  switch (mouth) {
    case "flat":
      px([
        [0, 0],
        [1, 0],
      ]);
      break;
    case "smile":
      px([
        [-1, 0],
        [0, 1],
        [1, 1],
        [2, 0],
      ]);
      break;
    case "frown":
      px([
        [-1, 1],
        [0, 0],
        [1, 0],
        [2, 1],
      ]);
      break;
    case "grit":
      px([
        [-1, 0],
        [0, 0, W],
        [1, 0, W],
        [2, 0],
        [0, 1],
        [1, 1],
      ]);
      break;
    case "o":
      px([
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]);
      break;
    case "wavy":
      px([
        [-1, 1],
        [0, 0],
        [1, 1],
        [2, 0],
      ]);
      break;
    case "smirk":
      px([
        [-1, 0],
        [0, 0],
        [1, 0],
        [2, -1],
      ]);
      break;
  }
  void hasMustache;
}

/* ---------------------------------------------------------------- effects */

function drawFx(g: Grid, f: Fx, hx: number, hy: number, side: boolean, t: number): void {
  const tear = cid(TEAR);
  switch (f) {
    case "tear": {
      const ex = hx + (side ? 5 : 2);
      const k = t % 8;
      if (k < 6) g.rect(ex, hy + 7 + Math.floor(k / 2), 1, 2, tear);
      break;
    }
    case "sweat": {
      const x = hx + 11;
      const y = hy + 1 + (t % 6 < 3 ? 0 : 1);
      g.set(x, y, tear);
      g.rect(x - 1, y + 1, 2, 2, tear);
      g.set(x - 1, y + 1, cid("#FFFFFF"));
      break;
    }
    case "anger": {
      if (t % 6 >= 4) break;
      const x = hx + 9;
      const y = hy - 2;
      const r = cid("#E8303A");
      g.set(x, y, r);
      g.set(x + 2, y, r);
      g.set(x, y + 2, r);
      g.set(x + 2, y + 2, r);
      g.set(x + 1, y + 1, cid("#FF8A8A"));
      break;
    }
    case "shock": {
      const w = cid("#FFFFFF");
      if (t % 4 < 2) {
        g.vline(hx - 3, hy - 1, hy + 1, w);
        g.vline(hx + 12, hy - 1, hy + 1, w);
        g.set(hx + 1, hy - 3, w);
        g.set(hx + 8, hy - 3, w);
      }
      break;
    }
    case "sparkle": {
      const y = cid(MAT.gold.l);
      const k = t % 6;
      const x = hx + 12 - k;
      const yy = hy + 12 - (k % 3);
      if (k < 4) {
        g.set(x, yy, y);
        g.set(x - 1, yy, y);
        g.set(x + 1, yy, y);
        g.set(x, yy - 1, y);
        g.set(x, yy + 1, y);
      }
      break;
    }
    case "steam": {
      const s = cid("#F2F2F6");
      const k = t % 6;
      g.rect(hx - 1 - Math.floor(k / 2), hy - 1 - k, 2, 2, s);
      g.rect(hx + 10 + Math.floor(k / 2), hy - 1 - k, 2, 2, s);
      break;
    }
  }
}

/** Figure height in art pixels for a build (top outline to feet). */
export const personRows = (build: CastMember["build"]): number => {
  const p = PLANS[build];
  return 1 + p.legH + p.torsoH + HEAD_H + 1;
};
