/**
 * Natural colours for the 3D cast (the same palette as the 2D cartoon cast; each look tints them in
 * parts.ts). The theme accent only appears in small details (badges, gems, the owl's bow tie).
 */
import type { CastMember } from "@strix/shared";

export const SKIN: Record<CastMember["skin"], string> = {
  light: "#F6D9C4",
  fair: "#EEC39F",
  tan: "#D9A077",
  brown: "#A86D48",
  dark: "#6D4530",
};

export const HAIR: Record<CastMember["hairColor"], string> = {
  black: "#2E2830",
  brown: "#6E4527",
  blonde: "#E6BE63",
  red: "#BC5428",
  gray: "#9C9AA2",
  white: "#EEEAE3",
};

export const CLOTH: Record<CastMember["outfitColor"], string> = {
  red: "#C8423A",
  blue: "#3F6FB4",
  green: "#4E8D4C",
  purple: "#7B4FA6",
  gold: "#DDA935",
  white: "#EEE9E0",
  brown: "#8B5A39",
  gray: "#8B8F98",
  black: "#37343D",
  orange: "#E37B33",
  teal: "#2C8C8A",
  pink: "#E28AA8",
};

/** A second colour that sits well next to each outfit colour (sashes, scarves, headscarves, ties). */
export const SECOND: Record<CastMember["outfitColor"], string> = {
  red: "#E9C46A",
  blue: "#E9DFC8",
  green: "#D9A43A",
  purple: "#E2B33C",
  gold: "#B6403A",
  white: "#7B4FA6",
  brown: "#C8423A",
  gray: "#C8423A",
  black: "#C8423A",
  orange: "#3C6E9E",
  teal: "#E9C46A",
  pink: "#7B4FA6",
};

export const GOLD = "#E3B23C";
export const STEEL = "#B8C2CE";
export const BRONZE = "#C98F45";
export const LEATHER = "#7A4A2A";
export const CREAM = "#F1E9D8";
export const SHOE = "#3A3238";
export const DENIM = "#46628F";
export const WHITE = "#F3F5F7";
export const SUIT_WHITE = "#EEF1F4";
export const WOOD = "#9A6A42";
export const INK = "#2B2233";

/** Brows: hair colour pulled toward ink so light hair still reads. */
export const browOf = (hair: string, mix: (a: string, b: string, t: number) => string) =>
  mix(hair, INK, 0.45);

export const IRIS: Record<CastMember["hairColor"], string> = {
  black: "#4A2E1C",
  brown: "#5A3A22",
  blonde: "#3E7CB1",
  red: "#4F7A3A",
  gray: "#55708A",
  white: "#55708A",
};
