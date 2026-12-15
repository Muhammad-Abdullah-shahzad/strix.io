import React from "react";
import { Easing, useVideoConfig } from "remotion";
import { useSceneFrame } from "../../lib/frame";
import type { KineticSceneProps } from "./types";
import { fitText } from "../../lib/fit";
import { bodyType, displayType } from "../../lib/typography";
import { fadeIn, lerp, springAt, variantOf, wave } from "../../lib/motion";
import { alpha, mix, onColor } from "../../lib/color";
import { BoxFrame, glassStyle } from "../../ui/surfaces";
import { FittedText, blurIn, shinyText } from "../../ui/text";

/**
 * Timeline: the rail draws itself and each event pops in as the line reaches it; `highlightIndex` gets
 * a glowing card and a pulsing node. Vertical rail in tall/square boxes, horizontal in wide ones.
 * Variants (node style): 0 dots · 1 numbered · 2 diamonds.
 */
export const Timeline: React.FC<KineticSceneProps<"Timeline">> = ({
  title,
  events,
  highlightIndex,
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
  const variant = variantOf(seed, sceneIndex, "Timeline", 3);
  const n = events.length;
  const hi = highlightIndex !== undefined && highlightIndex < n ? highlightIndex : n - 1;
  const horizontal = box.width / box.height > 1.4;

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
  const titleH = titleFit ? titleFit.height + 36 * u : 0;

  const revealEnd = Math.max(10, Math.min(durationInFrames * 0.55, n * 0.6 * fps));
  const at = (i: number) => (n > 1 ? ((revealEnd - 2) * i) / (n - 1) : 0);
  const draw = lerp(frame, [0, revealEnd - 2], [0, 1], Easing.inOut(Easing.quad));

  const labelType = displayType(theme, { lineHeight: 1 });
  const textType = bodyType(theme, 500, { lineHeight: 1.2 });
  const node = 30 * u;

  const nodeEl = (i: number, size: number) => {
    const isHi = i === hi;
    const pop = springAt(frame, fps, at(i), "pop");
    const ring = isHi ? ((frame - at(i)) / (1.4 * fps)) % 1 : 0;
    const s = size * (isHi ? 1.35 : 1);
    return (
      <div style={{ position: "relative", width: s, height: s, transform: `scale(${pop})` }}>
        {isHi && frame > at(i) ? (
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: variant === 2 ? 6 * u : "50%",
              border: `${3 * u}px solid ${theme.accent}`,
              transform: `scale(${1 + ring * 1.6}) ${variant === 2 ? "rotate(45deg)" : ""}`,
              opacity: 1 - ring,
            }}
          />
        ) : null}
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: variant === 2 ? 6 * u : "50%",
            transform: variant === 2 ? "rotate(45deg)" : undefined,
            background: isHi ? theme.accent : mix(theme.background, theme.accent, 0.15),
            border: `${3 * u}px solid ${isHi ? mix(theme.accent, "#fff", 0.3) : theme.accent}`,
            boxShadow: isHi
              ? `0 0 ${30 * u}px ${theme.accent}`
              : `0 0 ${12 * u}px ${alpha(theme.accent, 0.5)}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {variant === 1 ? (
            <span
              style={{
                fontFamily: textType.fontFamily,
                fontWeight: 800,
                fontSize: s * 0.5,
                color: isHi ? onColor(theme.accent) : theme.accent,
              }}
            >
              {i + 1}
            </span>
          ) : null}
        </div>
      </div>
    );
  };

  if (horizontal) {
    const colW = box.width / n;
    const railY = titleH + (box.height - titleH) * 0.42;
    const labelFits = events.map((e) =>
      fitText({
        text: e.label,
        type: labelType,
        maxWidth: colW - 24 * u,
        maxHeight: 72 * u,
        maxFontSize: 64 * u,
        maxLines: 1,
      }),
    );
    const lSize = Math.min(...labelFits.map((f) => f.fontSize));
    const textH = box.height - railY - 60 * u;
    const textFits0 = events.map((e) =>
      fitText({
        text: e.text,
        type: textType,
        maxWidth: colW - 36 * u,
        maxHeight: textH,
        maxFontSize: 34 * u,
        maxLines: 4,
      }),
    );
    const tSize = Math.min(...textFits0.map((f) => f.fontSize));
    return (
      <BoxFrame box={box}>
        {titleFit ? (
          <FittedText
            fit={titleFit}
            type={titleType}
            color={theme.text}
            wordStyle={({ index }) => blurIn(frame, index * 1.5)}
          />
        ) : null}
        <div
          style={{
            position: "absolute",
            left: colW / 2,
            top: railY - 2 * u,
            width: (box.width - colW) * draw,
            height: 4 * u,
            borderRadius: 4 * u,
            background: `linear-gradient(90deg, ${alpha(theme.accent, 0.3)}, ${theme.accent})`,
            boxShadow: `0 0 ${16 * u}px ${alpha(theme.accent, 0.6)}`,
          }}
        />
        {events.map((e, i) => {
          const cx = colW * i + colW / 2;
          const k = fadeIn(frame, at(i), 6);
          const lf = fitText({
            text: e.label,
            type: labelType,
            maxWidth: colW - 24 * u,
            maxHeight: 72 * u,
            maxFontSize: lSize,
            maxLines: 1,
          });
          const tf = fitText({
            text: e.text,
            type: textType,
            maxWidth: colW - 36 * u,
            maxHeight: textH,
            maxFontSize: tSize,
            maxLines: 4,
          });
          const isHi = i === hi;
          return (
            <React.Fragment key={i}>
              <div
                style={{
                  position: "absolute",
                  left: cx - node * 0.675,
                  top: railY - node * 0.675,
                  width: node * 1.35,
                  height: node * 1.35,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {nodeEl(i, node)}
              </div>
              <div
                style={{
                  position: "absolute",
                  left: cx - colW / 2,
                  width: colW,
                  top: railY - 40 * u - lf.height,
                  opacity: k,
                  transform: `translateY(${(1 - k) * 20 * u}px)`,
                }}
              >
                <FittedText
                  fit={lf}
                  type={labelType}
                  color={isHi ? theme.accent : theme.text}
                  wordStyle={isHi ? () => shinyText(theme, frame, fps, { start: at(i) }) : undefined}
                />
              </div>
              <div
                style={{
                  position: "absolute",
                  left: cx - colW / 2 + 8 * u,
                  width: colW - 16 * u,
                  top: railY + 40 * u,
                  padding: `${14 * u}px ${10 * u}px`,
                  opacity: k,
                  transform: `translateY(${(1 - k) * -16 * u}px)`,
                  ...(isHi
                    ? glassStyle(theme, u, { radius: 22 * u, active: fadeIn(frame, at(i) + 4, 10) })
                    : {}),
                }}
              >
                <FittedText fit={tf} type={textType} color={isHi ? theme.text : alpha(theme.text, 0.78)} />
              </div>
            </React.Fragment>
          );
        })}
      </BoxFrame>
    );
  }

  // Vertical rail
  const listTop = titleH;
  const listH = box.height - titleH;
  const rowH = Math.min(220 * u, listH / n);
  const blockH = rowH * n;
  const offset = listTop + (listH - blockH) / 2;
  const railX = node * 0.8;
  const contentX = railX + node + 34 * u;
  const contentW = box.width - contentX;
  const labelH = Math.min(64 * u, rowH * 0.36);
  const labelFits = events.map((e) =>
    fitText({
      text: e.label,
      type: labelType,
      maxWidth: contentW - 40 * u,
      maxHeight: labelH,
      maxFontSize: 60 * u,
      maxLines: 1,
    }),
  );
  const lSize = Math.min(...labelFits.map((f) => f.fontSize));
  const textMaxH = rowH - labelH - 34 * u;
  const textFits0 = events.map((e) =>
    fitText({
      text: e.text,
      type: textType,
      maxWidth: contentW - 40 * u,
      maxHeight: textMaxH,
      maxFontSize: 38 * u,
      maxLines: 2,
    }),
  );
  const tSize = Math.min(...textFits0.map((f) => f.fontSize));
  const firstY = offset + 14 * u + labelH / 2;
  const lastY = offset + (n - 1) * rowH + 14 * u + labelH / 2;

  return (
    <BoxFrame box={box}>
      {titleFit ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: box.width }}>
          <FittedText
            fit={titleFit}
            type={titleType}
            color={theme.text}
            align="left"
            wordStyle={({ index }) => blurIn(frame, index * 1.5, { blurPx: 12 * u })}
          />
        </div>
      ) : null}
      <div
        style={{
          position: "absolute",
          left: railX - 2 * u,
          top: firstY,
          width: 4 * u,
          height: lastY - firstY,
          borderRadius: 4 * u,
          background: alpha(theme.text, 0.08),
        }}
      />
      <div
        style={{
          position: "absolute",
          left: railX - 2 * u,
          top: firstY,
          width: 4 * u,
          height: (lastY - firstY) * draw,
          borderRadius: 4 * u,
          background: `linear-gradient(180deg, ${alpha(theme.accent, 0.4)}, ${theme.accent})`,
          boxShadow: `0 0 ${16 * u}px ${alpha(theme.accent, 0.7)}`,
        }}
      />
      {events.map((e, i) => {
        const y = offset + i * rowH;
        const k = fadeIn(frame, at(i), 6);
        const s = springAt(frame, fps, at(i), "snappy");
        const isHi = i === hi;
        const lf = fitText({
          text: e.label,
          type: labelType,
          maxWidth: contentW - 40 * u,
          maxHeight: labelH,
          maxFontSize: lSize,
          maxLines: 1,
        });
        const tf = fitText({
          text: e.text,
          type: textType,
          maxWidth: contentW - 40 * u,
          maxHeight: textMaxH,
          maxFontSize: tSize,
          maxLines: 2,
        });
        const nodeY = y + 14 * u + labelH / 2;
        const active = isHi ? fadeIn(frame, at(i) + 3, 10) : 0;
        return (
          <React.Fragment key={i}>
            <div
              style={{
                position: "absolute",
                left: railX - node * 0.675,
                top: nodeY - node * 0.675,
                width: node * 1.35,
                height: node * 1.35,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {nodeEl(i, node)}
            </div>
            <div
              style={{
                position: "absolute",
                left: contentX - 20 * u,
                top: y,
                width: contentW + 20 * u,
                height: rowH - 12 * u,
                padding: `${14 * u}px ${20 * u}px`,
                opacity: k * (isHi || frame < at(hi) ? 1 : 0.82),
                transform: `translateX(${(1 - s) * 50 * u}px) translateY(${isHi ? wave(frame, fps, 3) * 3 * u : 0}px)`,
                ...(isHi
                  ? glassStyle(theme, u, {
                      radius: 24 * u,
                      active: active * (0.8 + 0.2 * wave(frame, fps, 1.8)),
                      tint: 0.5,
                    })
                  : {}),
              }}
            >
              <div style={{ height: labelH, display: "flex", alignItems: "center" }}>
                <FittedText
                  fit={lf}
                  type={labelType}
                  align="left"
                  color={isHi ? theme.accent : mix(theme.accent, theme.text, 0.35)}
                  wordStyle={isHi ? () => shinyText(theme, frame, fps, { start: at(i) + 6 }) : undefined}
                />
              </div>
              <div style={{ marginTop: 10 * u }}>
                <FittedText
                  fit={tf}
                  type={textType}
                  align="left"
                  color={isHi ? theme.text : alpha(theme.text, 0.8)}
                />
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </BoxFrame>
  );
};
