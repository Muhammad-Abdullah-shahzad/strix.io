/**
 * Static staging of one scene (pure): where every actor stands and which way it faces, where every prop
 * instance goes, and in which order things are drawn. Per-frame motion (travel, camera, prop motion) is
 * applied on top by World.tsx.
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
import type { Rect, StageFrame } from "../../layout";
import { CHARACTER_HEIGHT, KIND_HEIGHT, type ArtPack, type Facing } from "../types";

/** Standing height by build (share of KIND_HEIGHT). The characters agent draws children and elders smaller. */
export const BUILD_HEIGHT: Record<CastMember["build"], number> = {
  slim: 1,
  average: 1,
  broad: 1,
  child: 0.68,
  elder: 0.94,
};
/** Actions that lower the head (bubble anchor). */
/** Figure height while acting, as a share of standing (sitting drops the pelvis ~0.19; a bow leans the head down). */
export const ACTION_HEIGHT: Partial<Record<CartoonAction, number>> = { sit: 0.82, bow: 0.86 };

/** Head size and where it sits relative to the feet (share of the figure's height), per kind. */
export const HEAD: Record<CastMember["kind"], { r: number; forward: number }> = {
  person: { r: 0.115, forward: 0 },
  owl: { r: 0.36, forward: 0 },
  // Measured from the flat pack's animal rigs (cartoon/characters: characterMetrics).
  dog: { r: 0.2, forward: 0.33 },
  cat: { r: 0.21, forward: 0.31 },
  bird: { r: 0.22, forward: 0.2 },
};

/** Head radius as a share of the figure height (children have bigger heads). */
export const headRadius = (m: CastMember): number =>
  m.kind === "person" && m.build === "child" ? 0.15 : HEAD[m.kind].r;

/** How far headwear or big hair rises above the head, as a share of the figure height. */
export function headTopExtra(m: CastMember): number {
  if (m.kind !== "person") return 0;
  const r = headRadius(m);
  if (m.headwear === "space-helmet") return r * 0.55;
  if (m.headwear === "crown" || m.headwear === "helmet") return r * 0.35;
  if (m.hair === "curly" || m.hair === "bun") return r * 0.2;
  return 0;
}

/** Contact-shadow width in stage units per kind. */
const SHADOW_W: Record<CastMember["kind"], number> = { person: 150, owl: 120, dog: 210, cat: 150, bird: 70 };
const BUILD_WIDTH: Record<CastMember["build"], number> = {
  slim: 0.9,
  average: 1,
  broad: 1.18,
  child: 0.78,
  elder: 1,
};

const SIZE_MULT: Record<StageProp["size"], number> = { small: 0.7, medium: 1, large: 1.35 };

export const TRAVEL_ACTIONS: ReadonlySet<CartoonAction> = new Set(["walk-in", "walk-out", "run"]);

/** Deterministic integer from a string key (remotion random). */
export const seedOf = (key: string): number => Math.floor(random(key) * 1_000_000);

export type ActorPlan = {
  key: string;
  /** Index in stage.actors. */
  index: number;
  actor: StageActor;
  member: CastMember;
  /** World x of the actor's mark (feet centre), px. */
  markX: number;
  /** Resting facing (after any walk-in). */
  facing: Facing;
  /** Nearer stage edge, used to enter or leave: -1 left, 1 right. */
  side: -1 | 1;
  /** Figure height in px at zoom 1 (kind, build, action). */
  heightPx: number;
  /** Head and hand landmarks for this action, px from the mark (see HeadGeo). */
  geo: HeadGeo;
  /** px per stage unit. */
  scale: number;
  /** Contact-shadow half width, px. */
  shadowRx: number;
  seed: number;
  /** Draw order among actors (higher: in front). */
  order: number;
};

export type PropLayer = "back" | "mid" | "front";

export type PropPlan = {
  key: string;
  /** Index in stage.props, and which of its `count` copies this is. */
  propIndex: number;
  copy: number;
  prop: StageProp;
  layer: PropLayer;
  x: number;
  /** World y of the prop's base. */
  baseY: number;
  /** px per stage unit (size, row and face-avoidance included). */
  scale: number;
  /** Size in px at that scale. */
  w: number;
  h: number;
  /** Stagger (frames) for pop/fall. */
  delay: number;
  seed: number;
};

