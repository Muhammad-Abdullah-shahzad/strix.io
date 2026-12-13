import type { Theme } from "@strix/shared";
import { FONT_INFO, fontStack, isBundledFont } from "../font-families";

/** Everything needed to measure and render a run of text consistently. */
export type TypeSpec = {
  fontFamily: string;
  fontWeight: number;
  letterSpacingEm: number;
  /** Line height multiplier. */
  lineHeight: number;
  uppercase: boolean;
};

/** Display face of a theme (titles, numbers, bold captions). */
export function displayType(theme: Theme, overrides: Partial<TypeSpec> = {}): TypeSpec {
  const info = isBundledFont(theme.fontDisplay) ? FONT_INFO[theme.fontDisplay] : FONT_INFO.Inter;
  return {
    fontFamily: fontStack(theme.fontDisplay),
    fontWeight: info.displayWeight,
    letterSpacingEm: info.displayLetterSpacingEm,
    lineHeight: info.displayLineHeight,
    uppercase: info.displayUppercase,
    ...overrides,
  };
}

/** Body face of a theme (labels, bullets, quotes). */
export function bodyType(theme: Theme, weight = 600, overrides: Partial<TypeSpec> = {}): TypeSpec {
  return {
    fontFamily: fontStack(theme.fontBody),
    fontWeight: weight,
    letterSpacingEm: -0.012,
    lineHeight: 1.22,
    uppercase: false,
    ...overrides,
  };
}

/** Small spaced-out label (kicker chips, axis labels). */
export function labelType(theme: Theme, overrides: Partial<TypeSpec> = {}): TypeSpec {
  return bodyType(theme, 700, { letterSpacingEm: 0.14, lineHeight: 1.1, uppercase: true, ...overrides });
}

/** Whether the display font is the condensed Anton (it needs bigger sizes to feel equally heavy). */
export const isCondensedDisplay = (theme: Theme) => theme.fontDisplay === "Anton";

export const cssType = (t: TypeSpec, fontSize: number) => ({
  fontFamily: t.fontFamily,
  fontWeight: t.fontWeight,
  fontSize,
  letterSpacing: `${t.letterSpacingEm}em`,
  lineHeight: t.lineHeight,
});

export const applyCase = (text: string, t: TypeSpec) => (t.uppercase ? text.toUpperCase() : text);
