import React from "react";
import { Easing, useVideoConfig } from "remotion";
import { useSceneFrame } from "../../lib/frame";
import type { KineticSceneProps } from "./types";
import { fitText } from "../../lib/fit";
import { bodyType, displayType } from "../../lib/typography";
import { fadeIn, lerp, springAt, variantOf, wave } from "../../lib/motion";
import { alpha, mix, onColor } from "../../lib/color";
import { BoxFrame } from "../../ui/surfaces";
import { FittedText, blurIn, pickHighlightWord, shinyText } from "../../ui/text";
import { Glyph } from "../../ui/Glyph";

/**
 * Closing call to action: big CTA line, subtext, and a profile "follow" moment — a pointer taps the
 * "+" badge (which flips to a check), or a pill button with a bouncing arrow. Language-neutral (no
 * hard-coded "Follow" text). Variants: 0 avatar + tap · 1 pill button + arrow · 2 avatar first, CTA below.
 */
export const Outro: React.FC<KineticSceneProps<"Outro">> = ({
  cta,
  handle,
  subtext,
  icon,
  theme,
  box,
  layout,
  durationInFrames,
  seed,
  sceneIndex,
  brandHandle,
}) => {
  const frame = useSceneFrame();
  const { fps } = useVideoConfig();
  const u = layout.scale;
  const variant = variantOf(seed, sceneIndex, "Outro", 3);
  const h = (handle ?? brandHandle ?? "").trim();
  const handleText = h ? (h.startsWith("@") ? h : `@${h}`) : "";

  const avatar = Math.min(168 * u, box.height * 0.2);
  const groupH = variant === 1 ? 104 * u : avatar + (handleText ? 98 * u : 0);
  const subType = bodyType(theme, 500, { lineHeight: 1.25 });
  const subFit = subtext
    ? fitText({
        text: subtext,
        type: subType,
        maxWidth: box.width * 0.9,
        maxHeight: box.height * 0.14,
        maxFontSize: 40 * u,
        maxLines: 2,
      })
    : null;
  const ctaType = displayType(theme);
  const gap = 40 * u;
  const ctaFit = fitText({
    text: cta,
    type: ctaType,
    maxWidth: box.width,
    maxHeight: Math.max(100 * u, box.height - groupH - (subFit ? subFit.height + gap : 0) - gap - 30 * u),
    maxFontSize: (theme.fontDisplay === "Anton" ? 150 : 116) * u,
    maxLines: 4,
  });
  const hi = pickHighlightWord(ctaFit.words);
  const wordGap = Math.max(1.5, Math.min(3, 12 / Math.max(1, ctaFit.words.length)));

  const tapAt = Math.round(Math.max(0.65 * fps, Math.min(2.2 * fps, durationInFrames * 0.45)));
  const tapped = frame >= tapAt;
  const press = lerp(frame, [tapAt - 3, tapAt, tapAt + 5], [1, 0.82, 1]);
  const ripple = lerp(frame, [tapAt, tapAt + 16], [0, 1]);
  const ringT = (((frame / fps / 1.6) % 1) + 1) % 1;

  const ctaEl = (
    <div style={{ position: "relative" }} key="cta">
      <FittedText
        fit={ctaFit}
        type={ctaType}
        color={theme.text}
        style={{ textShadow: `0 ${6 * u}px ${36 * u}px ${alpha("#000", 0.45)}` }}
        wordStyle={({ index }) => ({
          ...blurIn(frame, 1 + index * wordGap, { blurPx: 16 * u }),
          ...(index === hi
            ? { ...shinyText(theme, frame, fps, { start: 14, periodSec: 2.6 }), textShadow: "none" }
            : {}),
        })}
      />
    </div>
  );
  const subEl = subFit ? (
    <div
      key="sub"
      style={{
        opacity: fadeIn(frame, 8, 10),
        transform: `translateY(${(1 - fadeIn(frame, 8, 12)) * 16 * u}px)`,
      }}
    >
      <FittedText fit={subFit} type={subType} color={alpha(theme.text, 0.72)} />
    </div>
  ) : null;

  const avatarIn = springAt(frame, fps, 4, "pop");
  const avatarEl = (
    <div key="avatar" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 44 * u }}>
      <div style={{ position: "relative", width: avatar, height: avatar, transform: `scale(${avatarIn})` }}>
        {[0, 0.5].map((off, i) => {
          const t = (ringT + off) % 1;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "50%",
                border: `${2.5 * u}px solid ${theme.accent}`,
                transform: `scale(${1 + t * 0.7})`,
                opacity: (1 - t) * 0.55,
              }}
            />
          );
        })}
        <div
          style={{
            position: "absolute",
            inset: -6 * u,
            borderRadius: "50%",
            background: `conic-gradient(from ${frame * 3}deg, ${theme.accent}, ${theme.accentAlt}, ${alpha(theme.accent, 0.1)}, ${theme.accent})`,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 4 * u,
            borderRadius: "50%",
            background: `radial-gradient(circle at 35% 30%, ${mix(theme.surface, theme.accent, 0.3)}, ${theme.background})`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Glyph
            name={icon}
            fallback="UserRound"
            size={avatar * 0.46}
            color={theme.text}
            strokeWidth={1.8}
            draw={lerp(frame, [6, 24], [0, 1])}
          />
        </div>
        {/* follow badge */}
        <div
          style={{
            position: "absolute",
            left: avatar * 0.854 - 26 * u,
            top: avatar * 0.854 - 26 * u,
            width: 52 * u,
            height: 52 * u,
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: tapped ? theme.text : theme.accent,
            boxShadow: `0 0 0 ${5 * u}px ${theme.background}, 0 0 ${24 * u}px ${alpha(theme.accent, 0.8)}`,
            transform: `scale(${press * (tapped ? 1 : 1 + 0.06 * wave(frame, fps, 0.9))})`,
          }}
        >
          <Glyph
            name={tapped ? "Check" : "Plus"}
            size={30 * u}
            color={tapped ? theme.background : onColor(theme.accent)}
            strokeWidth={3}
          />
          {tapped ? (
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "50%",
                border: `${3 * u}px solid ${theme.accent}`,
                transform: `scale(${1 + ripple * 2.2})`,
                opacity: 1 - ripple,
              }}
            />
          ) : null}
        </div>
      </div>
      {handleText ? (
        <div
          style={{
            fontFamily: subType.fontFamily,
            fontWeight: 700,
            fontSize: 38 * u,
            letterSpacing: "-0.01em",
            color: theme.text,
            opacity: fadeIn(frame, 8, 8),
            whiteSpace: "nowrap",
            maxWidth: box.width,
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {handleText}
        </div>
      ) : null}
    </div>
  );

  const pillIn = springAt(frame, fps, 6, "pop");
  const pillEl = (
    <div
      key="pill"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 22 * u,
        transform: `scale(${(0.6 + 0.4 * pillIn) * (1 + 0.035 * wave(frame, fps, 1.1))})`,
        opacity: fadeIn(frame, 6, 6),
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 18 * u,
          height: 104 * u,
          padding: `0 ${40 * u}px 0 ${18 * u}px`,
          borderRadius: 999,
          background: `linear-gradient(135deg, ${mix(theme.accent, "#fff", 0.15)}, ${theme.accent} 60%, ${mix(theme.accent, theme.accentAlt, 0.4)})`,
          boxShadow: `0 0 ${(40 + 16 * wave(frame, fps, 1.1)) * u}px ${alpha(theme.accent, 0.6)}, inset 0 ${2 * u}px 0 ${alpha("#fff", 0.35)}`,
          color: onColor(theme.accent),
        }}
      >
        <div
          style={{
            width: 72 * u,
            height: 72 * u,
            borderRadius: "50%",
            background: alpha(onColor(theme.accent), 0.14),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Glyph
            name={icon}
            fallback="BellRing"
            size={40 * u}
            color={onColor(theme.accent)}
            strokeWidth={2.2}
          />
        </div>
        <span
          style={{
            fontFamily: subType.fontFamily,
            fontWeight: 800,
            fontSize: 40 * u,
            whiteSpace: "nowrap",
            letterSpacing: "-0.01em",
          }}
        >
          {handleText || "→"}
        </span>
      </div>
    </div>
  );

  const arrow = (
    <div
      key="arrow"
      style={{ height: 70 * u, display: "flex", justifyContent: "center", opacity: fadeIn(frame, 10, 8) }}
    >
      <div style={{ transform: `translateY(${Math.abs(wave(frame, fps, 0.8)) * 16 * u}px)` }}>
        <Glyph
          name="ChevronsDown"
          size={64 * u}
          color={theme.accent}
          strokeWidth={2.4}
          style={{ filter: `drop-shadow(0 0 ${12 * u}px ${theme.accent})` }}
        />
      </div>
    </div>
  );

  const order =
    variant === 2
      ? [avatarEl, ctaEl, subEl]
      : variant === 1
        ? [ctaEl, subEl, pillEl, arrow]
        : [ctaEl, subEl, avatarEl];

  // Pointer that taps the follow badge (variants 0 and 2).
  const showPointer = variant !== 1;
  const pointerIn = lerp(frame, [tapAt - 0.5 * fps, tapAt - 2], [0, 1], Easing.out(Easing.cubic));
  const pointerOut = lerp(frame, [tapAt + 10, tapAt + 22], [0, 1], Easing.in(Easing.cubic));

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
          gap,
        }}
      >
        {order}
      </div>
      {showPointer ? (
        <PointerOverlay
          box={box}
          frame={frame}
          avatar={avatar}
          u={u}
          theme={theme}
          pointerIn={pointerIn}
          pointerOut={pointerOut}
          press={press}
          variant={variant}
          ctaH={ctaFit.height}
          subH={subFit ? subFit.height : 0}
          gap={gap}
          handleH={handleText ? 98 * u : 0}
        />
      ) : null}
    </BoxFrame>
  );
};

