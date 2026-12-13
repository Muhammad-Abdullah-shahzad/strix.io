import React from "react";
import { resolveIcon } from "../icons";

/**
 * A Lucide icon with an optional stroke "draw-on" (draw = 0 → nothing, 1 → fully drawn).
 * The dash pattern is inherited by every path of the icon; it's removed once drawn.
 */
export const Glyph: React.FC<{
  name?: string | null;
  fallback?: string;
  size: number;
  color: string;
  strokeWidth?: number;
  draw?: number;
  style?: React.CSSProperties;
}> = ({ name, fallback, size, color, strokeWidth = 1.75, draw = 1, style }) => {
  const Icon = resolveIcon(name, fallback);
  const drawing = draw < 0.999;
  return (
    <Icon
      size={size}
      color={color}
      strokeWidth={strokeWidth}
      style={{
        display: "block",
        overflow: "visible",
        ...(drawing ? { strokeDasharray: "100 1000", strokeDashoffset: 100 * (1 - Math.max(0, draw)) } : {}),
        ...style,
      }}
    />
  );
};