export type StagePlan = {
  actors: ActorPlan[];
  props: PropPlan[];
  /** Base y of actors (the ground line). */
  groundY: number;
  personPx: number;
  band: { x0: number; x1: number };
  /** Centre of the stage band. */
  centreX: number;
  /**
   * World x ranges of the standing actors that camera moves keep on screen: `hard` (bodies) caps the zoom,
   * `soft` (with arms and props, plus a margin) is kept when it fits. Null: nobody standing.
   */
  keep: { hard: { min: number; max: number }; soft: { min: number; max: number } } | null;
  /** Art-pixel size in world px for pixel looks (positions snap to it); 0 for vector looks. */
  grid: number;
};

const facingToward = (from: number, to: number): Facing => (to < from ? "left" : "right");

/**
 * Head and hand landmarks of an actor doing its action, in px relative to its mark (feet centre; y negative
 * = up): `top` includes headwear, `cy`/`r` are the head centre and radius, `x` the head centre's offset toward
 * the facing side, `hand` the resting hand height. From the pack's metrics when it has them, else from the
 * stage's generic proportions.
 */
export type HeadGeo = {
  top: number;
  cy: number;
  r: number;
  x: number;
  mouth: number;
  hand: number;
  half: number;
};

export function headGeo(
  member: CastMember,
  action: CartoonAction,
  personPx: number,
  pack?: Pick<ArtPack, "metrics">,
): HeadGeo {
  const k = personPx / CHARACTER_HEIGHT;
  const share = ACTION_HEIGHT[action] ?? 1;
  const m = pack?.metrics?.(member) ?? null;
  if (m) {
    // Sitting / bowing lowers the head by the share of the standing height the action loses.
    const drop = (1 - share) * -m.headTopY * k;
    const extra = member.kind === "person" ? headTopExtra(member) / headRadius(member) : 0;
    const r =
      m.headR !== undefined
        ? m.headR * k
        : member.kind === "person"
          ? ((m.headCenterY - m.headTopY) * k) / (1 + extra)
          : HEAD[member.kind].r * -m.headTopY * k;
    return {
      top: m.headTopY * k + drop,
      cy: m.headCenterY * k + drop,
      r,
      x: m.headX * k,
      mouth: m.mouthY * k + drop,
      hand: m.handY * k + drop * 0.5,
      half: m.halfWidth * k,
    };
  }
  const h = figureHeight(member, action, personPx);
  const r = (headRadius(member) * h) / share;
  const cy = -h + r;
  return {
    top: -h * (1 + headTopExtra(member)),
    cy,
    r,
    x: HEAD[member.kind].forward * h,
    mouth: cy + r * 0.57,
    hand: (-0.42 * h) / share,
    half: h * 0.2,
  };
}

/** Head radius in px (sitting doesn't shrink the head). */
export const headPx = (a: Pick<ActorPlan, "geo">): number => a.geo.r;

/** Screen-independent face box of an actor at its mark (world px). */
export function faceRect(a: Pick<ActorPlan, "markX" | "geo" | "facing">, groundY: number): Rect {
  const dir = a.facing === "left" ? -1 : a.facing === "right" ? 1 : 0;
  const cx = a.markX + dir * a.geo.x;
  const { r } = a.geo;
  const top = groundY + a.geo.top;
  return { x: cx - r * 1.25, y: top, width: r * 2.5, height: a.geo.cy - a.geo.top + r * 1.5 };
}

/** Figure height on screen at zoom 1. */
export function figureHeight(member: CastMember, action: CartoonAction, personPx: number): number {
  const build = member.kind === "person" ? BUILD_HEIGHT[member.build] : 1;
  return personPx * KIND_HEIGHT[member.kind] * build * (ACTION_HEIGHT[action] ?? 1);
}

