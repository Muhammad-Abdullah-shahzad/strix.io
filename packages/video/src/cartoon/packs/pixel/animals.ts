/**
 * Pixel animals: dog, cat, bird and the owl narrator. Side view facing right (the owl faces front and turns
 * its eyes). Fur uses the member's hair colour, collars/plumage its outfit colour. Actions map onto a few
 * animal behaviours: stand, walk/run, hop, sit, crouch, wings/paw up.
 */
import type { CartoonAction, CastMember, Expression } from "@strix/shared";
import { CLOTH, HAIR, INK, INK_ID, MAT, TONGUE, WHITE, darken, lighten, mix } from "./palette";
import type { View } from "./person";
import { Grid, cid } from "./raster";

export type AnimalInput = {
  member: CastMember;
  view: View;
  action: CartoonAction;
  t: number;
  gait: "walk" | "run" | null;
  gaitTick: number;
  expression: Expression;
  mouth: 0 | 1 | 2;
  blink: boolean;
};

const G = { w: 48, h: 48, ox: 24, oy: 40 };
const layer = () => new Grid(G.w, G.h, G.ox, G.oy);

type Beh = {
  dy: number;
  crouch: number;
  headDy: number;
  tail: number;
  legs: number;
  sit: boolean;
  limb: "none" | "up" | "out" | "both";
  eyes: "open" | "wide" | "closed" | "happy" | "half";
  mouth: boolean;
};

function behaviour(a: AnimalInput): Beh {
  const { action, t, gait, gaitTick } = a;
  const b: Beh = {
    dy: 0,
    crouch: 0,
    headDy: 0,
    tail: Math.floor(t / 3) % 2,
    legs: 0,
    sit: false,
    limb: "none",
    eyes: "open",
    mouth: a.mouth > 0,
  };
  if (gait) {
    b.legs = 1 + (Math.floor(gaitTick) % 4);
    b.dy = gait === "run" && gaitTick % 2 === 1 ? -1 : 0;
    b.tail = Math.floor(gaitTick / 2) % 2;
    return expr(a, b);
  }
  switch (action) {
    case "cheer": {
      const k = t % 8;
      b.dy = [0, -2, -4, -4, -2, 0, 0, 0][k] ?? 0;
      b.crouch = k === 0 || k === 5 ? 1 : 0;
      b.limb = "both";
      b.eyes = "happy";
      b.tail = t % 2;
      break;
    }
    case "shocked":
      b.dy = t < 2 ? -3 : 0;
      b.eyes = "wide";
      b.limb = "out";
      break;
    case "sad":
      b.headDy = 1;
      b.tail = 2;
      b.eyes = "half";
      break;
    case "angry":
      b.crouch = 1;
      b.mouth = true;
      b.tail = 3;
      break;
    case "wave":
      b.limb = Math.floor(t / 2) % 2 ? "up" : "out";
      break;
    case "point":
    case "explain":
    case "give":
      b.limb = "out";
      break;
    case "shrug":
      b.limb = t % 16 > 3 && t % 16 < 13 ? "both" : "none";
      break;
    case "nod":
    case "bow":
      b.headDy =
        action === "bow"
          ? t % 24 > 4 && t % 24 < 16
            ? 2
            : 0
          : t % 14 === 1 || t % 14 === 2 || t % 14 === 5
            ? 1
            : 0;
      break;
    case "sit":
    case "think":
    case "count-money":
      b.sit = true;
      if (action === "think") b.eyes = "half";
      break;
    case "fight":
      b.crouch = 1;
      b.mouth = t % 4 < 2;
      b.dy = 0;
      b.legs = t % 4 < 2 ? 1 : 0;
      break;
    default:
      b.dy = 0;
  }
  return expr(a, b);
}

function expr(a: AnimalInput, b: Beh): Beh {
  if (a.expression === "surprised") b.eyes = "wide";
  if (a.expression === "happy" && b.eyes === "open") b.eyes = "happy";
  if (a.expression === "sad" && b.eyes === "open") b.eyes = "half";
  if (a.blink && b.eyes !== "happy") b.eyes = "closed";
  return b;
}

