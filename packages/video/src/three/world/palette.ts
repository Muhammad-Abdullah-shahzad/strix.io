/**
 * Light and sky per time of day, tuned per look. Colours are sRGB hex; intensities are three.js
 * physical units (a surface facing a light of intensity π shows its own colour).
 */
import type * as THREE from "three";
import type { CartoonSet, TimeOfDay } from "@strix/shared";
import type { Look3D } from "../types";

export type V3 = [number, number, number];

export type Lighting = {
  sky: { top: string; mid: string; horizon: string; bottom: string };
  fog: { color: string; near: number; far: number } | null;
  /** Key light: direction it comes from (world, not normalised), colour, intensity. */
  key: { from: V3; color: string; intensity: number };
  hemi: { sky: string; ground: string; intensity: number };
  /** Soft front fill (no shadows) so faces read at night and indoors. */
  fill: { color: string; intensity: number };
  /** Visible disc in the sky (sun or moon), direction it sits in. */
  disc: { kind: "sun" | "moon"; color: string; dir: V3; size: number; glow: number } | null;
  stars: number;
  /** Practical lights (windows, lamps, torches) are on. */
  lightsOn: boolean;
  shadow: { radius: number };
};

const OUTDOOR: Record<TimeOfDay, Lighting> = {
  day: {
    sky: { top: "#3F8FE0", mid: "#7DBCF0", horizon: "#CDEBFA", bottom: "#BFDDEB" },
    fog: { color: "#C9E6F6", near: 30, far: 170 },
    key: { from: [-6, 9, 7], color: "#FFF3DE", intensity: 2.5 },
    hemi: { sky: "#CFE6FF", ground: "#9C8A66", intensity: 1.45 },
    fill: { color: "#FFFFFF", intensity: 0.15 },
    disc: null,
    stars: 0,
    lightsOn: false,
    shadow: { radius: 3 },
  },
  sunset: {
    sky: { top: "#2D3B7A", mid: "#B65F86", horizon: "#FFB36E", bottom: "#E59A72" },
    fog: { color: "#EFA27E", near: 24, far: 150 },
    key: { from: [-10, 3.6, 4.5], color: "#FFB27A", intensity: 2.6 },
    hemi: { sky: "#F2B49C", ground: "#5B4152", intensity: 1.2 },
    fill: { color: "#9FA8FF", intensity: 0.25 },
    disc: { kind: "sun", color: "#FFE0A0", dir: [-0.42, 0.075, -1], size: 9, glow: 1 },
    stars: 0.15,
    lightsOn: true,
    shadow: { radius: 4 },
  },
  night: {
    sky: { top: "#04071A", mid: "#0E1A40", horizon: "#24386E", bottom: "#141F3C" },
    fog: { color: "#2A3D72", near: 22, far: 140 },
    key: { from: [6, 9, 5], color: "#A9C0FF", intensity: 1.2 },
    hemi: { sky: "#6A80C8", ground: "#27325A", intensity: 1.25 },
    fill: { color: "#FFD8A8", intensity: 0.45 },
    disc: { kind: "moon", color: "#F3F1E2", dir: [0.38, 0.32, -1], size: 5.5, glow: 0.6 },
    stars: 1,
    lightsOn: true,
    shadow: { radius: 3 },
  },
};

/** Indoors: light from windows and ceiling lamps; the sky only shows through the windows. */
const INDOOR: Record<TimeOfDay, Lighting> = {
  day: {
    ...OUTDOOR.day,
    fog: null,
    key: { from: [-5, 8, 6], color: "#FFF6E8", intensity: 1.9 },
    hemi: { sky: "#F4F1EA", ground: "#8A7A66", intensity: 1.75 },
    fill: { color: "#FFFFFF", intensity: 0.3 },
  },
  sunset: {
    ...OUTDOOR.sunset,
    fog: null,
    key: { from: [-8, 4.5, 5], color: "#FFBE8A", intensity: 2.0 },
    hemi: { sky: "#F7D2B8", ground: "#6B5160", intensity: 1.45 },
    fill: { color: "#FFE2C4", intensity: 0.35 },
    disc: null,
  },
  night: {
    ...OUTDOOR.night,
    fog: null,
    key: { from: [-4, 9, 5], color: "#FFD9A6", intensity: 1.35 },
    hemi: { sky: "#8E8AA8", ground: "#3A3040", intensity: 1.2 },
    fill: { color: "#FFD3A0", intensity: 0.45 },
    disc: null,
  },
};

