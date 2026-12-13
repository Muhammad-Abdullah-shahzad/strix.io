import type { StoryLook } from "@strix/shared";
import type { ArtPack } from "../types";
import { FLAT_PACK } from "./flat";
import { PIXEL_PACK } from "./pixel";
import { STICK_PACK } from "./stick";

export type Look2D = Extract<StoryLook, "flat" | "stick" | "pixel">;
export const is2DLook = (look: StoryLook | undefined): look is Look2D | undefined =>
  look === undefined || look === "flat" || look === "stick" || look === "pixel";

/** 2D art packs by look. 3D looks (blocky, lowpoly, toon) are drawn by src/three. */
export const ART_PACKS: Record<Look2D, ArtPack> = { flat: FLAT_PACK, stick: STICK_PACK, pixel: PIXEL_PACK };
