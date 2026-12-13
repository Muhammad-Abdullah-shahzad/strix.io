import type { SignSpec } from "./signs";
import type { CartoonSet, Theme, TimeOfDay } from "@strix/shared";
import type { Look3D } from "../types";
import type { ShapeKit, V3 } from "./builder";
import type { GlowPoint } from "./glow";

/** Moving part of a set: geometry built once around a local origin, placed per frame. */
export type Dyn = {
  key: string;
  build: (k: ShapeKit) => void;
  /** Transform at time t (seconds of absolute video time). */
  at: (t: number) => { p?: V3; r?: V3; s?: number | V3; visible?: boolean };
  cast?: boolean;
};

export type FlagSpec = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  color: string;
  ry?: number;
  phase?: number;
  /** Hangs from its top edge (banner) instead of flying from a pole. */ hang?: boolean;
};
export type SmokeSpec = { x: number; y: number; z: number; size: number; color?: string; rate?: number };
export type LampSpec = {
  x: number;
  y: number;
  z: number;
  color: string;
  intensity: number;
  distance: number;
  flicker?: boolean;
};
export type WaterSpec = {
  level: number;
  color: string;
  deep: string;
  /** Water covers z < zMax (and |x| < xMax when set). */
  zMax: number;
  zMin?: number;
  xMax?: number;
};

export type GroundSpec = {
  /** Colour of the ground at (x, z); ix/iz are tile indexes (checker patterns). */
  color: (x: number, z: number, ix: number, iz: number) => string;
  height?: (x: number, z: number) => number;
  /** Tile size near the stage (x, z) in metres. */
  tile?: [number, number];
  /** "cell": one colour per tile (paving, planks); "auto": the look decides. */
  mode?: "cell" | "auto";
};

export type SetCtx = {
  look: Look3D;
  set: CartoonSet;
  time: TimeOfDay;
  /** Half the stage width (m): keep |x| < sw, -1 < z < 1.5 clear. */
  sw: number;
  theme: Theme;
  /** Practical lights on (sunset and night). */
  lit: boolean;
  night: boolean;
  /** Things a recipe adds besides static geometry. */
  out: {
    dyn: Dyn[];
    flags: FlagSpec[];
    smoke: SmokeSpec[];
    lamps: LampSpec[];
    halos: GlowPoint[];
    /** Text signs / screens / billboards. */
    signs: SignSpec[];
  };
};

export type SetSpec = {
  ground: GroundSpec;
  water?: WaterSpec;
  clouds?: { count: number; y: number; scale?: number } | null;
  birds?: number;
  fireflies?: number;
  /** Space: no ground fog, a planet in the sky. */
  planet?: boolean;
};

export type SetRecipe = (k: ShapeKit, c: SetCtx) => SetSpec;
