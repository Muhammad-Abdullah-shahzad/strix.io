/**
 * 3D camera for each shot framing (../../cartoon/shots.ts): wide follows the stage's establishing camera;
 * medium, close, low and insert aim a real camera at one actor (or prop) from a 3/4 angle, placed so the
 * subject sits inside the shot's view rect (above the captions, beside/below the overlay card). Each
 * candidate camera is checked against the set's colliders and the other actors/props, so nothing stands
 * between the lens and a face and the camera never ends up inside a wall. Pure.
 */
import { Easing, random } from "remotion";
import type { CartoonAction, Stage } from "@strix/shared";
import type { Shot } from "../../cartoon/shots";
import type { Collider } from "../world/builder";
import { project, rigAt, type Rig, type StageCamera } from "./camera";
import type { Facing } from "./plan";

/** Screen rect (px) the subject is framed in. */
export type ShotView = { x0: number; x1: number; y0: number; y1: number };

/** An actor at the shot's reference frame. */
export type Subject = {
  index: number;
  x: number;
  z: number;
  headTop: number;
  /** Highest point with hair / headwear over the shot: framing keeps it inside with headroom. */
  top: number;
  /** Head centre (world) at the reference frame. */
  face: [number, number, number];
  /** Head centres (world) sampled over the shot (bows, leans): all stay in frame, above the captions. */
  heads: [number, number, number][];
  headR: number;
  facing: Facing;
  action: CartoonAction;
  talks: boolean;
  /** Height (px) of the speaker's bubble plus tail: close/medium shots leave room for it above the head. */
  bubblePx: number;
  holding: boolean;
  bow: { drop: number; fwd: number } | null;
};

/** Something a camera must not look through (actors, scene props): an axis-aligned box. */
export type Blocker = Collider & { actor?: number; prop?: number };

/** A solved shot camera: either the establishing camera, or an aimed one (with its move applied per frame). */
export type ShotRig =
  | { kind: "wide" }
  | {
      kind: "aim";
      pos: [number, number, number];
      look: [number, number, number];
      fov: number;
      offX: number;
      offY: number;
      /** Subject being tracked (walkers), or null. */
      track: number | null;
      /** The framing actually used (a blocked prop insert falls back to a medium on the nearest actor). */
      framing: Shot["framing"];
      trackX: number;
    };

export type ShotInput = {
  cam: StageCamera;
  stage: Stage;
  durationInFrames: number;
  view: ShotView;
  colliders: readonly Collider[];
  blockers: readonly Blocker[];
  subjects: readonly Subject[];
  /** Scene prop instances (by stage.props index) for prop inserts. */
  props: readonly { index: number; x: number; z: number; w: number; d: number; h: number }[];
  centreX: number;
  focusX: number | null;
  seed: number;
};

const ease = Easing.bezier(0.42, 0, 0.4, 1);
const DEG = Math.PI / 180;
const HANDS_UP: ReadonlySet<CartoonAction> = new Set(["cheer", "wave"]);

/** Segment p→q against a box (slab test), for t in [0, tMax]. */
function hitsBox(
  p: readonly number[],
  q: readonly number[],
  b: Collider,
  pad: number,
  tMax: number,
): boolean {
  let t0 = 0;
  let t1 = tMax;
  const lo = [b.x0 - pad, b.y0 - pad, b.z0 - pad];
  const hi = [b.x1 + pad, b.y1 + pad, b.z1 + pad];
  for (let i = 0; i < 3; i++) {
    const o = p[i] as number;
    const d = (q[i] as number) - o;
    if (Math.abs(d) < 1e-9) {
      if (o < (lo[i] as number) || o > (hi[i] as number)) return false;
      continue;
    }
    let a = ((lo[i] as number) - o) / d;
    let c = ((hi[i] as number) - o) / d;
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, c);
    if (t0 > t1) return false;
  }
  return true;
}