const ramp = (r: { d: string; b: string; l: string }) => ({ d: cid(r.d), b: cid(r.b), l: cid(r.l) });

export function drawAnimal(a: AnimalInput): Grid {
  switch (a.member.kind) {
    case "dog":
      return quadruped(a, "dog");
    case "cat":
      return quadruped(a, "cat");
    case "bird":
      return bird(a);
    default:
      return owl(a);
  }
}

/* ---------------------------------------------------------------- dog & cat */

const DOG_HEAD = [
  "..FFFF.....",
  ".FFFFFF....",
  "eFFFFFFF...",
  "eeFFOFFFMMN",
  "eeFFFFFMMMM",
  ".eFFFFFMMm.",
  "..FFFFFF...",
];
const DOG_HEAD_OPEN = [
  "..FFFF.....",
  ".FFFFFF....",
  "eFFFFFFF...",
  "eeFFOFFFMMN",
  "eeFFFFFMMMM",
  ".eFFFFFFkkk",
  "..FFFFFFTT.",
];
const CAT_HEAD = [
  ".F....F..",
  ".FF..FFi.",
  ".FFFFFFF.",
  "FFFFFFFFF",
  "FFFOFFOFF",
  "FFFFMNMFF",
  ".FFMMmMM.",
  "..FFFFF..",
];
const CAT_HEAD_OPEN = [
  ".F....F..",
  ".FF..FFi.",
  ".FFFFFFF.",
  "FFFFFFFFF",
  "FFFOFFOFF",
  "FFFFMNMFF",
  ".FFMkkMM.",
  "..FFTTF..",
];

