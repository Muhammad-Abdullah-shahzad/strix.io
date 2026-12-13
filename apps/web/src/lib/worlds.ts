import type { Style } from "@strix/shared";

/** One colour per style ("world"), shown only as a small dot next to the style's name (globals.css --world-*). */
const WORLD: Partial<Record<Style, string>> = {
  "kinetic-explainer": "var(--world-kinetic)",
  "cartoon-story": "var(--world-cartoon)",
  "stick-story": "var(--world-stick)",
  "pixel-story": "var(--world-pixel)",
  "blocky-3d": "var(--world-blocky)",
  "lowpoly-3d": "var(--world-lowpoly)",
  "toon-3d": "var(--world-toon)",
};

export function worldColor(style: Style): string {
  return WORLD[style] ?? "var(--muted-foreground)";
}
