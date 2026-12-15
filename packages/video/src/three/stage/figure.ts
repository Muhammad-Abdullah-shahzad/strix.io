/**
 * Figure sizes the stage frames with: head top, the real top (hair and headwear), head radius, body width
 * and the bow's head travel, per look. The extras were measured from the character kit's bounding boxes
 * (dev-entry ThreeD-Debug-Heights); the head itself (posed) comes from the kit's headMetrics3D.
 */
import type { CartoonAction, CastMember } from "@strix/shared";
import { headMetrics3D } from "../characters";
import type { Look3D } from "../types";
import type { Figure3D } from "./plan";

type Headwear = CastMember["headwear"];
type Hair = CastMember["hair"];
type Build = CastMember["build"];

const HEADWEAR: Record<Look3D, Record<Headwear, number>> = {
  blocky: {
    none: 0,
    crown: 0.17,
    laurel: 0.06,
    helmet: 0.16,
    hat: 0.17,
    cap: 0.13,
    hood: 0.06,
    turban: 0.11,
    headscarf: 0.04,
    "hard-hat": 0.16,
    "space-helmet": 0.14,
  },
  lowpoly: {
    none: 0,
    crown: 0.155,
    laurel: 0.045,
    helmet: 0.06,
    hat: 0.075,
    cap: 0.045,
    hood: 0.025,
    turban: 0.08,
    headscarf: 0.02,
    "hard-hat": 0.045,
    "space-helmet": 0.045,
  },
  toon: {
    none: 0,
    crown: 0.14,
    laurel: 0.1,
    helmet: 0.16,
    hat: 0.155,
    cap: 0.1,
    hood: 0.085,
    turban: 0.1,
    headscarf: 0.06,
    "hard-hat": 0.1,
    "space-helmet": 0.12,
  },
};
const HAIR: Record<Look3D, Record<Hair, number>> = {
  blocky: { short: 0.07, long: 0.045, bun: 0.205, curly: 0.095, bald: 0, ponytail: 0.065, braids: 0.04 },
  lowpoly: { short: 0.045, long: 0.045, bun: 0.045, curly: 0.055, bald: 0, ponytail: 0.045, braids: 0.045 },
  toon: { short: 0.1, long: 0.1, bun: 0.1, curly: 0.12, bald: 0, ponytail: 0.1, braids: 0.1 },
};
/** Width across the arms at rest (m). */
const WIDTH: Record<Look3D, Record<Build, number>> = {
  blocky: { average: 1.42, slim: 1.29, broad: 1.69, child: 0.93, elder: 1.42 },
  lowpoly: { average: 0.62, slim: 0.55, broad: 0.74, child: 0.46, elder: 0.62 },
  toon: { average: 0.67, slim: 0.61, broad: 0.81, child: 0.52, elder: 0.67 },
};
/** Hair / headwear rise above the head box (m), for a person in a look (0 for animals). */
export function headExtra(look: Look3D, member: CastMember): number {
  if (member.kind !== "person") return 0;
  return member.headwear !== "none"
    ? Math.max(HEADWEAR[look][member.headwear], member.hair === "bun" ? HAIR[look].bun * 0.6 : 0)
    : HAIR[look][member.hair];
}

/** Static figure size (first frame of the action): spacing, wides, chip room, bubbles' fallback. */
export function figure3D(look: Look3D, member: CastMember, action: CartoonAction): Figure3D {
  const m = headMetrics3D(look, member, "front", action);
  const headR = member.kind === "person" ? m.half[1] : Math.max(0.05, m.radius / 1.25);
  const width = member.kind === "person" ? WIDTH[look][member.build] : Math.max(0.35, m.top * 0.9);
  let bow: Figure3D["bow"] = null;
  if (action === "bow") {
    // Sample the bow cycle: how far the head drops and comes forward at its lowest point.
    let lowY = m.center[1];
    let fwd = 0;
    for (let f = 0; f < 150; f += 6) {
      const h = headMetrics3D(look, member, "front", action, {
        frame: f,
        fps: 30,
        durationInFrames: 150,
        seed: 0,
      });
      if (h.center[1] < lowY) {
        lowY = h.center[1];
        fwd = h.center[2] - m.center[2];
      }
    }
    bow = { drop: Math.max(0, m.center[1] - lowY), fwd: Math.max(0, fwd) };
  }
  return { headTop: m.top, top: m.top + headExtra(look, member), headR, width, bow };
}