function aimRig(
  base: Rig,
  pos: readonly number[],
  look: readonly number[],
  fov: number,
  sx: number,
  sy: number,
): Rig {
  return {
    ...base,
    fov,
    x: pos[0] as number,
    y: pos[1] as number,
    z: pos[2] as number,
    look: [look[0] as number, look[1] as number, look[2] as number],
    offX: base.width / 2 - sx,
    offY: base.height / 2 - sy,
    near: Math.max(
      0.05,
      Math.min(
        0.3,
        Math.hypot((pos[0] as number) - (look[0] as number), (pos[2] as number) - (look[2] as number)) * 0.06,
      ),
    ),
  };
}

type Aim = {
  /** Point placed at (sx, sy). */
  T: [number, number, number];
  /** Two points whose screen distance should be `span` px (vertical). */
  A: [number, number, number];
  B: [number, number, number];
  span: number;
  /** Optional horizontal span: these two points must fit `spanX` px (prop inserts). */
  AX?: [number, number, number];
  BX?: [number, number, number];
  spanX?: number;
  sx: number;
  sy: number;
  /** Preferred yaw of the camera around T (0 = straight from the front, +: from +x). */
  yaw: number;
  /** Camera height (absolute m) as a function of distance (looking up / down). */
  camY: (d: number) => number;
  fov: number;
  /** Points that must stay visible (faces): the segment from the camera to each must be clear. */
  keep: [number, number, number][];
  /** How far below the kept face point the chin is (m): stays above the caption band. */
  chin: number;
  /** Extra room (px) to keep above the top (a speech bubble). */
  room?: number;
  ignoreActor: number | null;
  ignoreProp: number | null;
};

function placeAt(base: Rig, a: Aim, yaw: number, d: number): Rig {
  const pos = [a.T[0] + Math.sin(yaw) * d, a.camY(d), a.T[2] + Math.cos(yaw) * d];
  return aimRig(base, pos, a.T, a.fov, a.sx, a.sy);
}

/** Horizontal distance at which A–B spans `span` px (and AX–BX at most spanX). */
function solveDistance(base: Rig, a: Aim, yaw: number): number {
  let lo = 0.35;
  let hi = 40;
  for (let i = 0; i < 26; i++) {
    const d = (lo + hi) / 2;
    const r = placeAt(base, a, yaw, d);
    const pa = project(r, ...a.A);
    const pb = project(r, ...a.B);
    let big = Math.abs(pa.y - pb.y) > a.span;
    if (!big && a.AX && a.BX && a.spanX) {
      const qa = project(r, ...a.AX);
      const qb = project(r, ...a.BX);
      big = Math.abs(qa.x - qb.x) > a.spanX;
    }
    if (big) lo = d;
    else hi = d;
  }
  return (lo + hi) / 2;
}

/** A face sliced by the frame edge reads as a mistake: reject cameras that cut one. */
function cutsAFace(r: Rig, inp: ShotInput): boolean {
  for (const s of inp.subjects) {
    const c = project(r, s.x, s.headTop - s.headR, s.z);
    if (c.depth <= 0) continue;
    const top = project(r, s.x, s.headTop, s.z);
    const rp = Math.abs(c.y - top.y);
    if (c.y < -rp || c.y > r.height + rp) continue;
    if ((c.x > -rp * 0.9 && c.x < rp * 1.1) || (c.x > r.width - rp * 1.1 && c.x < r.width + rp * 0.9))
      return true;
    // Sliced by the top edge (a neighbour's face half out of a close-up).
    if (c.x > -rp && c.x < r.width + rp && c.y > -rp * 0.9 && c.y < rp * 1.2) return true;
  }
  return false;
}

function clearView(r: Rig, a: Aim, inp: ShotInput): boolean {
  if (cutsAFace(r, inp)) return false;
  const cam = [r.x, r.y, r.z];
  // Not inside or right next to a wall / solid.
  for (const c of inp.colliders) if (hitsBox(cam, cam, c, 0.2, 1)) return false;
  for (const b of inp.blockers) if (hitsBox(cam, cam, b, 0.15, 1)) return false;
  for (const p of a.keep) {
    for (const c of inp.colliders) if (hitsBox(cam, p, c, 0.02, 0.96)) return false;
    for (const b of inp.blockers) {
      if (b.actor !== undefined && b.actor === a.ignoreActor) continue;
      if (b.prop !== undefined && b.prop === a.ignoreProp) continue;
      if (hitsBox(cam, p, b, 0.04, 0.96)) return false;
    }
  }
  return true;
}

