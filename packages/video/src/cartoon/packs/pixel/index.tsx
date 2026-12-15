import type { CastMember } from "@strix/shared";
import type { ArtPack, CharacterMetrics } from "../../types";
import { animalMarks } from "./animals";
import { PixelSetBackdrop, PixelSetForeground } from "./backdrop";
import { PixelCharacter, PX } from "./character";
import { personRows } from "./person";
import { PixelHeldProp, PixelPropArt, PROP_LAYER, PROP_SIZE } from "./props";

/**
 * The pixel-story look: original 16-bit-era pixel art on one art-pixel grid (an adult is 32 art pixels
 * tall; sets use personPx / 32 so actors, props and places share the grid). Sprites, props and places are
 * all drawn in code (pixel grids → one crisp SVG path per colour).
 */
export const PIXEL_PACK: ArtPack = {
  Character: PixelCharacter,
  PropArt: PixelPropArt,
  HeldProp: PixelHeldProp,
  PROP_SIZE,
  PROP_LAYER,
  SetBackdrop: PixelSetBackdrop,
  SetForeground: PixelSetForeground,
  /** The pack draws its own flat pixel contact shadows (two dark rows under feet and prop bases). */
  contactShadows: false,
  bubbleFont: null,
  pixelGrid: 32,
  // Pixel sets swap their own palettes for sunset / night; the sprites get a mild tint to sit in them.
  lightTint: 0.5,
  metrics: pixelMetrics,
};

/** Rows that headwear adds above the 11-row head (stage estimate). */
const WEAR_ROWS: Partial<Record<CastMember["headwear"], number>> = {
  crown: 3,
  laurel: 2,
  helmet: 2,
  "space-helmet": 3,
  hat: 2,
  "hard-hat": 2,
  turban: 2,
};

/** People: head = the top 11 rows under a 1-row outline. Animals: landmarks of the drawn idle sprite. Stage units, feet at 0. */
function pixelMetrics(m: CastMember): CharacterMetrics | null {
  if (m.kind !== "person") {
    const a = animalMarks(m);
    return {
      headTopY: a.top * PX,
      headCenterY: a.cy * PX,
      headX: m.kind === "owl" ? 0 : a.x * PX,
      mouthY: a.mouth * PX,
      handY: a.hand * PX,
      halfWidth: a.half * PX,
      headR: a.r * PX,
    };
  }
  const rows = personRows(m.build);
  const cy = -(rows - 6.5) * PX;
  return {
    headTopY: -(rows + (WEAR_ROWS[m.headwear] ?? 0)) * PX,
    headCenterY: cy,
    headX: 0,
    mouthY: cy + 2.5 * PX,
    handY: -(rows - 18) * PX,
    halfWidth: 7 * PX,
    headR: 6 * PX,
  };
}
