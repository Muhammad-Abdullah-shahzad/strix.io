import React, { useState } from "react";
import { Img, random, useVideoConfig } from "remotion";
import { useSceneFrame } from "../../lib/frame";
import type { KineticSceneProps } from "./types";
import { fitText } from "../../lib/fit";
import { bodyType } from "../../lib/typography";
import { fadeIn, lerp, sceneProgress, springAt, variantOf, wave } from "../../lib/motion";
import { alpha, mix } from "../../lib/color";
import { BoxFrame, glassStyle } from "../../ui/surfaces";
import { FittedText, blurIn } from "../../ui/text";
import { Glyph } from "../../ui/Glyph";
import { pictureById, useProduct } from "../../product/context";

type Motion = NonNullable<KineticSceneProps<"ImageFrame">["motion"]>;
const MOTIONS: Motion[] = ["zoom-in", "zoom-out", "pan-left", "pan-right"];

/** Ken Burns transform for a progress value 0..1. */
function kenBurns(motion: Motion, p: number): string {
  switch (motion) {
    case "zoom-out":
      return `scale(${1.18 - 0.16 * p})`;
    case "pan-left":
      return `scale(1.14) translateX(${4 - 8 * p}%)`;
    case "pan-right":
      return `scale(1.14) translateX(${-4 + 8 * p}%)`;
    default:
      return `scale(${1.02 + 0.16 * p})`;
  }
}

/**
 * A framed image with Ken Burns motion and a caption. `src` is a picture id of a product video ("p1"…),
 * resolved to the render's own copy (src/product/context.tsx); a web address or anything else is never
 * loaded. Without a picture it draws a stylised illustration: gradient field, rings, a big drawn-on Lucide
 * icon and a faint icon pattern, moved by the same camera motion.
 * Variants: 0 caption below · 1 caption overlaid · 2 tilted print.
 */
