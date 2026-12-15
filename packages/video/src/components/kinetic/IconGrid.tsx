import React from "react";
import { useVideoConfig } from "remotion";
import { useSceneFrame } from "../../lib/frame";
import type { KineticSceneProps } from "./types";
import { fitText } from "../../lib/fit";
import { bodyType, displayType, labelType as labelSpec } from "../../lib/typography";
import { fadeIn, lerp, springAt, staggerFrames, variantOf, wave } from "../../lib/motion";
import { alpha } from "../../lib/color";
import { BoxFrame, IconBadge, glassStyle } from "../../ui/surfaces";
import { FittedText, blurIn } from "../../ui/text";

/**
 * Column count that gives the biggest icons in the available area (ties: the larger tiles).
 * 4 items become 2×2 in a portrait frame and 4×1 in a wide one, without guessing from the aspect ratio.
 */
export function bestColumns(n: number, width: number, height: number, gap: number, u: number): number {
  let best = { cols: Math.min(n, 3), icon: -1, area: -1 };
  for (let cols = 1; cols <= Math.min(n, 4); cols++) {
    const rows = Math.ceil(n / cols);
    const tileW = (width - gap * (cols - 1)) / cols;
    const tileH = Math.min(tileW * 1.05, (height - gap * (rows - 1)) / rows, 340 * u);
    const icon = Math.round(Math.min(tileH * 0.42, tileW * 0.5, 124 * u));
    const area = tileW * tileH;
    if (icon > best.icon || (icon === best.icon && area > best.area)) best = { cols, icon, area };
  }
  return best.cols;
}

/**
 * Grid of icon tiles that pop in with a stagger; afterwards a spotlight walks across the tiles so
 * long scenes keep moving. Variants: 0 glass tiles · 1 open layout (no tiles) · 2 numbered tiles.
 */
export const IconGrid: React.FC<KineticSceneProps<"IconGrid">> = ({
  title,
  items,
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
  const variant = variantOf(seed, sceneIndex, "IconGrid", 3);
  const n = items.length;

  const titleType = displayType(theme);
  const titleFit = title
    ? fitText({
        text: title,
        type: titleType,
        maxWidth: box.width,
        maxHeight: Math.min(170 * u, box.height * 0.2),
        maxFontSize: 88 * u,
        maxLines: 2,
      })
    : null;
  const titleH = titleFit ? titleFit.height + 44 * u : 0;
  const areaH = box.height - titleH;

  const gap = 24 * u;
  const cols = bestColumns(n, box.width, areaH, gap, u);
  const rows = Math.ceil(n / cols);
  const tileW = (box.width - gap * (cols - 1)) / cols;
  const tileH = Math.min(tileW * 1.05, (areaH - gap * (rows - 1)) / rows, 340 * u);
  const gridH = rows * tileH + (rows - 1) * gap;
  const top = titleH + (areaH - gridH) / 2;
  const iconSize = Math.min(tileH * 0.42, tileW * 0.5, 124 * u);

  const lType = bodyType(theme, 700, { lineHeight: 1.12, letterSpacingEm: -0.01 });
  const labelMaxH = tileH - iconSize - 70 * u;
  const fits0 = items.map((it) =>
    fitText({
      text: it.label,
      type: lType,
      maxWidth: tileW - 36 * u,
      maxHeight: labelMaxH,
      maxFontSize: 38 * u,
      maxLines: 2,
    }),
  );
  const common = Math.min(...fits0.map((f) => f.fontSize));
  const fits = items.map((it) =>
    fitText({
      text: it.label,
      type: lType,
      maxWidth: tileW - 36 * u,
      maxHeight: labelMaxH,
      maxFontSize: common,
      maxLines: 2,
    }),
  );

  const reveals = staggerFrames(n, durationInFrames, fps, {
    start: titleFit ? 2 : 0,
    span: 0.35,
    minGapSec: 0.08,
    maxGapSec: 0.3,
  });
  const revealEnd = (reveals[n - 1] ?? 0) + 10;
  const cycle = Math.max(0.6 * fps, (durationInFrames - revealEnd) / n);
  const spot = frame >= revealEnd ? Math.floor((frame - revealEnd) / cycle) % n : -1;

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
      {items.map((it, i) => {
        const row = Math.floor(i / cols);
        const inRow = row === rows - 1 ? n - row * cols : cols;
        const rowOffset = ((cols - inRow) * (tileW + gap)) / 2;
        const col = i - row * cols;
        const x = rowOffset + col * (tileW + gap);
        const y = top + row * (tileH + gap);
        const at = reveals[i] ?? 0;
        const s = springAt(frame, fps, at, "pop");
        const lit =
          spot === i ? lerp((frame - revealEnd) % cycle, [0, 6, cycle - 6, cycle], [0, 1, 1, 0]) : 0;
        const fit = fits[i];
        const bob = wave(frame, fps, 3.2, i * 1.3) * 4 * u;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: tileW,
              height: tileH,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 20 * u,
              opacity: fadeIn(frame, at, 4),
              transform: `translateY(${(1 - s) * 50 * u + bob - lit * 8 * u}px) scale(${0.6 + 0.4 * s + lit * 0.03})`,
              ...(variant === 1 ? {} : glassStyle(theme, u, { radius: 30 * u, active: lit, tint: 0.3 })),
            }}
          >
            {variant === 2 ? (
              <div
                style={{
                  position: "absolute",
                  top: 16 * u,
                  left: 20 * u,
                  fontFamily: labelSpec(theme).fontFamily,
                  fontWeight: 700,
                  fontSize: 20 * u,
                  letterSpacing: "0.12em",
                  color: alpha(theme.text, 0.4),
                }}
              >
                {String(i + 1).padStart(2, "0")}
              </div>
            ) : null}
            <IconBadge
              theme={theme}
              icon={it.icon}
              size={iconSize}
              shape={variant === 1 ? "circle" : "squircle"}
              solid={lit > 0.5}
              glow={0.4 + 0.6 * lit}
              draw={lerp(frame, [at + 2, at + 16], [0, 1])}
            />
            {fit ? <FittedText fit={fit} type={lType} color={theme.text} /> : null}
          </div>
        );
      })}
    </BoxFrame>
  );
};
