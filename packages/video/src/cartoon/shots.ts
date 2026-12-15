/**
 * Shot coverage inside one story scene, shared by the 2D stage (cartoon/stage) and the 3D stage
 * (three/stage). Both owner references (docs/references) cut to a new framing every ~2 s in shorts and every
 * ~3 s in long videos, cut on word starts, punch in on key words, and never hold a still camera. A storyboard
 * stage stays one place and one action; this planner splits it into shots.
 *
 * Pure and deterministic: the same scene, words and seed always give the same shots, so segments cache.
 */
import { random } from "remotion";
import type { Stage, WordTiming } from "@strix/shared";

export type Framing =
  /** The whole stage (establishing). */
  | "wide"
  /** Waist up on the subject, neighbours partly in frame. */
  | "medium"
  /** Face and shoulders of the subject, face filling ~35–45% of the frame height. */
  | "close"
  /** Tight on what the subject holds, or on a scene prop. */
  | "insert"
  /** Medium, camera low looking up (3D; 2D draws it as a medium with a slight upward offset). */
  | "low";

export type ShotMove = "push" | "pull" | "pan-left" | "pan-right";

export type Shot = {
  /** Frames relative to the scene start; `to` is exclusive. */
  from: number;
  to: number;
  framing: Framing;
  /** Index into stage.actors for actor framings, or into stage.props for a prop insert; null for wide. */
  actor: number | null;
  prop: number | null;
  move: ShotMove;
  /** How far the move goes over the shot: scale change for push/pull (0.03–0.07), share of frame width for pans. */
  amount: number;
};

export type ShotPace = "fast" | "calm";

export type ShotPlanInput = {
  stage: Stage;
  durationInFrames: number;
  fps: number;
  /** Absolute start frame of the scene (words are in absolute ms). */
  startFrame: number;
  words: readonly WordTiming[];
  /** The previous scene is on another set (or there is none): open wide. */
  newSet: boolean;
  /** "fast" for 9:16 shorts (~1.9 s shots), "calm" for 16:9 long videos (~3.2 s). */
  pace: ShotPace;
  seed: number;
  sceneIndex: number;
  /** False for looks where a tight insert can't read (pixel art). Default true. */
  allowInserts?: boolean;
};

/** Actions that move the actor across the stage. */
const MOVING = new Set<string>(["walk-in", "walk-out", "run"]);
/** Set dressing: fine in a wide, but an insert on it shows an empty set. */
const SCENERY: ReadonlySet<string> = new Set([
  "table",
  "tree",
  "rock",
  "house",
  "wall",
  "gate",
  "column",
  "tent",
  "tower",
  "cart",
  "ship",
  "throne",
  "statue",
  "barrel",
]);

/** Actions whose front hand stays near its resting or offering height (safe to frame a held prop). */
const HAND_AT_REST = new Set<string>([
  "idle",
  "talk",
  "explain",
  "give",
  "count-money",
  "nod",
  "sad",
  "sit",
  "walk-in",
]);
/** Actions that move the head well below where it stands (sit is handled by the stage's seated metrics). */
const HEAD_DROPS = new Set<string>(["bow"]);

const AVG_SEC: Record<ShotPace, number> = { fast: 1.9, calm: 2.7 };
const MIN_SEC: Record<ShotPace, number> = { fast: 0.7, calm: 1.1 };

/** Which actor the scene is about: the speaker, else the most expressive actor, else the most central one. */
export function keyActor(stage: Stage): number | null {
  if (!stage.actors.length) return null;
  const speaking = stage.actors.findIndex((a) => a.speaking);
  if (speaking >= 0) return speaking;
  const expressive = stage.actors.findIndex((a) => a.expression !== "neutral");
  if (expressive >= 0) return expressive;
  const order = ["center", "center-left", "center-right", "left", "right"];
  let best = 0;
  stage.actors.forEach((a, i) => {
    if (order.indexOf(a.position) < order.indexOf(stage.actors[best]!.position)) best = i;
  });
  return best;
}

