/**
 * 2D camera for each shot framing (see ../shots.ts): wide follows the stage's camera move; medium, low,
 * close and insert frame one actor (or prop) inside the stage's view, then apply the shot's push / pull /
 * pan, eased over the shot. Pure.
 */
import { Easing } from "remotion";
import type { CartoonAction, HandheldProp, Stage } from "@strix/shared";
import type { Rect } from "../../layout";
import type { Framing, Shot } from "../shots";
import type { Camera, Facing } from "../types";
import { hold, keepInView, toScreen, type CameraContext } from "./camera";
import { faceRect, type ActorPlan, type StagePlan } from "./plan";

/** Screen region the subject is framed in (above the captions, beside or below an overlay card). */
export type ShotView = { x0: number; x1: number; y0: number; y1: number };

const ease = Easing.bezier(0.42, 0, 0.4, 1);

const TALL_HELD: ReadonlySet<HandheldProp> = new Set(["sword", "spear", "torch", "flag", "shield"]);
const HANDS_UP: ReadonlySet<CartoonAction> = new Set(["cheer", "wave"]);
const HANDS_OUT: ReadonlySet<CartoonAction> = new Set([
  "point",
  "give",
  "explain",
  "fight",
  "shocked",
  "talk",
]);

/** Rough world point of an actor's working hand (where a held prop is), by action. */
function handPoint(a: ActorPlan, x: number, dir: number, groundY: number): { x: number; y: number } {
  const h = -(a.geo.cy - a.geo.r);
  const act = a.actor.action;
  const p = HANDS_UP.has(act)
    ? { x: x + dir * 0.15 * h, y: groundY - 0.9 * h }
    : HANDS_OUT.has(act)
      ? { x: x + dir * 0.28 * h, y: groundY - 0.6 * h }
      : act === "count-money"
        ? { x: x + dir * 0.18 * h, y: groundY - 0.55 * h }
        : { x: x + dir * 0.2 * h, y: groundY + a.geo.hand };
  if (a.actor.holding && TALL_HELD.has(a.actor.holding)) p.y -= 0.14 * h;
  return p;
}

export type ShotCameraInput = {
  stage: Stage;
  plan: StagePlan;
  width: number;
  height: number;
  /** Where medium and low shots frame the subject (below the onScreenText chip). */
  view: ShotView;
  /** Where close-ups and inserts frame it (the chip is hidden on them). Default: `view`. */
  tightView?: ShotView;
  /** Deepest zoom a shot may use (a low-resolution look like pixel art turns to blocks when pushed far). Default 6.5. */
  maxZoom?: number;
  /** Keeps the standing actors in view on wide shots of a static stage (see keepInView). */
  keep: Pick<CameraContext, "width" | "keep" | "view">;
  /** The stage's own camera move at a frame (wide shots). */
  wideCamera: (frame: number) => Camera;
  /** Where an actor is at a frame (world x) and which way it faces. */
  actorAt: (a: ActorPlan, frame: number) => { x: number; facing: Facing };
};

/** Keep the visible world inside the drawn world (0..width × 0..height) on zoomed shots. */
function clampToWorld(cam: Camera, w: number, h: number): Camera {
  if (cam.zoom <= 1) return cam;
  const mx = (w / 2) * (1 - 1 / cam.zoom);
  const my = (h / 2) * (1 - 1 / cam.zoom);
  return { ...cam, x: Math.min(mx, Math.max(-mx, cam.x)), y: Math.min(my, Math.max(-my, cam.y)) };
}

/** A planned shot as the stage films it: the guard may change its framing, lower its zoom or shift it (screen px). */
export type StageShot = Shot & { zoomScale: number; dx: number; dy: number };

