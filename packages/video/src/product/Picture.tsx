import React, { useState } from "react";
import { Img } from "remotion";
import { alpha } from "../lib/color";
import type { ProductPicture } from "./context";

/** The largest w×h with the picture's aspect ratio inside maxW×maxH. */
export function fitAspect(
  pic: { width: number; height: number },
  maxW: number,
  maxH: number,
): { w: number; h: number } {
  const r = pic.width / Math.max(1, pic.height);
  return maxW / maxH > r ? { w: maxH * r, h: maxH } : { w: maxW, h: maxW / r };
}

/**
 * A product picture on a white plate, sized to the picture's own shape (nothing cropped), with a slow
 * zoom. If the file fails to load the plate stays, tinted, so the layout never jumps.
 */
export const PicturePlate: React.FC<{
  pic: ProductPicture;
  w: number;
  h: number;
  radius: number;
  /** Scale of the picture inside the plate (Ken Burns), 1 = fitted. */
  zoom?: number;
  accent: string;
  style?: React.CSSProperties;
}> = ({ pic, w, h, radius, zoom = 1, accent, style }) => {
  const [failed, setFailed] = useState(false);
  return (
    <div
      style={{
        position: "absolute",
        width: w,
        height: h,
        borderRadius: radius,
        overflow: "hidden",
        background: failed ? `linear-gradient(150deg, ${alpha(accent, 0.25)}, #ffffff)` : "#ffffff",
        ...style,
      }}
    >
      {failed ? null : (
        <Img
          src={pic.url}
          alt=""
          onError={() => setFailed(true)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${zoom})`,
            transformOrigin: "50% 50%",
          }}
        />
      )}
    </div>
  );
};
