import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Html5Audio,
  Sequence,
  useCurrentFrame,
  type CalculateMetadataFunction,
} from "remotion";
import type { Theme, VideoProps, WordTiming } from "@strix/shared";
import { getCartoonLayout, getLayout } from "../layout";
import { useFontsReady } from "../fonts";
import { Background } from "../background/Background";
import { SceneCaptions } from "../captions/Captions";
import { SceneView } from "./SceneView";
import { Watermark } from "./Watermark";
import { HostLayer } from "../host/HostLayer";
import { TransitionIn } from "./TransitionIn";
import { CartoonScene, continuesFrom, packFor } from "../cartoon/stage";
import { Scene3D } from "../three/stage";
import { is3DLook } from "../three/types";
import { ProductContext } from "../product/context";

/** The continuous background, drawn inside one scene (cartoon videos have no global background). */
const SceneBackground: React.FC<{ theme: Theme; seed: number; startFrame: number }> = ({
  theme,
  seed,
  startFrame,
}) => {
  const frame = useCurrentFrame();
  return <Background theme={theme} seed={seed} frame={startFrame + frame} />;
};

const EMPTY: WordTiming[] = [];

/**
 * The video. Each scene lives in its own <Sequence>; pixels inside a scene depend only on that scene, its
 * words and global props (theme, seed, captions, watermark, handle, size, fps) plus the absolute frame for
 * the continuous background — so the engine can render and cache per scene.
 *
 * kinetic-explainer: Background + SceneView (+ the owl host). Story styles (props.cast set): scenes with a
 * stage are drawn by CartoonScene with the look's art pack; the owl is a cast member, so no host layer.
 */
export const StrixVideo: React.FC<VideoProps> = (props) => {
  const {
    theme,
    scenes,
    words,
    captions,
    seed,
    watermark,
    handle,
    audioSrc,
    width,
    height,
    host,
    voiceLevels,
    cast,
    storyLook,
    product,
  } = props;
  const fontsReady = useFontsReady();
  const cartoon = Boolean(cast && cast.length > 0);
  const withHost = Boolean(host) && !cartoon;
  const cartoonLayout = useMemo(
    () => (cartoon ? getCartoonLayout(width, height, captions.position) : null),
    [cartoon, width, height, captions.position],
  );
  const kineticLayout = useMemo(
    () => getLayout(width, height, captions.position, withHost),
    [width, height, captions.position, withHost],
  );
  const layout = cartoonLayout ? cartoonLayout.layout : kineticLayout;
  // 2D looks draw with an art pack (CartoonScene); 3D looks (blocky, lowpoly, toon) with the three/ stage.
  const pack = useMemo(() => packFor(storyLook), [storyLook]);
  const look3D = is3DLook(storyLook) ? storyLook : null;
  const wordsByScene = useMemo(() => {
    const map = new Map<number, WordTiming[]>();
    for (const w of words) {
      const list = map.get(w.sceneIndex);
      if (list) list.push(w);
      else map.set(w.sceneIndex, [w]);
    }
    return map;
  }, [words]);

  return (
    <ProductContext.Provider value={product ?? null}>
      <AbsoluteFill style={{ backgroundColor: theme.background, overflow: "hidden" }}>
        {cartoon ? null : <Background theme={theme} seed={seed} />}
        {fontsReady
          ? scenes.map((scene, i) => (
              <Sequence
                key={scene.id}
                from={scene.startFrame}
                durationInFrames={scene.durationInFrames}
                name={`${scene.index + 1} · ${cartoon && scene.stage ? `${scene.stage.set} (${scene.stage.time})` : scene.visual.component}`}
              >
                {cartoonLayout && cast && scene.stage ? (
                  <TransitionIn
                    type={continuesFrom(scenes[i - 1], scene) ? "cut" : scene.transition}
                    theme={theme}
                  >
                    {look3D ? (
                      <Scene3D
                        newSet={!continuesFrom(scenes[i - 1], scene)}
                        scene={scene}
                        stage={scene.stage}
                        cast={cast}
                        look={look3D}
                        theme={theme}
                        cl={cartoonLayout}
                        seed={seed}
                        words={wordsByScene.get(scene.index) ?? EMPTY}
                        voiceLevels={voiceLevels}
                        brandHandle={handle}
                      />
                    ) : (
                      <CartoonScene
                        newSet={!continuesFrom(scenes[i - 1], scene)}
                        scene={scene}
                        stage={scene.stage}
                        cast={cast}
                        pack={pack}
                        theme={theme}
                        cl={cartoonLayout}
                        seed={seed}
                        words={wordsByScene.get(scene.index) ?? EMPTY}
                        voiceLevels={voiceLevels}
                        brandHandle={handle}
                      />
                    )}
                  </TransitionIn>
                ) : (
                  <>
                    {cartoon ? (
                      <SceneBackground theme={theme} seed={seed} startFrame={scene.startFrame} />
                    ) : null}
                    <SceneView scene={scene} theme={theme} layout={layout} seed={seed} brandHandle={handle} />
                  </>
                )}
                {withHost ? (
                  <HostLayer
                    pose={scene.hostPose ?? "explain"}
                    startFrame={scene.startFrame}
                    durationInFrames={scene.durationInFrames}
                    sceneIndex={scene.index}
                    isFirst={scene.index === 0}
                    isLast={scene.index === scenes.length - 1}
                    theme={theme}
                    layout={layout}
                    seed={seed}
                    words={wordsByScene.get(scene.index) ?? EMPTY}
                    voiceLevels={voiceLevels}
                  />
                ) : null}
                <SceneCaptions
                  scene={scene}
                  words={wordsByScene.get(scene.index) ?? EMPTY}
                  config={captions}
                  theme={theme}
                  layout={layout}
                />
              </Sequence>
            ))
          : null}
        {watermark ? (
          <Watermark
            text={watermark}
            theme={theme}
            layout={layout}
            avoid={cartoonLayout ? [cartoonLayout.actorBand, cartoonLayout.withOverlay.card] : undefined}
          />
        ) : null}
        {audioSrc ? <Html5Audio src={audioSrc} /> : null}
      </AbsoluteFill>
    </ProductContext.Provider>
  );
};

/** Size, fps and duration come from the props. */
export const calculateVideoMetadata: CalculateMetadataFunction<VideoProps> = ({ props }) => ({
  durationInFrames: Math.max(1, props.durationInFrames),
  fps: props.fps,
  width: props.width,
  height: props.height,
});
