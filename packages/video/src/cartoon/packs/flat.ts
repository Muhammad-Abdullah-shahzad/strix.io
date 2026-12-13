import { Character, characterMetrics } from "../characters";
import { HeldProp, PROP_LAYER, PROP_SIZE, PropArt } from "../props";
import { SetBackdrop, SetForeground } from "../sets";
import type { ArtPack } from "../types";

/** The flat cartoon look (cartoon-story). */
export const FLAT_PACK: ArtPack = {
  Character,
  PropArt,
  HeldProp,
  PROP_SIZE,
  PROP_LAYER,
  SetBackdrop,
  SetForeground,
  contactShadows: true,
  bubbleFont: null,
  metrics: characterMetrics,
  lightTint: 1,
};
