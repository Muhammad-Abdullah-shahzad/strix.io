/**
 * 3D stage: draws a cartoon-story scene in a 3D look (blocky, lowpoly, toon).
 *
 *   <Scene3D scene stage cast look theme cl seed words voiceLevels brandHandle newSet />   (in a scene Sequence)
 *   <Scene3DStill stage cast look theme sf={getCartoonThumbFrame(w, h)} seed width height />   (thumbnails)
 *
 * Renders need Chromium's ANGLE GL (chromiumOptions.gl = "angle"); see previews.tsx Story3D for the
 * StrixVideo-style wiring (one Sequence per scene, Scene3D + SceneCaptions).
 */
export { Scene3D, Scene3DStill, headTop3D, type Scene3DProps } from "./Scene3D";
