/**
 * Static staging of one scene in metres (pure): where each actor stands and faces, where each prop
 * instance goes. Per-frame motion (travel, prop entrances, camera) is applied on top.
 */
import { random } from "remotion";
import {
  STAGE_X,
  type CartoonAction,
  type CastMember,
  type Stage,
  type StageActor,
  type StageProp,
} from "@strix/shared";
import { actionTravel } from "../../cartoon/types";
import { KIND_HEIGHT_3D, PERSON_HEIGHT_M, type Kit3D } from "../types";

export type Facing = "left" | "right" | "front";

/** Standing height by build (share of an adult); matches the 3D characters (child ≈ 1.05 m, elder ≈ 1.64 m). */
export const BUILD_HEIGHT_3D: Record<CastMember["build"], number> = {
  slim: 1,
  average: 1,
  broad: 1,
  child: 0.62,
  elder: 0.965,
};
const ACTION_HEIGHT: Partial<Record<CartoonAction, number>> = { sit: 0.74, bow: 0.8 };
const SIZE_MULT: Record<StageProp["size"], number> = { small: 0.7, medium: 1, large: 1.35 };

export const TRAVEL_ACTIONS: ReadonlySet<CartoonAction> = new Set(["walk-in", "walk-out", "run"]);

export const seedOf = (key: string): number => Math.floor(random(key) * 1_000_000);

export type ActorPlan3D = {
  key: string;
  /** Index in stage.actors (shots refer to it). */
  index: number;
  actor: StageActor;
  member: CastMember;
  /** Mark (feet centre) x in metres; actors stand on z = 0. */
  x: number;
  facing: Facing;
  /** Nearer stage edge (-1 left, 1 right) for walk-in/out. */
  side: -1 | 1;
  /** Head top (m, the head itself) this action. */
  height: number;
  /** Highest point of the head this action, with hair and headwear (framing headroom, bubbles). */
  top: number;
  /** Head radius (m) for bubbles and close-ups. */
  headR: number;
  /** Body width across the arms (m), for spacing. */
  width: number;
  /** Bowing: how far the head drops and moves forward at the bow's lowest point. */
  bow: { drop: number; fwd: number } | null;
  seed: number;
};

/** What the stage needs to know about a figure's size (from the look's character kit). */
export type Figure3D = {
  headTop: number;
  top: number;
  headR: number;
  width: number;
  bow: { drop: number; fwd: number } | null;
};

export type PropPlan3D = {
  key: string;
  index: number;
  prop: StageProp;
  layer: "back" | "mid" | "front";
  x: number;
  z: number;
  /** Scale applied to the kit's medium-size prop. */
  s: number;
  w: number;
  d: number;
  h: number;
  delay: number;
  seed: number;
};

export type StagePlan3D = {
  actors: ActorPlan3D[];
  props: PropPlan3D[];
  /** Actor band in metres (STAGE_X spreads across it). */
  x0: number;
  x1: number;
  centreX: number;
};

/** Head-top height of a cast member doing an action. */
export function headTop(member: CastMember, action: CartoonAction): number {
  const build = member.kind === "person" ? BUILD_HEIGHT_3D[member.build] : 1;
  return PERSON_HEIGHT_M * KIND_HEIGHT_3D[member.kind] * build * (ACTION_HEIGHT[action] ?? 1);
}

const headRadius = (member: CastMember, height: number): number =>
  member.kind === "person" ? Math.max(0.12, height * 0.085) : height * 0.32;

const facingToward = (from: number, to: number): Facing => (to < from ? "left" : "right");