/**
 * Lens-shift the frame vertically so the top point (A) sits below the view's top edge and the kept face
 * stays above the view's bottom edge (the caption band); a low camera makes heads loom larger than planned.
 */
/** The rig moved toward (k < 1) or away from its look point. */
function dollied(r: Rig, k: number): Rig {
  const l = r.look;
  if (!l) return r;
  return { ...r, x: l[0] + (r.x - l[0]) * k, y: l[1] + (r.y - l[1]) * k, z: l[2] + (r.z - l[2]) * k };
}

/** Headroom above the real head top, as a share of the frame height. */
const HEADROOM = 0.07;

/**
 * Lens-shift the frame vertically so the real top (A, hair and headwear included) keeps ~7% headroom
 * under the view's top edge, and the kept face stays above the view's bottom edge (the caption band) —
 * at the closest point of the shot's push/pull too. Null when both can't hold (the caller frames wider).
 */
function settle(r: Rig, a: Aim, view: ShotView, move: number): Rig | null {
  const vh = view.y1 - view.y0;
  const near = dollied(r, 1 / (1 + move));
  const minTop = Math.max(r.height * HEADROOM, view.y0 + r.height * 0.02 + Math.min(a.room ?? 0, vh * 0.4));
  const top = Math.min(project(r, ...a.A).y, project(near, ...a.A).y);
  let dy = top < minTop ? minTop - top : 0;
  if (a.keep.length) {
    const chin = (rr: Rig) => Math.max(...a.keep.map((p) => project(rr, p[0], p[1] - a.chin, p[2]).y));
    const lowest = Math.max(chin(r), chin(near)) + dy;
    if (lowest > view.y1) {
      const over = lowest - view.y1;
      if (top + dy - over < minTop - vh * 0.015) return null;
      dy -= over;
    }
  }
  return dy ? { ...r, offY: r.offY - dy } : r;
}

function solveAim(base: Rig, a: Aim, inp: ShotInput, key: string, move: number): Rig | null {
  const jitter = (random(`${key}:yaw`) - 0.5) * 8 * DEG;
  const offsets = [0, 12, -12, 24, -24, 38, -38, 55, -55].map((o) => o * DEG);
  for (const o of offsets) {
    const yaw = a.yaw + jitter + o;
    // Frame wider until the head (with headroom) and the face both fit.
    let r: Rig | null = null;
    for (let fit = 0, span = a.span; fit < 5 && !r; fit++, span *= 0.85) {
      const aa = { ...a, span };
      r = settle(placeAt(base, aa, yaw, solveDistance(base, aa, yaw)), aa, inp.view, move);
    }
    if (r && clearView(r, a, inp)) return r;
  }
  return null;
}

const dirOf = (f: Facing): number => (f === "left" ? -1 : f === "right" ? 1 : 0);