function quadruped(a: AnimalInput, kind: "dog" | "cat"): Grid {
  const g = layer();
  const b = behaviour(a);
  const fur = ramp(HAIR[a.member.hairColor]);
  const furFar = cid(mix(HAIR[a.member.hairColor].d, INK, 0.25));
  const muzzle = cid(
    a.member.hairColor === "white" || a.member.hairColor === "blonde"
      ? lighten(HAIR[a.member.hairColor].l, 0.4)
      : mix(HAIR[a.member.hairColor].l, "#F4E6D0", 0.55),
  );
  const collar = ramp(CLOTH[a.member.outfitColor]);
  const dog = kind === "dog";
  const legH = dog ? 4 : 3;
  const bodyH = dog ? 5 : 4;
  const x0 = dog ? -8 : -6;
  const x1 = dog ? 5 : 3;
  const dy = b.dy;
  const foot = -2 + dy;
  const legTop = foot - legH + 1 + b.crouch;
  const bodyBot = legTop - 1 + (b.sit ? 0 : 0);
  const bodyTop = bodyBot - bodyH + 1;

  // far legs, then near legs (walk cycle shifts feet)
  const legX = dog ? { rn: -7, rf: -5, fn: 2, ff: 4 } : { rn: -5, rf: -3, fn: 1, ff: 3 };
  const phase = b.legs;
  const off = (front: boolean, near: boolean): [number, number] => {
    if (!phase) return [0, 0];
    const k = (phase - 1 + (front ? 0 : 2) + (near ? 0 : 1)) % 4;
    return [[1, 0, -1, 0][k] ?? 0, k === 1 ? 1 : 0];
  };
  const drawLeg = (x: number, front: boolean, near: boolean) => {
    const [ox, lift] = off(front, near);
    const c = near ? fur.b : furFar;
    const top = legTop;
    const bot = foot - lift;
    if (b.sit && !front) return;
    for (let y = top; y <= bot; y++) g.rect(x + (y >= bot - 1 ? ox : 0), y, 2, 1, c);
    g.rect(x + ox, bot, 2, 1, near ? fur.d : furFar);
  };
  drawLeg(legX.rf, false, false);
  drawLeg(legX.ff, true, false);
  // tail
  const tailC = fur.b;
  const tb = bodyTop + 1;
  const tails: [number, number][][] = dog
    ? [
        [
          [x0 - 1, tb],
          [x0 - 2, tb - 1],
          [x0 - 2, tb - 2],
          [x0 - 3, tb - 3],
        ],
        [
          [x0 - 1, tb],
          [x0 - 2, tb],
          [x0 - 3, tb - 1],
          [x0 - 4, tb - 2],
        ],
        [
          [x0 - 1, tb + 1],
          [x0 - 2, tb + 2],
          [x0 - 2, tb + 3],
        ],
        [
          [x0 - 1, tb],
          [x0 - 2, tb - 1],
          [x0 - 3, tb - 1],
        ],
      ]
    : [
        [
          [x0 - 1, tb + 1],
          [x0 - 2, tb],
          [x0 - 3, tb - 1],
          [x0 - 3, tb - 2],
          [x0 - 3, tb - 3],
          [x0 - 2, tb - 4],
        ],
        [
          [x0 - 1, tb + 1],
          [x0 - 2, tb],
          [x0 - 3, tb - 1],
          [x0 - 4, tb - 2],
          [x0 - 4, tb - 3],
          [x0 - 4, tb - 4],
        ],
        [
          [x0 - 1, tb + 1],
          [x0 - 2, tb + 2],
          [x0 - 3, tb + 3],
          [x0 - 4, tb + 3],
        ],
        [
          [x0 - 1, tb],
          [x0 - 2, tb - 1],
          [x0 - 3, tb - 2],
          [x0 - 3, tb - 3],
          [x0 - 3, tb - 4],
          [x0 - 3, tb - 5],
        ],
      ];
  for (const [x, y] of tails[b.tail] ?? tails[0]!) g.rect(x, y, dog ? 1 : 1, 2, tailC);
  // body
  for (let y = bodyTop; y <= bodyBot; y++) {
    const r = y - bodyTop;
    let a0 = x0;
    let a1 = x1;
    if (b.sit) {
      // sitting: hindquarters drop to the ground, chest up
      a0 = x0 + 2;
    }
    if (r === 0) {
      a0++;
      a1--;
    }
    for (let x = a0; x <= a1; x++)
      g.set(x, y, r === bodyH - 1 ? fur.d : r === 1 && x < x0 + 5 ? fur.l : fur.b);
  }
  if (b.sit) {
    // haunch on the ground
    g.ellipse(x0, bodyBot - 2, 7, 5 + (foot - bodyBot), fur.b);
    g.rect(x0 + 1, foot, 4, 1, fur.d);
  }
  // near legs
  drawLeg(legX.rn, false, true);
  drawLeg(legX.fn, true, true);
  // head
  const open = b.mouth;
  const art = dog ? (open ? DOG_HEAD_OPEN : DOG_HEAD) : open ? CAT_HEAD_OPEN : CAT_HEAD;
  const hx = dog ? x1 - 3 : x1 - 3;
  const hy = bodyTop - (dog ? 4 : 5) + b.headDy + (b.sit ? -1 : 0);
  g.stamp(art, hx, hy, {
    F: fur.b,
    e: fur.d,
    i: cid(mix(HAIR[a.member.hairColor].b, "#F0A0A8", 0.6)),
    M: muzzle,
    m: fur.d,
    N: cid("#2A1E24"),
    O: INK_ID,
    k: cid("#4A1A24"),
    T: cid(TONGUE),
  });
  // eyes by state
  const ex = dog ? hx + 4 : hx + 3;
  const ey = dog ? hy + 3 : hy + 4;
  const eyePix = (x: number) => {
    if (b.eyes === "closed" || b.eyes === "happy") {
      g.set(x, ey, fur.b);
      g.set(x, ey + (b.eyes === "happy" ? -1 : 0), INK_ID);
      g.set(x + 1, ey, b.eyes === "happy" ? INK_ID : g.get(x + 1, ey));
      if (b.eyes === "closed") g.set(x, ey, INK_ID);
    } else if (b.eyes === "wide") {
      g.set(x, ey - 1, INK_ID);
      g.set(x, ey, INK_ID);
      g.set(x + 1, ey - 1, cid(WHITE));
    } else if (b.eyes === "half") {
      g.set(x, ey, INK_ID);
      g.set(x, ey - 1, fur.d);
    }
  };
  eyePix(ex);
  if (!dog) eyePix(hx + 6);
  if (a.expression === "angry" || a.action === "angry") {
    g.set(ex - 1, ey - 1, fur.d);
    g.set(ex, ey - 1, INK_ID);
  }
  // collar
  const cx = dog ? x1 - 2 : x1 - 2;
  for (let y = bodyTop; y <= bodyTop + 1; y++) g.rect(cx, y, 2, 1, collar.b);
  g.set(cx + 1, bodyTop + 2, cid(MAT.gold.l));
  // paw raised (wave/point)
  if (b.limb !== "none" && !b.sit) {
    const px = legX.fn + 1;
    g.rect(px, legTop - 1, 2, 1, cid(WHITE) === 0 ? fur.b : 0);
    const lift = b.limb === "up" ? 3 : 2;
    for (let i = 0; i < 3; i++) g.rect(px + i, legTop - lift + (b.limb === "up" ? -i : 0) + 1, 2, 1, fur.b);
  }
  g.outline(INK_ID);
  return g;
}

