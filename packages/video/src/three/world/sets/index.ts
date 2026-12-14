import type { Collider } from "../builder";
import type * as THREE from "three";
import type { CartoonSet, Theme, TimeOfDay } from "@strix/shared";
import type { Look3D } from "../../types";
import { ShapeKit } from "../builder";
import { buildGround } from "../ground";
import type { SetCtx, SetRecipe, SetSpec } from "../types";
import { bedroom, cafe, gym, kitchen, shop } from "./everyday";
import { classroom, factory, home, lab, office, palace, space } from "./indoor";
import {
  ancientCity,
  battlefield,
  countryside,
  desert,
  forest,
  harbor,
  market,
  modernCity,
  mountains,
  ocean,
  village,
} from "./outdoor";

export const SET_RECIPES: Record<CartoonSet, SetRecipe> = {
  "ancient-city": ancientCity,
  palace,
  battlefield,
  countryside,
  village,
  desert,
  ocean,
  harbor,
  forest,
  mountains,
  market,
  "modern-city": modernCity,
  office,
  classroom,
  lab,
  factory,
  space,
  home,
  bedroom,
  kitchen,
  cafe,
  gym,
  shop,
};

export type BuiltSet = {
  spec: SetSpec;
  out: SetCtx["out"];
  ground: THREE.BufferGeometry;
  /** Casts and receives shadows. */
  solid: THREE.BufferGeometry | null;
  /** Receives only (walls, ceilings, far scenery). */
  shell: THREE.BufferGeometry | null;
  /** Unlit. */
  glow: THREE.BufferGeometry | null;
  /** Boxes of the solids and walls near the stage (shot cameras keep clear of them). */
  colliders: Collider[];
};

/** Run a set recipe for a look and time of day and merge its static geometry. Pure; heavy (memoise). */
const cache = new Map<string, BuiltSet>();

/** buildSet, cached (the world and the shot cameras share one build). */
export function buildSetCached(
  look: Look3D,
  set: CartoonSet,
  time: TimeOfDay,
  sw: number,
  theme: Theme,
  seed: number,
): BuiltSet {
  const key = `${look}|${set}|${time}|${sw.toFixed(3)}|${theme.accent}|${theme.accentAlt}|${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const built = buildSet(look, set, time, sw, theme, seed);
  if (cache.size > 12) cache.delete(cache.keys().next().value as string);
  cache.set(key, built);
  return built;
}

export function buildSet(
  look: Look3D,
  set: CartoonSet,
  time: TimeOfDay,
  sw: number,
  theme: Theme,
  seed: number,
): BuiltSet {
  const k = new ShapeKit(look, `${set}:${seed}`);
  const ctx: SetCtx = {
    look,
    set,
    time,
    sw,
    theme,
    lit: time !== "day",
    night: time === "night",
    out: { dyn: [], flags: [], smoke: [], lamps: [], halos: [], signs: [] },
  };
  const spec = SET_RECIPES[set](k, ctx);
  return {
    spec,
    out: ctx.out,
    ground: buildGround(spec.ground, look, seed),
    solid: k.solid.vertexCount ? k.solid.build() : null,
    shell: k.shellB.vertexCount ? k.shellB.build() : null,
    glow: k.glowCount ? k.glowB.build() : null,
    colliders: k.colliders,
  };
}