export function planStage3D(
  stage: Stage,
  cast: readonly CastMember[],
  band: { x0: number; x1: number },
  seed: number,
  sceneIndex: number,
  fps: number,
  kit: Pick<Kit3D, "PROP_SIZE" | "PROP_LAYER">,
  figureOf: (member: CastMember, action: CartoonAction) => Figure3D = (m, a) => {
    const h = headTop(m, a);
    return { headTop: h, top: h + 0.05, headR: headRadius(m, h), width: 0.7, bow: null };
  },
): StagePlan3D {
  const { x0, x1 } = band;
  const bw = x1 - x0;
  const centreX = (x0 + x1) / 2;
  const posX = (p: StageActor["position"]) => x0 + STAGE_X[p] * bw;

  const taken = new Map<string, number>();
  const placed = stage.actors.flatMap((actor, i) => {
    const member = cast.find((c) => c.id === actor.cast);
    if (!member) return [];
    const n = taken.get(actor.position) ?? 0;
    taken.set(actor.position, n + 1);
    const nudge = n === 0 ? 0 : (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.42;
    return [{ actor, member, i, x: posX(actor.position) + nudge, fig: figureOf(member, actor.action) }];
  });
  // Keep bodies apart (blocky people are ~1.3 m across the arms): push neighbours apart, then re-centre.
  if (placed.length > 1) {
    const order = [...placed].sort((a, b) => a.x - b.x);
    const mean0 = order.reduce((t, o) => t + o.x, 0) / order.length;
    for (let it = 0; it < 6; it++) {
      for (let j = 1; j < order.length; j++) {
        const a = order[j - 1]!;
        const b = order[j]!;
        const gap = ((a.fig.width + b.fig.width) / 2) * 0.82;
        const d = b.x - a.x;
        if (d < gap) {
          a.x -= (gap - d) / 2;
          b.x += (gap - d) / 2;
        }
      }
    }
    const mean1 = order.reduce((t, o) => t + o.x, 0) / order.length;
    let shift = mean0 - mean1;
    const lo = order[0]!.x - order[0]!.fig.width * 0.3 + shift;
    const hi = order[order.length - 1]!.x + order[order.length - 1]!.fig.width * 0.3 + shift;
    if (hi - lo <= bw) {
      if (lo < x0) shift += x0 - lo;
      if (hi > x1) shift -= hi - x1;
    } else shift += centreX - (lo + hi) / 2;
    for (const o of order) o.x += shift;
  }

  const actors: ActorPlan3D[] = placed.map(({ actor, member, i, x, fig }) => {
    const others = placed.filter((o) => o.i !== i);
    const speaker = others.find((o) => o.actor.speaking && Math.abs(o.x - x) > 0.01);
    let facing: Facing;
    if (actor.facing) facing = actor.facing;
    else if (speaker) facing = facingToward(x, speaker.x);
    else if (Math.abs(x - centreX) > bw * 0.05) facing = facingToward(x, centreX);
    else if (others.length > 0 && (others.every((o) => o.x < x) || others.every((o) => o.x > x)))
      facing = facingToward(x, others[0]?.x ?? centreX);
    else facing = "front";
    return {
      key: `a${i}-${member.id}`,
      index: i,
      actor,
      member,
      x,
      facing,
      side: x <= centreX ? -1 : 1,
      height: fig.headTop,
      top: fig.top,
      headR: fig.headR,
      width: fig.width,
      bow: fig.bow,
      seed: seedOf(`actor:${seed}:${sceneIndex}:${member.id}`),
    };
  });

  const faces = actors.filter((a) => a.actor.action !== "walk-in" && a.actor.action !== "run");
  const props: PropPlan3D[] = [];
  stage.props.forEach((prop, pi) => {
    const layer0 = kit.PROP_LAYER[prop.kind];
    const base = kit.PROP_SIZE[prop.kind];
    const n = Math.max(1, Math.min(5, prop.count));
    const s0 = SIZE_MULT[prop.size];
    const w0 = base.width * s0;
    const gap = layer0 === "back" ? 1.1 : layer0 === "mid" ? 0.85 : 0.7;
    let dx = Math.max(w0 * gap, 0.25);
    if (n > 1) dx = Math.max(w0 * 0.45, Math.min(dx, (bw * 0.95 - w0) / (n - 1)));
    const spread = (n - 1) * dx;
    let cx = posX(prop.position);
    const lo = x0 - w0 * 0.25 + w0 / 2 + spread / 2;
    const hi = x1 + w0 * 0.25 - w0 / 2 - spread / 2;
    cx = lo <= hi ? Math.min(hi, Math.max(lo, cx)) : centreX;
    for (let j = 0; j < n; j++) {
      const r = (t: string) => random(`prop3d:${seed}:${sceneIndex}:${pi}:${j}:${t}`);
      const backRow = n > 2 && j % 2 === 1;
      const jitter = n > 1 ? (r("x") - 0.5) * dx * 0.25 : 0;
      let x = cx + (j - (n - 1) / 2) * dx + jitter;
      let s = s0 * (n > 1 ? 0.94 + r("s") * 0.12 : 1);
      let layer = layer0;
      const d = base.depth * s;
      const zOf = (l: typeof layer) =>
        l === "back"
          ? -1.25 - d / 2 - (backRow ? d * 0.7 + 0.2 : 0)
          : l === "mid"
            ? -0.42 - d / 2 - (backRow ? 0.45 : 0)
            : 0.75 + d / 2 + (backRow ? 0.35 : 0);
      // A front prop taller than the chin line must not stand in front of a face: slide aside, shrink, or go behind.
      if (layer === "front") {
        const blocks = (xx: number, ss: number) =>
          faces.find(
            (a) =>
              Math.abs(a.x - xx) < (base.width * ss) / 2 + Math.max(0.3, a.width * 0.35) &&
              base.height * ss > a.height * 0.62,
          );
        const hit = blocks(x, s);
        if (hit) {
          const w = base.width * s;
          const opts = [hit.x - w / 2 - 0.45, hit.x + w / 2 + 0.45].filter(
            (v) => v > x0 - w * 0.3 && v < x1 + w * 0.3 && !blocks(v, s),
          );
          const best = opts.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0];
          if (best !== undefined && Math.abs(best - x) < 0.9) x = best;
          else if ((hit.height * 0.6) / base.height >= s * 0.5)
            s = Math.min(s, (hit.height * 0.6) / base.height);
          else layer = "mid";
        }
      }
      props.push({
        key: `p${pi}-${j}`,
        index: pi,
        prop,
        layer,
        x,
        z: zOf(layer),
        s,
        w: base.width * s,
        d: base.depth * s,
        h: base.height * s,
        delay: Math.round(j * 0.12 * fps),
        seed: seedOf(`propseed3d:${seed}:${sceneIndex}:${pi}:${j}`),
      });
    }
  });
  return { actors, props, x0, x1, centreX };
}

