/**
 * Font families bundled with @strix/video. Pure data (Node-safe): the actual @font-face registration
 * lives in fonts.ts, which only runs inside the Remotion bundle.
 *
 * `Theme.fontDisplay` / `Theme.fontBody` and `BrandKit.font` must be one of these names.
 */
export const FONT_FAMILIES = ["Anton", "Inter", "Space Grotesk"] as const;
export type FontFamilyName = (typeof FONT_FAMILIES)[number];

export type FontInfo = {
  family: FontFamilyName;
  /** Variable-weight range (or a single weight for static fonts). */
  weights: readonly [number, number];
  /** Weight used when this family is the display font. */
  displayWeight: number;
  /** Display copy is set in capitals (Anton is a condensed all-caps-friendly face). */
  displayUppercase: boolean;
  displayLetterSpacingEm: number;
  displayLineHeight: number;
};

export const FONT_INFO: Record<FontFamilyName, FontInfo> = {
  Anton: {
    family: "Anton",
    weights: [400, 400],
    displayWeight: 400,
    displayUppercase: true,
    displayLetterSpacingEm: 0.005,
    displayLineHeight: 1.04,
  },
  Inter: {
    family: "Inter",
    weights: [100, 900],
    displayWeight: 800,
    displayUppercase: false,
    displayLetterSpacingEm: -0.035,
    displayLineHeight: 1.06,
  },
  "Space Grotesk": {
    family: "Space Grotesk",
    weights: [300, 700],
    displayWeight: 700,
    displayUppercase: false,
    displayLetterSpacingEm: -0.035,
    displayLineHeight: 1.04,
  },
};

export const isBundledFont = (name: string): name is FontFamilyName =>
  (FONT_FAMILIES as readonly string[]).includes(name);

/** CSS font-family stack with sensible fallbacks (non-Latin scripts fall back to system fonts). */
export const fontStack = (name: string): string =>
  `"${name.replace(/"/g, "")}", "Inter", system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif`;