/* ---------------------------------------------------------------- bird */

function bird(a: AnimalInput): Grid {
  const g = layer();
  const b = behaviour(a);
  const p = ramp(CLOTH[a.member.outfitColor === "white" ? "blue" : a.member.outfitColor]);
  const belly = cid(lighten(CLOTH[a.member.outfitColor === "white" ? "blue" : a.member.outfitColor].l, 0.55));
  const beak = cid("#F2A12E");
  const beakD = cid("#B86A14");
  const hop = b.legs ? (b.legs % 2 === 0 ? -1 : 0) : 0;
  const dy = b.dy + hop - (b.legs && a.gait === "run" ? 1 : 0);
  const foot = -2 + dy;
  // legs
  if (!b.sit) {
    g.vline(-1, foot - 1, foot, beakD);
    g.vline(1, foot - 1, foot, beakD);
    g.set(0, foot, beakD);
    g.set(2, foot, beakD);
  }
  const by = foot - (b.sit ? 1 : 2);
  // body (round) + tail
  g.ellipse(-4, by - 5, 8, 6, p.b);
  g.rect(-6, by - 4, 2, 2, p.d);
  g.set(-7, by - 5, p.d);
  g.ellipse(-2, by - 3, 5, 3, belly);
  // head
  const hy = by - 9 + b.headDy;
  g.ellipse(-1, hy, 6, 5, p.b);
  g.set(0, hy + 1, p.l);
  // beak
  if (b.mouth) {
    g.rect(5, hy + 1, 2, 1, beak);
    g.rect(5, hy + 3, 2, 1, beakD);
  } else {
    g.rect(5, hy + 2, 2, 1, beak);
    g.set(7, hy + 2, beakD);
  }
  // eye
  const ex = 3;
  const ey = hy + 1;
  if (b.eyes === "closed" || b.eyes === "happy") g.set(ex, ey + 1, INK_ID);
  else {
    g.set(ex, ey, INK_ID);
    g.set(ex, ey + 1, INK_ID);
    if (b.eyes === "wide") g.set(ex + 1, ey, cid(WHITE));
  }
  // wing
  const flap = b.limb !== "none" || (b.legs > 0 && a.gait === "run") ? Math.floor(a.t / 2) % 2 : -1;
  if (flap === -1) {
    g.ellipse(-3, by - 5, 5, 3, p.d);
  } else if (flap === 0) {
    g.rect(-3, by - 9, 2, 4, p.d);
    g.rect(-4, by - 10, 2, 2, p.d);
  } else {
    g.rect(-4, by - 5, 6, 2, p.d);
    g.rect(-6, by - 4, 2, 1, p.d);
  }
  g.outline(INK_ID);
  return g;
}

/* ---------------------------------------------------------------- owl */

const OWL_BODY = [
  ".T........T.",
  ".TT......TT.",
  ".FFFFFFFFFF.",
  "FFFFFFFFFFFF",
  "FDDDDFFDDDDF",
  "FDDDDDDDDDDF",
  "FDDDDDDDDDDF",
  "FFDDDDDDDDFF",
  "FFFDDDDDDFFF",
  "FFFBBBBBBFFF",
  "FFBBVBBVBBFF",
  "FFBBBBBBBBFF",
  "FFBVBBBBVBFF",
  "FFBBBBBBBBFF",
  ".FFBBBBBBFF.",
  "..FFFFFFFF..",
];

