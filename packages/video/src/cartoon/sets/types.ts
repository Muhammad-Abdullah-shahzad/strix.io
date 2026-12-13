import type { Drawn } from "./anim";
import type { Ctx } from "./shapes";

/** What a set draws, per parallax layer. Static parts are built once (memoised); functions animate. */
export type Built = {
  sky: Drawn;
  far?: Drawn;
  mid?: Drawn;
  ground: Drawn;
  /** In front of the actors (SetForeground). Keep it out of the middle 70% of the width. */
  fore?: Drawn;
  /** Override parallax depths (interiors keep the back wall closer to the floor). */
  depth?: { far?: number; mid?: number };
  /**
   * Lowest y (px, layer coordinates) each back layer needs to paint, when a nearer layer is opaque below it
   * for every camera move (interiors: the view outside only shows through the windows). Saves raster work.
   * Unset = paint to the bottom of the world box.
   */
  clip?: { sky?: number; far?: number; mid?: number };
};

export type SetBuilder = (c: Ctx) => Built;
