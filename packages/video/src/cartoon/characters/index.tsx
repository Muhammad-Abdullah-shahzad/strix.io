import React from "react";
import type { CastMember } from "@strix/shared";
import { CHARACTER_HEIGHT, KIND_HEIGHT, type CharacterProps } from "../types";
import { Animal } from "./animals";
import { dimsFor, headMetrics, hipHeight } from "./body";
import { OwlActor } from "./owl";
import { Person } from "./person";

/**
 * One cast member doing one action, drawn in stage units with the feet at (0,0) (y up is negative).
 * People are a full rig (head, torso, two-part arms and legs) with every CastMember trait; dog, cat and
 * bird have simpler rigs; the owl is the host owl. Pure function of its props (frame maths + seed).
 */
export const Character: React.FC<CharacterProps> = (props) => {
  switch (props.member.kind) {
    case "person":
      return <Person {...props} />;
    case "owl":
      return <OwlActor {...props} />;
    default:
      return <Animal {...props} />;
  }
};

/**
 * Rest-pose landmarks in stage units (feet at 0, negative = up), for bubbles and framing:
 *  - headTopY: top of the head/hair (headwear like crowns or helmets can add up to ~0.35 × head radius
 *    more; a space helmet ~0.5 × R);
 *  - headCenterY / mouthY: where a speech bubble's tail should point;
 *  - handY: the main hand at rest (held items sit around here, a bit higher when gesturing);
 *  - halfWidth: rough half width of the body silhouette;
 *  - headX: head centre offset toward the facing side (animals hold their head forward; mirror it for
 *    facing "left", use 0 for "front").
 */
export function characterMetrics(member: CastMember): {
  headTopY: number;
  headCenterY: number;
  headX: number;
  mouthY: number;
  handY: number;
  halfWidth: number;
} {
  if (member.kind !== "person") {
    const h = KIND_HEIGHT[member.kind] * CHARACTER_HEIGHT;
    const k = {
      owl: { top: 1, c: 0.62, x: 0, w: 0.45 },
      dog: { top: 0.9, c: 0.7, x: 0.33, w: 0.6 },
      cat: { top: 0.95, c: 0.68, x: 0.31, w: 0.55 },
      bird: { top: 1.1, c: 0.74, x: 0.2, w: 0.45 },
    }[member.kind];
    return {
      headTopY: -h * k.top,
      headCenterY: -h * k.c,
      headX: h * k.x,
      mouthY: -h * (k.c - 0.1),
      handY: -h * 0.4,
      halfWidth: h * k.w,
    };
  }
  const d = dimsFor(member);
  const { headCenterY, headTopY } = headMetrics(d);
  const extra =
    member.headwear === "space-helmet"
      ? d.R * 0.55
      : member.headwear === "crown" || member.headwear === "helmet"
        ? d.R * 0.35
        : member.hair === "curly" || member.hair === "bun"
          ? d.R * 0.2
          : 0;
  return {
    headTopY: headTopY - extra,
    headCenterY,
    headX: 0,
    mouthY: headCenterY + d.R * 0.57,
    handY: -(hipHeight(d) - d.handR * 2),
    halfWidth: d.sh + d.armW * 0.5,
  };
}