export function planShots(input: ShotPlanInput): Shot[] {
  const { stage, durationInFrames: dur, fps, startFrame, words, newSet, pace, seed, sceneIndex } = input;
  const allowInserts = input.allowInserts ?? true;
  const rnd = (k: string) => random(`shots-${seed}-${sceneIndex}-${k}`);
  const minLen = Math.round(MIN_SEC[pace] * fps);
  const count = Math.max(1, Math.min(Math.round(dur / (AVG_SEC[pace] * fps)), Math.floor(dur / minLen)));

  // Cut candidates: word starts (relative frames), so cuts land on speech.
  const wordStarts = words
    .map((w) => ({ f: Math.round((w.startMs / 1000) * fps) - startFrame, emphasis: Boolean(w.emphasis) }))
    .filter((w) => w.f >= minLen && w.f <= dur - minLen);
  const cuts: { f: number; emphasis: boolean }[] = [];
  for (let i = 1; i < count; i++) {
    const ideal = Math.round((dur * i) / count);
    const prev = cuts.length ? cuts[cuts.length - 1]!.f : 0;
    let pick: { f: number; emphasis: boolean } | null = null;
    for (const w of wordStarts) {
      if (w.f - prev < minLen || dur - w.f < minLen) continue;
      // Prefer emphasis words a little: they get the punch-in.
      const d = Math.abs(w.f - ideal) - (w.emphasis ? fps * 0.25 : 0);
      if (!pick || d < Math.abs(pick.f - ideal) - (pick.emphasis ? fps * 0.25 : 0)) pick = w;
    }
    if (!pick && ideal - prev >= minLen && dur - ideal >= minLen) pick = { f: ideal, emphasis: false };
    if (pick && Math.abs(pick.f - ideal) <= AVG_SEC[pace] * fps * 0.6) cuts.push(pick);
  }

  // Tight shots (close, medium, insert, reaction) only go to actors standing on their mark: a walking
  // actor drags the camera with them and slides out of (or under the card in) their own shot.
  const still = (i: number) => !MOVING.has(stage.actors[i]!.action);
  const named = keyActor(stage);
  const firstStill = stage.actors.findIndex((_, i) => still(i));
  const key: number | null =
    named === null
      ? null
      : still(named)
        ? named
        : firstStill >= 0
          ? firstStill
          : stage.actors[named]!.action === "walk-in"
            ? named
            : null;
  const allWide = stage.actors.length > 0 && key === null;
  const others = stage.actors.map((_, i) => i).filter((i) => i !== key && still(i));
  // Inserts aim at the resting or offered hand; actions that raise the hand (to the face, overhead, in a
  // fist) would leave the insert on the hip.
  const canInsertOn = (a: Stage["actors"][number], i: number) =>
    Boolean(a.holding) && still(i) && HAND_AT_REST.has(a.action);
  // Product videos: the product is the story's subject. Its stand opens the scene in the wide and gets the
  // insert; else the hand holding it does.
  const productProp = stage.props.findIndex((p) => p.kind === "product");
  const productHolder = allowInserts
    ? stage.actors.findIndex((a, i) => a.holding === "product" && canInsertOn(a, i))
    : -1;
  const holder = !allowInserts
    ? -1
    : productHolder >= 0
      ? productHolder
      : stage.actors.findIndex((a, i) => canInsertOn(a, i));
  // Inserts only go to story objects: a held-out shot of a table, wall or tree reads as an empty set.
  const props = allowInserts
    ? stage.props
        .map((_, i) => i)
        .filter((i) => stage.props[i]!.size !== "large" && !SCENERY.has(stage.props[i]!.kind))
    : [];
  const bounds = [0, ...cuts.map((c) => c.f), dur];

  const shots: Shot[] = [];
  let usedInsert = false;
  let reaction = 0;
  for (let i = 0; i < bounds.length - 1; i++) {
    const from = bounds[i]!;
    const to = bounds[i + 1]!;
    const punch = i > 0 && cuts[i - 1]!.emphasis;
    let framing: Framing;
    let actor: number | null = key;
    let prop: number | null = null;

    if (allWide) {
      // Only moving actors (leaving or running): keep the whole stage in view, vary the move.
      framing = i % 2 === 0 ? "wide" : "low";
      actor = null;
    } else if (key === null) {
      // No actors: wide, then inserts on props.
      framing = i === 0 || !props.length ? "wide" : "insert";
      if (framing === "wide" && i > 0) framing = "low";
      if (framing === "insert") prop = props[(i - 1) % props.length]!;
      actor = null;
    } else if (i === 0) {
      const arriving = stage.actors.some((a) => a.action === "walk-in");
      framing =
        newSet || arriving || stage.actors.length > 1 || stage.camera === "zoom-in" || productProp >= 0
          ? "wide"
          : "medium";
      if (framing === "wide") actor = null;
    } else if (punch) {
      framing = "close";
    } else if (!usedInsert && allowInserts && productProp >= 0 && to - from >= minLen) {
      framing = "insert";
      usedInsert = true;
      actor = null;
      prop = productProp;
    } else if (
      !usedInsert &&
      (holder >= 0 || (props.length && rnd(`ins${i}`) < 0.25)) &&
      to - from >= minLen
    ) {
      framing = "insert";
      usedInsert = true;
      if (holder >= 0) actor = holder;
      else {
        actor = null;
        prop = props[Math.floor(rnd(`p${i}`) * props.length)]!;
      }
    } else if (others.length && i % 2 === 0) {
      // A reaction shot on another actor.
      framing = rnd(`r${i}`) < 0.6 ? "close" : "medium";
      actor = others[reaction++ % others.length]!;
    } else {
      const r = rnd(`f${i}`);
      framing = r < 0.45 ? "close" : r < 0.8 ? "medium" : "low";
    }

    // Never the same framing on the same subject twice in a row.
    const last = shots[shots.length - 1];
    if (!allWide && last && last.framing === framing && last.actor === actor && last.prop === prop) {
      framing = framing === "close" ? "medium" : "close";
      if (actor === null && key !== null) actor = key;
    }
    // A bowing head drops out of a face close-up: frame the bow from the waist up instead.
    if (framing === "close" && actor !== null && HEAD_DROPS.has(stage.actors[actor]!.action))
      framing = "medium";

    const m = rnd(`m${i}`);
    const move: ShotMove = m < 0.7 ? "push" : m < 0.85 ? "pull" : m < 0.925 ? "pan-left" : "pan-right";
    const amount =
      move === "push" || move === "pull" ? 0.03 + rnd(`a${i}`) * 0.04 : 0.03 + rnd(`a${i}`) * 0.03;
    shots.push({ from, to, framing, actor, prop, move, amount: punch ? amount * 1.4 : amount });
  }
  return shots;
}

/** The shot on screen at a scene-relative frame. */
export const shotAt = (shots: readonly Shot[], frame: number): Shot =>
  shots.find((s) => frame >= s.from && frame < s.to) ?? shots[shots.length - 1]!;
