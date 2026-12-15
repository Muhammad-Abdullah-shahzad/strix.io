import React from "react";
import type { Theme } from "@strix/shared";
import { alpha, mix, onColor } from "../lib/color";
import { labelType, type TypeSpec } from "../lib/typography";
import { Glyph } from "./Glyph";

/** Glassy surface: translucent gradient fill, hairline border, top highlight, soft drop shadow. */
export function glassStyle(
  theme: Theme,
  scale: number,
  opts: { radius?: number; tint?: number; active?: number; strength?: number } = {},
): React.CSSProperties {
  const radius = opts.radius ?? 28 * scale;
  const active = opts.active ?? 0;
  const strength = opts.strength ?? 1;
  const tint = opts.tint ?? 0;
  const top = mix(theme.surface, theme.accent, tint * 0.35);
  return {
    borderRadius: radius,
    background: `linear-gradient(160deg, ${alpha(top, 0.78 * strength)} 0%, ${alpha(theme.surface, 0.55 * strength)} 55%, ${alpha(
      theme.background,
      0.5 * strength,
    )} 100%)`,
    boxShadow: [
      `inset 0 0 0 ${Math.max(1, 1.5 * scale)}px ${alpha(mix("#ffffff", theme.accent, active), 0.09 + active * 0.5)}`,
      `inset 0 ${1.5 * scale}px 0 ${alpha("#ffffff", 0.08)}`,
      `0 ${24 * scale}px ${64 * scale}px ${alpha("#000000", 0.38)}`,
      active > 0 ? `0 0 ${48 * scale}px ${alpha(theme.accent, 0.28 * active)}` : "",
    ]
      .filter(Boolean)
      .join(", "),
  };
}

/** Absolutely positioned wrapper for a component's content box. */
export const BoxFrame: React.FC<{
  box: { x: number; y: number; width: number; height: number };
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ box, children, style }) => (
  <div
    style={{ position: "absolute", left: box.x, top: box.y, width: box.width, height: box.height, ...style }}
  >
    {children}
  </div>
);

/** Height of a kicker chip at a given scale (used for layout budgeting). */
export const chipHeight = (scale: number) => Math.round(56 * scale);

/** Small label pill with an accent dot (kicker / on-screen text). */
export const Chip: React.FC<{
  theme: Theme;
  text: string;
  scale: number;
  icon?: string;
  maxWidth?: number;
  variant?: "glass" | "accent" | "outline";
  style?: React.CSSProperties;
  type?: TypeSpec;
}> = ({ theme, text, scale, icon, maxWidth, variant = "glass", style, type }) => {
  const t = type ?? labelType(theme);
  const h = chipHeight(scale);
  const fontSize = Math.round(22 * scale);
  const solid = variant === "accent";
  const fg = solid ? onColor(theme.accent) : theme.text;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 12 * scale,
        height: h,
        padding: `0 ${24 * scale}px 0 ${18 * scale}px`,
        borderRadius: h / 2,
        maxWidth,
        background: solid
          ? `linear-gradient(135deg, ${theme.accent}, ${mix(theme.accent, theme.accentAlt, 0.35)})`
          : variant === "outline"
            ? "transparent"
            : alpha(mix(theme.surface, theme.accent, 0.12), 0.72),
        boxShadow: solid
          ? `0 0 ${32 * scale}px ${alpha(theme.accent, 0.45)}`
          : `inset 0 0 0 ${Math.max(1, 1.5 * scale)}px ${alpha(theme.accent, 0.45)}, 0 ${10 * scale}px ${30 * scale}px ${alpha("#000", 0.3)}`,
        color: fg,
        fontFamily: t.fontFamily,
        fontWeight: t.fontWeight,
        fontSize,
        letterSpacing: `${t.letterSpacingEm}em`,
        whiteSpace: "nowrap",
        overflow: "hidden",
        ...style,
      }}
    >
      {icon ? (
        <Glyph name={icon} size={fontSize * 1.25} color={solid ? fg : theme.accent} strokeWidth={2.25} />
      ) : (
        <span
          style={{
            width: 10 * scale,
            height: 10 * scale,
            borderRadius: 99,
            flex: "none",
            background: solid ? fg : theme.accent,
            boxShadow: solid ? undefined : `0 0 ${12 * scale}px ${theme.accent}`,
          }}
        />
      )}
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", paddingTop: 0.06 * fontSize }}>
        {text.toUpperCase()}
      </span>
    </div>
  );
};

/** Rounded badge with an accent gradient, glow and a Lucide icon drawn on. */
export const IconBadge: React.FC<{
  theme: Theme;
  icon?: string | null;
  fallback?: string;
  size: number;
  draw?: number;
  glow?: number;
  shape?: "squircle" | "circle";
  solid?: boolean;
  style?: React.CSSProperties;
}> = ({ theme, icon, fallback, size, draw = 1, glow = 1, shape = "squircle", solid = false, style }) => {
  const fg = solid ? onColor(theme.accent) : theme.accent;
  return (
    <div
      style={{
        width: size,
        height: size,
        flex: "none",
        borderRadius: shape === "circle" ? size / 2 : size * 0.3,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: solid
          ? `linear-gradient(140deg, ${mix(theme.accent, "#ffffff", 0.18)}, ${theme.accent} 55%, ${mix(theme.accent, theme.accentAlt, 0.4)})`
          : `radial-gradient(120% 120% at 30% 20%, ${alpha(theme.accent, 0.32)}, ${alpha(theme.accent, 0.08)} 60%, ${alpha(
              theme.surface,
              0.6,
            )})`,
        boxShadow: [
          `inset 0 0 0 ${Math.max(1, size * 0.012)}px ${alpha(theme.accent, solid ? 0 : 0.55)}`,
          `inset 0 ${size * 0.015}px 0 ${alpha("#ffffff", 0.18)}`,
          `0 0 ${size * 0.5 * glow}px ${alpha(theme.accent, 0.35 * glow)}`,
        ].join(", "),
        ...style,
      }}
    >
      <Glyph name={icon} fallback={fallback} size={size * 0.52} color={fg} strokeWidth={2} draw={draw} />
    </div>
  );
};
