/**
 * Contract for the 3D story renderer (styles blocky-3d, lowpoly-3d, toon-3d). It draws the same
 * Storyboard as cartoon-story (packages/shared/src/cartoon.ts), in 3D with @remotion/three
 * (React Three Fiber). Owned by the lead; each folder implements one side:
 *   world/       <World3D>     the set: ground, buildings, sky, lights for a time of day
 *   characters/  <Character3D> one cast member doing one action
 *   props/       <Prop3D>, <HeldProp3D>, PROP3D_SIZE, PROP3D_LAYER
 *   stage/       <Scene3D>     puts a scene together: canvas, camera, world, props, actors, 2D bubbles/overlay
 *
 * Units: metres, y up, ground plane at y = 0. Actors stand on the line z = 0, at x = (STAGE_X[pos] - 0.5)
 * × stage width (stage/ decides the width per frame shape). The camera looks toward -z; "back" props sit at
 * z < 0, "front" props at z > 0. A person faces +z (toward the camera) when facing "front"; "left"/"right"
 * turn them about 60° toward that side of the screen.
 *
 * Everything is built from code (three.js primitives, ExtrudeGeometry, LatheGeometry, custom
 * BufferGeometry): no model, texture or image files. Deterministic: frame maths + remotion random().
 * Materials: MeshStandardMaterial / MeshToonMaterial / MeshLambertMaterial; keep draw calls low (merge or
 * instance repeated pieces), shadows from one directional light at most.
 */
import type React from "react";
// Brings in React Three Fiber's JSX elements (<mesh>, <group>, ...) for the whole package.
import type {} from "@react-three/fiber";
import type {
  CartoonAction,
  CartoonSet,
  CastMember,
  Expression,
  HandheldProp,
  SceneProp,
  Seat,
  StoryLook,
  Theme,
  TimeOfDay,
} from "@strix/shared";

export type Look3D = Extract<StoryLook, "blocky" | "lowpoly" | "toon">;
export const is3DLook = (look: StoryLook | undefined): look is Look3D =>
  look === "blocky" || look === "lowpoly" || look === "toon";

/** Height of an average adult in metres (feet at y = 0). Children, elders and animals scale from it. */
export const PERSON_HEIGHT_M = 1.7;

/**
 * The three looks share geometry rules:
 *  - blocky:  everything is boxes (avatars with cube heads, block limbs, studded/voxel world), bright toy colours
 *  - lowpoly: faceted shapes with flatShading, few segments, soft pastel-to-natural palette, gentle fog
 *  - toon:    smooth rounded shapes, big heads and eyes, MeshToonMaterial with 3-step shading, outlines optional
 */
export type Character3DProps = {
  look: Look3D;
  member: CastMember;
  action: CartoonAction;
  expression: Expression;
  facing: "left" | "right" | "front";
  holding?: HandheldProp;
  /** Furniture the character sits on while doing the action (drawn with the character). */
  seat?: Seat;
  /** Mouth openness 0..1 (lip sync); 0 when not speaking. */
  mouth: number;
  /** 0 open .. 1 closed. */
  blink: number;
  frame: number;
  fps: number;
  durationInFrames: number;
  seed: number;
  theme: Theme;
};

export type Prop3DProps = {
  look: Look3D;
  kind: SceneProp;
  frame: number;
  fps: number;
  seed: number;
  theme: Theme;
  time: TimeOfDay;
  /** How full a pile is, 0..1 (piles stack up item by item as they grow); 1 when omitted. */
  fill?: number;
};

/** Grip point at the origin, the item pointing up (+y). */
export type HeldProp3DProps = {
  look: Look3D;
  kind: HandheldProp;
  frame: number;
  fps: number;
  seed: number;
  theme: Theme;
};

export type World3DProps = {
  look: Look3D;
  set: CartoonSet;
  time: TimeOfDay;
  /** Half the stage width in metres: keep the strip |x| < stageHalfWidth, -1 < z < 1.5 clear and walkable. */
  stageHalfWidth: number;
  frame: number;
  fps: number;
  /** Ambient motion continues across scenes on the same set. */
  absFrame: number;
  seed: number;
  theme: Theme;
};

/** Look-specific parts, so stage/ can draw any look with one composer. */
export type Kit3D = {
  Character: React.FC<Character3DProps>;
  Prop: React.FC<Prop3DProps>;
  HeldProp: React.FC<HeldProp3DProps>;
  /** Natural footprint (width × depth) and height in metres at size "medium". */
  PROP_SIZE: Record<SceneProp, { width: number; depth: number; height: number }>;
  PROP_LAYER: Record<SceneProp, "back" | "mid" | "front">;
};

/** Where a character's head top and mouth are (for 2D bubbles projected from 3D), as a share of PERSON_HEIGHT_M. */
export const KIND_HEIGHT_3D: Record<CastMember["kind"], number> = {
  person: 1,
  owl: 0.45,
  dog: 0.45,
  cat: 0.3,
  bird: 0.2,
};
