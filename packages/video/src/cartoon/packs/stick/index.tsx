/**
 * stick-story: the cinematic stick-figure look. Solid black big-headed figures with white faces, a rim light
 * and one coloured top; flat-shaded props with depth and glows; moody 2.5D sets (dusk by default).
 */
import type { ArtPack } from "../../types";
import { StickCharacter } from "./character";
import { StickHeldProp } from "./held";
import { stickMetrics } from "./metrics";
import { PROP_LAYER, PROP_SIZE, StickPropArt } from "./props";
import { StickSetBackdrop, StickSetForeground } from "./sets";

export const STICK_PACK: ArtPack = {
  Character: StickCharacter,
  PropArt: StickPropArt,
  HeldProp: StickHeldProp,
  PROP_SIZE,
  PROP_LAYER,
  SetBackdrop: StickSetBackdrop,
  SetForeground: StickSetForeground,
  contactShadows: true,
  // Heaviest bundled sans; a rounded heavy face (e.g. Fredoka/Nunito Black) would suit the look better.
  bubbleFont: "Inter",
  // Big heads: give the stage the real head/mouth/hand landmarks for bubbles and face close-ups.
  metrics: stickMetrics,
  // No lightTint: the figures stay ink-black and pick up the set's light through their own rim light.
};
