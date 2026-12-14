import React from "react";
import { AbsoluteFill } from "remotion";
import type { Theme, VideoScene } from "@strix/shared";
import type { Layout, Rect } from "../layout";
import { fitText } from "../lib/fit";
import { bodyType, displayType } from "../lib/typography";
import { alpha, onColor } from "../lib/color";
import { fadeIn, lerp, sceneProgress, springAt } from "../lib/motion";
import { FittedText, blurIn } from "../ui/text";
import { pictureAt, type ProductPicture } from "./context";
import type { ProductVisual } from "@strix/shared";
import { fitAspect, PicturePlate } from "./Picture";

const INK_TEXT = "#1D1A16";

/** Which picture a card scene shows: one per scene in turn, so a video with several pictures shows them all. */
export function cardPicture(product: ProductVisual, scene: VideoScene): ProductPicture | null {
  return pictureAt(product, scene.index);
}

/**
 * Story styles' product card: a white card over the stage (9:16 above the actors, 16:9 a right-hand
 * panel, the overlay slot the actors already make room for) with the product's picture, name and price.
 */
export const ProductCard: React.FC<{
  scene: VideoScene;
  theme: Theme;
  layout: Layout;
  card: Rect;
  product: ProductVisual;
  pic: ProductPicture | null;
  frame: number;
  fps: number;
}> = ({ scene, theme, layout, card, product, pic, frame, fps }) => {
  const u = layout.scale;
  const horizontal = card.width > card.height * 1.25;
  const pad = 26 * u;
  const radius = 30 * u;
  const inner: Rect = {
    x: card.x + pad,
    y: card.y + pad,
    width: card.width - pad * 2,
    height: card.height - pad * 2,
  };

  // Picture first (left or top), the name and price in what's left.
  const picMax = pic
    ? horizontal
      ? { w: inner.width * 0.52, h: inner.height }
      : { w: inner.width, h: inner.height * 0.62 }
    : { w: 0, h: 0 };
  const { w, h } = pic ? fitAspect(pic, picMax.w, picMax.h) : { w: 0, h: 0 };
  const gap = pic ? 24 * u : 0;
  const text: Rect = horizontal
    ? { x: inner.x + w + gap, y: inner.y, width: inner.width - w - gap, height: inner.height }
    : { x: inner.x, y: inner.y + h + gap, width: inner.width, height: inner.height - h - gap };
  const nameType = displayType(theme, { lineHeight: 1.02, uppercase: false });
  const nameFit = fitText({
    text: product.name,
    type: nameType,
    maxWidth: text.width,
    maxHeight: text.height * (product.price ? 0.6 : 0.9),
    maxFontSize: 92 * u,
    maxLines: 2,
  });
  const priceType = bodyType(theme, 800, { lineHeight: 1 });
  const priceFit = product.price
    ? fitText({
        text: product.price,
        type: priceType,
        maxWidth: text.width - 40 * u,
        maxHeight: Math.min(text.height * 0.28, 54 * u),
        maxFontSize: 44 * u,
        maxLines: 1,
      })
    : null;

  const s = springAt(frame, fps, 2, "snappy");
  const priceIn = springAt(frame, fps, 12, "pop");
  const zoom = lerp(sceneProgress(frame, scene.durationInFrames), [0, 1], [1, 1.06]);
  const from = horizontal ? `translateY(${(1 - s) * -40 * u}px)` : `translateX(${(1 - s) * 60 * u}px)`;
  const picX = horizontal ? inner.x : inner.x + (inner.width - w) / 2;
  const picY = horizontal ? inner.y + (inner.height - h) / 2 : inner.y;

  return (
    <AbsoluteFill
      style={{
        opacity: fadeIn(frame, 1, 6),
        transform: `${from} scale(${0.95 + 0.05 * s})`,
        transformOrigin: `${card.x + card.width / 2}px ${card.y + card.height / 2}px`,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: card.x,
          top: card.y,
          width: card.width,
          height: card.height,
          borderRadius: radius,
          background: "#ffffff",
          border: `${1.5 * u}px solid ${alpha(INK_TEXT, 0.12)}`,
          boxShadow: `0 ${18 * u}px ${50 * u}px ${alpha("#000", 0.28)}`,
        }}
      />
      {pic ? (
        <PicturePlate
          pic={pic}
          w={w}
          h={h}
          radius={18 * u}
          zoom={zoom}
          accent={theme.accent}
          style={{
            left: picX,
            top: picY,
            border: `${1.5 * u}px solid ${alpha(INK_TEXT, 0.08)}`,
            opacity: fadeIn(frame, 3, 6),
          }}
        />
      ) : null}
      <div
        style={{
          position: "absolute",
          left: text.x,
          top: text.y,
          width: text.width,
          height: text.height,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: horizontal ? "flex-start" : "center",
          gap: 16 * u,
        }}
      >
        <FittedText
          fit={nameFit}
          type={nameType}
          align={horizontal ? "left" : "center"}
          color={INK_TEXT}
          wordStyle={({ index }) => blurIn(frame, 6 + index * 2, { blurPx: 10 * u })}
        />
        {priceFit ? (
          <div
            style={{
              padding: `${10 * u}px ${20 * u}px`,
              borderRadius: 999,
              background: theme.accent,
              opacity: fadeIn(frame, 12, 5),
              transform: `scale(${0.6 + 0.4 * priceIn})`,
              transformOrigin: horizontal ? "left center" : "center",
            }}
          >
            <FittedText fit={priceFit} type={priceType} align="center" color={onColor(theme.accent)} />
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
