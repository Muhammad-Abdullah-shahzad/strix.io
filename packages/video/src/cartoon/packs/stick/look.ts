/** Colours of the cinematic stick look (characters and props). Sets have their own mood palettes (sets.tsx). */
import type { CastMember } from "@strix/shared";

export type CartoonColor = CastMember["outfitColor"];

/** Figure ink: near-black body, and a dark purple-grey for the far arm and leg (depth). */
export const INK = "#0C0B10";
export const INK_FAR = "#26212E";
/** Face features. */
export const FACE = "#F7F2EA";

/** Garment colours (one strong colour per character). */
export const COLORS: Record<CartoonColor, string> = {
  red: "#D64A33",
  blue: "#3A6EA5",
  green: "#3FB950",
  purple: "#8A5AD6",
  gold: "#F2C21A",
  white: "#ECE8E1",
  brown: "#8E5B3A",
  gray: "#7C7F87",
  black: "#2E2C33",
  orange: "#EE7A2B",
  teal: "#22A89A",
  pink: "#F29AC0",
};

/** Hair reads as silhouette; light colours keep a dark hint of their hue. */
export const HAIR: Record<CastMember["hairColor"], string> = {
  black: INK,
  brown: "#1E1410",
  blonde: "#6E5520",
  red: "#5E2414",
  gray: "#4A4A52",
  white: "#6D6D76",
};

export const GOLD = "#F2C21A";
export const GOLD_DEEP = "#C98F12";
export const STEEL = "#A9B1BC";
export const WOOD = "#7A4E2E";
export const WOOD_DARK = "#4E3020";
export const LEAF = "#3E8E4A";
export const FLAME = "#FF8A2A";
export const FLAME_CORE = "#FFE08A";
export const GLASS = "#9FD3F0";
export const PARCHMENT = "#E9D3A2";
export const STONE = "#8C8479";
export const TEAR = "#7CC4FF";
export const ANGER = "#FF5A4A";
