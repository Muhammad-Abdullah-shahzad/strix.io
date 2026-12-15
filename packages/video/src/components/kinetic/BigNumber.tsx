import React from "react";
import { Easing, useVideoConfig } from "remotion";
import { useSceneFrame } from "../../lib/frame";
import type { KineticSceneProps } from "./types";
import { fitText, measureLine } from "../../lib/fit";
import { bodyType, displayType, labelType } from "../../lib/typography";
import { fadeIn, lerp, sceneProgress, springAt, variantOf, wave } from "../../lib/motion";
import { alpha, mix } from "../../lib/color";
import { formatNumber } from "../../lib/format";
import { BoxFrame, IconBadge } from "../../ui/surfaces";
import { FittedText, blurIn, shinyText } from "../../ui/text";

/**
 * A big statistic that counts up. Variants: 0 progress ring · 1 stacked with meter bar · 2 odometer digits.
 */
export const BigNumber: React.FC<KineticSceneProps<"BigNumber">> = ({
  value,
  decimals,
  prefix,
  suffix,
  label,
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
  const variant = variantOf(seed, sceneIndex, "BigNumber", 3);
  const dec = decimals ?? (Number.isInteger(value) ? 0 : 1);

  // Short suffixes ("%", "M", "x") sit on the number; longer ones (" years") get their own line.
  const suf = suffix ?? "";
  const inlineSuffix = suf.trim().length <= 3 && !/^\s/.test(suf) ? suf.trim() : "";
  const unitLine = inlineSuffix ? "" : suf.trim();
  const pre = prefix?.trim() ?? "";

  const countEnd = Math.round(Math.min(1.6 * fps, Math.max(0.8 * fps, durationInFrames * 0.5)));
  // Easing.exp stops at 1 - 2^-10, which would leave large values one short (977 → 976): rescale to land on 1.
  const p = Math.min(1, lerp(frame, [0, countEnd], [0, 1], Easing.out(Easing.exp)) / (1 - 2 ** -10));
  const shown = value * p;
  const finalText = `${pre}${formatNumber(value, dec)}${inlineSuffix}`;
  const currentText = `${pre}${formatNumber(shown, dec)}${inlineSuffix}`;

  const numType = displayType(theme, {
    lineHeight: 1,
    letterSpacingEm: theme.fontDisplay === "Anton" ? 0 : -0.04,
  });
  const labelSpec = bodyType(theme, 600, { lineHeight: 1.22 });
  const unitSpec = labelType(theme, { letterSpacingEm: 0.22 });

  const ring = variant === 0;
  const ringD = Math.min(box.width * 0.86, box.height * 0.66);
  const badge = icon && !ring ? Math.min(120 * u, box.height * 0.14) : 0;
  const labelFit = fitText({
    text: label,
    type: labelSpec,
    maxWidth: box.width * 0.88,
    maxHeight: box.height * 0.2,
    maxFontSize: 50 * u,
    maxLines: 3,
  });
  const unitH = unitLine ? 40 * u : 0;
  const numMaxW = ring ? ringD * 0.74 : box.width * 0.96;
  const numMaxH = ring
    ? ringD * 0.42
    : Math.max(
        100 * u,
        box.height - labelFit.height - badge - unitH - 32 * u * 3 - (variant === 1 ? 40 * u : 0),
      );
  const numFit = fitText({
    text: finalText,
    type: numType,
    maxWidth: numMaxW,
    maxHeight: numMaxH,
    maxFontSize: 340 * u,
    maxLines: 1,
  });

  // Odometer: every digit column uses the widest digit so the number never jiggles.
  let fontSize = numFit.fontSize;
  let digitW = 0;
  if (variant === 2) {
    digitW = Math.max(...Array.from({ length: 10 }, (_, d) => measureLine(String(d), numType, 100))) / 100;
    const odoWidth =
      [...finalText].reduce(
        (w, ch) => w + (/\d/.test(ch) ? digitW * 100 : measureLine(ch, numType, 100)),
        0,
      ) / 100;
    fontSize = Math.min(fontSize, (numMaxW * 0.97) / Math.max(1e-6, odoWidth));
  }

  const punch = springAt(frame, fps, countEnd - 2, "pop");
  const punchScale = 1 + 0.07 * Math.sin(Math.min(1, punch) * Math.PI);
  const glow = 0.55 + 0.25 * (0.5 + 0.5 * wave(frame, fps, 2.6));
  const enter = springAt(frame, fps, 0, "snappy");
  const drift = sceneProgress(frame, durationInFrames);

  const numberStyle: React.CSSProperties = {
    fontFamily: numType.fontFamily,
    fontWeight: numType.fontWeight,
    fontSize,
    lineHeight: 1,
    letterSpacing: `${numType.letterSpacingEm}em`,
    whiteSpace: "nowrap",
    display: "inline-block",
    filter: `drop-shadow(0 0 ${36 * u}px ${alpha(theme.accent, 0.45 * glow)})`,
    transform: `scale(${(0.72 + 0.28 * enter) * punchScale})`,
    opacity: fadeIn(frame, 0, 4),
  };

  const numberEl =
    variant === 2 ? (
      <Odometer
        text={finalText}
        value={shown}
        dec={dec}
        pre={pre}
        suffix={inlineSuffix}
        fontSize={fontSize}
        digitW={digitW}
        style={numberStyle}
        theme={theme}
        frame={frame}
        fps={fps}
      />
    ) : (
      <span style={{ ...numberStyle }}>
        <span
          style={shinyText(theme, frame, fps, {
            start: countEnd,
            periodSec: 3.6,
            base: mix(theme.accent, theme.text, 0.12),
          })}
        >
          {currentText}
        </span>
      </span>
    );

  const labelEl = (
    <div
      style={{
        opacity: fadeIn(frame, 5, 10),
        transform: `translateY(${(1 - fadeIn(frame, 5, 12)) * 24 * u}px)`,
      }}
    >
      <FittedText
        fit={labelFit}
        type={labelSpec}
        color={alpha(theme.text, 0.86)}
        wordStyle={({ index }) => blurIn(frame, 6 + index * 1.2, { blurPx: 8 * u, distanceEm: 0.2 })}
      />
    </div>
  );

  const unitEl = unitLine ? (
    <div
      style={{
        fontFamily: unitSpec.fontFamily,
        fontWeight: unitSpec.fontWeight,
        fontSize: 30 * u,
        letterSpacing: `${unitSpec.letterSpacingEm}em`,
        color: theme.accent,
        textTransform: "uppercase",
        opacity: fadeIn(frame, 4, 8),
        marginTop: -8 * u,
      }}
    >
      {unitLine}
    </div>
  ) : null;

  if (ring) {
    const r = ringD / 2 - 14 * u;
    const C = 2 * Math.PI * r;
    return (
      <BoxFrame box={box}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 36 * u,
          }}
        >
          <div
            style={{
              position: "relative",
              width: ringD,
              height: ringD,
              transform: `scale(${0.85 + enter * 0.15 + drift * 0.03})`,
            }}
          >
            <svg width={ringD} height={ringD} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
              <defs>
                <linearGradient id={`bn-grad-${sceneIndex}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={mix(theme.accent, "#ffffff", 0.25)} />
                  <stop offset="100%" stopColor={mix(theme.accent, theme.accentAlt, 0.45)} />
                </linearGradient>
                <radialGradient id={`bn-core-${sceneIndex}`}>
                  <stop offset="0%" stopColor={alpha(theme.accent, 0.22 * glow)} />
                  <stop offset="70%" stopColor={alpha(theme.accent, 0.04)} />
                  <stop offset="100%" stopColor={alpha(theme.accent, 0)} />
                </radialGradient>
              </defs>
              <circle cx={ringD / 2} cy={ringD / 2} r={r} fill={`url(#bn-core-${sceneIndex})`} />
              <circle
                cx={ringD / 2}
                cy={ringD / 2}
                r={r}
                fill="none"
                stroke={alpha(theme.text, 0.08)}
                strokeWidth={18 * u}
              />
              <circle
                cx={ringD / 2}
                cy={ringD / 2}
                r={r}
                fill="none"
                stroke={`url(#bn-grad-${sceneIndex})`}
                strokeWidth={18 * u}
                strokeLinecap="round"
                strokeDasharray={`${C} ${C}`}
                strokeDashoffset={C * (1 - p * 0.999)}
                transform={`rotate(-90 ${ringD / 2} ${ringD / 2})`}
                style={{ filter: `drop-shadow(0 0 ${14 * u}px ${alpha(theme.accent, 0.8)})` }}
              />
              <circle
                cx={ringD / 2}
                cy={ringD / 2}
                r={r + 34 * u}
                fill="none"
                stroke={alpha(theme.text, 0.16)}
                strokeWidth={3 * u}
                strokeDasharray={`${2 * u} ${18 * u}`}
                transform={`rotate(${frame * 0.4} ${ringD / 2} ${ringD / 2})`}
                opacity={fadeIn(frame, 2, 12)}
              />
            </svg>
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 10 * u,
              }}
            >
              {icon ? (
                <div
                  style={{
                    opacity: fadeIn(frame, 2, 8),
                    transform: `translateY(${wave(frame, fps, 3) * 4 * u}px)`,
                  }}
                >
                  <IconBadge
                    theme={theme}
                    icon={icon}
                    size={86 * u}
                    draw={lerp(frame, [2, 20], [0, 1])}
                    glow={0.6}
                    shape="circle"
                  />
                </div>
              ) : null}
              {numberEl}
              {unitEl}
            </div>
          </div>
          {labelEl}
        </div>
      </BoxFrame>
    );
  }

  return (
    <BoxFrame box={box}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 32 * u,
          transform: `scale(${1 + drift * 0.025})`,
        }}
      >
        {badge ? (
          <div
            style={{
              transform: `scale(${0.5 + enter * 0.5}) translateY(${wave(frame, fps, 3.4) * 5 * u}px)`,
              opacity: fadeIn(frame, 0, 6),
            }}
          >
            <IconBadge
              theme={theme}
              icon={icon}
              size={badge}
              draw={lerp(frame, [2, 22], [0, 1])}
              glow={glow}
            />
          </div>
        ) : null}
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
          {numberEl}
          {unitEl}
        </div>
        {variant === 1 ? (
          <div
            style={{
              width: box.width * 0.7,
              height: 14 * u,
              borderRadius: 14 * u,
              background: alpha(theme.text, 0.08),
              overflow: "hidden",
              opacity: fadeIn(frame, 2, 8),
            }}
          >
            <div
              style={{
                width: `${p * 100}%`,
                height: "100%",
                borderRadius: 14 * u,
                background: `linear-gradient(90deg, ${alpha(theme.accent, 0.5)}, ${theme.accent})`,
                boxShadow: `0 0 ${20 * u}px ${theme.accent}`,
              }}
            />
          </div>
        ) : null}
        {labelEl}
      </div>
    </BoxFrame>
  );
};

