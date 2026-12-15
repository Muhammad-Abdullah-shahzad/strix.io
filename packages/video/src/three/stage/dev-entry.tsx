/**
 * Dev-only entry with just the 3D previews, so 3D renders and timings don't depend on the rest of the
 * package building: `npx remotion render src/three/stage/dev-entry.tsx <ThreeD-id> out.mp4`.
 * `ThreeD-Debug-Props` draws any VideoProps (e.g. a run's compose.json `props`) with the 3D branch.
 */
import React, { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { ThreeCanvas } from "@remotion/three";
import type { CastMember, CartoonAction } from "@strix/shared";
import { Character3D, personHeights } from "../characters";
import { SAMPLE_THEME_3D } from "./sample";
import { Composition, registerRoot } from "remotion";
import type { VideoProps } from "@strix/shared";
import { is3DLook } from "../types";
import { World3DPreviews } from "../world/previews";
import { Stage3DPreviews, Story3D } from "./previews";

const Debug: React.FC<{ props: VideoProps | null }> = ({ props }) =>
  props && is3DLook(props.storyLook) ? <Story3D props={props} look={props.storyLook} /> : null;

const HW = [
  "none",
  "crown",
  "laurel",
  "helmet",
  "hat",
  "cap",
  "hood",
  "turban",
  "headscarf",
  "hard-hat",
  "space-helmet",
] as const;
const HAIR = ["short", "long", "bun", "curly", "bald", "ponytail", "braids"] as const;
const BUILDS = ["average", "child", "broad", "slim", "elder"] as const;
type Probe = {
  key: string;
  member: CastMember;
  action: CartoonAction;
  frame: number;
  look: "blocky" | "lowpoly" | "toon";
};

function probes(): Probe[] {
  const out: Probe[] = [];
  const base = (id: string): CastMember => ({
    id,
    name: id,
    kind: "person",
    build: "average",
    skin: "tan",
    hair: "short",
    hairColor: "brown",
    outfit: "suit",
    outfitColor: "blue",
    headwear: "none",
    facialHair: "none",
    accessory: "none",
  });
  for (const look of ["blocky", "lowpoly", "toon"] as const) {
    for (const build of BUILDS) {
      for (const hw of HW)
        out.push({
          key: `${look}|${build}|hw:${hw}|idle`,
          member: { ...base(`p${out.length}`), build, headwear: hw },
          action: "idle",
          frame: 0,
          look,
        });
      for (const hair of HAIR)
        out.push({
          key: `${look}|${build}|hair:${hair}|idle`,
          member: { ...base(`p${out.length}`), build, hair },
          action: "idle",
          frame: 0,
          look,
        });
    }
    for (const action of ["bow", "sit", "think", "shocked", "sad"] as const) {
      for (let f = 0; f < 150; f += 10)
        out.push({
          key: `${look}|average|hw:none|${action}|${f}`,
          member: base(`q${out.length}`),
          action,
          frame: f,
          look,
        });
    }
  }
  return out;
}

const Probe1: React.FC<{ p: Probe; x: number }> = ({ p, x }) => {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const g = ref.current;
    if (!g) return;
    g.updateWorldMatrix(true, true);
    const b = new THREE.Box3().setFromObject(g);
    const h = personHeights(p.look, p.member.build);
    console.log(
      `PROBE ${p.key} top=${b.max.y.toFixed(3)} headTop=${h.headTop.toFixed(3)} minX=${(b.min.x - x).toFixed(3)} maxX=${(b.max.x - x).toFixed(3)} minZ=${b.min.z.toFixed(3)} maxZ=${b.max.z.toFixed(3)}`,
    );
  });
  return (
    <group ref={ref} position={[x, 0, 0]}>
      <Character3D
        look={p.look}
        member={p.member}
        action={p.action}
        expression="neutral"
        facing="front"
        mouth={0}
        blink={0}
        frame={p.frame}
        fps={30}
        durationInFrames={150}
        seed={1}
        theme={SAMPLE_THEME_3D}
      />
    </group>
  );
};

const Heights: React.FC = () => {
  const list = probes();
  return (
    <ThreeCanvas width={200} height={200} camera={{ position: [0, 1, 6], fov: 40 }}>
      {list.map((p, i) => (
        <Probe1 key={p.key} p={p} x={i * 4} />
      ))}
    </ThreeCanvas>
  );
};

const DevRoot: React.FC = () => (
  <>
    <World3DPreviews />
    <Stage3DPreviews />
    <Composition
      id="ThreeD-Debug-Heights"
      component={Heights}
      width={200}
      height={200}
      fps={30}
      durationInFrames={1}
    />
    <Composition
      id="ThreeD-Debug-Props"
      component={Debug}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={30}
      defaultProps={{ props: null as VideoProps | null }}
      calculateMetadata={({ props }) =>
        props.props
          ? {
              width: props.props.width,
              height: props.props.height,
              fps: props.props.fps,
              durationInFrames: props.props.durationInFrames,
            }
          : {}
      }
    />
  </>
);

registerRoot(DevRoot);
