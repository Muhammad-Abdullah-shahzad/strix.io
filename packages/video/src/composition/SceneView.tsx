import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { Theme, VideoScene } from "@strix/shared";
import type { Layout } from "../layout";
import { KineticVisualView } from "../components/kinetic";
import { Chip, chipHeight } from "../ui/surfaces";
import { fadeIn, springAt } from "../lib/motion";
import { TransitionIn } from "./TransitionIn";
import { pictureAt, useProduct } from "../product/context";
import { ProductHero } from "../product/ProductHero";

const norm = (s: string) => s.trim().toLowerCase();

/** One scene: entry transition, optional kicker chip (onScreenText) and the kinetic component. */
export const SceneView: React.FC<{
  scene: VideoScene;
  theme: Theme;
  layout: Layout;
  seed: number;
  brandHandle: string | null;
}> = ({ scene, theme, layout, seed, brandHandle }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const u = layout.scale;
  const box = layout.content;
  const text = scene.onScreenText.trim();
  const v = scene.visual;
  const duplicate = v.component === "TitleCard" && !!v.props.kicker && norm(v.props.kicker) === norm(text);
  const showChip = text.length > 0 && !duplicate;
  const chipSpace = showChip ? chipHeight(u) + 32 * u : 0;
  const compBox = { x: box.x, y: box.y + chipSpace, width: box.width, height: box.height - chipSpace };
  const chipIn = springAt(frame, fps, 0, "pop");
  // Product videos open and close on the product hero (its main picture, name and price).
  const product = useProduct();
  const heroPic = scene.productShot === "hero" ? pictureAt(product, 0) : null;

  if (product && heroPic) {
    return (
      <TransitionIn type={scene.transition} theme={theme}>
        <AbsoluteFill>
          <ProductHero
            scene={scene}
            theme={theme}
            layout={layout}
            box={box}
            pic={heroPic}
            name={product.name}
            price={product.price}
          />
        </AbsoluteFill>
      </TransitionIn>
    );
  }

  return (
    <TransitionIn type={scene.transition} theme={theme}>
      {showChip ? (
        <div
          style={{
            position: "absolute",
            left: box.x,
            top: box.y,
            width: box.width,
            display: "flex",
            justifyContent: "center",
            opacity: fadeIn(frame, 0, 5),
            transform: `translateY(${(1 - chipIn) * -16 * u}px) scale(${0.85 + 0.15 * chipIn})`,
          }}
        >
          <Chip theme={theme} text={text} scale={u} maxWidth={box.width} />
        </div>
      ) : null}
      <AbsoluteFill>
        <KineticVisualView
          visual={v}
          theme={theme}
          box={compBox}
          layout={layout}
          durationInFrames={scene.durationInFrames}
          seed={seed}
          sceneIndex={scene.index}
          brandHandle={brandHandle}
        />
      </AbsoluteFill>
    </TransitionIn>
  );
};