/** Rolling digit columns (odometer). Lower places spin faster, like a real counter. */
const Odometer: React.FC<{
  text: string;
  value: number;
  dec: number;
  pre: string;
  suffix: string;
  fontSize: number;
  digitW: number;
  style: React.CSSProperties;
  theme: KineticSceneProps<"BigNumber">["theme"];
  frame: number;
  fps: number;
}> = ({ text, value, dec, fontSize, digitW, style, theme }) => {
  // Map each digit character of the final text to its decimal place.
  const chars = [...text];
  const digitIdx = chars.map((c, i) => (/\d/.test(c) ? i : -1)).filter((i) => i >= 0);
  const nDigits = digitIdx.length;
  const scaled = Math.abs(value) * 10 ** dec;
  const h = fontSize * 1.18;
  return (
    <span style={{ ...style, display: "inline-flex", alignItems: "center" }}>
      {chars.map((c, i) => {
        const k = digitIdx.indexOf(i);
        if (k < 0) {
          return (
            <span
              key={i}
              style={{ color: theme.accent, display: "inline-block", height: h, lineHeight: `${h}px` }}
            >
              {c}
            </span>
          );
        }
        const place = nDigits - 1 - k;
        const pos = (scaled / 10 ** place) % 10;
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              position: "relative",
              width: digitW * fontSize,
              height: h,
              overflow: "hidden",
              WebkitMaskImage:
                "linear-gradient(180deg, transparent 0%, black 12%, black 88%, transparent 100%)",
              maskImage: "linear-gradient(180deg, transparent 0%, black 12%, black 88%, transparent 100%)",
            }}
          >
            <span
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 0,
                transform: `translateY(${-pos * h}px)`,
                textAlign: "center",
              }}
            >
              {Array.from({ length: 11 }, (_, d) => (
                <span
                  key={d}
                  style={{ display: "block", height: h, lineHeight: `${h}px`, color: theme.text }}
                >
                  {d % 10}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
};
