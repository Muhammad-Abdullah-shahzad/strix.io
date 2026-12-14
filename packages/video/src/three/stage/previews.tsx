/**
 * Studio previews of the 3D stage: the sample story (./sample.ts) in each 3D look, 9:16 and 16:9, drawn
 * with Scene3D + captions the way StrixVideo will; and the thumbnail still per look.
 */
import React, { useMemo } from "react";
import { AbsoluteFill, Composition, Sequence, Still } from "remotion";
import type { VideoProps, WordTiming } from "@strix/shared";
import { getCartoonLayout, getCartoonThumbFrame } from "../../layout";
import { SceneCaptions } from "../../captions/Captions";
import { continuesFrom } from "../../cartoon/stage";
import { useFontsReady } from "../../fonts";
import type { Look3D } from "../types";
import { STORY_3D_SCENES, story3DProps, SAMPLE_CAST_3D } from "./sample";
import { Scene3D, Scene3DStill } from "./Scene3D";
import { buildVideoProps } from "../../fixtures/build";
import { ProductContext } from "../../product/context";
import { productStory3DProps, type ProductSampleKind } from "./product-sample";

const EMPTY: WordTiming[] = [];

/** The 3D branch of a cartoon-story video (what StrixVideo draws for 3D looks), without audio/watermark. */
export const Story3D: React.FC<{ props: VideoProps; look: Look3D }> = ({ props, look }) => {
  const { theme, scenes, words, captions, seed, handle, width, height, voiceLevels, cast } = props;
  const fontsReady = useFontsReady();
  const cl = useMemo(
    () => getCartoonLayout(width, height, captions.position),
    [width, height, captions.position],
  );
  const byScene = useMemo(() => {
    const map = new Map<number, WordTiming[]>();
    for (const w of words) {
      const list = map.get(w.sceneIndex);
      if (list) list.push(w);
      else map.set(w.sceneIndex, [w]);
    }
    return map;
  }, [words]);
  if (!fontsReady || !cast) return <AbsoluteFill style={{ backgroundColor: theme.background }} />;
  return (
    <ProductContext.Provider value={props.product ?? null}>
      <AbsoluteFill style={{ backgroundColor: theme.background }}>
        {scenes.map((scene, i) =>
          scene.stage ? (
            <Sequence
              key={scene.id}
              from={scene.startFrame}
              durationInFrames={scene.durationInFrames}
              name={`${scene.index + 1} · ${scene.stage.set} (${scene.stage.time})`}
            >
              <Scene3D
                newSet={!continuesFrom(scenes[i - 1], scene)}
                scene={scene}
                stage={scene.stage}
                cast={cast}
                look={look}
                theme={theme}
                cl={cl}
                seed={seed}
                words={byScene.get(scene.index) ?? EMPTY}
                voiceLevels={voiceLevels}
                brandHandle={handle}
              />
              <SceneCaptions
                scene={scene}
                words={byScene.get(scene.index) ?? EMPTY}
                config={captions}
                theme={theme}
                layout={cl.layout}
              />
            </Sequence>
          ) : null,
        )}
      </AbsoluteFill>
    </ProductContext.Provider>
  );
};

const ProductPreview: React.FC<{ look: Look3D; kind: ProductSampleKind; format: "short" | "long" }> = ({
  look,
  kind,
  format,
}) => {
  const props = useMemo(() => productStory3DProps(kind, look, format), [kind, look, format]);
  return <Story3D props={props} look={look} />;
};

const StoryPreview: React.FC<{ look: Look3D; format: "short" | "long" }> = ({ look, format }) => {
  const props = useMemo(() => story3DProps(format, look), [format, look]);
  return <Story3D props={props} look={look} />;
};

const ThumbPreview: React.FC<{ look: Look3D; format: "short" | "long" }> = ({ look, format }) => {
  const props = useMemo(() => story3DProps(format, look), [format, look]);
  const { width, height } = props;
  const stage = props.scenes[5]?.stage;
  const cast = useMemo(
    () => buildVideoProps({ scenes: STORY_3D_SCENES.slice(0, 1), cast: SAMPLE_CAST_3D }).cast ?? [],
    [],
  );
  if (!stage) return null;
  return (
    <Scene3DStill
      stage={stage}
      cast={cast}
      look={look}
      theme={props.theme}
      sf={getCartoonThumbFrame(width, height)}
      seed={props.seed}
      width={width}
      height={height}
    />
  );
};

const LOOKS: Look3D[] = ["blocky", "lowpoly", "toon"];

export const Stage3DPreviews: React.FC = () => (
  <>
    {LOOKS.flatMap((look) =>
      (["software", "bottle"] as const).flatMap((kind) =>
        (["short", "long"] as const).map((format) => {
          const p = productStory3DProps(kind, look, format);
          return (
            <Composition
              key={`product-${kind}-${look}-${format}`}
              id={`ThreeD-Product-${kind}-${look}-${format === "short" ? "9x16" : "16x9"}`}
              component={ProductPreview}
              width={p.width}
              height={p.height}
              fps={p.fps}
              durationInFrames={p.durationInFrames}
              defaultProps={{ look, kind, format }}
            />
          );
        }),
      ),
    )}
    {LOOKS.flatMap((look) =>
      (["short", "long"] as const).map((format) => {
        const p = story3DProps(format, look);
        return (
          <Composition
            key={`${look}-${format}`}
            id={`ThreeD-Story-${look}-${format === "short" ? "9x16" : "16x9"}`}
            component={StoryPreview}
            width={p.width}
            height={p.height}
            fps={p.fps}
            durationInFrames={p.durationInFrames}
            defaultProps={{ look, format }}
          />
        );
      }),
    )}
    {LOOKS.flatMap((look) =>
      (["short", "long"] as const).map((format) => {
        const p = story3DProps(format, look);
        return (
          <Still
            key={`t-${look}-${format}`}
            id={`ThreeD-Thumb-${look}-${format === "short" ? "9x16" : "16x9"}`}
            component={ThumbPreview}
            width={p.width}
            height={p.height}
            defaultProps={{ look, format }}
          />
        );
      }),
    )}
  </>
);