/** The moon: black sky always; time of day sets the sun angle and the planet glow. */
const SPACE: Record<TimeOfDay, Lighting> = {
  day: {
    sky: { top: "#02030A", mid: "#060A1C", horizon: "#121A38", bottom: "#0A0E1E" },
    fog: null,
    key: { from: [-7, 8, 6], color: "#FFFFFF", intensity: 3.0 },
    hemi: { sky: "#5D6B9E", ground: "#2A2A33", intensity: 0.9 },
    fill: { color: "#C8D4FF", intensity: 0.2 },
    disc: { kind: "sun", color: "#FFFFFF", dir: [-0.6, 0.55, -1], size: 3, glow: 0.7 },
    stars: 1,
    lightsOn: false,
    shadow: { radius: 2 },
  },
  sunset: {
    sky: { top: "#03020C", mid: "#140A26", horizon: "#3A1E48", bottom: "#140A1E" },
    fog: null,
    key: { from: [-10, 3, 3], color: "#FFC59A", intensity: 2.6 },
    hemi: { sky: "#7A5A9E", ground: "#2A2030", intensity: 0.9 },
    fill: { color: "#B0A0FF", intensity: 0.3 },
    disc: { kind: "sun", color: "#FFD9B0", dir: [-0.7, 0.06, -1], size: 3.5, glow: 1 },
    stars: 1,
    lightsOn: true,
    shadow: { radius: 3 },
  },
  night: {
    sky: { top: "#010108", mid: "#03061A", horizon: "#0B1430", bottom: "#05070F" },
    fog: null,
    key: { from: [6, 8, 5], color: "#9FC2FF", intensity: 1.3 },
    hemi: { sky: "#3A4C88", ground: "#15151E", intensity: 0.95 },
    fill: { color: "#FFD3A0", intensity: 0.4 },
    disc: null,
    stars: 1,
    lightsOn: true,
    shadow: { radius: 3 },
  },
};

export const INDOOR_SETS: ReadonlySet<CartoonSet> = new Set([
  "palace",
  "office",
  "classroom",
  "lab",
  "factory",
  "home",
  "bedroom",
  "kitchen",
  "cafe",
  "gym",
  "shop",
]);

/** Fog tuned per look: lowpoly gets the gentle atmosphere, blocky stays crisp. */
const FOG_SCALE: Record<Look3D, number> = { blocky: 1.5, lowpoly: 0.8, toon: 1.15 };

export function lightingFor(set: CartoonSet, time: TimeOfDay, look: Look3D): Lighting {
  const base = set === "space" ? SPACE[time] : INDOOR_SETS.has(set) ? INDOOR[time] : OUTDOOR[time];
  const k = FOG_SCALE[look];
  let fog = base.fog ? { ...base.fog, near: base.fog.near * k, far: base.fog.far * k } : null;
  // Forest and mountains: denser mist.
  if (fog && set === "forest") fog = { ...fog, near: fog.near * 0.5, far: fog.far * 0.6 };
  if (fog && set === "mountains") fog = { ...fog, near: fog.near * 1.4, far: fog.far * 1.6 };
  let sky = base.sky;
  if (look === "blocky" && time === "day" && set !== "space")
    sky = { top: "#3C9BF5", mid: "#72C2FA", horizon: "#C8EEFF", bottom: "#B8E0F2" };
  if (look === "toon" && time === "day" && set !== "space")
    sky = { top: "#4A9BEA", mid: "#8ACBF5", horizon: "#D9F1FB", bottom: "#C5E6F2" };
  if (look === "lowpoly" && time === "day" && set !== "space")
    sky = { top: "#5C9FD8", mid: "#9CCBE9", horizon: "#E3F0F2", bottom: "#D3E5E8" };
  return { ...base, sky, fog };
}

/** Theme-independent named colours used by the sets (sRGB). */
export const C = {
  grass: "#6FAE4C",
  grassDark: "#4F8E3A",
  grassLight: "#8CC560",
  dirt: "#A9825A",
  dirtDark: "#8A6644",
  sand: "#E8CF95",
  sandDark: "#D6B677",
  stone: "#CFC6B4",
  stoneDark: "#A99F8D",
  marble: "#EDE8DF",
  terracotta: "#C9663E",
  wood: "#9A6A3E",
  woodDark: "#6E4A2B",
  woodLight: "#C49A64",
  plaster: "#EFE3C8",
  white: "#F4F2EC",
  rock: "#8E8C88",
  rockDark: "#6C6A68",
  snow: "#F4F8FC",
  water: "#3A9AC8",
  waterDeep: "#1E6E9E",
  leaf: "#4E9A3A",
  leafDark: "#3A7A2E",
  pine: "#2F6E44",
  thatch: "#D2A955",
  roofRed: "#B84A3A",
  brick: "#B5603F",
  concrete: "#B7B6B2",
  asphalt: "#4A4B50",
  metal: "#9AA3AD",
  metalDark: "#5E6670",
  glassDay: "#7FA8C8",
  warm: "#FFC46B",
  ink: "#2B2233",
  gold: "#E8B940",
  cream: "#F3E9D2",
} as const;

const hsl = { h: 0, s: 0, l: 0 };
/** Saturation multiplier / offset and shadow lift per look (the "grade", baked into albedo). */
const GRADE: Record<Look3D, { sat: number; add: number; lift: number }> = {
  // Toy-bright: strong vibrance, lifted darks (the reference's pastel, high-key worlds).
  blocky: { sat: 1.32, add: 0.07, lift: 0.07 },
  lowpoly: { sat: 1.08, add: 0.02, lift: 0.02 },
  toon: { sat: 1.15, add: 0.04, lift: 0.04 },
};

/** Grade an albedo for a look, in place (near-greys stay neutral). */
export function gradeColor(look: Look3D, c: THREE.Color): THREE.Color {
  const g = GRADE[look];
  c.getHSL(hsl);
  const s = hsl.s < 0.06 ? hsl.s : Math.min(1, hsl.s * g.sat + g.add);
  const l = g.lift + hsl.l * (1 - g.lift);
  return c.setHSL(hsl.h, s, l);
}