export function shotCamera(
  shot: Shot & Partial<Pick<StageShot, "zoomScale" | "dx" | "dy">>,
  frame: number,
  o: ShotCameraInput,
): Camera {
  const { plan, width: w } = o;
  const view = (shot.framing === "close" || shot.framing === "insert") && o.tightView ? o.tightView : o.view;
  const t = ease(Math.max(0, Math.min(1, (frame - shot.from) / Math.max(1, shot.to - shot.from - 1))));
  const zoomMove =
    shot.move === "push" ? 1 + shot.amount * t : shot.move === "pull" ? 1 + shot.amount * (1 - t) : 1;
  const panMove =
    shot.move === "pan-left"
      ? (t - 0.5) * shot.amount * w
      : shot.move === "pan-right"
        ? -(t - 0.5) * shot.amount * w
        : 0;
  const vw = view.x1 - view.x0;
  const vh = view.y1 - view.y0;
  const vcx = view.x0 + vw / 2;

  const actor = shot.actor !== null ? plan.actors.find((a) => a.index === shot.actor) : undefined;
  const props = shot.prop !== null ? plan.props.filter((p) => p.propIndex === shot.prop) : [];

  const wide = (): Camera => {
    if (o.stage.camera !== "static") return o.wideCamera(frame);
    const py = plan.groundY - plan.personPx * 0.2;
    return keepInView(hold(plan.centreX, py, plan.centreX + panMove, py, zoomMove, w, o.height), o.keep);
  };

  if (shot.framing === "wide" || (!actor && !props.length)) return wide();

  let fx: number;
  let fy: number;
  let sx: number;
  let sy: number;
  let zoom: number;

  if (shot.framing === "insert" && !actor && props.length) {
    const p = props[Math.floor((props.length - 1) / 2)] as (typeof props)[number];
    fx = p.x;
    fy = p.baseY - p.h / 2;
    zoom = Math.min((0.62 * vh) / Math.max(1, p.h), (0.7 * vw) / Math.max(1, p.w));
    zoom = Math.max(1.2, Math.min(4, zoom));
    sx = vcx;
    sy = view.y0 + vh * 0.5;
  } else {
    const a = actor as ActorPlan;
    const now = o.actorAt(a, frame);
    const x = now.x;
    const dir = now.facing === "left" ? -1 : now.facing === "right" ? 1 : 0;
    const { r } = a.geo;
    // Figure height to the top of the head (headwear aside), for waist-up framing.
    const h = -(a.geo.cy - r);
    const headX = x + dir * a.geo.x;
    const headTop = plan.groundY + a.geo.top;
    // Leave room on the side the subject looks toward.
    const look = -dir * 0.07 * vw;
    if (shot.framing === "close") {
      // A speech bubble needs room above the face.
      const talk = Boolean(a.actor.bubble);
      zoom = Math.max(1.5, Math.min(6.5, ((talk ? 0.52 : 0.62) * vh) / (2 * r)));
      fx = headX;
      fy = plan.groundY + a.geo.cy;
      sx = vcx + look;
      sy = view.y0 + vh * (talk ? 0.53 : 0.42);
    } else if (shot.framing === "insert") {
      const hand = handPoint(a, x, dir === 0 ? 1 : dir, plan.groundY);
      zoom = Math.max(1.6, Math.min(4, (0.75 * vh) / (0.5 * h)));
      fx = hand.x;
      fy = hand.y;
      sx = vcx;
      sy = view.y0 + vh * 0.5;
    } else {
      // medium (waist up) and low (the same, subject a little higher and wider).
      const low = shot.framing === "low";
      zoom = Math.max(1.3, Math.min(4.5, (1.05 * vh) / h)) * (low ? 0.92 : 1);
      fx = headX;
      fy = headTop;
      sx = vcx + look;
      sy = view.y0 + vh * (low ? 0.01 : 0.07);
    }
  }
  zoom = Math.min(o.maxZoom ?? 6.5, zoom) * (shot.zoomScale ?? 1);
  return clampToWorld(
    hold(
      fx,
      fy,
      sx + panMove + (shot.dx ?? 0),
      sy + (shot.dy ?? 0),
      Math.max(1, zoom * zoomMove),
      w,
      o.height,
    ),
    w,
    o.height,
  );
}

/* ------------------------------------------------------------------ guard */

const area = (r: Rect | null) => (r ? Math.max(0, r.width) * Math.max(0, r.height) : 0);
function intersect(a: Rect, b: Rect): Rect | null {
  const x0 = Math.max(a.x, b.x);
  const y0 = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.width, b.x + b.width);
  const y1 = Math.min(a.y + a.height, b.y + b.height);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : null;
}
function rectOnScreen(r: Rect, cam: Camera, w: number, h: number): Rect {
  const a = toScreen(cam, w, h, r.x, r.y);
  const b = toScreen(cam, w, h, r.x + r.width, r.y + r.height);
  return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
}

export type ShotGuard = {
  /** Screen rects no face may sit under, for a framing: the overlay card, the chip when shown, the caption band. */
  obstacles: (framing: Framing) => readonly Rect[];
};

/**
 * Check a shot before filming it: every face on screen (pack metrics, else the stage's proportions) must stay
 * clear of the overlay card, the chip and the caption band, at the start, middle and end of the shot, and
 * the subject must stay in the free region. Otherwise: shift the framing so the face moves into the free
 * region, then lower the zoom (×0.8, ×0.64), then fall back to a medium on the actor, then to the wide shot.
 */
