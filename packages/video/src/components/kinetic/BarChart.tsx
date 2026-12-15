import React from "react";
import { useVideoConfig } from "remotion";
import { useSceneFrame } from "../../lib/frame";
import type { KineticSceneProps } from "./types";
import { fitText, measureLine } from "../../lib/fit";
import { bodyType, displayType } from "../../lib/typography";
import { fadeIn, springAt, variantOf, wave } from "../../lib/motion";
import { alpha, mix } from "../../lib/color";
import { autoDecimals, formatNumber, withUnit } from "../../lib/format";
import { BoxFrame } from "../../ui/surfaces";
import { FittedText, blurIn } from "../../ui/text";

/**
 * Bar chart with staggered growth, counting value labels and the highlighted bar in the accent
 * (falls back to the largest bar). Horizontal rows in tall boxes, columns in wide boxes.
 * Variants: 0 rows with values on top · 1 rows with values riding the bar tips · 2 columns (≤ 4 bars).
 */
export const BarChart: React.FC<KineticSceneProps<"BarChart">> = ({
  title,
  unit,
  bars,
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
  const n = bars.length;
  const wide = box.width / box.height > 1.4;
  const variant = variantOf(seed, sceneIndex, "BarChart", 3);
  const columns = wide || (variant === 2 && n <= 4);

  const maxAbs = Math.max(1e-9, ...bars.map((b) => Math.abs(b.value)));
  const explicit = bars.findIndex((b) => b.highlight);
  const hiSet = new Set(
    explicit >= 0
      ? bars.map((b, i) => (b.highlight ? i : -1)).filter((i) => i >= 0)
      : [
          bars.reduce(
            (best, b, i) => (Math.abs(b.value) > Math.abs(bars[best]?.value ?? -Infinity) ? i : best),
            0,
          ),
        ],
  );
  const decimals = Math.max(...bars.map((b) => autoDecimals(b.value)));
  const valueText = (v: number) => withUnit(formatNumber(v, decimals), unit);

  const titleType = displayType(theme);
  const titleFit = title
    ? fitText({
        text: title,
        type: titleType,
        maxWidth: box.width,
        maxHeight: Math.min(160 * u, box.height * 0.18),
        maxFontSize: 84 * u,
        maxLines: 2,
      })
    : null;
  const titleH = titleFit ? titleFit.height + 40 * u : 0;
  const areaH = box.height - titleH;

  const stagger = Math.max(2, Math.min(0.16 * fps, (durationInFrames * 0.3) / n));
  const growAt = (i: number) => 1 + i * stagger;
  const grow = (i: number) => springAt(frame, fps, growAt(i), "soft");

  const labelType = bodyType(theme, 600, { lineHeight: 1.15 });
  const valueType = displayType(theme, {
    lineHeight: 1,
    letterSpacingEm: theme.fontDisplay === "Anton" ? 0.01 : -0.02,
  });
  const shimmer = ((frame / fps) % 2.4) / 2.4;

  const fillStyle = (i: number, vertical: boolean): React.CSSProperties => {
    const hot = hiSet.has(i);
    const neg = (bars[i]?.value ?? 0) < 0;
    const dir = vertical ? "0deg" : "90deg";
    return {
      background: hot
        ? `linear-gradient(${dir}, ${mix(theme.accent, theme.background, 0.25)}, ${theme.accent} 70%, ${mix(theme.accent, "#fff", 0.25)})`
        : neg
          ? `linear-gradient(${dir}, ${alpha(theme.textMuted, 0.25)}, ${alpha(theme.textMuted, 0.45)})`
          : `linear-gradient(${dir}, ${alpha(mix(theme.text, theme.accent, 0.15), 0.22)}, ${alpha(mix(theme.text, theme.accent, 0.2), 0.5)})`,
      boxShadow: hot
        ? `0 0 ${32 * u}px ${alpha(theme.accent, 0.55)}, inset 0 ${2 * u}px 0 ${alpha("#fff", 0.25)}`
        : `inset 0 ${2 * u}px 0 ${alpha("#fff", 0.12)}, inset 0 0 0 ${1 * u}px ${alpha("#fff", 0.06)}`,
      overflow: "hidden",
    };
  };
  const shine = (vertical: boolean) => (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: `linear-gradient(${vertical ? "0deg" : "90deg"}, transparent ${shimmer * 140 - 40}%, ${alpha("#fff", 0.35)} ${shimmer * 140 - 20}%, transparent ${shimmer * 140}%)`,
      }}
    />
  );

  if (columns) {
    const colW = box.width / n;
    const barW = Math.min(170 * u, colW * 0.58);
    const labelFits0 = bars.map((b) =>
      fitText({
        text: b.label,
        type: labelType,
        maxWidth: colW - 20 * u,
        maxHeight: 84 * u,
        maxFontSize: 34 * u,
        maxLines: 2,
      }),
    );
    const lSize = Math.min(...labelFits0.map((f) => f.fontSize));
    const labelFits = bars.map((b) =>
      fitText({
        text: b.label,
        type: labelType,
        maxWidth: colW - 20 * u,
        maxHeight: 84 * u,
        maxFontSize: lSize,
        maxLines: 2,
      }),
    );
    const labelH = Math.max(...labelFits.map((f) => f.height));
    const vSize = Math.min(
      64 * u,
      ...bars.map(
        (b) => ((colW - 16 * u) * 100) / Math.max(1, measureLine(valueText(b.value), valueType, 100)),
      ),
    );
    const valueH = vSize * 1.1;
    const baseY = titleH + areaH - labelH - 24 * u;
    const maxBarH = baseY - titleH - valueH - 20 * u;
    return (
      <BoxFrame box={box}>
        {titleFit ? (
          <FittedText
            fit={titleFit}
            type={titleType}
            color={theme.text}
            wordStyle={({ index }) => blurIn(frame, index * 1.5, { blurPx: 12 * u })}
          />
        ) : null}
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <div
            key={g}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: baseY - maxBarH * g,
              height: 1.5 * u,
              background: alpha(theme.text, 0.06),
              opacity: fadeIn(frame, 0, 10),
            }}
          />
        ))}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: baseY,
            height: 3 * u,
            borderRadius: 3 * u,
            background: alpha(theme.text, 0.22),
          }}
        />
        {bars.map((b, i) => {
          const g = grow(i);
          const h = Math.max(6 * u, (Math.abs(b.value) / maxAbs) * maxBarH * g);
          const cx = colW * i + colW / 2;
          const hot = hiSet.has(i);
          const lf = labelFits[i];
          return (
            <React.Fragment key={i}>
              <div
                style={{
                  position: "absolute",
                  left: cx - barW / 2,
                  top: baseY - h,
                  width: barW,
                  height: h,
                  borderRadius: `${18 * u}px ${18 * u}px ${4 * u}px ${4 * u}px`,
                  ...fillStyle(i, true),
                  opacity: fadeIn(frame, growAt(i), 4),
                }}
              >
                {hot ? shine(true) : null}
              </div>
              <div
                style={{
                  position: "absolute",
                  left: cx - colW / 2,
                  width: colW,
                  top: baseY - h - valueH - 10 * u,
                  textAlign: "center",
                  fontFamily: valueType.fontFamily,
                  fontWeight: valueType.fontWeight,
                  fontSize: vSize,
                  lineHeight: 1.1,
                  color: hot ? theme.accent : theme.text,
                  opacity: fadeIn(frame, growAt(i) + 2, 6),
                  whiteSpace: "nowrap",
                  filter: hot ? `drop-shadow(0 0 ${16 * u}px ${alpha(theme.accent, 0.6)})` : undefined,
                }}
              >
                {valueText(b.value * g)}
              </div>
              {lf ? (
                <div
                  style={{
                    position: "absolute",
                    left: cx - colW / 2,
                    width: colW,
                    top: baseY + 18 * u,
                    opacity: fadeIn(frame, growAt(i), 8),
                  }}
                >
                  <FittedText fit={lf} type={labelType} color={hot ? theme.text : theme.textMuted} />
                </div>
              ) : null}
            </React.Fragment>
          );
        })}
      </BoxFrame>
    );
  }

  // Horizontal rows
  const rowGap = 22 * u;
  const rowH = Math.min(150 * u, (areaH - rowGap * (n - 1)) / n);
  const barH = Math.max(18 * u, Math.min(40 * u, rowH * 0.32));
  const lineH = rowH - barH - 12 * u;
  const riding = variant === 1;
  const vSize = Math.min(lineH * 0.9, (riding ? 44 : 52) * u);
  const valueW = riding
    ? Math.max(...bars.map((b) => measureLine(valueText(b.value), valueType, vSize))) + 24 * u
    : 0;
  const trackW = box.width - valueW;
  const labelMaxW = riding
    ? box.width
    : box.width - Math.max(...bars.map((b) => measureLine(valueText(b.value), valueType, vSize))) - 32 * u;
  const labelFits0 = bars.map((b) =>
    fitText({
      text: b.label,
      type: labelType,
      maxWidth: labelMaxW,
      maxHeight: lineH,
      maxFontSize: 38 * u,
      maxLines: 1,
    }),
  );
  const lSize = Math.min(...labelFits0.map((f) => f.fontSize));
  const blockH = rowH * n + rowGap * (n - 1);
  const top = titleH + (areaH - blockH) / 2;

  return (
    <BoxFrame box={box}>
      {titleFit ? (
        <FittedText
          fit={titleFit}
          type={titleType}
          color={theme.text}
          wordStyle={({ index }) => blurIn(frame, index * 1.5, { blurPx: 12 * u })}
        />
      ) : null}
      {[0.25, 0.5, 0.75, 1].map((g) => (
        <div
          key={g}
          style={{
            position: "absolute",
            top: top - 10 * u,
            height: blockH + 20 * u,
            left: trackW * g,
            width: 1.5 * u,
            background: alpha(theme.text, 0.05),
            opacity: fadeIn(frame, 0, 10),
          }}
        />
      ))}
      {bars.map((b, i) => {
        const g = grow(i);
        const y = top + i * (rowH + rowGap);
        const w = Math.max(barH, (Math.abs(b.value) / maxAbs) * trackW * g);
        const hot = hiSet.has(i);
        const lf = fitText({
          text: b.label,
          type: labelType,
          maxWidth: labelMaxW,
          maxHeight: lineH,
          maxFontSize: lSize,
          maxLines: 1,
        });
        const k = fadeIn(frame, growAt(i), 6);
        const valueEl = (
          <span
            style={{
              fontFamily: valueType.fontFamily,
              fontWeight: valueType.fontWeight,
              fontSize: vSize,
              lineHeight: 1,
              letterSpacing: `${valueType.letterSpacingEm}em`,
              color: hot ? theme.accent : theme.text,
              whiteSpace: "nowrap",
              filter: hot ? `drop-shadow(0 0 ${16 * u}px ${alpha(theme.accent, 0.6)})` : undefined,
            }}
          >
            {valueText(b.value * g)}
          </span>
        );
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 0,
              top: y,
              width: box.width,
              height: rowH,
              opacity: k,
              transform: `translateX(${(1 - k) * -30 * u}px)`,
            }}
          >
            <div
              style={{
                height: lineH,
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-between",
              }}
            >
              <FittedText fit={lf} type={labelType} color={hot ? theme.text : theme.textMuted} align="left" />
              {riding ? null : valueEl}
            </div>
            <div
              style={{
                position: "absolute",
                left: 0,
                bottom: 0,
                width: trackW,
                height: barH,
                borderRadius: barH / 2,
                background: alpha(theme.text, 0.07),
                boxShadow: `inset 0 0 0 ${1 * u}px ${alpha(theme.text, 0.05)}`,
              }}
            />
            <div
              style={{
                position: "absolute",
                left: 0,
                bottom: 0,
                width: w,
                height: barH,
                borderRadius: barH / 2,
                ...fillStyle(i, false),
                transform: hot ? `scaleY(${1 + 0.04 * wave(frame, fps, 1.8)})` : undefined,
              }}
            >
              {hot ? shine(false) : null}
            </div>
            {riding ? (
              <div
                style={{
                  position: "absolute",
                  left: w + 14 * u,
                  bottom: (barH - vSize) / 2,
                  height: vSize,
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {valueEl}
              </div>
            ) : null}
          </div>
        );
      })}
    </BoxFrame>
  );
};
