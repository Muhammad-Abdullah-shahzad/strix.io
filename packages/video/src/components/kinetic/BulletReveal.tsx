import React from "react";
import { useVideoConfig } from "remotion";
import { useSceneFrame } from "../../lib/frame";
import type { KineticSceneProps } from "./types";
import { fitText } from "../../lib/fit";
import { bodyType, displayType } from "../../lib/typography";
import { fadeIn, lerp, springAt, staggerFrames, variantOf, wave } from "../../lib/motion";
import { alpha, mix, onColor } from "../../lib/color";
import { BoxFrame, IconBadge, glassStyle } from "../../ui/surfaces";
import { FittedText, blurIn } from "../../ui/text";
import { Glyph } from "../../ui/Glyph";

/**
 * Title + 2–5 bullets revealed one by one, paced over the first half of the scene. The newest bullet is
 * lit in the accent. Variants: 0 numbered · 1 check badges · 2 accent rails.
 */
export const BulletReveal: React.FC<KineticSceneProps<"BulletReveal">> = ({
  title,
  bullets,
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
  const variant = variantOf(seed, sceneIndex, "BulletReveal", 3);
  const wide = box.width / box.height > 1.5;
  const n = bullets.length;

  const titleType = displayType(theme);
  const titleW = wide ? box.width * 0.36 : box.width;
  const titleFit = title
    ? fitText({
        text: title,
        type: titleType,
        maxWidth: titleW,
        maxHeight: wide ? box.height * 0.6 : Math.min(230 * u, box.height * 0.27),
        maxFontSize: (theme.fontDisplay === "Anton" ? 110 : 92) * u,
        maxLines: wide ? 4 : 2,
      })
    : null;
  const gap = 36 * u;
  const titleBlockH = titleFit ? titleFit.height : 0;

  const listX = wide ? titleW + 56 * u : 0;
  const listW = box.width - listX;
  const listMaxH = wide || !titleFit ? box.height : box.height - titleBlockH - gap;
  const rowGap = 18 * u;
  const rowH = Math.min(156 * u, (listMaxH - rowGap * (n - 1)) / n);
  const listH = rowH * n + rowGap * (n - 1);
  const marker = Math.min(rowH * 0.62, 76 * u);
  const padX = 26 * u;
  const textW = listW - padX * 2 - marker - 24 * u;

  const bType = bodyType(theme, 600, { lineHeight: 1.18 });
  const fits0 = bullets.map((b) =>
    fitText({
      text: b,
      type: bType,
      maxWidth: textW,
      maxHeight: rowH - 28 * u,
      maxFontSize: 46 * u,
      maxLines: 2,
    }),
  );
  const common = Math.min(...fits0.map((f) => f.fontSize));
  const fits = bullets.map((b) =>
    fitText({
      text: b,
      type: bType,
      maxWidth: textW,
      maxHeight: rowH - 28 * u,
      maxFontSize: common,
      maxLines: 2,
    }),
  );

  const reveals = staggerFrames(n, durationInFrames, fps, {
    start: titleFit ? 3 : 0,
    span: 0.55,
    minGapSec: 0.13,
    maxGapSec: 1.1,
  });
  let current = 0;
  reveals.forEach((r, i) => {
    if (frame >= r) current = i;
  });

  const contentH = wide ? Math.max(titleBlockH, listH) : titleBlockH + (titleFit ? gap : 0) + listH;
  const top = (box.height - contentH) / 2;

  return (
    <BoxFrame box={box}>
      {titleFit ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: wide ? (box.height - titleBlockH) / 2 : top,
            width: titleW,
            display: "flex",
            flexDirection: "column",
            alignItems: wide ? "flex-start" : "center",
          }}
        >
          <FittedText
            fit={titleFit}
            type={titleType}
            color={theme.text}
            align={wide ? "left" : "center"}
            wordStyle={({ index }) => ({
              ...blurIn(frame, index * 1.4, { blurPx: 14 * u }),
              ...(index === titleFit.words.length - 1 ? { color: theme.accent } : {}),
            })}
          />
        </div>
      ) : null}
      {bullets.map((_, i) => {
        const fit = fits[i];
        if (!fit) return null;
        const start = reveals[i] ?? 0;
        const s = springAt(frame, fps, start, "snappy");
        const o = fadeIn(frame, start, 5);
        const isCurrent = i === current && frame >= start;
        const lit = isCurrent
          ? lerp(frame, [start, start + 8], [0, 1])
          : i < current
            ? lerp(frame, [reveals[i + 1] ?? 0, (reveals[i + 1] ?? 0) + 8], [1, 0])
            : 0;
        const y =
          (wide ? (box.height - listH) / 2 : top + titleBlockH + (titleFit ? gap : 0)) + i * (rowH + rowGap);
        const pulse = isCurrent ? 0.5 + 0.5 * wave(frame, fps, 1.8) : 0;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: listX,
              top: y,
              width: listW,
              height: rowH,
              display: "flex",
              alignItems: "center",
              gap: 24 * u,
              padding: `0 ${padX}px`,
              opacity: o * (frame >= start ? (isCurrent ? 1 : 0.78 + 0.22 * lit) : 0),
              transform: `translateX(${(1 - s) * -70 * u}px) scale(${0.94 + 0.06 * s})`,
              transformOrigin: "left center",
              ...glassStyle(theme, u, {
                radius: Math.min(rowH / 2, 32 * u),
                active: lit * (0.75 + 0.25 * pulse),
              }),
            }}
          >
            {variant === 0 ? (
              <div
                style={{
                  width: marker,
                  height: marker,
                  flex: "none",
                  borderRadius: marker * 0.3,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: displayType(theme).fontFamily,
                  fontWeight: displayType(theme).fontWeight,
                  fontSize: marker * 0.46,
                  color: lit > 0.5 ? onColor(theme.accent) : theme.accent,
                  background: lit > 0.5 ? theme.accent : alpha(theme.accent, 0.12),
                  boxShadow: `inset 0 0 0 ${1.5 * u}px ${alpha(theme.accent, 0.5)}${lit > 0.5 ? `, 0 0 ${24 * u}px ${alpha(theme.accent, 0.55)}` : ""}`,
                  transform: `scale(${0.6 + 0.4 * springAt(frame, fps, start + 2, "pop")})`,
                }}
              >
                {String(i + 1).padStart(2, "0")}
              </div>
            ) : variant === 1 ? (
              <div style={{ transform: `scale(${0.5 + 0.5 * springAt(frame, fps, start + 2, "pop")})` }}>
                <IconBadge
                  theme={theme}
                  icon={icon ?? "Check"}
                  size={marker}
                  shape="circle"
                  solid={lit > 0.5}
                  glow={0.3 + lit * 0.5}
                  draw={lerp(frame, [start + 2, start + 14], [0, 1])}
                />
              </div>
            ) : (
              <div
                style={{
                  width: marker * 0.5,
                  height: rowH * 0.6,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flex: "none",
                }}
              >
                <div
                  style={{
                    width: 8 * u,
                    height: `${100 * springAt(frame, fps, start + 1, "soft")}%`,
                    borderRadius: 8 * u,
                    background: lit > 0.5 ? theme.accent : alpha(theme.text, 0.25),
                    boxShadow: lit > 0.5 ? `0 0 ${18 * u}px ${theme.accent}` : undefined,
                  }}
                />
                <div style={{ marginLeft: 10 * u, opacity: lit }}>
                  <Glyph name="ChevronRight" size={marker * 0.42} color={theme.accent} strokeWidth={2.6} />
                </div>
              </div>
            )}
            <FittedText
              fit={fit}
              type={bType}
              color={mix(theme.text, theme.textMuted, 0.15 * (1 - lit))}
              align="left"
              wordStyle={({ index }) =>
                blurIn(frame, start + 1 + index * 1.2, { blurPx: 8 * u, distanceEm: 0.18, duration: 8 })
              }
            />
          </div>
        );
      })}
    </BoxFrame>
  );
};