/** Solve one shot's camera at its reference frame. */
export function solveShot(shot: Shot, inp: ShotInput, shotIndex: number): ShotRig {
  const { view, cam } = inp;
  const base = cam.base;
  const vw = view.x1 - view.x0;
  const vh = view.y1 - view.y0;
  const vcx = view.x0 + vw / 2;
  const key = `shot3d:${inp.seed}:${shotIndex}:${shot.framing}`;
  const rnd = (k: string) => random(`${key}:${k}`);
  if (shot.framing === "wide") return { kind: "wide" };

  const subj = shot.actor !== null ? inp.subjects.find((s) => s.index === shot.actor) : undefined;
  const fov0 = base.fov;
  let aim: Aim | null = null;

  if (shot.framing === "low" && !subj && shot.prop === null) {
    // A low wide (only moving actors, or none): the whole stage from near the ground, looking up a little.
    const cx = inp.centreX;
    const tallest = Math.max(1.2, ...inp.subjects.map((s) => s.top));
    const T: [number, number, number] = [cx, tallest * 0.55, 0];
    aim = {
      T,
      A: [cx, tallest + 0.05, 0],
      B: [cx, 0, 0],
      span: 0.78 * vh,
      sx: vcx,
      sy: view.y0 + vh * 0.5,
      yaw: (rnd("lw") - 0.5) * 16 * DEG,
      camY: () => 0.4,
      fov: fov0 * 1.1,
      keep: inp.subjects.map((s): [number, number, number] => [s.x, s.headTop - s.headR, s.z]),
      chin: 0.15,
      ignoreActor: null,
      ignoreProp: null,
    };
  } else if (shot.framing === "insert" && !subj && shot.prop !== null) {
    const list = inp.props.filter((p) => p.index === shot.prop);
    const p = list[Math.floor((list.length - 1) / 2)];
    if (p) {
      const h = Math.max(0.3, p.h);
      const T: [number, number, number] = [p.x, h * 0.5, p.z + p.d * 0.2];
      aim = {
        T,
        A: [p.x, h * 1.1, p.z],
        B: [p.x, 0, p.z],
        span: 0.5 * vh,
        AX: [p.x - p.w / 2, h * 0.5, p.z],
        BX: [p.x + p.w / 2, h * 0.5, p.z],
        spanX: 0.6 * vw,
        sx: vcx,
        sy: view.y0 + vh * 0.55,
        yaw: (rnd("side") - 0.5) * 40 * DEG,
        camY: (d) => T[1] + Math.min(1.2, 0.18 + d * 0.22),
        fov: fov0 * 0.85,
        keep: [T],
        chin: 0,
        ignoreActor: null,
        ignoreProp: shot.prop,
      };
    }
  } else if (subj) {
    const dir = dirOf(subj.facing);
    const side = dir !== 0 ? dir : rnd("front") < 0.5 ? -1 : 1;
    const h = subj.headTop;
    const top = subj.top + 0.02;
    const r = subj.headR;
    const face = subj.face;
    const chin = r * 1.1;
    const heads = subj.heads.length ? subj.heads : [face];
    const lookRoom = -dir * 0.06 * vw;
    const talk = subj.talks;
    if (subj.bow) {
      // A bow: from the front, a low camera and a loose frame (standing head top to the knees), so the
      // face reads at the bow's lowest point and the head never leaves the frame.
      const { fwd } = subj.bow;
      const T: [number, number, number] = [subj.x, h * 0.58, subj.z + fwd * 0.3];
      aim = {
        T,
        A: [subj.x, top, subj.z],
        B: [subj.x, h * 0.22, subj.z],
        span: 0.8 * vh,
        sx: vcx,
        sy: view.y0 + vh * 0.5,
        yaw: (rnd("bow") - 0.5) * 12 * DEG,
        camY: () => Math.max(0.25, h * 0.26),
        fov: fov0,
        keep: [face, ...heads],
        chin,
        ignoreActor: subj.index,
        ignoreProp: null,
      };
    } else if (shot.framing === "close") {
      aim = {
        T: face,
        A: [face[0], top, face[2]],
        B: [face[0], face[1] - r * 1.5, face[2]],
        span: (talk ? 0.42 : 0.5) * vh,
        sx: vcx + lookRoom,
        sy: view.y0 + vh * (talk ? 0.6 : 0.5),
        yaw: dir !== 0 ? dir * 36 * DEG : side * 12 * DEG,
        camY: () => face[1] - 0.06,
        fov: fov0 * 0.78,
        keep: [face, ...heads],
        chin,
        room: subj.bubblePx * 0.85,
        ignoreActor: subj.index,
        ignoreProp: null,
      };
    } else if (shot.framing === "low") {
      const T: [number, number, number] = [subj.x, h * 0.72, subj.z];
      aim = {
        T,
        A: [subj.x, top, subj.z],
        B: [subj.x, h * 0.42, subj.z],
        span: 0.6 * vh,
        sx: vcx + lookRoom,
        sy: view.y0 + vh * (talk ? 0.58 : 0.52),
        yaw: dir !== 0 ? dir * 30 * DEG : side * 18 * DEG,
        camY: () => Math.max(0.25, h * 0.22),
        fov: fov0 * 1.12,
        keep: [face, ...heads],
        chin,
        ignoreActor: subj.index,
        ignoreProp: null,
      };
    } else if (shot.framing === "insert") {
      // On the held item, with the face kept whole (a face half out of frame reads as a mistake).
      const hy = HANDS_UP.has(subj.action) ? h * 0.82 : h * 0.56;
      const hx = subj.x + (dir === 0 ? side * 0.6 : dir) * 0.24;
      const T: [number, number, number] = [hx, (hy + h) / 2, subj.z + 0.15];
      aim = {
        T,
        A: [hx, top, subj.z],
        B: [hx, Math.min(hy, h * 0.6) - 0.28, subj.z],
        span: 0.8 * vh,
        sx: vcx,
        sy: view.y0 + vh * 0.5,
        yaw: (dir !== 0 ? dir : side) * 24 * DEG,
        camY: () => hy + 0.05,
        fov: fov0 * 0.85,
        keep: [face, [hx, hy, subj.z + 0.2]],
        chin,
        ignoreActor: subj.index,
        ignoreProp: null,
      };
    } else {
      // medium: waist up, camera a little below the chest looking slightly up.
      const T: [number, number, number] = [subj.x + dir * r * 0.3, h * 0.78, subj.z];
      aim = {
        T,
        A: [subj.x, top, subj.z],
        B: [subj.x, h * 0.5, subj.z],
        span: (talk ? 0.6 : 0.68) * vh,
        sx: vcx + lookRoom,
        sy: view.y0 + vh * (talk ? 0.5 : 0.44),
        yaw: dir !== 0 ? dir * 26 * DEG : side * 10 * DEG,
        camY: () => h * 0.66,
        fov: fov0 * 0.92,
        keep: [face, ...heads],
        chin,
        room: subj.bubblePx * 0.6,
        ignoreActor: subj.index,
        ignoreProp: null,
      };
    }
  }
  if (!aim) return { kind: "wide" };
  // The camera dollies along the view line by `amount` over a push/pull: keep the head in at its closest.
  const move = shot.move === "push" || shot.move === "pull" ? shot.amount : 0;
  let r = solveAim(base, aim, inp, key, move);
  if (!r && shot.framing !== "medium" && subj) {
    // Fall back to a straight medium from the front (the open stage strip).
    r = solveAim(base, { ...aim, yaw: 0, camY: () => subj.headTop * 0.66 }, inp, `${key}:fb`, move);
  }
  if (!r && shot.framing === "insert" && !subj && shot.prop !== null && inp.subjects.length) {
    // The prop can't be seen cleanly: cover the moment with a medium on the actor nearest to it.
    const p = inp.props.find((q) => q.index === shot.prop);
    const near = [...inp.subjects].sort(
      (a, b) => Math.abs(a.x - (p?.x ?? 0)) - Math.abs(b.x - (p?.x ?? 0)),
    )[0];
    if (near) return solveShot({ ...shot, framing: "medium", actor: near.index, prop: null }, inp, shotIndex);
  }
  if (!r) return { kind: "wide" };
  return {
    kind: "aim",
    framing: shot.framing,
    pos: [r.x, r.y, r.z],
    look: r.look ?? aim.T,
    fov: r.fov,
    offX: r.offX,
    offY: r.offY,
    track: subj ? subj.index : null,
    trackX: subj ? subj.x : 0,
  };
}