function owl(a: AnimalInput): Grid {
  const g = layer();
  const b = behaviour(a);
  const fur = HAIR[a.member.hairColor === "black" ? "brown" : a.member.hairColor];
  const F = cid(fur.b);
  const Fd = cid(fur.d);
  const D = cid(mix("#F2E2C4", fur.l, 0.25));
  const Bc = cid(mix(fur.l, "#F2E2C4", 0.5));
  const V = cid(fur.d);
  const T = cid(darken(fur.b, 0.2));
  const feet = cid("#F2A12E");
  const waddle = b.legs ? (b.legs % 2 === 0 ? 1 : -1) : 0;
  const dy = b.dy + (b.sit ? 1 : 0);
  const foot = -2 + dy;
  const top = foot - 17 + b.crouch;
  const x0 = -6 + (b.legs ? (b.legs === 2 ? 1 : b.legs === 4 ? -1 : 0) : 0);
  // feet
  g.rect(-4 + (waddle > 0 ? 0 : 0), foot - (waddle < 0 ? 1 : 0), 3, 1, feet);
  g.rect(1, foot - (waddle > 0 ? 1 : 0), 3, 1, feet);
  // wings behind/at sides
  const wing = (side: -1 | 1, mode: "rest" | "out" | "up") => {
    const wx = side < 0 ? x0 - 1 : x0 + 12;
    if (mode === "rest") {
      for (let y = top + 6; y <= top + 14; y++) g.set(wx, y, Fd);
      g.set(wx + (side < 0 ? -1 : 1), top + 12, Fd);
    } else if (mode === "out") {
      for (let i = 0; i < 5; i++)
        g.rect(wx + side * i, top + 7 + Math.floor(i / 2), 1, 4 - Math.floor(i / 2), i % 2 ? Fd : F);
    } else {
      for (let i = 0; i < 6; i++) g.rect(wx + side * Math.floor(i / 2), top + 6 - i, 2, 2, i % 2 ? Fd : F);
    }
  };
  const faceSide = a.view === "side" ? 1 : 0;
  const lim = b.limb;
  wing(-1, lim === "both" ? "up" : "rest");
  wing(1, lim === "both" || lim === "up" ? "up" : lim === "out" ? "out" : "rest");
  // body
  g.stamp(OWL_BODY, x0, top, { T, F, D, B: Bc, V });
  // eyes: 3×3 discs with pupils; turned toward facing in side view
  const eyeY = top + 4 + Math.min(1, b.headDy);
  const eye = (cx: number) => {
    const ring = cid("#F6C23A");
    if (b.eyes === "closed" || b.eyes === "happy") {
      g.hline(cx - 1, cx + 1, eyeY + 1, b.eyes === "happy" ? D : INK_ID);
      if (b.eyes === "happy") {
        g.set(cx - 1, eyeY + 1, INK_ID);
        g.set(cx, eyeY, INK_ID);
        g.set(cx + 1, eyeY + 1, INK_ID);
      }
      return;
    }
    g.rect(cx - 1, eyeY, 3, 3, ring);
    if (b.eyes === "wide") g.rect(cx - 1, eyeY - 1, 3, 1, ring);
    const px = cx + faceSide;
    g.set(Math.min(cx + 1, px), eyeY + 1, INK_ID);
    g.set(Math.min(cx + 1, px), eyeY + (b.eyes === "wide" ? 0 : 1), INK_ID);
    g.set(cx - 1, eyeY, cid(WHITE));
    if (b.eyes === "half") g.hline(cx - 1, cx + 1, eyeY, Fd);
  };
  eye(x0 + 3);
  eye(x0 + 8);
  // brows by expression
  if (a.expression === "angry") {
    g.set(x0 + 2, eyeY - 1, INK_ID);
    g.set(x0 + 3, eyeY, INK_ID);
    g.set(x0 + 9, eyeY - 1, INK_ID);
    g.set(x0 + 8, eyeY, INK_ID);
  } else if (a.expression === "sad" || a.expression === "worried") {
    g.set(x0 + 4, eyeY - 1, Fd);
    g.set(x0 + 7, eyeY - 1, Fd);
  }
  // beak
  const bx = x0 + 5 + faceSide;
  const beak = cid("#F2A12E");
  const beakD = cid("#B86A14");
  if (b.mouth) {
    g.rect(bx, top + 7, 2, 1, beak);
    g.rect(bx, top + 8, 2, 1, cid("#4A1A24"));
    g.rect(bx, top + 9, 2, 1, beakD);
  } else {
    g.rect(bx, top + 7, 2, 2, beak);
    g.set(bx + 1, top + 8, beakD);
  }
  // accessories the owl can wear
  if (a.member.accessory === "glasses") {
    const fr = cid("#2A2232");
    g.hline(x0 + 1, x0 + 10, eyeY - 1, fr);
    g.set(x0 + 5, eyeY, fr);
    g.set(x0 + 6, eyeY, fr);
  }
  if (a.member.accessory === "scarf") {
    const s = ramp(CLOTH[a.member.outfitColor]);
    g.hline(x0 + 1, x0 + 10, top + 9, s.b);
    g.rect(x0 + 8, top + 10, 2, 3, s.d);
  }
  if (a.member.headwear !== "none") {
    const gold = ramp(MAT.gold);
    if (a.member.headwear === "crown")
      g.stamp(["Y.Y.Y", "GGGGG", "ggggg"], x0 + 4, top - 1, { Y: gold.l, G: gold.b, g: gold.d });
    else {
      const c = ramp(CLOTH[a.member.outfitColor]);
      g.stamp([".CCCC.", "CCCCCC", "cccccccc".slice(0, 6)], x0 + 3, top - 1, { C: c.b, c: c.d });
    }
  }
  g.outline(INK_ID);
  void INK;
  return g;
}