export function planStage(
  stage: Stage,
  cast: readonly CastMember[],
  frame: StageFrame,
  seed: number,
  sceneIndex: number,
  fps: number,
  pack: Pick<ArtPack, "PROP_SIZE" | "PROP_LAYER" | "metrics" | "pixelGrid">,
): StagePlan {
  const { groundY, personPx, band } = frame;
  const k = personPx / CHARACTER_HEIGHT;
  // Pixel looks: one art pixel on screen; positions snap to that grid (anchored at x = 0 and the ground line).
  const grid = pack.pixelGrid ? personPx / pack.pixelGrid : 0;
  const snapX = (x: number) => (grid ? Math.round(x / grid) * grid : x);
  const snapY = (y: number) => (grid ? groundY + Math.round((y - groundY) / grid) * grid : y);
  const bandW = band.x1 - band.x0;
  const centreX = band.x0 + bandW / 2;
  const posX = (p: StageActor["position"]) => band.x0 + STAGE_X[p] * bandW;

  // Actors: skip unknown cast ids; nudge apart any two that share a position.
  const taken = new Map<string, number>();
  const placed = stage.actors.flatMap((actor, i) => {
    const member = cast.find((c) => c.id === actor.cast);
    if (!member) return [];
    const n = taken.get(actor.position) ?? 0;
    taken.set(actor.position, n + 1);
    const nudge = n === 0 ? 0 : (n % 2 ? 1 : -1) * Math.ceil(n / 2) * personPx * 0.24;
    return [{ actor, member, i, x: snapX(posX(actor.position) + nudge) }];
  });

  const actors: ActorPlan[] = placed.map(({ actor, member, i, x }) => {
    let facing: Facing;
    const others = placed.filter((o) => o.i !== i);
    const speaker = others.find((o) => o.actor.speaking && Math.abs(o.x - x) > 1);
    if (actor.facing) facing = actor.facing;
    else if (speaker) facing = facingToward(x, speaker.x);
    else if (Math.abs(x - centreX) > bandW * 0.05) facing = facingToward(x, centreX);
    else if (others.length > 0 && (others.every((o) => o.x < x) || others.every((o) => o.x > x)))
      facing = facingToward(x, others[0]?.x ?? centreX);
    else facing = "front";
    const heightPx = figureHeight(member, actor.action, personPx);
    const sit = actor.action === "sit" ? 1.2 : 1;
    const travels = TRAVEL_ACTIONS.has(actor.action);
    return {
      key: `a${i}-${member.id}`,
      index: i,
      actor,
      member,
      markX: x,
      facing,
      side: x <= centreX ? -1 : 1,
      heightPx,
      geo: headGeo(member, actor.action, personPx, pack),
      scale: k,
      shadowRx:
        (SHADOW_W[member.kind] / 2) * k * (member.kind === "person" ? BUILD_WIDTH[member.build] : 1) * sit,
      seed: seedOf(`actor:${seed}:${sceneIndex}:${member.id}`),
      order: (travels ? 20 : 0) + (actor.speaking ? 10 : 0) + i,
    };
  });

  const faces = actors
    .filter((a) => !TRAVEL_ACTIONS.has(a.actor.action) || a.actor.action === "walk-out")
    .map((a) => faceRect(a, groundY));

  const props: PropPlan[] = [];
  stage.props.forEach((prop, pi) => {
    const layer0 = pack.PROP_LAYER[prop.kind];
    const base = pack.PROP_SIZE[prop.kind];
    const n = Math.max(1, Math.min(5, prop.count));
    // Pixel looks keep whole multiples of the art scale: large is 2× when it still fits under ~1.4 people.
    const pixelMult = prop.size === "large" && base.height * 2 * k <= personPx * 1.4 ? 2 : 1;
    const s0 = k * (grid ? pixelMult : SIZE_MULT[prop.size]);
    const w0 = base.width * s0;
    const gapFactor = layer0 === "back" ? 1.02 : layer0 === "mid" ? 0.8 : 0.62;
    let dx = w0 * gapFactor;
    if (n > 1) dx = Math.max(w0 * 0.3, Math.min(dx, (bandW * 0.9 - w0) / (n - 1)));
    const spread = (n - 1) * dx;
    let cx = posX(prop.position);
    const bleed = frame.bleed ?? { left: 0.2, right: 0.2 };
    const lo = band.x0 - w0 * bleed.left + w0 / 2 + spread / 2;
    const hi = band.x1 + w0 * bleed.right - w0 / 2 - spread / 2;
    cx = lo <= hi ? Math.min(hi, Math.max(lo, cx)) : centreX;

    const lane = layer0 === "back" ? -0.05 : layer0 === "mid" ? -0.025 : 0.02;
    const rowBack = layer0 === "back" ? -0.03 : -0.03;
    const layerScale = layer0 === "back" && !grid ? 0.9 : 1;
    for (let j = 0; j < n; j++) {
      const r = (t: string) => random(`prop:${seed}:${sceneIndex}:${pi}:${j}:${t}`);
      const backRow = n > 1 && j % 2 === 1;
      const jitter = n > 1 && j > 0 && j < n - 1 ? (r("x") - 0.5) * dx * 0.24 : 0;
      const x = cx + (j - (n - 1) / 2) * dx + jitter;
      const rowScale = backRow && !grid ? (layer0 === "back" ? 0.94 : 0.9) : 1;
      const sizeJitter = n > 1 && !grid ? 0.94 + r("s") * 0.12 : 1;
      let scale = s0 * layerScale * rowScale * sizeJitter;
      let layer: PropLayer = layer0;
      const baseY = snapY(groundY + personPx * (lane + (backRow ? rowBack : 0)));
      let px = x;
      // Front props must not hide a face: slide aside, else shrink, else go behind the actors.
      if (layer === "front") {
        const lift = prop.motion === "float" ? personPx * 0.16 : 0;
        const box = (xx: number, sc: number): Rect => ({
          x: xx - (base.width * sc) / 2,
          y: baseY - base.height * sc - lift,
          width: base.width * sc,
          height: base.height * sc + lift,
        });
        const hit = (rb: Rect) =>
          faces.find(
            (f) =>
              rb.x < f.x + f.width &&
              f.x < rb.x + rb.width &&
              rb.y < f.y + f.height &&
              f.y < rb.y + rb.height,
          );
        const face = hit(box(px, scale));
        if (face) {
          const w = base.width * scale;
          const left = face.x - w / 2 - 2;
          const right = face.x + face.width + w / 2 + 2;
          const opts = [left, right].filter(
            (v) => v >= band.x0 - w * 0.2 && v <= band.x1 + w * 0.2 && !hit(box(v, scale)),
          );
          const best = opts.sort((a, b) => Math.abs(a - px) - Math.abs(b - px))[0];
          if (best !== undefined && Math.abs(best - px) <= personPx * 0.5) px = best;
          else {
            const fit = (baseY - (face.y + face.height) - lift) / (base.height * scale);
            if (grid) {
              // Whole multiples only: step down to a smaller multiple that clears the face, else go behind.
              const smaller = Math.floor((scale / k) * Math.min(1, fit));
              if (smaller >= 1 && smaller < scale / k) scale = smaller * k;
              else if (fit < 1) layer = "mid";
            } else if (fit >= 0.45) scale *= Math.min(1, fit);
            else layer = "mid";
          }
        }
      }
      props.push({
        key: `p${pi}-${j}`,
        propIndex: pi,
        copy: j,
        prop,
        layer,
        x: snapX(px),
        baseY,
        scale,
        w: base.width * scale,
        h: base.height * scale,
        delay: Math.round(j * 0.12 * fps),
        seed: seedOf(`propseed:${seed}:${sceneIndex}:${pi}:${j}`),
      });
    }
  });

  const standing = actors.filter((a) => !TRAVEL_ACTIONS.has(a.actor.action));
  // Gestures (arms, shields, wings) reach well past the contact shadow.
  const range = (core: (a: ActorPlan) => number) => ({
    min: Math.min(...standing.map((a) => a.markX - core(a))),
    max: Math.max(...standing.map((a) => a.markX + core(a))),
  });
  let keep: StagePlan["keep"] = null;
  if (standing.length) {
    const soft = range((a) => Math.max(a.shadowRx * 1.6, a.heightPx * 0.28) + personPx * 0.04);
    // Props beside and in front of the actors belong to the shot too.
    for (const p of props) {
      if (p.layer === "back") continue;
      soft.min = Math.min(soft.min, p.x - p.w / 2);
      soft.max = Math.max(soft.max, p.x + p.w / 2);
    }
    keep = { hard: range((a) => Math.max(a.shadowRx, a.heightPx * 0.14)), soft };
  }
  return { actors, props, groundY, personPx, band, centreX, keep, grid };
}