/** The camera at a scene frame inside a solved shot. `actorX`: where the tracked actor is now. */
/** Lens-shift a wide so every standing actor's face stays inside the frame (pans and focus moves drift). */
function keepFaces(r: Rig, faces: readonly [number, number, number][]): Rig {
  if (!faces.length) return r;
  const m = r.width * 0.07;
  let lo = Infinity;
  let hi = -Infinity;
  for (const f of faces) {
    const p = project(r, ...f);
    lo = Math.min(lo, p.x);
    hi = Math.max(hi, p.x);
  }
  let dx = 0;
  if (hi - lo > r.width - 2 * m) dx = r.width / 2 - (lo + hi) / 2;
  else if (lo < m) dx = m - lo;
  else if (hi > r.width - m) dx = r.width - m - hi;
  return dx ? { ...r, offX: r.offX - dx } : r;
}

export function shotRigAt(
  shot: Shot,
  solved: ShotRig,
  frame: number,
  inp: Pick<ShotInput, "cam" | "stage" | "durationInFrames" | "centreX" | "focusX">,
  actorX: (index: number) => number | null,
  faces: readonly [number, number, number][] = [],
): Rig {
  const t = ease(Math.max(0, Math.min(1, (frame - shot.from) / Math.max(1, shot.to - shot.from - 1))));
  const { cam } = inp;
  if (solved.kind === "wide") return keepFaces(wideRig(shot, frame, inp), faces);
  return aimedRig(shot, solved, t, cam, actorX);
}

