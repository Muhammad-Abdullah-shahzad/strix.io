import React from "react";
import { AbsoluteFill } from "remotion";
import type { Theme, VideoScene } from "@strix/shared";
import type { Layout, Rect } from "../../layout";
import { KineticVisualView } from "../../components/kinetic";
import { Chip, chipHeight } from "../../ui/surfaces";
import { alpha, mix } from "../../lib/color";
import { fadeIn, springAt } from "../../lib/motion";
import { INK } from "./World";
import { useProduct } from "../../product/context";
import { cardPicture, ProductCard } from "../../product/ProductCard";

const norm = (s: string) => s.trim().toLowerCase();

/** The scene's onScreenText, unless it only repeats the TitleCard kicker (as SceneView does). */
export function chipText(scene: VideoScene): string | null {
  const text = scene.onScreenText.trim();
  const v = scene.visual;
  const duplicate = v.component === "TitleCard" && !!v.props.kicker && norm(v.props.kicker) === norm(text);
  return text.length > 0 && !duplicate ? text : null;
}

/** Soft darkening of the sky behind the card so it reads on any set. */
export const SkyDim: React.FC<{ card: Rect; side: "top" | "right"; width: number; height: number }> = ({
  card,
  side,
  width,
  height,
}) => {
  const shade = "rgba(14, 10, 26,";
  const bg =
    side === "top"
      ? `linear-gradient(180deg, ${shade} 0.34) 0px, ${shade} 0.22) ${card.y + card.height}px, ${shade} 0) ${card.y + card.height + height * 0.08}px)`
      : `linear-gradient(270deg, ${shade} 0.34) 0px, ${shade} 0.2) ${width - card.x}px, ${shade} 0) ${width - card.x + width * 0.1}px)`;
  return <AbsoluteFill style={{ background: bg }} />;
};

/** The scene's kinetic visual in a card (9:16 above the actors, 16:9 a side panel), with its kicker chip. */
export const OverlayCard: React.FC<{
  scene: VideoScene;
  theme: Theme;
  layout: Layout;
  card: Rect;
  seed: number;
  brandHandle: string | null;
  frame: number;
  fps: number;
}> = ({ scene, theme, layout, card, seed, brandHandle, frame, fps }) => {
  // Product videos: scenes that name the product (and the last one) show the product card in this slot.
  const product = useProduct();
  if (product && scene.productShot === "card") {
    return (
      <ProductCard
        scene={scene}
        theme={theme}
        layout={layout}
        card={card}
        product={product}
        pic={cardPicture(product, scene)}
        frame={frame}
        fps={fps}
      />
    );
  }
  // Kinetic components size their type with layout.scale: scale it to the card's area.
  const content = layout.content;
  const k = Math.max(
    0.6,
    Math.min(1, Math.sqrt((card.width * card.height) / Math.max(1, content.width * content.height))),
  );
  const u = layout.scale;
  const cu = u * k;
  const cardLayout: Layout = { ...layout, scale: cu, unit: 8 * cu };
  const pad = 26 * cu;
  const text = chipText(scene);
  const chipSpace = text ? chipHeight(cu) + 20 * cu : 0;
  const inner: Rect = {
    x: card.x + pad,
    y: card.y + pad + chipSpace,
    width: card.width - pad * 2,
    height: card.height - pad * 2 - chipSpace,
  };
  const s = springAt(frame, fps, 2, "snappy");
  const radius = 30 * u;
  return (
    <AbsoluteFill
      style={{
        opacity: fadeIn(frame, 1, 5),
        transform: `translateY(${(1 - s) * 30 * u}px) scale(${0.94 + 0.06 * s})`,
        transformOrigin: `${card.x + card.width / 2}px ${card.y + card.height / 2}px`,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: card.x,
          top: card.y + 10 * u,
          width: card.width,
          height: card.height,
          borderRadius: radius,
          background: alpha(INK, 0.45),
        }}
      />
      <div
        style={{
          position: "absolute",
          left: card.x,
          top: card.y,
          width: card.width,
          height: card.height,
          borderRadius: radius,
          background: `linear-gradient(165deg, ${alpha(mix(theme.surface, theme.accent, 0.08), 0.96)} 0%, ${alpha(theme.background, 0.95)} 100%)`,
          boxShadow: `inset 0 0 0 ${4.5 * u}px ${INK}, inset 0 0 0 ${7 * u}px ${alpha(theme.accent, 0.55)}`,
          overflow: "hidden",
        }}
      />
      {text ? (
        <div
          style={{
            position: "absolute",
            left: card.x + pad,
            top: card.y + pad,
            width: card.width - pad * 2,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <Chip theme={theme} text={text} scale={cu} maxWidth={card.width - pad * 2} />
        </div>
      ) : null}
      <KineticVisualView
        visual={scene.visual}
        theme={theme}
        box={inner}
        layout={cardLayout}
        durationInFrames={scene.durationInFrames}
        seed={seed}
        sceneIndex={scene.index}
        brandHandle={brandHandle}
      />
    </AbsoluteFill>
  );
};
