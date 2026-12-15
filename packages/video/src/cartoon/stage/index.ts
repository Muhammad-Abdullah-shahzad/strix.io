import type { StoryLook, VideoScene } from "@strix/shared";
import { ART_PACKS, is2DLook } from "../packs";
import type { ArtPack } from "../types";

export { CartoonScene, CartoonStill, StageLayers, type CartoonSceneProps } from "./CartoonScene";

/**
 * The 2D art pack for a story look. 3D looks (blocky, lowpoly, toon) are drawn by src/three; until the
 * lead wires that renderer they fall back to the flat pack here.
 */
export function packFor(look: StoryLook | undefined): ArtPack {
  return is2DLook(look) ? ART_PACKS[look ?? "flat"] : ART_PACKS.flat;
}

/**
 * Continuity: a scene on the same set and time of day as the previous one cuts cleanly (the set's
 * ambient motion carries on); otherwise the scene's own transition plays. NOTE for segment caching: this
 * makes a cartoon scene's first frames depend on the previous scene's `stage.set` and `stage.time`.
 */
export function continuesFrom(prev: VideoScene | undefined, scene: VideoScene): boolean {
  return Boolean(
    prev?.stage && scene.stage && prev.stage.set === scene.stage.set && prev.stage.time === scene.stage.time,
  );
}
