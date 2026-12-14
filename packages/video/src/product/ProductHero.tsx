import React from "react";
import { useVideoConfig } from "remotion";
import type { Theme, VideoScene } from "@strix/shared";
import type { Layout, Rect } from "../layout";
import { useSceneFrame } from "../lib/frame";
import { fitText } from "../lib/fit";
import { bodyType, displayType } from "../lib/typography";
import { alpha, mix, onColor } from "../lib/color";
import { fadeIn, lerp, sceneProgress, springAt, wave } from "../lib/motion";
import { FittedText, blurIn } from "../ui/text";
import type { ProductPicture } from "./context";
import { fitAspect, PicturePlate } from "./Picture";

/** The line under the name: the opening card's headline, or the closing call to action. */
export function heroLine(scene: VideoScene): { text: string; cta: boolean } | null {
  const v = scene.visual;
  if (v.component === "Outro") return v.props.cta.trim() ? { text: v.props.cta.trim(), cta: true } : null;
  if (v.component === "TitleCard") return { text: v.props.title, cta: false };
  return null;
}

/**
 * kinetic-explainer's product hero (first and last scene of a product video): the product's picture large
 * on a white plate, its name, the price if the page shows one, and the scene's headline or call to action.
 * 9:16 stacks picture over text; 16:9 puts them side by side.
 */
export const ProductHero: React.FC<{
  scene: VideoScene;
  theme: Theme;
  layout: Layout;
  box: Rect;
  pic: ProductPicture;
  name: string;
  price: string | null;
}> = ({ scene, theme, layout, box, pic, name, price }) => {
  const frame = useSceneFrame();
  const { fps } = useVideoConfig();
  const u = layout.scale;
  const landscape = box.width > box.height * 1.1;
  const line = heroLine(scene);

  // Picture area and text area.
  const gap = 36 * u;
  const picArea: Rect = landscape
    ? { x: box.x, y: box.y + box.height * 0.06, width: box.width * 0.54, height: box.height * 0.88 }
    : { x: box.x + box.width * 0.04, y: box.y, width: box.width * 0.92, height: box.height * 0.56 };
  const textArea: Rect = landscape
    ? {
        x: picArea.x + picArea.width + gap * 1.4,
        y: box.y,
        width: box.width - picArea.width - gap * 1.4,
        height: box.height,
      }
    : {
        x: box.x,
        y: picArea.y + picArea.height + gap,
        width: box.width,
        height: box.height - picArea.height - gap,
      };
  const { w, h } = fitAspect(pic, picArea.width, picArea.height);
  const px = picArea.x + (picArea.width - w) / 2;
  const py = picArea.y + (picArea.height - h) / 2;

  const align = landscape ? "left" : "center";
  const nameType = displayType(theme, { lineHeight: 1.02 });
  const nameFit = fitText({
    text: name,
    type: nameType,
    maxWidth: textArea.width,
    maxHeight: textArea.height * (line ? 0.42 : 0.6),
    maxFontSize: 132 * u,
    maxLines: 2,
  });
  const lineType = bodyType(theme, line?.cta ? 800 : 600, { lineHeight: 1.2 });
  const lineFit = line
    ? fitText({
        text: line.text,
        type: lineType,
        maxWidth: textArea.width - (line.cta ? 72 * u : 0),
        maxHeight: textArea.height * 0.22,
        maxFontSize: 52 * u,
        maxLines: 2,
      })
    : null;
  const priceSize = 40 * u;

  const enter = springAt(frame, fps, 0, "soft");
  const zoom = lerp(sceneProgress(frame, scene.durationInFrames), [0, 1], [1.0, 1.07]);
  const priceIn = springAt(frame, fps, 14, "pop");
  const lineIn = springAt(frame, fps, 10, "snappy");
  const radius = 34 * u;
  const float = wave(frame, fps, 5) * 6 * u;

  return (
    <>
      {/* glow behind the plate */}
      <div
        style={{
          position: "absolute",
          left: px - w * 0.15,
          top: py - h * 0.15,
          width: w * 1.3,
          height: h * 1.3,
          borderRadius: "50%",
          background: `radial-gradient(closest-side, ${alpha(theme.accent, 0.42)}, transparent)`,
          opacity: fadeIn(frame, 0, 12),
        }}
      />
      <PicturePlate
        pic={pic}
        w={w}
        h={h}
        radius={radius}
        zoom={zoom}
        accent={theme.accent}
        style={{
          left: px,
          top: py + float,
          opacity: fadeIn(frame, 0, 6),
          transform: `translateY(${(1 - enter) * 70 * u}px) scale(${0.84 + 0.16 * enter}) rotate(${(1 - enter) * -4}deg)`,
          boxShadow: `0 ${24 * u}px ${70 * u}px ${alpha("#000", 0.45)}, 0 0 0 ${2 * u}px ${alpha("#ffffff", 0.7)}`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: textArea.x,
          top: textArea.y,
          width: textArea.width,
          height: textArea.height,
          display: "flex",
          flexDirection: "column",
          justifyContent: landscape ? "center" : "flex-start",
          alignItems: landscape ? "flex-start" : "center",
          gap: 22 * u,
        }}
      >
        <FittedText
          fit={nameFit}
          type={nameType}
          align={align}
          color={theme.text}
          wordStyle={({ index }) => blurIn(frame, 4 + index * 2, { blurPx: 12 * u })}
        />
        {line && lineFit ? (
          line.cta ? (
            <div
              style={{
                padding: `${16 * u}px ${36 * u}px`,
                borderRadius: 999,
                background: theme.accent,
                opacity: fadeIn(frame, 10, 6),
                transform: `scale(${(0.7 + 0.3 * lineIn) * (1 + 0.025 * Math.max(0, wave(frame, fps, 1.6)))})`,
                boxShadow: `0 0 ${40 * u}px ${alpha(theme.accent, 0.6)}`,
              }}
            >
              <FittedText fit={lineFit} type={lineType} align="center" color={onColor(theme.accent)} />
            </div>
          ) : (
            <FittedText
              fit={lineFit}
              type={lineType}
              align={align}
              color={mix(theme.text, theme.textMuted, 0.35)}
              wordStyle={({ index }) => blurIn(frame, 9 + index * 1.2, { blurPx: 8 * u, distanceEm: 0.2 })}
            />
          )
        ) : null}
        {price ? (
          <div
            style={{
              fontFamily: bodyType(theme, 800).fontFamily,
              fontWeight: 800,
              fontSize: priceSize,
              lineHeight: 1,
              padding: `${12 * u}px ${26 * u}px`,
              borderRadius: 999,
              color: line?.cta ? theme.text : onColor(theme.accent),
              background: line?.cta ? alpha(theme.text, 0.1) : theme.accent,
              border: line?.cta ? `${2 * u}px solid ${alpha(theme.text, 0.35)}` : "none",
              whiteSpace: "nowrap",
              maxWidth: textArea.width,
              overflow: "hidden",
              textOverflow: "ellipsis",
              opacity: fadeIn(frame, 14, 5),
              transform: `scale(${0.6 + 0.4 * priceIn})`,
            }}
          >
            {price}
          </div>
        ) : null}
      </div>
    </>
  );
};
