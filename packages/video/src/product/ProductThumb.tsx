import React from "react";
import type { ProductVisual, Theme } from "@strix/shared";
import type { Layout, Rect } from "../layout";
import { bodyType } from "../lib/typography";
import { alpha, onColor } from "../lib/color";
import { pictureAt } from "./context";
import { fitAspect, PicturePlate } from "./Picture";

/** The thumbnail's hero for a product video: the main picture on a white plate, tilted, with the price. */
export const ProductThumbHero: React.FC<{
  product: ProductVisual;
  theme: Theme;
  box: Rect;
  layout: Layout;
}> = ({ product, theme, box, layout }) => {
  const pic = pictureAt(product, 0);
  if (!pic) return null;
  const u = layout.scale;
  const { w, h } = fitAspect(pic, box.width * 0.94, box.height * 0.9);
  const x = box.x + (box.width - w) / 2;
  const y = box.y + (box.height - h) / 2;
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: x - w * 0.18,
          top: y - h * 0.18,
          width: w * 1.36,
          height: h * 1.36,
          borderRadius: "50%",
          background: `radial-gradient(closest-side, ${alpha(theme.accent, 0.5)}, transparent)`,
        }}
      />
      <PicturePlate
        pic={pic}
        w={w}
        h={h}
        radius={30 * u}
        accent={theme.accent}
        style={{
          left: x,
          top: y,
          transform: "rotate(-3deg)",
          boxShadow: `0 ${26 * u}px ${70 * u}px ${alpha("#000", 0.5)}, 0 0 0 ${4 * u}px #ffffff`,
        }}
      />
      {product.price ? (
        <div
          style={{
            position: "absolute",
            left: x + w - 40 * u,
            top: y - 26 * u,
            transform: "translateX(-100%) rotate(4deg)",
            padding: `${14 * u}px ${28 * u}px`,
            borderRadius: 999,
            background: theme.accent,
            color: onColor(theme.accent),
            fontFamily: bodyType(theme, 800).fontFamily,
            fontWeight: 800,
            fontSize: 54 * u,
            lineHeight: 1,
            whiteSpace: "nowrap",
            maxWidth: w,
            overflow: "hidden",
            textOverflow: "ellipsis",
            boxShadow: `0 ${10 * u}px ${30 * u}px ${alpha("#000", 0.4)}`,
          }}
        >
          {product.price}
        </div>
      ) : null}
    </>
  );
};
