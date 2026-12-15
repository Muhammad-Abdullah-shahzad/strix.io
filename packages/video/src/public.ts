/**
 * Node-safe API of @strix/video for the engine. Importing this touches no DOM and calls no Remotion
 * runtime API. The Remotion entry point (compositions) is "@strix/video/entry" → src/index.ts.
 */
export { resolveIcon, isKnownIcon, normalizeIconName, FALLBACK_ICON_NAME, type IconComponent } from "./icons";
export {
  FONT_FAMILIES,
  FONT_INFO,
  isBundledFont,
  fontStack,
  type FontFamilyName,
  type FontInfo,
} from "./font-families";
export {
  getLayout,
  getCartoonLayout,
  getCartoonThumbFrame,
  type CartoonLayout,
  type StageFrame,
  getOrientation,
  inset,
  intersects,
  type Layout,
  type Rect,
  type CaptionPosition,
  type Orientation,
} from "./layout";
export {
  paginateWords,
  activeWordIndex,
  pageAt,
  PAGING,
  type CaptionPage,
  type PagingOptions,
  type CaptionStyleName,
} from "./captions/paginate";
export { REGIONS as MAP_REGIONS } from "./components/kinetic/map/regions";
export {
  buildVideoProps,
  synthesizeWords,
  type SceneSpec,
  type BuildVideoPropsInput,
} from "./fixtures/build";

/** Composition ids registered in Root.tsx (same values as COMPOSITION_IDS in @strix/shared). */
export const VIDEO_COMPOSITION_ID = "StrixVideo";
export const THUMBNAIL_COMPOSITION_ID = "StrixThumbnail";
/** Entry point for @remotion/bundler `bundle({ entryPoint })`, relative to this package root. */
export const REMOTION_ENTRY = "src/index.ts";
