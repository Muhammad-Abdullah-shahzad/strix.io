/**
 * Colours for the cast (natural tones; the theme accent only appears in small details).
 * Art direction (docs/decisions/phase-2.md §2): ink outline #2B2233 at 4 units, flat base + one shadow
 * tone (base mixed 18% toward ink) away from an upper-left light, + one small highlight.
 */
import type { CastMember } from "@strix/shared";
import { mix } from "../../lib/color";

export const INK = "#2B2233";
/** Outline width on characters (stage units). Small facial features use FINE. */
export const LINE = 4;
export const FINE = 3;

/** Shadow tone of a base colour. */
export const shadeOf = (c: string): string => mix(c, INK, 0.18);
/** Highlight tone of a base colour. */
export const lightOf = (c: string, t = 0.35): string => mix(c, "#FFFFFF", t);

export const SKIN: Record<CastMember["skin"], string> = {
  light: "#F8DCC8",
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

/** Cloth colours: natural, slightly muted versions of the 12 named colours. */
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

/** A second cloth colour that sits well next to each outfit colour (scarves, sashes, headscarves, crests). */
export const SECOND: Record<CastMember["outfitColor"], string> = {
  red: "#E9C46A",
  blue: "#E9DFC8",
  green: "#D9A43A",
  purple: "#E2B33C",
  gold: "#B6403A",
  white: "#3F6FB4",
  brown: "#C8423A",
  gray: "#C8423A",
  black: "#C8423A",
  orange: "#3C6E9E",
  teal: "#E9C46A",
  pink: "#7B4FA6",
};

export const GOLD = "#E3B23C";
export const GOLD_DARK = "#B07F1E";
export const STEEL = "#AEB8C4";
export const BRONZE = "#C98F45";
export const LEATHER = "#7A4A2A";
export const CREAM = "#F1E9D8";
export const SHOE_DARK = "#2F2A33";
export const DENIM = "#46628F";
export const WHITE_CLOTH = "#F3F5F7";
export const MOUTH_IN = "#5B1F2A";
export const TONGUE = "#E2716F";
export const BLUSH = "#E8806C";
export const EYE_WHITE = "#FFFFFF";

/** Darker version of a hair colour for brows (light hair needs a darker brow to read). */
export const browOf = (hair: string): string => mix(hair, INK, 0.35);
