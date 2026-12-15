import React from "react";
import { useVideoConfig } from "remotion";
import { useSceneFrame } from "../../lib/frame";
import type { KineticSceneProps } from "./types";
import { fitText } from "../../lib/fit";
import { bodyType } from "../../lib/typography";
import { blurFilter, fadeIn, lerp, sceneProgress, springAt, variantOf, wave } from "../../lib/motion";
import { alpha, mix } from "../../lib/color";
import { BoxFrame, glassStyle } from "../../ui/surfaces";
import { FittedText } from "../../ui/text";

/** Filled quote mark as SVG (deterministic on every OS, unlike a font glyph). */
const QuoteMark: React.FC<{ size: number; color: string; id: string; glow: string }> = ({
  size,
  color,
  id,
  glow,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="4 6 16 12"
    style={{ display: "block", overflow: "visible", filter: `drop-shadow(0 0 ${size * 0.18}px ${glow})` }}
  >
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={mix(color, "#ffffff", 0.25)} />
        <stop offset="100%" stopColor={color} />
      </linearGradient>
    </defs>
    <path d="M6 17h3l2-4V7H5v6h3zm8 0h3l2-4V7h-6v6h3z" fill={`url(#${id})`} />
  </svg>
);

/**
 * Quote with a big quote mark, word-by-word reveal (ghosted words light up), and an author line.
 * Variants: 0 glass card · 1 accent rail, left aligned · 2 centred, no card.
 */
export const QuoteCard: React.FC<KineticSceneProps<"QuoteCard">> = ({
  quote,
  author,
  role,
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
  const variant = variantOf(seed, sceneIndex, "QuoteCard", 3);
  const centered = variant === 2;
  const card = variant === 0;

  const pad = card ? 56 * u : variant === 1 ? 44 * u : 8 * u;
  const mark = Math.min(130 * u, box.height * 0.16);
  const authorH = (role ? 104 : 64) * u;
  const innerW = box.width - pad * 2 - (variant === 1 ? 12 * u : 0);
  const textMaxH = box.height - pad * 2 - mark * 0.75 - authorH - 40 * u;

  const qType = bodyType(theme, 600, { lineHeight: 1.3, letterSpacingEm: -0.02 });
  const fit = fitText({
    text: `${quote}`,
    type: qType,
    maxWidth: innerW,
    maxHeight: textMaxH,
    maxFontSize: 68 * u,
    maxLines: 8,
  });
  const nWords = fit.words.length;
  const nameType = bodyType(theme, 700, { lineHeight: 1.15, letterSpacingEm: -0.01 });
  const roleType = bodyType(theme, 500, { lineHeight: 1.15 });
  const nameFit = fitText({
    text: author,
    type: nameType,
    maxWidth: innerW - 80 * u,
    maxHeight: 48 * u,
    maxFontSize: 38 * u,
    maxLines: 1,
  });
  const roleFit = role
    ? fitText({
        text: role,
        type: roleType,
        maxWidth: innerW - 80 * u,
        maxHeight: 36 * u,
        maxFontSize: 28 * u,
        maxLines: 1,
      })
    : null;

  const revealStart = 4;
  const span = Math.max(0.6 * fps, Math.min(nWords * 0.11 * fps, durationInFrames * 0.6));
  const per = span / Math.max(1, nWords);
  const revealEnd = revealStart + span;
  const authorAt = Math.min(revealEnd, durationInFrames * 0.5);
  const enter = springAt(frame, fps, 0, "soft");
  const markIn = springAt(frame, fps, 1, "pop");

  const blockH = mark * 0.75 + fit.height + 40 * u + authorH;
  const blockTop = Math.max(pad, (box.height - blockH) / 2);

  return (
    <BoxFrame box={box}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: fadeIn(frame, 0, 6),
          transform: `translateY(${(1 - enter) * 40 * u}px) scale(${0.96 + 0.04 * enter + sceneProgress(frame, durationInFrames) * 0.02})`,
          ...(card ? glassStyle(theme, u, { radius: 40 * u, tint: 0.4 }) : {}),
        }}
      >
        {variant === 1 ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              top: blockTop,
              width: 8 * u,
              height: blockH * springAt(frame, fps, 3, "soft"),
              borderRadius: 8 * u,
              background: `linear-gradient(180deg, ${theme.accent}, ${alpha(theme.accent, 0.1)})`,
              boxShadow: `0 0 ${24 * u}px ${alpha(theme.accent, 0.6)}`,
            }}
          />
        ) : null}
        <div
          style={{
            position: "absolute",
            left: pad + (variant === 1 ? 12 * u : 0),
            top: blockTop,
            width: innerW,
            display: "flex",
            flexDirection: "column",
            alignItems: centered ? "center" : "flex-start",
          }}
        >
          <div
            style={{
              height: mark * 0.75,
              transform: `scale(${0.3 + 0.7 * markIn}) rotate(${(1 - markIn) * -20 + wave(frame, fps, 5) * 2}deg)`,
              transformOrigin: centered ? "center" : "left bottom",
              opacity: fadeIn(frame, 0, 4),
            }}
          >
            <QuoteMark
              size={mark}
              color={theme.accent}
              id={`q-${sceneIndex}`}
              glow={alpha(theme.accent, 0.5)}
            />
          </div>
          <div style={{ marginTop: 18 * u }}>
            <FittedText
              fit={fit}
              type={qType}
              align={centered ? "center" : "left"}
              color={theme.text}
              wordStyle={({ index }) => {
                const at = revealStart + index * per;
                const k = lerp(frame, [at, at + 6], [0, 1]);
                const fresh = lerp(frame, [at, at + 14], [1, 0]);
                return {
                  opacity: 0.16 + 0.84 * k,
                  filter: blurFilter((1 - k) * 5 * u),
                  color: fresh > 0.01 && k > 0 ? mix(theme.text, theme.accent, fresh * 0.9) : undefined,
                };
              }}
            />
          </div>
          <div
            style={{
              marginTop: 40 * u,
              display: "flex",
              alignItems: "center",
              gap: 20 * u,
              opacity: fadeIn(frame, authorAt, 8),
              transform: `translateY(${(1 - fadeIn(frame, authorAt, 10)) * 18 * u}px)`,
            }}
          >
            <div
              style={{
                width: 56 * u * springAt(frame, fps, authorAt, "soft"),
                height: 4 * u,
                borderRadius: 4 * u,
                background: theme.accent,
                boxShadow: `0 0 ${14 * u}px ${theme.accent}`,
              }}
            />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: centered ? "center" : "flex-start",
              }}
            >
              <FittedText
                fit={nameFit}
                type={nameType}
                color={theme.text}
                align={centered ? "center" : "left"}
              />
              {roleFit ? (
                <FittedText
                  fit={roleFit}
                  type={roleType}
                  color={theme.textMuted}
                  align={centered ? "center" : "left"}
                  style={{ marginTop: 6 * u }}
                />
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </BoxFrame>
  );
};
