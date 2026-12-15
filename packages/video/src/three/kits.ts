import { Character3D } from "./characters";
import { HeldProp3D, PROP3D_LAYER, PROP3D_SIZE, Prop3D } from "./props";
import type { Kit3D, Look3D } from "./types";

/**
 * Parts per 3D look. The characters/props agent may export separate components per look; this file maps
 * them. (Owned by the 3D characters+props agent from here on.)
 */
const SHARED: Kit3D = {
  Character: Character3D,
  Prop: Prop3D,
  HeldProp: HeldProp3D,
  PROP_SIZE: PROP3D_SIZE,
  PROP_LAYER: PROP3D_LAYER,
};
export const KITS_3D: Record<Look3D, Kit3D> = { blocky: SHARED, lowpoly: SHARED, toon: SHARED };

/** Head placement per look / member / facing / action, for close-ups and bubble anchors (not part of Kit3D). */
export { headMetrics3D, type HeadMetrics3D } from "./characters";