export function guardShot(shot: Shot, o: ShotCameraInput, guard: ShotGuard): StageShot {
  const base: StageShot = { ...shot, zoomScale: 1, dx: 0, dy: 0 };
  if (shot.framing === "wide") return base;
  const { plan, width: w, height: h } = o;
  const screen: Rect = { x: 0, y: 0, width: w, height: h };
  const frames = [
    ...new Set([shot.from, Math.round((shot.from + shot.to - 1) / 2), Math.max(shot.from, shot.to - 1)]),
  ];
  const margin = h * 0.012;
  const actor = shot.actor !== null ? plan.actors.find((a) => a.index === shot.actor) : undefined;
  const props = shot.prop !== null ? plan.props.filter((p) => p.propIndex === shot.prop) : [];
  const viewOf = (fr: Framing) => ((fr === "close" || fr === "insert") && o.tightView ? o.tightView : o.view);

  const faceOn = (a: ActorPlan, f: number, cam: Camera): Rect => {
    const now = o.actorAt(a, f);
    return rectOnScreen(faceRect({ ...a, markX: now.x, facing: now.facing }, plan.groundY), cam, w, h);
  };
  // What the shot is about, on screen.
  const subjectOn = (s: StageShot, f: number, cam: Camera): Rect | null => {
    if (actor && s.framing !== "insert") return faceOn(actor, f, cam);
    if (actor) {
      const now = o.actorAt(actor, f);
      const g = actor.geo;
      const half = -(g.cy - g.r) * 0.12;
      return rectOnScreen(
        { x: now.x - half * 2, y: plan.groundY + g.hand - half * 3, width: half * 4, height: half * 4 },
        cam,
        w,
        h,
      );
    }
    const p = props[Math.floor((props.length - 1) / 2)];
    return p
      ? rectOnScreen({ x: p.x - p.w / 2, y: p.baseY - p.h, width: p.w, height: p.h }, cam, w, h)
      : null;
  };

  /** The worst face/obstacle clash of a candidate (null: clean), or "lost" when the subject leaves the free region. */
  const judge = (s: StageShot): { face: Rect; ob: Rect } | "lost" | null => {
    const obs = guard.obstacles(s.framing);
    const v = viewOf(s.framing);
    const free: Rect = {
      x: v.x0,
      y: Math.min(v.y0, 0),
      width: v.x1 - v.x0,
      height: v.y1 - Math.min(v.y0, 0),
    };
    let worst: { face: Rect; ob: Rect; a: number } | null = null;
    for (const f of frames) {
      const cam = shotCamera(s, f, o);
      for (const a of plan.actors) {
        const face = faceOn(a, f, cam);
        const seen = intersect(face, screen);
        if (!seen) continue;
        for (const ob of obs) {
          const hit = area(intersect(seen, ob));
          if (hit > area(face) * 0.03 && (!worst || hit > worst.a)) worst = { face, ob, a: hit };
        }
      }
      const sub = subjectOn(s, f, cam);
      if (sub) {
        const cx = sub.x + sub.width / 2;
        const cy = sub.y + sub.height / 2;
        if (
          cx < free.x ||
          cx > free.x + free.width ||
          cy > free.y + free.height ||
          area(intersect(sub, free)) < area(sub) * 0.6
        )
          return "lost";
      }
    }
    return worst ? { face: worst.face, ob: worst.ob } : null;
  };

  const attempt = (framing: Framing, zoomScale: number): StageShot | null => {
    let s: StageShot = { ...shot, framing, zoomScale, dx: 0, dy: 0 };
    for (let i = 0; i < 4; i++) {
      const j = judge(s);
      if (j === null) return s;
      if (j === "lost") return null;
      // Move the face off the obstacle by the shortest way out.
      const { face: f, ob } = j;
      const ways = [
        { dx: ob.x - margin - (f.x + f.width), dy: 0 },
        { dx: ob.x + ob.width + margin - f.x, dy: 0 },
        { dx: 0, dy: ob.y - margin - (f.y + f.height) },
        { dx: 0, dy: ob.y + ob.height + margin - f.y },
      ].sort((a, b) => Math.abs(a.dx) + Math.abs(a.dy) - (Math.abs(b.dx) + Math.abs(b.dy)));
      const way = ways[0] as { dx: number; dy: number };
      s = { ...s, dx: s.dx + way.dx, dy: s.dy + way.dy };
    }
    return judge(s) === null ? s : null;
  };

  const chain: [Framing, number][] = [
    [shot.framing, 1],
    [shot.framing, 0.8],
    [shot.framing, 0.64],
  ];
  if (actor && shot.framing !== "medium") chain.push(["medium", 1], ["medium", 0.8]);
  for (const [framing, zoomScale] of chain) {
    const s = attempt(framing, zoomScale);
    if (s) return s;
  }
  return { ...base, framing: "wide" };
}
