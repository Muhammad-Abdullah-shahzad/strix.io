import React from "react";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import type { Theme, Transition } from "@strix/shared";
import { blurFilter, fadeIn, lerp, springAt } from "../lib/motion";
import { alpha, mix } from "../lib/color";

/** Length of an entry transition in frames (~0.33 s). */
export const transitionFrames = (fps: number) => Math.max(6, Math.round(fps * 0.34));

/**
 * Entry animation of a scene, applied INSIDE the incoming scene (scenes never overlap, so each scene's
 * segment renders on its own). The background layer keeps running underneath.
 */
export const TransitionIn: React.FC<{ type: Transition; theme: Theme; children: React.ReactNode }> = ({
  type,
  theme,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const T = transitionFrames(fps);
  const scale = Math.min(width, height) / 1080;

  if (type === "cut" || frame > T + 4) return <AbsoluteFill>{children}</AbsoluteFill>;

  if (type === "fade") {
    return (
      <AbsoluteFill style={{ opacity: lerp(frame, [0, T], [0, 1], Easing.out(Easing.quad)) }}>
        {children}
      </AbsoluteFill>
    );
  }

  if (type === "zoom") {
    const s = springAt(frame, fps, 0, "snappy");
    return (
      <AbsoluteFill
        style={{
          transform: `scale(${1.18 - 0.18 * s})`,
          opacity: fadeIn(frame, 0, 4),
          filter: blurFilter(lerp(frame, [0, 6], [10 * scale, 0])),
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }

  if (type === "slide-up" || type === "slide-left") {
    const s = springAt(frame, fps, 0, "snappy");
    const t =
      type === "slide-up"
        ? `translateY(${(1 - s) * height * 0.16}px)`
        : `translateX(${(1 - s) * width * 0.24}px)`;
    return <AbsoluteFill style={{ transform: t, opacity: fadeIn(frame, 0, 4) }}>{children}</AbsoluteFill>;
  }

  if (type === "blur") {
    return (
      <AbsoluteFill
        style={{
          opacity: fadeIn(frame, 0, 6),
          filter: blurFilter(lerp(frame, [0, T], [34 * scale, 0], Easing.out(Easing.cubic))),
          transform: `scale(${lerp(frame, [0, T], [1.06, 1], Easing.out(Easing.cubic))})`,
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }

  // wipe: an accent panel covers the frame at the cut and sweeps off to the right, revealing the scene.
  const p = lerp(frame, [0, T + 1], [0, 1], Easing.out(Easing.quad));
  const skew = width * 0.12;
  const lead = -skew + p * (width + skew * 2.2);
  const trail = lead - width * 0.06 * (1 - p);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `translateX(${(1 - p) * -width * 0.05}px)` }}>
        {children}
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          clipPath: `polygon(${lead + skew}px 0, ${width + skew * 2}px 0, ${width + skew * 2}px ${height}px, ${lead}px ${height}px)`,
          background: `linear-gradient(135deg, ${theme.accent} 0%, ${mix(theme.accent, theme.accentAlt, 0.4)} 55%, ${mix(theme.accent, theme.background, 0.35)} 100%)`,
        }}
      >
        <AbsoluteFill
          style={{
            backgroundImage: `repeating-linear-gradient(115deg, ${alpha("#ffffff", 0.08)} 0px, ${alpha("#ffffff", 0.08)} ${2 * scale}px, transparent ${2 * scale}px, transparent ${26 * scale}px)`,
          }}
        />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          clipPath: `polygon(${trail + skew}px 0, ${lead + skew}px 0, ${lead}px ${height}px, ${trail}px ${height}px)`,
          background: alpha(mix(theme.accent, "#ffffff", 0.5), 0.85),
          boxShadow: `0 0 ${40 * scale}px ${theme.accent}`,
        }}
      />
    </AbsoluteFill>
  );
};
