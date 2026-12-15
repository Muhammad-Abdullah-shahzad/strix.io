import React from "react";
import { useVideoConfig } from "remotion";
import { useSceneFrame } from "../../lib/frame";
import type { Theme } from "@strix/shared";
import type { KineticSceneProps } from "./types";
import { fitText, type FitResult } from "../../lib/fit";
import { bodyType, displayType, type TypeSpec } from "../../lib/typography";
import { fadeIn, lerp, springAt, variantOf, wave } from "../../lib/motion";
import { alpha, mix, onColor } from "../../lib/color";
import { BoxFrame, IconBadge, glassStyle } from "../../ui/surfaces";
import { FittedText, blurIn } from "../../ui/text";

type Side = KineticSceneProps<"Comparison">["left"];

/**
 * A vs B: two glass panels (side by side, or stacked in tall boxes) with a spinning-in "VS" badge,
 * points revealed alternately, and an optional verdict pill. Left side uses accentAlt, right the accent.
 * Variants: 0 cards · 1 split with a glowing divider · 2 cards with header bands.
 */
export const Comparison: React.FC<KineticSceneProps<"Comparison">> = ({
  title,
  left,
  right,
  verdict,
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
  const variant = variantOf(seed, sceneIndex, "Comparison", 3);
  const stacked = box.width / box.height < 0.85;

  const titleType = displayType(theme);
  const titleFit = title
    ? fitText({
        text: title,
        type: titleType,
        maxWidth: box.width,
        maxHeight: Math.min(170 * u, box.height * 0.18),
        maxFontSize: 88 * u,
        maxLines: 2,
      })
    : null;
  const verdictType = bodyType(theme, 700, { lineHeight: 1.15, letterSpacingEm: -0.005 });
  const verdictFit = verdict
    ? fitText({
        text: verdict,
        type: verdictType,
        maxWidth: box.width * 0.82,
        maxHeight: 76 * u,
        maxFontSize: 38 * u,
        maxLines: 2,
      })
    : null;
  const gap = 28 * u;
  const titleH = titleFit ? titleFit.height + gap : 0;
  const verdictH = verdictFit ? verdictFit.height + 40 * u + gap : 0;
  const panelsH = box.height - titleH - verdictH;
  const vs = Math.min(128 * u, (stacked ? panelsH : box.width) * 0.16);
  const between = stacked ? vs * 0.55 : 28 * u;
  const panelW = stacked ? box.width : (box.width - between) / 2;
  const panelH = stacked ? (panelsH - between) / 2 : panelsH;

  // Padding: the side facing the VS badge gets extra room so the badge never covers text.
  const pad = 30 * u;
  const nearPad = Math.max(pad, vs / 2 - between / 2 + 18 * u);
  const innerW = stacked ? panelW - pad * 2 : panelW - pad - nearPad;
  const innerH = stacked ? panelH - pad - nearPad : panelH - pad * 2;
  const iconSize = (stacked ? 72 : 84) * u;

  const labelType = displayType(theme, { lineHeight: 1 });
  const labelMaxW = stacked ? innerW - iconSize - 24 * u : innerW;
  const labelMaxH = stacked ? 76 * u : Math.min(150 * u, innerH * 0.26);
  const labelFits = [left, right].map((s) =>
    fitText({
      text: s.label,
      type: labelType,
      maxWidth: labelMaxW,
      maxHeight: labelMaxH,
      maxFontSize: 80 * u,
      maxLines: 2,
    }),
  );
  const labelSize = Math.min(...labelFits.map((f) => f.fontSize));
  const labels = [left, right].map((s) =>
    fitText({
      text: s.label,
      type: labelType,
      maxWidth: labelMaxW,
      maxHeight: labelMaxH,
      maxFontSize: labelSize,
      maxLines: 2,
    }),
  );
  const labelH = Math.max(...labels.map((l) => l.height));
  const headerH = stacked ? Math.max(iconSize, labelH) : iconSize + 16 * u + labelH;

  // Points: one common font size across both panels.
  const pointType = bodyType(theme, 500, { lineHeight: 1.2 });
  const maxPts = Math.max(left.points.length, right.points.length);
  const ptGap = 16 * u;
  const ptAreaH = innerH - headerH - 26 * u;
  const ptRowH = (ptAreaH - ptGap * (maxPts - 1)) / maxPts;
  const ptW = innerW - 30 * u;
  const raw = [...left.points, ...right.points].map((p) =>
    fitText({ text: p, type: pointType, maxWidth: ptW, maxHeight: ptRowH, maxFontSize: 44 * u, maxLines: 3 }),
  );
  const common = Math.min(...raw.map((f) => f.fontSize));
  const fitPts = (pts: string[]) =>
    pts.map((p) =>
      fitText({
        text: p,
        type: pointType,
        maxWidth: ptW,
        maxHeight: ptRowH,
        maxFontSize: common,
        maxLines: 3,
      }),
    );
  const leftPts = fitPts(left.points);
  const rightPts = fitPts(right.points);
  // Both panels share one content height so their headers line up.
  const colH = (pts: FitResult[]) =>
    headerH + 26 * u + pts.reduce((a, f) => a + f.height, 0) + ptGap * (pts.length - 1);
  const contentH = Math.min(innerH, Math.max(colH(leftPts), colH(rightPts)));
  const contentTop = (innerH - contentH) / 2;

  // Timing
  const pointStart = 8;
  const totalPts = left.points.length + right.points.length;
  const ptGapF = Math.max(
    2,
    Math.min(0.5 * fps, (durationInFrames * 0.5 - pointStart) / Math.max(1, totalPts)),
  );
  const pointAt = (sideIdx: number, i: number) => pointStart + (i * 2 + sideIdx) * ptGapF;
  const verdictAt = Math.round(
    Math.min(durationInFrames - 0.7 * fps, Math.max(pointAt(1, maxPts - 1) + 8, durationInFrames * 0.5)),
  );

  const leftTheme: Theme = { ...theme, accent: theme.accentAlt };
  const top0 = titleH;

  const panel = (side: Side, idx: 0 | 1) => {
    const t = idx === 0 ? leftTheme : theme;
    const s = springAt(frame, fps, idx * 3, "snappy");
    const dir = idx === 0 ? -1 : 1;
    const x = stacked ? 0 : idx === 0 ? 0 : panelW + between;
    const y = stacked ? top0 + (idx === 0 ? 0 : panelH + between) : top0;
    const float = wave(frame, fps, 4, idx * Math.PI) * 4 * u;
    const pts = idx === 0 ? leftPts : rightPts;
    const label = labels[idx] as FitResult;
    return (
      <div
        key={idx}
        style={{
          position: "absolute",
          left: x,
          top: y,
          width: panelW,
          height: panelH,
          overflow: "hidden",
          opacity: fadeIn(frame, idx * 3, 6),
          transform: stacked
            ? `translateX(${(1 - s) * dir * 120 * u}px) translateY(${float}px)`
            : `translateX(${(1 - s) * dir * 90 * u}px) translateY(${float}px)`,
          ...glassStyle(t, u, {
            radius: 32 * u,
            tint: variant === 1 ? 0.9 : 0.5,
            strength: variant === 1 ? 0.75 : 1,
          }),
        }}
      >
        {variant === 2 ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              height: "45%",
              background: `linear-gradient(180deg, ${alpha(t.accent, 0.2)}, ${alpha(t.accent, 0)})`,
            }}
          />
        ) : null}
        <div
          style={{
            position: "absolute",
            top: stacked ? (idx === 0 ? pad : nearPad) : pad,
            bottom: stacked ? (idx === 0 ? nearPad : pad) : pad,
            left: stacked || idx === 0 ? pad : nearPad,
            right: stacked || idx === 1 ? pad : nearPad,
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-start",
            paddingTop: contentTop,
            gap: 26 * u,
          }}
        >
          <div
            style={{
              height: headerH,
              display: "flex",
              flexDirection: stacked ? "row" : "column",
              alignItems: stacked ? "center" : "flex-start",
              justifyContent: "flex-start",
              gap: stacked ? 22 * u : 16 * u,
            }}
          >
            <IconBadge
              theme={t}
              icon={side.icon}
              fallback={idx === 0 ? "Circle" : "Square"}
              size={iconSize}
              draw={lerp(frame, [idx * 3 + 4, idx * 3 + 20], [0, 1])}
              glow={0.5}
            />
            <FittedText
              fit={label}
              type={labelType}
              color={t.accent}
              align="left"
              style={{ filter: `drop-shadow(0 0 ${20 * u}px ${alpha(t.accent, 0.35)})` }}
            />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: ptGap }}>
            {pts.map((fit, i) => {
              const at = pointAt(idx, i);
              return <PointRow key={i} fit={fit} type={pointType} theme={t} u={u} frame={frame} at={at} />;
            })}
          </div>
        </div>
      </div>
    );
  };

  const vsIn = springAt(frame, fps, 5, "pop");
  const vsCx = stacked ? box.width / 2 : panelW + between / 2;
  const vsCy = stacked ? top0 + panelH + between / 2 : top0 + panelH * 0.5;

  return (
    <BoxFrame box={box}>
      {titleFit ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: box.width }}>
          <FittedText
            fit={titleFit}
            type={titleType}
            color={theme.text}
            wordStyle={({ index }) => blurIn(frame, index * 1.5, { blurPx: 12 * u })}
          />
        </div>
      ) : null}
      {panel(left, 0)}
      {panel(right, 1)}
      {variant === 1 && !stacked ? (
        <div
          style={{
            position: "absolute",
            left: vsCx - 2 * u,
            top: top0,
            width: 4 * u,
            height: panelH * springAt(frame, fps, 2, "soft"),
            background: `linear-gradient(180deg, ${alpha(theme.text, 0)}, ${theme.accent}, ${alpha(theme.text, 0)})`,
            boxShadow: `0 0 ${20 * u}px ${theme.accent}`,
          }}
        />
      ) : null}
      <div
        style={{
          position: "absolute",
          left: vsCx - vs / 2,
          top: vsCy - vs / 2,
          width: vs,
          height: vs,
          borderRadius: "50%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: `radial-gradient(circle at 30% 25%, ${mix(theme.accent, "#ffffff", 0.3)}, ${theme.accent} 60%, ${mix(theme.accent, theme.accentAlt, 0.5)})`,
          boxShadow: `0 0 0 ${8 * u}px ${alpha(theme.background, 0.85)}, 0 0 ${(50 + 20 * wave(frame, fps, 1.6)) * u}px ${alpha(theme.accent, 0.7)}`,
          transform: `scale(${vsIn * (1 + 0.04 * wave(frame, fps, 1.6))}) rotate(${(1 - vsIn) * -200 + wave(frame, fps, 3.5) * 4}deg)`,
          fontFamily: displayType(theme).fontFamily,
          fontWeight: displayType(theme).fontWeight,
          fontSize: vs * 0.4,
          color: onColor(theme.accent),
          letterSpacing: "0.02em",
        }}
      >
        VS
      </div>
      {verdictFit ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            width: box.width,
            top: box.height - verdictFit.height - 40 * u,
            display: "flex",
            justifyContent: "center",
            opacity: fadeIn(frame, verdictAt, 6),
            transform: `translateY(${(1 - springAt(frame, fps, verdictAt, "pop")) * 30 * u}px) scale(${0.85 + 0.15 * springAt(frame, fps, verdictAt, "pop")})`,
          }}
        >
          <div
            style={{
              padding: `${20 * u}px ${36 * u}px`,
              borderRadius: 999,
              background: `linear-gradient(135deg, ${theme.accent}, ${mix(theme.accent, theme.accentAlt, 0.4)})`,
              boxShadow: `0 0 ${(36 + 12 * wave(frame, fps, 2)) * u}px ${alpha(theme.accent, 0.55)}`,
            }}
          >
            <FittedText fit={verdictFit} type={verdictType} color={onColor(theme.accent)} />
          </div>
        </div>
      ) : null}
    </BoxFrame>
  );
};

const PointRow: React.FC<{
  fit: FitResult;
  type: TypeSpec;
  theme: Theme;
  u: number;
  frame: number;
  at: number;
}> = ({ fit, type, theme, u, frame, at }) => {
  const k = fadeIn(frame, at, 7);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 16 * u,
        opacity: k,
        transform: `translateY(${(1 - k) * 16 * u}px)`,
      }}
    >
      <div
        style={{
          width: 12 * u,
          height: 12 * u,
          marginTop: fit.lineHeightPx / 2 - 6 * u,
          borderRadius: 99,
          flex: "none",
          background: theme.accent,
          boxShadow: `0 0 ${12 * u}px ${theme.accent}`,
        }}
      />
      <FittedText fit={fit} type={type} color={alpha(theme.text, 0.9)} align="left" />
    </div>
  );
};