/* ---------------------------------------------------------------- landmarks */

/**
 * Head and "hand" landmarks of an animal at rest, in art pixels (side view facing right, feet on the ground
 * line at 0, y negative = up): the top is measured from the drawn sprite, so ears, tufts and headwear count.
 * Head boxes follow the drawing code above (dog head 11×7 at body top − 4, cat 9×8 at body top − 5, bird
 * head disc 6×5, owl head = the top 10 rows of its body).
 */
export type AnimalMarks = {
  top: number;
  cy: number;
  x: number;
  r: number;
  mouth: number;
  hand: number;
  half: number;
};
const MARKS = new Map<string, AnimalMarks>();

export function animalMarks(member: CastMember): AnimalMarks {
  const key = [member.kind, member.headwear, member.accessory].join("|");
  const hit = MARKS.get(key);
  if (hit) return hit;
  const g = drawAnimal({
    member,
    view: "side",
    action: "idle",
    t: 0,
    gait: null,
    gaitTick: 0,
    expression: "neutral",
    mouth: 0,
    blink: false,
  });
  let top = 0;
  let minX = 0;
  let maxX = 0;
  for (let j = 0; j < g.h; j++)
    for (let i = 0; i < g.w; i++) {
      if (!g.d[j * g.w + i]) continue;
      const x = i - g.ox;
      const y = j - g.oy;
      top = Math.min(top, y);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x + 1);
    }
  const half = (maxX - minX) / 2;
  let m: AnimalMarks;
  switch (member.kind) {
    case "dog": // head rows -14..-8, skull cols 2..9, muzzle to col 12
      m = { top, cy: -10.5, x: 6.5, r: 4, mouth: -8.5, hand: -9, half };
      break;
    case "cat": // head rows -13..-6, cols 0..8
      m = { top, cy: -9.5, x: 4.5, r: 4.5, mouth: -6.5, hand: -6, half };
      break;
    case "bird": // head disc rows -13..-9, cols -1..4; beak row -11
      m = { top, cy: -11, x: 1.5, r: 3, mouth: -10.5, hand: -6, half };
      break;
    default: // owl: body rows -19..-4, eyes -15..-13, beak -12..-11, wings mid-body
      m = { top, cy: -13.5, x: 0, r: 6, mouth: -11.5, hand: -9, half };
  }
  MARKS.set(key, m);
  return m;
}