function wideRig(
  shot: Shot,
  frame: number,
  inp: Pick<ShotInput, "cam" | "stage" | "durationInFrames" | "centreX" | "focusX">,
): Rig {
  const { cam } = inp;
  if (inp.stage.camera !== "static")
    return rigAt(inp.stage.camera, frame, inp.durationInFrames, cam, inp.focusX, inp.centreX);
  // A static stage still never holds still: push, pull or pan a little over each wide shot.
  const kind =
    shot.move === "pull"
      ? "zoom-out"
      : shot.move === "pan-left"
        ? "pan-left"
        : shot.move === "pan-right"
          ? "pan-right"
          : "zoom-in";
  const local = rigAt(kind, frame - shot.from, shot.to - shot.from, cam, inp.focusX, inp.centreX);
  // Scale the stage move down to the shot's amount.
  const k = shot.move === "push" || shot.move === "pull" ? shot.amount / 0.13 : shot.amount / 0.05;
  const b = cam.base;
  return {
    ...b,
    x: b.x + (local.x - b.x) * k,
    y: b.y + (local.y - b.y) * k,
    z: b.z + (local.z - b.z) * k,
    offX: local.offX,
    offY: local.offY,
  };
}

function aimedRig(
  shot: Shot,
  solved: Extract<ShotRig, { kind: "aim" }>,
  t: number,
  cam: StageCamera,
  actorX: (index: number) => number | null,
): Rig {
  const [px0, py, pz] = solved.pos;
  const [lx0, ly, lz] = solved.look;
  let px = px0;
  let lx = lx0;
  if (solved.track !== null) {
    const x = actorX(solved.track);
    if (x !== null) {
      px += x - solved.trackX;
      lx += x - solved.trackX;
    }
  }
  const dx = px - lx;
  const dy = py - ly;
  const dz = pz - lz;
  const dist = Math.hypot(dx, dy, dz);
  // push / pull: dolly along the view line; pans: truck sideways (the subject drifts across the frame).
  let k = 1;
  if (shot.move === "push") k = 1 / (1 + shot.amount * t);
  else if (shot.move === "pull") k = 1 / (1 + shot.amount * (1 - t));
  let sx = 0;
  let sz = 0;
  if (shot.move === "pan-left" || shot.move === "pan-right") {
    const vis = 2 * dist * Math.tan((solved.fov * DEG) / 2) * (cam.base.width / cam.base.height);
    const s = (shot.move === "pan-right" ? 1 : -1) * shot.amount * vis * (t - 0.5);
    const hx = dz / Math.hypot(dx, dz);
    const hz = -dx / Math.hypot(dx, dz);
    sx = hx * s;
    sz = hz * s;
  }
  return {
    ...cam.base,
    fov: solved.fov,
    x: lx + dx * k + sx,
    y: ly + dy * k,
    z: lz + dz * k + sz,
    look: [lx + sx, ly, lz + sz],
    offX: solved.offX,
    offY: solved.offY,
    near: Math.max(0.05, Math.min(0.3, dist * k * 0.06)),
  };
}
