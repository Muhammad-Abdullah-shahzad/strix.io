import React from "react";
import { useVideoConfig } from "remotion";
import { useSceneFrame } from "../../lib/frame";
import type { KineticSceneProps } from "./types";
import { fitText } from "../../lib/fit";
import { bodyType, displayType } from "../../lib/typography";
import { fadeIn, lerp, sceneProgress, springAt, variantOf, wave } from "../../lib/motion";
import { alpha } from "../../lib/color";
import { BoxFrame, Chip, chipHeight, IconBadge } from "../../ui/surfaces";
import { FittedText, blurIn, pickHighlightWord, shinyText } from "../../ui/text";
import { Glyph } from "../../ui/Glyph";

/**
 * Opening title: kicker chip, blur-in split title with one shiny accent word, subtitle.
 * Variants: 0 centred stack with icon badge · 1 left-aligned editorial with accent rail · 2 giant ghost icon.
 */
export const TitleCard: React.FC<KineticSceneProps<"TitleCard">> = ({
  kicker,
  title,
  subtitle,
  icon,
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
  const variant = variantOf(seed, sceneIndex, "TitleCard", 3);
  const align = variant === 1 ? "left" : "center";
  const showBadge = !!icon && variant !== 2;

  const gap = 32 * u;
  const badge = showBadge ? Math.min(148 * u, box.height * 0.17) : 0;
  const chipH = kicker ? chipHeight(u) : 0;
  const railPad = variant === 1 ? 40 * u : 0;
  const textW = box.width - railPad;

  const subType = bodyType(theme, 500, { lineHeight: 1.28 });
  const sub = subtitle
    ? fitText({
        text: subtitle,
        type: subType,
        maxWidth: textW * 0.94,
        maxHeight: box.height * 0.2,
        maxFontSize: 46 * u,
        maxLines: 3,
      })
    : null;

  const titleType = displayType(theme);
  const used = badge + (badge ? gap : 0) + chipH + (chipH ? gap : 0) + (sub ? sub.height + gap : 0) + 24 * u;
  const titleFit = fitText({
    text: title,
    type: titleType,
    maxWidth: textW,
    maxHeight: Math.max(80 * u, box.height - used),
    maxFontSize: (theme.fontDisplay === "Anton" ? 200 : 150) * u,
    maxLines: 4,
  });
  const hi = pickHighlightWord(titleFit.words);

  // Choreography (frames)
  const chipIn = springAt(frame, fps, 0, "pop");
  const titleStart = 0;
  const wordGap = Math.max(1.2, Math.min(2.2, 12 / Math.max(1, titleFit.words.length)));
  const titleEnd = titleStart + titleFit.words.length * wordGap + 8;
  const subIn = fadeIn(frame, titleEnd - 4, 10);
  const lineDraw = springAt(frame, fps, titleEnd - 6, "soft");
  const drift = sceneProgress(frame, durationInFrames);
  const floatY = wave(frame, fps, 4.5) * 6 * u;

  return (
    <BoxFrame box={box}>
      {variant === 2 ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: `translate(-50%, -50%) rotate(${lerp(frame, [0, durationInFrames], [-6, 6])}deg) scale(${
              0.9 + springAt(frame, fps, 0, "heavy") * 0.15 + drift * 0.08
            })`,
            opacity: 0.13 * fadeIn(frame, 0, 12),
          }}
        >
          <Glyph
            name={icon ?? "Sparkles"}
            size={Math.min(box.width, box.height) * 0.95}
            color={theme.accent}
            strokeWidth={1.1}
            draw={lerp(frame, [0, 30], [0, 1])}
          />
        </div>
      ) : null}
      {variant === 1 ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: box.height * 0.08,
            width: 8 * u,
            height: box.height * 0.84 * springAt(frame, fps, 2, "soft"),
            borderRadius: 8 * u,
            background: `linear-gradient(180deg, ${theme.accent}, ${alpha(theme.accent, 0)})`,
            boxShadow: `0 0 ${24 * u}px ${alpha(theme.accent, 0.6)}`,
          }}
        />
      ) : null}
      <div
        style={{
          position: "absolute",
          inset: 0,
          paddingLeft: railPad,
          display: "flex",
          flexDirection: "column",
          alignItems: align === "left" ? "flex-start" : "center",
          justifyContent: "center",
          gap,
          transform: `translateY(${floatY}px) scale(${1 + drift * 0.025})`,
          transformOrigin: align === "left" ? "left center" : "center",
        }}
      >
        {showBadge ? (
          <div
            style={{
              transform: `scale(${0.4 + chipIn * 0.6}) translateY(${wave(frame, fps, 3.2) * 4 * u}px)`,
              opacity: fadeIn(frame, 0, 5),
            }}
          >
            <IconBadge
              theme={theme}
              icon={icon}
              size={badge}
              draw={lerp(frame, [2, 22], [0, 1])}
              glow={0.8 + 0.2 * wave(frame, fps, 2.4)}
            />
          </div>
        ) : null}
        {kicker ? (
          <div style={{ transform: `translateY(${(1 - chipIn) * 24 * u}px)`, opacity: fadeIn(frame, 0, 6) }}>
            <Chip theme={theme} text={kicker} scale={u} maxWidth={textW} />
          </div>
        ) : null}
        <div style={{ position: "relative" }}>
          <FittedText
            fit={titleFit}
            type={titleType}
            color={theme.text}
            align={align}
            style={{ textShadow: `0 ${6 * u}px ${40 * u}px ${alpha("#000", 0.45)}` }}
            wordStyle={({ index }) => ({
              ...blurIn(frame, titleStart + index * wordGap, { blurPx: 18 * u, distanceEm: 0.32 }),
              ...(index === hi
                ? { ...shinyText(theme, frame, fps, { start: titleEnd }), textShadow: "none" }
                : {}),
            })}
          />
          <div
            style={{
              position: "absolute",
              left: align === "left" ? 0 : "50%",
              bottom: -18 * u,
              height: 6 * u,
              width: titleFit.width * 0.42 * lineDraw,
              transform: align === "left" ? undefined : "translateX(-50%)",
              borderRadius: 6 * u,
              background: `linear-gradient(90deg, ${alpha(theme.accent, 0)}, ${theme.accent}, ${alpha(theme.accent, 0)})`,
              boxShadow: `0 0 ${18 * u}px ${alpha(theme.accent, 0.7)}`,
            }}
          />
        </div>
        {sub ? (
          <div
            style={{ opacity: subIn, transform: `translateY(${(1 - subIn) * 20 * u}px)`, marginTop: 8 * u }}
          >
            <FittedText fit={sub} type={subType} color={alpha(theme.text, 0.78)} align={align} />
          </div>
        ) : null}
      </div>
    </BoxFrame>
  );
};