/** Pointer positioned on the follow badge; geometry mirrors the flex column above. */
const PointerOverlay: React.FC<{
  box: { width: number; height: number };
  frame: number;
  avatar: number;
  u: number;
  theme: KineticSceneProps<"Outro">["theme"];
  pointerIn: number;
  pointerOut: number;
  press: number;
  variant: number;
  ctaH: number;
  subH: number;
  gap: number;
  handleH: number;
}> = ({ box, avatar, u, theme, pointerIn, pointerOut, press, variant, ctaH, subH, gap, handleH }) => {
  const groupH = avatar + handleH;
  const parts = variant === 2 ? [groupH, ctaH, subH] : [ctaH, subH, groupH];
  const heights = parts.filter((p) => p > 0);
  const total = heights.reduce((a, b) => a + b, 0) + gap * (heights.length - 1);
  let y = (box.height - total) / 2;
  if (variant !== 2) y += ctaH + gap + (subH > 0 ? subH + gap : 0);
  const badgeX = box.width / 2 - avatar / 2 + avatar * 0.854;
  const badgeY = y + avatar * 0.854;
  const tipX = badgeX + 6 * u;
  const tipY = badgeY + 8 * u;
  const fromX = tipX + 320 * u;
  const fromY = tipY + 90 * u;
  const x = fromX + (tipX - fromX) * pointerIn + 220 * u * pointerOut;
  const yy = fromY + (tipY - fromY) * pointerIn + 60 * u * pointerOut;
  const size = 84 * u;
  return (
    <div
      style={{
        position: "absolute",
        left: x - size * 0.28,
        top: yy - size * 0.08,
        opacity: Math.min(pointerIn * 1.5, 1) * (1 - pointerOut),
        transform: `scale(${press})`,
        transformOrigin: "28% 8%",
        filter: `drop-shadow(0 ${6 * u}px ${12 * u}px ${alpha("#000", 0.5)})`,
      }}
    >
      <Glyph
        name="Pointer"
        size={size}
        color={theme.text}
        strokeWidth={1.6}
        style={{ fill: alpha(theme.background, 0.85) }}
      />
    </div>
  );
};
