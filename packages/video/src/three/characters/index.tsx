import React from "react";
import type { CartoonAction, CastMember } from "@strix/shared";
import type { Character3DProps, Look3D } from "../types";
import * as THREE from "three";
import { personPose } from "./actions";
import { Animal, animalHead, animalYaw } from "./animals";
import { BlockyPerson } from "./blocky";
import { Person } from "./person";

export { personHeights } from "./person";
export { animalHeights } from "./animals";

/** One cast member doing one action, in the look's style. Feet at y = 0, facing +z ("front"). */
export const Character3D: React.FC<Character3DProps> = (props) => {
  switch (props.member.kind) {
    case "person":
      return props.look === "blocky" ? <BlockyPerson {...props} /> : <Person {...props} />;
    default:
      return <Animal {...props} />;
  }
};

export type HeadMetrics3D = {
  /** Head centre (m) in the actor's frame (feet at the origin), after the facing turn. */
  center: [number, number, number];
  /** Half extents of the head shape (x across the face, y up, z front to back), before the turn. */
  half: [number, number, number];
  /** Radius of a sphere about `center` that holds the head with its hair, ears and beak: frame close-ups on it. */
  radius: number;
  /** Head-top and mouth heights (m above the feet). */
  top: number;
  mouth: number;
  /** The facing turn about +y (radians; + turns towards +x). */
  yaw: number;
  /** Unit vector the face looks along, in the actor's frame. */
  faceDir: [number, number, number];
  /** Point on the front of the face between the eyes (m, actor frame): aim speech-bubble tails here. */
  face: [number, number, number];
};

/** Frame timing for an exact, posed head (persons); omitted, the head of the action's first frame. */
export type HeadAt = Pick<
  Character3DProps,
  "frame" | "fps" | "durationInFrames" | "seed" | "holding" | "seat"
>;

const v3 = (v: THREE.Vector3): [number, number, number] => [v.x, v.y, v.z];

/**
 * Where a cast member's head is, for close-ups and bubbles, in this look, build, facing and action. Persons
 * are solved exactly from the same pose the character draws (pass `at` with the actor's frame and seed);
 * animals use their standing pose (seated for "sit"; dogs and cats also sit for "wave" and "count-money")
 * and carry the head forward along the way they face.
 */
export function headMetrics3D(
  look: Look3D,
  member: CastMember,
  facing: Character3DProps["facing"] = "front",
  action: CartoonAction = "idle",
  at: HeadAt = { frame: 0, fps: 30, durationInFrames: 90, seed: 0 },
): HeadMetrics3D {
  if (member.kind === "person") {
    const { d, pose, xf, yaw } = personPose(look, { member, action, facing, ...at });
    const sq = pose.squash;
    const e = (r: [number, number, number]) =>
      new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2]));
    const one = new THREE.Vector3(1, 1, 1);
    const step = (pos: [number, number, number], rot: [number, number, number], scl = one) =>
      new THREE.Matrix4().compose(new THREE.Vector3(...pos), e(rot), scl);
    const m = new THREE.Matrix4()
      .multiply(step([0, 0, 0], [0, yaw, 0]))
      .multiply(step(xf.root, [0, 0, 0], new THREE.Vector3(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq))))
      .multiply(step(xf.hips.p, xf.hips.r))
      .multiply(step([0, 0, 0], xf.spine))
      .multiply(step([0, d.chestY, 0], xf.chest))
      .multiply(step([0, d.torsoH - d.chestY + d.neck, 0], xf.head));
    const center = new THREE.Vector3(0, d.headH / 2, 0).applyMatrix4(m);
    const face = new THREE.Vector3(0, d.headH * 0.55, d.headD / 2).applyMatrix4(m);
    const faceDir = new THREE.Vector3(0, 0, 1).transformDirection(m);
    const half: [number, number, number] = [d.headW / 2, d.headH / 2, d.headD / 2];
    const topRise = d.headH / 2 + 0.03 * d.s;
    return {
      center: v3(center),
      half,
      radius: Math.max(Math.hypot(half[0], half[1]), topRise) * 1.18,
      top: center.y + topRise,
      mouth: center.y + d.headH * ((look === "blocky" ? 0.32 : look === "toon" ? 0.25 : 0.27) - 0.5),
      yaw,
      faceDir: v3(faceDir),
      face: v3(face),
    };
  }
  const h = animalHead(member.kind, action);
  const yaw = animalYaw(member.kind, facing);
  const sn = Math.sin(yaw);
  const cs = Math.cos(yaw);
  const turn = (v: [number, number, number]): [number, number, number] => [
    v[0] * cs + v[2] * sn,
    v[1],
    -v[0] * sn + v[2] * cs,
  ];
  return {
    center: turn(h.c),
    half: h.half,
    radius: Math.max(Math.hypot(h.half[0], h.half[1]), h.top - h.c[1]) * 1.25,
    top: h.top,
    mouth: h.mouth,
    yaw,
    faceDir: turn([0, 0, 1]),
    face: turn([h.c[0], h.c[1] + h.half[1] * 0.1, h.c[2] + h.half[2]]),
  };
}