/** Where an actor is this frame (travel applied), which way it faces, and whether it is on stage. */
export function actorAt(
  a: ActorPlan3D,
  frame: number,
  fps: number,
  durationInFrames: number,
  edges: { left: number; right: number },
): { x: number; facing: Facing; visible: boolean; walking: boolean } {
  const travel = actionTravel(a.actor.action, frame, fps, durationInFrames);
  if (travel.offset <= 0) return { x: a.x, facing: a.facing, visible: true, walking: false };
  const edge = a.side < 0 ? edges.left - 0.8 : edges.right + 0.8;
  const x = a.x + (edge - a.x) * travel.offset;
  const leaving = a.actor.action === "walk-out";
  const facing: Facing = leaving ? (a.side < 0 ? "left" : "right") : a.side < 0 ? "right" : "left";
  return { x, facing, visible: travel.offset < 1, walking: travel.gait !== null };
}

/** First frame a walk-out leaves, and the frame a walk-in/run arrives. */
export function travelFrames(
  action: CartoonAction,
  fps: number,
  durationInFrames: number,
): { arrive: number | null; leave: number | null } {
  if (action === "walk-in" || action === "run") {
    for (let f = 0; f < durationInFrames; f++)
      if (actionTravel(action, f, fps, durationInFrames).offset <= 0.001) return { arrive: f, leave: null };
    return { arrive: durationInFrames, leave: null };
  }
  if (action === "walk-out") {
    for (let f = 0; f < durationInFrames; f++)
      if (actionTravel(action, f, fps, durationInFrames).offset > 0) return { arrive: null, leave: f };
  }
  return { arrive: null, leave: null };
}
