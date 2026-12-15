import React from "react";
import type { Theme } from "@strix/shared";
import { intersects, type Layout, type Rect } from "../layout";
import { alpha } from "../lib/color";
import { bodyType } from "../lib/typography";
import { Glyph } from "../ui/Glyph";

/**
 * Small semi-transparent watermark at the right edge of the safe zone: bottom-right when free, otherwise
 * the first slot (above/below the caption band, top) that touches neither captions nor the content box.
 * Static: identical on every frame. `avoid` adds rects to keep out of (cartoon: faces, the overlay card).
 */
export const Watermark: React.FC<{ text: string; theme: Theme; layout: Layout; avoid?: readonly Rect[] }> = ({
  text,
  theme,
  layout,
  avoid,
}) => {
  const u = layout.scale;
  const type = bodyType(theme, 700);
  const fontSize = 22 * u;
  const h = 44 * u;
  const { safe, caption, content } = layout;
  const width = text.length * fontSize * 0.62 + 60 * u; // generous estimate (no DOM measuring needed)
  const right = safe.x + safe.width - 8 * u;
  const fits = (y: number) => {
    const r = { x: right - width, y, width, height: h };
    return (
      y >= 0 &&
      y + h <= layout.height &&
      !intersects(r, caption) &&
      !intersects(r, content) &&
      !(layout.host && intersects(r, layout.host)) &&
      !(avoid ?? []).some((a) => intersects(r, a))
    );
  };
  const candidates = [
    safe.y + safe.height - h - 8 * u, // bottom-right of the safe zone
    caption.y - h - 3 * u, // just above the caption band
    caption.y + caption.height + 6 * u, // just below it
    safe.y + 8 * u, // top-right of the safe zone
  ];
  const top = candidates.find(fits) ?? (candidates[0] as number);
  return (
    <div
      style={{
        position: "absolute",
        right: layout.width - right,
        top,
        height: h,
        display: "flex",
        alignItems: "center",
        gap: 8 * u,
        padding: `0 ${16 * u}px 0 ${12 * u}px`,
        borderRadius: h / 2,
        background: alpha(theme.background, 0.35),
        boxShadow: `inset 0 0 0 ${1 * u}px ${alpha(theme.text, 0.12)}`,
        color: alpha(theme.text, 0.62),
        fontFamily: type.fontFamily,
        fontWeight: 700,
        fontSize,
        letterSpacing: "0.02em",
        whiteSpace: "nowrap",
        opacity: 0.85,
      }}
    >
      <Glyph name="Sparkles" size={fontSize * 1.05} color={alpha(theme.accent, 0.8)} strokeWidth={2.2} />
      {text}
    </div>
  );
};
