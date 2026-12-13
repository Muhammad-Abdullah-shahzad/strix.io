import type { Theme } from "./composition";

/**
 * Starter palettes: dark-first, one strong accent each. packages/video may tune these values.
 * The engine picks one per video (seeded) unless a brand kit overrides colours.
 */
export const THEMES: readonly Theme[] = [
  {
    id: "ember",
    background: "#0B0B0F",
    backgroundAlt: "#1A1014",
    surface: "#17171D",
    text: "#F7F5F2",
    textMuted: "#A6A3AD",
    accent: "#FF5A1F",
    accentAlt: "#FFB347",
    fontDisplay: "Anton",
    fontBody: "Inter",
  },
  {
    id: "electric",
    background: "#070A14",
    backgroundAlt: "#0E1630",
    surface: "#111A33",
    text: "#F2F5FF",
    textMuted: "#9AA6C7",
    accent: "#4D7CFF",
    accentAlt: "#7CF3FF",
    fontDisplay: "Anton",
    fontBody: "Inter",
  },
  {
    id: "acid",
    background: "#0A0C0A",
    backgroundAlt: "#121A10",
    surface: "#151A14",
    text: "#F4F8EE",
    textMuted: "#A3AE9B",
    accent: "#C6FF3D",
    accentAlt: "#5CFFB0",
    fontDisplay: "Space Grotesk",
    fontBody: "Inter",
  },
  {
    id: "royal",
    background: "#0C0912",
    backgroundAlt: "#1B1230",
    surface: "#1A1426",
    text: "#F8F4FF",
    textMuted: "#B1A6C9",
    accent: "#B07CFF",
    accentAlt: "#FF7CC8",
    fontDisplay: "Anton",
    fontBody: "Inter",
  },
  {
    id: "gold",
    background: "#0D0B07",
    backgroundAlt: "#1E170B",
    surface: "#1B1710",
    text: "#FFF8EA",
    textMuted: "#BBAE93",
    accent: "#F5B82E",
    accentAlt: "#FF6B3D",
    fontDisplay: "Space Grotesk",
    fontBody: "Inter",
  },
];
