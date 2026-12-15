/** Rest-pose landmarks of stick-story characters (stage units, feet at 0) for the stage's faces and bubbles. */
import { type CastMember } from "@strix/shared";
import type { CharacterMetrics } from "../../types";
import { dimsFor, REST, solve } from "./pose";

/** How far hair or headwear rises above the head circle (× head radius). */
function topExtra(m: CastMember): number {
  switch (m.headwear) {
    case "helmet":
      return 0.75;
    case "crown":
      return 0.5;
    case "space-helmet":
      return 0.47;
    case "hood":
      return 0.38;
    case "turban":
      return 0.36;
    case "hat":
      return 0.32;
    case "laurel":
      return 0.18;
    case "headscarf":
      return 0.16;
    case "hard-hat":
    case "cap":
      return 0.08;
    default:
      break;
  }
  if (m.outfit === "spacesuit") return 0.47;
  if (m.hair === "bun") return 0.42;
  if (m.hair === "curly") return 0.26;
  if (m.hair === "short") return 0.1;
  return 0;
}

export function stickMetrics(m: CastMember): CharacterMetrics {
  switch (m.kind) {
    case "owl":
      return {
        headTopY: -226,
        headCenterY: -150,
        headX: 0,
        mouthY: -132,
        handY: -46,
        halfWidth: 84,
        headR: 62,
      };
    case "dog":
      return {
        headTopY: -192,
        headCenterY: -146,
        headX: 92,
        mouthY: -124,
        handY: -40,
        halfWidth: 140,
        headR: 46,
      };
    case "cat":
      return {
        headTopY: -150,
        headCenterY: -102,
        headX: 60,
        mouthY: -88,
        handY: -28,
        halfWidth: 96,
        headR: 35,
      };
    case "bird":
      return {
        headTopY: -96,
        headCenterY: -70,
        headX: 14,
        mouthY: -70,
        handY: -40,
        halfWidth: 50,
        headR: 25,
      };
    default: {
      const d = dimsFor(m);
      const sk = solve(d, REST, false);
      const [hx, hy] = sk.headC;
      const hs = (29 + d.belly * 0.25) * Math.max(0.78, d.s);
      return {
        headTopY: Math.round(hy - d.R * (1 + topExtra(m))),
        headCenterY: Math.round(hy),
        headX: Math.round(hx),
        mouthY: Math.round(hy + d.R * 0.36),
        handY: Math.round(Math.max(sk.armM.hand[1], sk.armO.hand[1])),
        halfWidth: Math.round(hs + 24),
        headR: d.R * (m.hair === "curly" ? 1.08 : 1),
      };
    }
  }
}
