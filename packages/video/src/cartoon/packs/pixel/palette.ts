/**
 * Pixel-story palettes: a small, fixed set of hand-picked ramps (dark, base, light) for skin, hair, cloth
 * and materials, plus time-of-day palette swaps for sets. Original colours, picked for this pack.
 */
import type { CastMember, TimeOfDay } from "@strix/shared";
import { cid } from "./raster";

/** Sprite outline (dark violet-black). */
export const INK = "#211A2C";
export const INK_ID = cid(INK);

export type Ramp = { d: string; b: string; l: string };
const ramp = (d: string, b: string, l: string): Ramp => ({ d, b, l });

export const SKIN: Record<CastMember["skin"], Ramp> = {
  light: ramp("#E2AE96", "#F8D8C4", "#FFEDE2"),
  fair: ramp("#D49A74", "#EFC19C", "#FAD9BC"),
  tan: ramp("#B4794C", "#D79E6A", "#EDBC88"),
  brown: ramp("#7E4A2A", "#A56A40", "#C2875A"),
  dark: ramp("#4A2A1A", "#6C4028", "#8A5838"),
};

export const HAIR: Record<CastMember["hairColor"], Ramp> = {
  black: ramp("#16121E", "#2C2636", "#4A4258"),
  brown: ramp("#43261A", "#6A4028", "#8E5C38"),
  blonde: ramp("#B98A2E", "#E3BC56", "#F7E08E"),
  red: ramp("#86301C", "#BC4C26", "#E07440"),
  gray: ramp("#6C6A76", "#9896A2", "#C6C4CE"),
  white: ramp("#B4B2C2", "#E2E0EA", "#FFFFFF"),
};

/** Brow colour per hair colour (darker so a 1-pixel brow still reads). */
export const BROW: Record<CastMember["hairColor"], string> = {
  black: "#16121E",
  brown: "#3A2016",
  blonde: "#8A6224",
  red: "#6E2414",
  gray: "#56545E",
  white: "#8A889A",
};

export const CLOTH: Record<CastMember["outfitColor"], Ramp> = {
  red: ramp("#8E2232", "#C8383E", "#EA6A5A"),
  blue: ramp("#253F86", "#3A64C4", "#6A94EA"),
  green: ramp("#1E6A3A", "#2F9A4C", "#62C46A"),
  purple: ramp("#4C2678", "#7440AE", "#9E6CD2"),
  gold: ramp("#A86A12", "#DCA22C", "#F6D262"),
  white: ramp("#B6B2BE", "#E8E6EC", "#FFFFFF"),
  brown: ramp("#5A3820", "#86583A", "#A87C56"),
  gray: ramp("#4E525C", "#767C88", "#A2A8B2"),
  black: ramp("#18161E", "#2E2C38", "#4A4856"),
  orange: ramp("#AE4A16", "#E2762A", "#F8A456"),
  teal: ramp("#16615E", "#25928C", "#52C2B6"),
  pink: ramp("#A8426E", "#DC6E9C", "#F4A0C2"),
};

export const MAT = {
  steel: ramp("#5E6676", "#9AA4B4", "#DCE2EA"),
  gold: ramp("#A2661A", "#E6AE30", "#FFE47A"),
  wood: ramp("#5A3620", "#8A5A34", "#B4804E"),
  darkwood: ramp("#3A2418", "#5C3A26", "#7E5436"),
  leather: ramp("#4E2E1C", "#7A4A2A", "#9E6A40"),
  stone: ramp("#6E6A72", "#9C98A0", "#C8C4CA"),
  sand: ramp("#B89458", "#DCC07C", "#F2DCA2"),
  cream: ramp("#BCAE8C", "#EAE0C6", "#FFF8E8"),
  paper: ramp("#C8B48A", "#EEE0BC", "#FFF6DE"),
  glass: ramp("#5A8AA8", "#9CD0E6", "#E6F8FF"),
  denim: ramp("#283E66", "#3E5C8E", "#5E7EAE"),
  white: ramp("#AEB6C4", "#E2E8EE", "#FFFFFF"),
  red: ramp("#7E1E26", "#B8303A", "#E25A5A"),
  green: ramp("#2A5A26", "#3E8236", "#64AA4E"),
  leaf: ramp("#1E4A2A", "#2E6E36", "#4E9A44"),
  fire: ramp("#D2401E", "#F59A24", "#FFE27A"),
  water: ramp("#1E4E8A", "#2E78B8", "#7CC4E8"),
  dark: ramp("#1A1622", "#2C2834", "#46404E"),
} as const;

export const MOUTH = "#4A1A24";
export const TONGUE = "#D0606A";
export const WHITE = "#FFFFFF";
export const BLUSH = "#F08A8A";
export const TEAR = "#8ED8FF";

/* ---------------------------------------------------------------- colour maths */

const toRgb = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "");
  const n = parseInt(
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h.slice(0, 6),
    16,
  );
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (r: number, g: number, b: number): string =>
  "#" +
  [r, g, b]
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase();

export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = toRgb(a);
  const [r2, g2, b2] = toRgb(b);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

export const darken = (c: string, t: number): string => mix(c, "#140E1E", t);
export const lighten = (c: string, t: number): string => mix(c, "#FFFFFF", t);

/** Desaturate toward grey of the same luma. */
export function desat(c: string, t: number): string {
  const [r, g, b] = toRgb(c);
  const y = 0.3 * r + 0.59 * g + 0.11 * b;
  return toHex(r + (y - r) * t, g + (y - g) * t, b + (y - b) * t);
}

/* ---------------------------------------------------------------- time of day */

/**
 * Palette swap for land, buildings and props: day keeps the colour, sunset warms and darkens it a little,
 * night turns it to cool blue shadows. Lights (lamps, windows, fire) don't go through this.
 */
const TOD_CACHE = new Map<string, string>();
export function tod(c: string, time: TimeOfDay): string {
  if (time === "day") return c;
  const k = c + time;
  const hit = TOD_CACHE.get(k);
  if (hit) return hit;
  let out: string;
  if (time === "sunset") out = mix(mix(c, "#FF8A5A", 0.16), "#3A1E3A", 0.2);
  else out = mix(desat(c, 0.45), "#18224A", 0.58);
  TOD_CACHE.set(k, out);
  return out;
}

/** Same as tod but for a ramp. */
export const todRamp = (r: Ramp, time: TimeOfDay): Ramp => ({
  d: tod(r.d, time),
  b: tod(r.b, time),
  l: tod(r.l, time),
});

/** Sky bands, top to horizon. */
export const SKY: Record<TimeOfDay, readonly string[]> = {
  day: ["#3E74D0", "#5A92E2", "#7CB2EE", "#A4D0F4", "#CCE8F8"],
  sunset: ["#2A2A66", "#5A3478", "#A2487E", "#E2705E", "#F8B062"],
  night: ["#070A1C", "#0C1430", "#142046", "#1E2E5C", "#2A3E6E"],
};

/** Warm light colour at a time (windows, lamps) and whether lights are on. */
export const LIGHT = { on: "#FFD86A", glow: "#FFB848", dim: "#C89A4A" };
export const lightsOn = (time: TimeOfDay): boolean => time !== "day";
