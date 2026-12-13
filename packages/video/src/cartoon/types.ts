/**
 * Contract between the parts of the cartoon-story renderer. Owned by the lead; each folder implements
 * one side of it:
 *   characters/  <Character>      one cast member doing one action (people and animals)
 *   props/       <PropArt>, <HeldProp>  objects placed in a set, and objects held in a hand
 *   sets/        <SetBackdrop>, <SetForeground>  the place, behind and in front of the actors
 *   stage/       <CartoonScene>   puts a scene together: set + props + actors + camera + bubbles + overlay
 *
 * Units. Characters and props are drawn in "stage units" inside an SVG <g>, origin at the feet / base
 * centre, y up the screen is negative. An average adult is CHARACTER_HEIGHT units tall. The stage scales
 * every character and prop by the same factor, so sizes stay believable next to each other.
 *
 * Determinism: draw from frame numbers only (no Math.random, Date, CSS transitions/animations).
 * Use remotion's random(seedString) for variation.
 */
import type React from "react";
import type {
  CartoonAction,
  CartoonSet,
  CastMember,
  Expression,
  HandheldProp,
  SceneProp,
  Theme,
  TimeOfDay,
} from "@strix/shared";

export type { Expression };
export type Facing = "left" | "right" | "front";

/** Height of an average adult in stage units (feet at y=0, top of head at y=-CHARACTER_HEIGHT). */
export const CHARACTER_HEIGHT = 400;

export type CharacterProps = {
  member: CastMember;
  action: CartoonAction;
  expression: Expression;
  facing: Facing;
  holding?: HandheldProp;
  /** Mouth openness 0..1 this frame (lip sync from the voice); 0 when the actor isn't speaking. */
  mouth: number;
  /** Eyelids 0 (open) .. 1 (closed) this frame. */
  blink: number;
  /** Frames since the scene started, and the scene length. */
  frame: number;
  fps: number;
  durationInFrames: number;
  /** Small per-actor variation (idle sway phase, gesture timing). */
  seed: number;
  theme: Theme;
  /** The set's time of day (e.g. a rim light that turns golden at sunset); packs may ignore it. */
  time?: TimeOfDay;
};

export type PropArtProps = {
  kind: SceneProp;
  frame: number;
  fps: number;
  seed: number;
  theme: Theme;
  time: TimeOfDay;
};

export type HeldPropProps = {
  kind: HandheldProp;
  frame: number;
  fps: number;
  seed: number;
  theme: Theme;
  /** The set's time of day (passed on by the Character); packs may ignore it. */
  time?: TimeOfDay;
};

export type Camera = {
  /** Horizontal pan in stage px (positive: the camera has moved right, so the world shifts left). */
  x: number;
  /** Vertical pan in stage px. */
  y: number;
  /** 1 = none. Zoom is about the stage centre. */
  zoom: number;
};

export type SetProps = {
  set: CartoonSet;
  time: TimeOfDay;
  /** Stage size in px (the whole video frame). */
  width: number;
  height: number;
  /** Where the actors' feet stand, px from the top. Draw the floor/ground so this line is walkable. */
  groundY: number;
  /** Size of an average adult in px at this stage scale (lets a set size doors, tables, windows). */
  personPx: number;
  camera: Camera;
  frame: number;
  fps: number;
  /** Absolute video frame: ambient motion (clouds, water, smoke) continues across scenes on the same set. */
  absFrame: number;
  seed: number;
  theme: Theme;
};

/**
 * How an action moves an actor across the stage. Shared by characters/ (to draw the gait) and stage/
 * (to move the actor), so the legs and the travel agree.
 *  - walk-in / run:  enters from the nearer stage edge and stops at its mark
 *  - walk-out:       starts at its mark and leaves by the nearer edge near the end of the scene
 * `offset` is 0 at the mark and 1 fully off-stage; `gait` says what the legs do this frame.
 */
export function actionTravel(
  action: CartoonAction,
  frame: number,
  fps: number,
  durationInFrames: number,
): { offset: number; gait: "walk" | "run" | null } {
  const ease = (t: number) => 1 - (1 - t) * (1 - t);
  if (action === "walk-in" || action === "run") {
    const len = Math.round((action === "run" ? 0.8 : 1.4) * fps);
    const t = Math.min(1, frame / len);
    return { offset: 1 - ease(t), gait: t < 1 ? (action === "run" ? "run" : "walk") : null };
  }
  if (action === "walk-out") {
    const len = Math.round(1.4 * fps);
    const start = Math.max(Math.round(0.4 * fps), durationInFrames - len - Math.round(0.1 * fps));
    const t = Math.max(0, Math.min(1, (frame - start) / len));
    return { offset: t * t, gait: frame >= start && t < 1 ? "walk" : null };
  }
  return { offset: 0, gait: null };
}

/** Animals are smaller than people: their height as a share of CHARACTER_HEIGHT (stage uses it for bubbles). */
export const KIND_HEIGHT: Record<CastMember["kind"], number> = {
  person: 1,
  owl: 0.55,
  dog: 0.5,
  cat: 0.35,
  bird: 0.25,
};

/**
 * A 2D art pack: everything needed to draw a storyboard in one look. "flat" is cartoon/characters,
 * cartoon/props and cartoon/sets; "stick" and "pixel" live in cartoon/packs/<look>/. The stage composer
 * takes a pack, so every 2D story style shares the same staging, camera, bubbles and overlays.
 */
export type ArtPack = {
  Character: React.FC<CharacterProps>;
  PropArt: React.FC<PropArtProps>;
  HeldProp: React.FC<HeldPropProps>;
  PROP_SIZE: Record<SceneProp, { width: number; height: number }>;
  PROP_LAYER: Record<SceneProp, "back" | "mid" | "front">;
  SetBackdrop: React.FC<SetProps>;
  SetForeground: React.FC<SetProps>;
  /** Draw contact shadows under actors and props (flat: yes; stick: a short ground scribble instead, pack draws it). */
  contactShadows: boolean;
  /** Optional caption/bubble font override for the look (e.g. a hand-written or pixel font). Null: theme fonts. */
  bubbleFont: string | null;
  /**
   * Rest-pose landmarks of a cast member in this look (stage units, feet at 0), for faces, bubbles,
   * close-ups and inserts. Return null (or leave out) to let the stage use its generic proportions.
   */
  metrics?: (member: CastMember) => CharacterMetrics | null;
  /**
   * Art pixels per adult height for pixel looks (pixel: 32). The stage then snaps actor and prop positions
   * to the art-pixel grid (personPx / pixelGrid on screen, anchored at world x = 0 and the ground line) and
   * keeps prop scales whole multiples. Leave out for vector looks.
   */
  pixelGrid?: number;
  /**
   * How strongly the stage tints actors and props with the set's light at sunset / night (sets/setLighting):
   * 1 full (flat), 0.5 mild (pixel, whose sets swap palettes), 0 or left out: none.
   */
  lightTint?: number;
};

/**
 * Where a character's head and hands are at rest, in stage units with the feet at 0 (negative = up).
 * headX is the head centre's offset toward the facing side (mirror it for "left", 0 for "front").
 */
export type CharacterMetrics = {
  headTopY: number;
  headCenterY: number;
  headX: number;
  mouthY: number;
  handY: number;
  halfWidth: number;
  /** Head radius, if the look knows it (else the stage derives it from headTopY / headCenterY). */
  headR?: number;
};