export const ImageFrame: React.FC<KineticSceneProps<"ImageFrame">> = ({
  src,
  icon,
  caption,
  credit,
  motion,
  theme,
  box,
  layout,
  durationInFrames,
  seed,
  sceneIndex,
}) => {
  const frame = useSceneFrame();
  const { fps } = useVideoConfig();
  const u = layout.scale;
  const variant = variantOf(seed, sceneIndex, "ImageFrame", 3);
  const [failed, setFailed] = useState(false);
  const picture = pictureById(useProduct(), src);
  const hasImage = Boolean(picture) && !failed;
  const mv: Motion = motion ?? MOTIONS[variantOf(seed, sceneIndex, "ImageFrame-motion", 4)] ?? "zoom-in";

  const overlay = variant === 1;
  const capType = bodyType(theme, 600, { lineHeight: 1.2 });
  const capFit = fitText({
    text: caption,
    type: capType,
    maxWidth: box.width - (overlay ? 80 * u : 16 * u),
    maxHeight: Math.min(130 * u, box.height * 0.18),
    maxFontSize: 44 * u,
    maxLines: 2,
  });
  const creditH = credit ? 34 * u : 0;
  const capBlock = capFit.height + creditH + 28 * u;
  const frameH = overlay ? box.height : box.height - capBlock;
  const frameW = box.width;
  const p = sceneProgress(frame, durationInFrames);
  const enter = springAt(frame, fps, 0, "soft");
  const tilt = variant === 2 ? lerp(enter, [0, 1], [-7, -2]) + wave(frame, fps, 6) * 0.4 : 0;
  const radius = 40 * u;

  return (
    <BoxFrame box={box}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: frameW,
          height: frameH,
          borderRadius: radius,
          overflow: "hidden",
          opacity: fadeIn(frame, 0, 5),
          transform: `translateY(${(1 - enter) * 50 * u}px) scale(${0.92 + 0.08 * enter}) rotate(${tilt}deg)`,
          ...glassStyle(theme, u, { radius, active: 0.25 }),
          ...(variant === 2 ? { border: `${12 * u}px solid ${mix(theme.surface, "#ffffff", 0.08)}` } : {}),
        }}
      >
        <div
          style={{ position: "absolute", inset: 0, transform: kenBurns(mv, p), transformOrigin: "50% 50%" }}
        >
          {hasImage && picture ? (
            <>
              {/* The whole picture (product shots and screenshots must not be cropped) over a blurred fill of itself. */}
              <Img
                src={picture.url}
                onError={() => setFailed(true)}
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  filter: `blur(${28 * u}px) saturate(1.2)`,
                  opacity: 0.7,
                  transform: "scale(1.15)",
                }}
              />
              <Img
                src={picture.url}
                onError={() => setFailed(true)}
                style={{
                  position: "absolute",
                  left: "4%",
                  top: "4%",
                  width: "92%",
                  height: "92%",
                  objectFit: "contain",
                  filter: `drop-shadow(0 ${10 * u}px ${30 * u}px ${alpha("#000", 0.35)})`,
                }}
              />
            </>
          ) : (
            <Illustration
              icon={icon}
              theme={theme}
              w={frameW}
              h={frameH}
              frame={frame}
              fps={fps}
              u={u}
              seed={seed}
              sceneIndex={sceneIndex}
            />
          )}
        </div>
        {/* light sweep */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(115deg, transparent ${lerp(frame % Math.round(4 * fps), [0, 1.2 * fps], [-30, 130]) - 18}%, ${alpha("#fff", 0.12)} ${lerp(
              frame % Math.round(4 * fps),
              [0, 1.2 * fps],
              [-30, 130],
            )}%, transparent ${lerp(frame % Math.round(4 * fps), [0, 1.2 * fps], [-30, 130]) + 18}%)`,
          }}
        />
        {overlay ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: capBlock + 120 * u,
              background: `linear-gradient(180deg, transparent, ${alpha(theme.background, 0.92)})`,
            }}
          />
        ) : null}
      </div>
      <div
        style={{
          position: "absolute",
          left: overlay ? 40 * u : 0,
          right: overlay ? 40 * u : 0,
          top: overlay ? frameH - capBlock - 12 * u : frameH + 24 * u,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 8 * u,
        }}
      >
        <FittedText
          fit={capFit}
          type={capType}
          color={theme.text}
          wordStyle={({ index }) => blurIn(frame, 6 + index * 1.2, { blurPx: 8 * u, distanceEm: 0.2 })}
        />
        {credit ? (
          <div
            style={{
              fontFamily: capType.fontFamily,
              fontWeight: 500,
              fontSize: 22 * u,
              color: alpha(theme.textMuted, 0.9),
              letterSpacing: "0.04em",
              opacity: fadeIn(frame, 14, 8),
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              maxWidth: "100%",
            }}
          >
            {credit}
          </div>
        ) : null}
      </div>
    </BoxFrame>
  );
};

const Illustration: React.FC<{
  icon?: string;
  theme: KineticSceneProps<"ImageFrame">["theme"];
  w: number;
  h: number;
  frame: number;
  fps: number;
  u: number;
  seed: number;
  sceneIndex: number;
}> = ({ icon, theme, w, h, frame, fps, u, seed, sceneIndex }) => {
  const m = Math.min(w, h);
  const iconSize = m * 0.46;
  const draw = lerp(frame, [2, 26], [0, 1]);
  const ringCount = 4;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: `radial-gradient(ellipse 80% 70% at 50% 45%, ${alpha(theme.accent, 0.38)}, ${alpha(mix(theme.backgroundAlt, theme.accent, 0.2), 0.95)} 55%, ${theme.background} 100%)`,
      }}
    >
      {/* faint icon pattern */}
      {Array.from({ length: 14 }, (_, i) => {
        const r = (k: string) => random(`illu-${k}-${seed}-${sceneIndex}-${i}`);
        const s = (0.08 + r("s") * 0.1) * m;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: r("x") * w - s / 2,
              top:
                ((((r("y") * h - (frame / fps) * (6 + r("v") * 10) * u) % (h + s)) + h + s) % (h + s)) -
                s / 2,
              transform: `rotate(${(r("r") - 0.5) * 50}deg)`,
              opacity: 0.08 + r("o") * 0.06,
            }}
          >
            <Glyph name={icon} size={s} color={theme.text} strokeWidth={1.5} />
          </div>
        );
      })}
      {/* rings */}
      {Array.from({ length: ringCount }, (_, i) => {
        const t = (((frame / fps / 3.2 + i / ringCount) % 1) + 1) % 1;
        const d = m * (0.5 + t * 0.9);
        return (
          <div
            key={`r${i}`}
            style={{
              position: "absolute",
              left: w / 2 - d / 2,
              top: h / 2 - d / 2,
              width: d,
              height: d,
              borderRadius: "50%",
              border: `${2 * u}px solid ${alpha(theme.accent, 0.5)}`,
              opacity: (1 - t) * 0.6 * fadeIn(frame, 4, 10),
            }}
          />
        );
      })}
      <div
        style={{
          position: "absolute",
          left: w / 2 - m * 0.34,
          top: h / 2 - m * 0.34,
          width: m * 0.68,
          height: m * 0.68,
          borderRadius: "50%",
          border: `${2 * u}px dashed ${alpha(theme.text, 0.18)}`,
          transform: `rotate(${frame * 0.3}deg)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: w / 2 - iconSize / 2,
          top: h / 2 - iconSize / 2 + wave(frame, fps, 4) * 8 * u,
          filter: `drop-shadow(0 0 ${30 * u}px ${alpha(theme.accent, 0.85)})`,
          transform: `scale(${0.85 + 0.15 * springAt(frame, fps, 0, "pop")})`,
        }}
      >
        <Glyph
          name={icon}
          size={iconSize}
          color={mix(theme.accent, "#ffffff", 0.35)}
          strokeWidth={1.4}
          draw={draw}
        />
      </div>
    </div>
  );
};
