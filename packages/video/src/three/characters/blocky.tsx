/**
 * The blocky person: the classic 6-part toy avatar (rounded-cube head, 2 × 2 × 1 torso, 1-stud-square
 * limbs) after the owner's reference, with elbows and knees so it can act: each limb is two blocks that
 * read as one when straight, plus a hand block and a shoe. Matte plastic, canvas-drawn clothes (seams,
 * pockets, hems, logos), a decal face in two layers on the head's front (expressions, blink, lip sync)
 * and ONE sculpted hair shell per style. Same rig, poses and contract as the other looks.
 */
import React from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { CastMember, Theme } from "@strix/shared";
import { HeldProp3D } from "../props/held";
import type { Character3DProps } from "../types";
import { personPose } from "./actions";
import { blockyFaceBand, faceTexture } from "./face";
import { BRONZE, CLOTH, GOLD, HAIR, INK, IRIS, SECOND, SKIN, STEEL } from "./palette";
import { LookCtx, geom, mat, mixHex } from "./parts";
import { makeDims, type ArmXf, type Dims, type HandShape, type LegXf } from "./rig";
import { Headphones, SeatUnder, Skirt } from "./person";
import { hairGeo, hashId, shellFor } from "./hairShell";
import { limbTex, shade, torsoFront, torsoPlain, canvasTex, type ClothSpec } from "./blockyTex";
import { isFeminine, wearOf, type Wear } from "./wardrobe";

const ROUGH = 0.72;
const qn = (v: number) => v.toFixed(4);

/** Rounded box geometry, cached. */
export const rbox = (w: number, h: number, d: number, r: number, seg = 3) =>
  geom(
    `rbox|${qn(w)}|${qn(h)}|${qn(d)}|${qn(r)}|${seg}`,
    () => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2)),
  );

/**
 * A limb part: a rounded box with its top and/or bottom cut flat (a rounded-square prism there), so parts
 * stack flush and a straight arm or leg reads as one block. Spans y ∈ [-h/2, h/2].
 */
const limbGeo = (w: number, h: number, d: number, r: number, roundTop: boolean, roundBottom: boolean) =>
  geom(`limb|${qn(w)}|${qn(h)}|${qn(d)}|${qn(r)}|${roundTop}|${roundBottom}`, () => {
    const H = h + (roundTop ? 0 : r) + (roundBottom ? 0 : r);
    const g = new RoundedBoxGeometry(w, H, d, 3, r);
    const lo = -H / 2 + (roundBottom ? 0 : r);
    const hi = H / 2 - (roundTop ? 0 : r);
    const P = g.attributes.position!;
    for (let i = 0; i < P.count; i++) P.setY(i, Math.min(hi, Math.max(lo, P.getY(i))));
    g.translate(0, -(lo + hi) / 2, 0);
    g.computeBoundingSphere();
    return g;
  });

/** Matte plastic in a colour. */
const plastic = (
  c: string,
  o: { metal?: number; rough?: number; opacity?: number; glow?: number; vc?: boolean; double?: boolean } = {},
) =>
  mat("blocky", c, {
    rough: o.rough ?? ROUGH,
    metal: o.metal,
    opacity: o.opacity,
    glow: o.glow,
    vc: o.vc,
    double: o.double,
  });
const textured = (t: THREE.Texture) => mat("blocky", "#FFFFFF", { map: t, raw: true, rough: ROUGH });

const matArrays = new Map<string, THREE.Material[]>();
/** A box material array [+x, -x, +y, -y, +z, -z], cached by key. */
const boxMats = (key: string, make: () => THREE.Material[]) => {
  const hit = matArrays.get(key);
  if (hit) return hit;
  const m = make();
  matArrays.set(key, m);
  return m;
};

const shoeTex = (c: string, sole: string) =>
  canvasTex(`b-shoe|${c}|${sole}`, 256, 128, (g, w, h) => {
    g.fillStyle = c;
    g.fillRect(0, 0, w, h);
    g.fillStyle = shade(c, 1.08);
    g.fillRect(0, 0, w, 10);
    g.fillStyle = sole;
    g.fillRect(0, h * 0.62, w, h * 0.38);
    g.fillStyle = shade(sole, 0.82);
    g.fillRect(0, h * 0.62, w, 6);
  });

/* ---------- Limbs ---------- */

type Mats = THREE.Material | THREE.Material[];
const Blk: React.FC<{
  g: THREE.BufferGeometry;
  m: Mats;
  p?: [number, number, number];
  r?: [number, number, number];
  shadow?: boolean;
}> = ({ g, m, p, r, shadow = true }) => (
  <mesh geometry={g} material={m} position={p} rotation={r} castShadow={shadow} receiveShadow />
);

const limbMats = (key: string, side: THREE.Material, cap: THREE.Material) =>
  boxMats(key, () => [side, side, cap, cap, side, side]);

/** Side texture + plain ends for a limb block (skin stays a plain material). */
const limbMat = (top: string, cuff: string | null, skin: string) => {
  if (top === skin && !cuff) return plastic(skin);
  const t = cuff ? limbTex(top, top, 0.9, cuff) : limbTex(top, top, 1, null);
  return limbMats(`limb|${top}|${cuff}`, textured(t), plastic(top));
};

/** Held items already long or wide enough to read in a blocky fist. */
const BIG_HELD: ReadonlyArray<NonNullable<Character3DProps["holding"]>> = [
  "sword",
  "spear",
  "torch",
  "flag",
  "shield",
];

const BHand: React.FC<{ w: number; h: number; shape: HandShape; c: string; side: 1 | -1 }> = ({
  w,
  h,
  shape,
  c,
  side,
}) => {
  const m = plastic(c);
  const ext = 0.04;
  if (shape === "open")
    return (
      <Blk
        g={limbGeo(w * 0.97, h * 1.2 + ext, w * 0.62, 0.035, false, true)}
        m={m}
        p={[0, (ext - h * 1.2) / 2, 0]}
      />
    );
  return (
    <>
      <Blk g={limbGeo(w * 0.97, h + ext, w * 0.97, 0.035, false, true)} m={m} p={[0, (ext - h) / 2, 0]} />
      {shape === "point" ? (
        <Blk g={rbox(w * 0.26, h * 0.9, w * 0.26, 0.03)} m={m} p={[side * w * 0.22, -h * 1.3, w * 0.28]} />
      ) : null}
    </>
  );
};

const BArm: React.FC<{
  a: ArmXf;
  d: Dims;
  w: Wear;
  skin: string;
  holdKind?: Character3DProps["holding"];
  coins: boolean;
  props: Pick<Character3DProps, "frame" | "fps" | "seed" | "theme">;
  pad?: string;
  stripe?: string;
}> = ({ a, d, w, skin, holdKind, coins, props, pad }) => {
  const aw = d.armW * Math.min(1.1, w.bulk);
  const top = d.shoulderDrop;
  const ext = aw * 0.45;
  const shortSleeve = w.fore === skin && w.upper !== skin;
  const longSleeve = w.fore !== skin && w.hand === skin;
  const upperH = top + d.upper;
  return (
    <group position={a.S} quaternion={a.qU}>
      <Blk
        g={limbGeo(aw, upperH, aw, 0.03, true, false)}
        m={limbMat(w.upper, shortSleeve ? shade(w.upper, 0.82) : null, skin)}
        p={[0, top - upperH / 2, 0]}
      />
      {pad ? (
        <Blk
          g={rbox(aw * 1.18, 0.12 * d.s, aw * 1.18, 0.035)}
          m={plastic(pad, { metal: 0.25, rough: 0.4 })}
          p={[0, top - 0.03, 0]}
        />
      ) : null}
      {w.stripe ? (
        <Blk
          g={rbox(aw * 1.04, 0.05 * d.s, aw * 1.04, 0.01)}
          m={plastic(w.stripe)}
          p={[0, -d.upper * 0.35, 0]}
        />
      ) : null}
      <group position={[0, -d.upper, 0]} quaternion={a.qF}>
        <Blk
          g={limbGeo(aw * 0.985, d.fore + ext, aw * 0.985, 0.03, false, false)}
          m={limbMat(w.fore, longSleeve ? shade(w.fore, 0.82) : null, skin)}
          p={[0, (ext - d.fore) / 2, 0]}
        />
        <group position={[0, -d.fore, 0]} rotation={a.wrist}>
          <BHand w={aw} h={d.hand} shape={a.hand} c={w.hand} side={a.side} />
          {holdKind ? (
            // Grip at the front face of the big square fist; small items grow so they read beside it.
            <group
              position={[0, -d.hand * 0.4, aw * 0.42]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={(BIG_HELD.includes(holdKind) ? 1.5 : 2.1) * Math.min(1, d.s * 1.15)}
            >
              <HeldProp3D
                look="blocky"
                kind={holdKind}
                frame={props.frame}
                fps={props.fps}
                seed={props.seed}
                theme={props.theme}
              />
            </group>
          ) : null}
          {coins
            ? [0, 1, 2].map((i) => (
                <Blk
                  key={i}
                  g={geom("b-coin", () => new THREE.CylinderGeometry(0.045, 0.045, 0.016, 16))}
                  m={plastic(GOLD, { metal: 0.35, rough: 0.35 })}
                  p={[0, -d.hand * 0.45, aw * 0.5 + 0.01 + i * 0.017]}
                  r={[Math.PI / 2, 0, 0]}
                />
              ))
            : null}
        </group>
      </group>
    </group>
  );
};

const BLeg: React.FC<{ l: LegXf; d: Dims; w: Wear; skin: string }> = ({ l, d, w, skin }) => {
  const lw = d.legW * Math.min(1.1, w.bulk);
  const top = 0.07 * d.s;
  const ext = lw * 0.45;
  const thighH = top + d.thigh;
  const shoeH = d.ankleY + 0.075 * d.s;
  const sole = w.sole ?? shade(w.foot, 0.55);
  const shoeM = boxMats(`shoe|${w.foot}|${sole}`, () => {
    const side = textured(shoeTex(w.foot, sole));
    return [side, side, plastic(w.foot), plastic(sole), side, side];
  });
  return (
    <group position={l.H} quaternion={l.qT}>
      <Blk
        g={limbGeo(lw, thighH, lw, 0.03, true, false)}
        m={limbMat(w.thigh, null, skin)}
        p={[0, top - thighH / 2, 0]}
      />
      <group position={[0, -d.thigh, 0]} quaternion={l.qK}>
        <Blk
          g={limbGeo(lw * 0.985, d.shin + ext, lw * 0.985, 0.03, false, false)}
          m={limbMat(w.shin, w.shin !== skin ? shade(w.shin, 0.8) : null, skin)}
          p={[0, (ext - d.shin) / 2, 0]}
        />
        <group position={[0, -d.shin, 0]} quaternion={l.qA}>
          <Blk
            g={rbox(lw * 1.02, shoeH, d.footL, 0.035)}
            m={shoeM}
            p={[0, -d.ankleY + shoeH / 2, (d.footL - lw) * 0.5 + 0.005]}
          />
        </group>
      </group>
    </group>
  );
};

/* ---------- Head, hair, headwear ---------- */

/** Head units: the reference head is 1.3 × 1.25 × 1.25 with its centre at the origin. */
const HeadUnits: React.FC<{ d: Dims; children: React.ReactNode }> = ({ d, children }) => (
  <group position={[0, d.headH / 2, 0]} scale={[d.headW / 1.3, d.headH / 1.25, d.headD / 1.25]}>
    {children}
  </group>
);

const COVERS = new Set(["helmet", "hat", "cap", "hard-hat", "hood", "turban", "headscarf"]);

const BHair: React.FC<{ m: CastMember }> = ({ m }) => {
  const style = shellFor(m.hair, m.id);
  if (!style) return null;
  if (m.headwear === "hood" || m.headwear === "turban" || m.headwear === "headscarf") return null;
  const covered = COVERS.has(m.headwear);
  const g = hairGeo(style, hashId(m.id) + 7, false, covered);
  if (!g) return null;
  return <Blk g={g} m={plastic(HAIR[m.hairColor], { vc: true, rough: 0.45 })} />;
};

const BHeadwear: React.FC<{ m: CastMember; theme: Theme }> = ({ m, theme }) => {
  const cloth = CLOTH[m.outfitColor];
  const second = SECOND[m.outfitColor];
  const gold = plastic(GOLD, { metal: 0.3, rough: 0.35 });
  const hairUp = m.hair === "curly" ? 0.08 : m.hair === "bald" ? -0.06 : 0;
  switch (m.headwear) {
    case "none":
      return null;
    case "crown": {
      const y = 0.78 + hairUp;
      return (
        <group position={[0, y, 0]}>
          <Blk g={rbox(1.36, 0.26, 1.32, 0.05)} m={gold} />
          {[-0.5, 0, 0.5].map((x) => (
            <Blk key={x} g={rbox(0.2, 0.3, 0.12, 0.04)} m={gold} p={[x, 0.24 + (x === 0 ? 0.06 : 0), 0.6]} />
          ))}
          {[-1, 1].map((s) => (
            <Blk key={s} g={rbox(0.12, 0.3, 0.2, 0.04)} m={gold} p={[s * 0.62, 0.24, 0]} />
          ))}
          <Blk
            g={rbox(0.18, 0.16, 0.06, 0.03)}
            m={plastic(theme.accent, { glow: 0.15, rough: 0.3 })}
            p={[0, 0.0, 0.67]}
          />
        </group>
      );
    }
    case "laurel": {
      const leaf = plastic("#5E9B3E");
      const leaf2 = plastic("#3F7A2A");
      const y = 0.44 + hairUp * 0.5;
      return (
        <group position={[0, y, 0]}>
          {[-1, 1].flatMap((s) =>
            [0.5, 0.18, -0.16, -0.48].map((z, i) => (
              <Blk
                key={`${s}${i}`}
                g={rbox(0.2, 0.16, 0.36, 0.06)}
                m={i % 2 ? leaf2 : leaf}
                p={[s * (0.72 - i * 0.01), 0.02 + i * 0.035, z]}
                r={[0.25, s * 0.15, s * 0.5]}
              />
            )),
          )}
          <Blk g={rbox(1.46, 0.12, 0.14, 0.05)} m={leaf2} p={[0, 0.06, -0.72]} />
        </group>
      );
    }
    case "helmet": {
      const metal =
        m.outfit === "armor" && ["gold", "brown", "orange"].includes(m.outfitColor) ? BRONZE : STEEL;
      const mm = plastic(metal, { metal: 0.3, rough: 0.35 });
      const crest = m.outfit === "armor" ? CLOTH.red : cloth;
      return (
        <group>
          <Blk g={rbox(1.48, 0.72, 1.46, 0.22)} m={mm} p={[0, 0.5, -0.02]} />
          <Blk
            g={rbox(1.52, 0.12, 0.24, 0.04)}
            m={plastic(shade(metal, 0.82), { metal: 0.3, rough: 0.35 })}
            p={[0, 0.2, 0.66]}
          />
          {[-1, 1].map((s) => (
            <Blk key={s} g={rbox(0.12, 0.62, 0.56, 0.04)} m={mm} p={[s * 0.72, -0.12, 0.22]} />
          ))}
          <Blk g={rbox(1.4, 0.5, 0.14, 0.05)} m={mm} p={[0, -0.12, -0.72]} />
          <Blk g={rbox(0.18, 0.42, 1.5, 0.08)} m={plastic(crest)} p={[0, 0.98, -0.04]} />
        </group>
      );
    }
    case "hat": {
      const straw = m.outfit === "peasant" || m.outfit === "casual";
      const hc = straw ? "#D9B86A" : "#5B4636";
      const band = straw ? "#8B5A39" : "#2F2A33";
      return (
        <group position={[0, 0.58, 0]} rotation={[-0.05, 0, 0]}>
          <Blk g={rbox(straw ? 2.5 : 2.0, 0.07, straw ? 2.4 : 1.9, 0.03)} m={plastic(hc)} />
          <Blk g={rbox(1.42, 0.56, 1.38, 0.14)} m={plastic(hc)} p={[0, 0.3, 0]} />
          <Blk g={rbox(1.45, 0.14, 1.41, 0.04)} m={plastic(band)} p={[0, 0.1, 0]} />
        </group>
      );
    }
    case "cap": {
      const cc = m.outfit === "casual" ? second : cloth;
      const dark = plastic("#1F2433", { rough: 0.5 });
      return (
        <group position={[0, 0.62 + hairUp * 0.5, 0]}>
          <Blk g={rbox(1.5, 0.5, 1.46, 0.16)} m={plastic(cc)} p={[0, 0.2, 0]} />
          <Blk
            g={rbox(1.3, 0.08, 0.6, 0.03)}
            m={m.outfit === "uniform" ? dark : plastic(cc)}
            p={[0, -0.02, 0.85]}
          />
          <Blk g={rbox(1.52, 0.12, 0.04, 0.01)} m={dark} p={[0, 0.06, 0.74]} />
          {m.outfit === "uniform" ? (
            <Blk
              g={rbox(0.3, 0.3, 0.05, 0.03)}
              m={plastic(theme.accent, { metal: 0.3, rough: 0.35 })}
              p={[0, 0.3, 0.74]}
            />
          ) : null}
        </group>
      );
    }
    case "hood": {
      const hm = plastic(m.outfit === "robe" || m.outfit === "peasant" ? cloth : mixHex(cloth, INK, 0.15));
      return (
        <group>
          <Blk g={rbox(1.56, 0.2, 1.5, 0.08)} m={hm} p={[0, 0.74, -0.02]} />
          <Blk g={rbox(1.56, 1.52, 0.2, 0.08)} m={hm} p={[0, -0.02, -0.72]} />
          {[-1, 1].map((s) => (
            <Blk key={s} g={rbox(0.18, 1.5, 1.5, 0.08)} m={hm} p={[s * 0.74, -0.02, -0.02]} />
          ))}
        </group>
      );
    }
    case "turban": {
      const tc = mixHex(cloth === CLOTH.white ? "#F2EEE4" : cloth, "#FFFFFF", 0.25);
      return (
        <group>
          <Blk g={rbox(1.46, 0.6, 1.44, 0.2)} m={plastic(tc)} p={[0, 0.56, 0]} />
          <Blk
            g={rbox(1.5, 0.2, 1.48, 0.08)}
            m={plastic(shade(tc, 0.9))}
            p={[0, 0.42, 0.02]}
            r={[0.18, 0, 0]}
          />
          <Blk g={rbox(1.0, 0.24, 1.0, 0.1)} m={plastic(shade(tc, 0.95))} p={[0, 0.9, -0.04]} />
          <Blk
            g={rbox(0.18, 0.18, 0.06, 0.03)}
            m={plastic(theme.accent, { glow: 0.12 })}
            p={[0, 0.5, 0.75]}
          />
        </group>
      );
    }
    case "headscarf": {
      const sm = plastic(second);
      return (
        <group>
          <Blk g={rbox(1.46, 0.16, 1.42, 0.07)} m={sm} p={[0, 0.69, 0]} />
          <Blk g={rbox(1.46, 0.26, 0.12, 0.05)} m={sm} p={[0, 0.54, 0.63]} />
          <Blk g={rbox(1.46, 1.34, 0.14, 0.06)} m={sm} p={[0, 0.0, -0.69]} />
          {[-1, 1].map((s) => (
            <Blk key={s} g={rbox(0.13, 1.25, 1.36, 0.06)} m={sm} p={[s * 0.7, 0.04, 0]} />
          ))}
          <Blk g={rbox(0.3, 0.22, 0.2, 0.06)} m={plastic(shade(second, 0.82))} p={[0, -0.72, 0.42]} />
        </group>
      );
    }
    case "hard-hat": {
      const hm = plastic("#F2C230", { rough: 0.45 });
      return (
        <group>
          <Blk g={rbox(1.5, 0.56, 1.5, 0.2)} m={hm} p={[0, 0.86, 0]} />
          <Blk g={rbox(1.72, 0.06, 1.86, 0.03)} m={hm} p={[0, 0.6, 0.1]} />
          <Blk g={rbox(0.16, 0.1, 1.3, 0.04)} m={plastic(shade("#F2C230", 0.88))} p={[0, 1.14, 0]} />
        </group>
      );
    }
    case "space-helmet":
      return (
        <group>
          <mesh
            geometry={rbox(1.95, 1.9, 1.95, 0.5, 4)}
            material={mat("blocky", "#BFE3FF", { opacity: 0.2, raw: true, rough: 0.1 })}
            position={[0, 0.08, 0.02]}
            renderOrder={5}
          />
          <mesh
            geometry={rbox(0.36, 0.5, 0.02, 0.01)}
            material={mat("blocky", "#FFFFFF", { opacity: 0.4, raw: true, basic: true })}
            position={[-0.55, 0.55, 0.99]}
            rotation={[0, 0, 0.4]}
            renderOrder={6}
          />
          <Blk
            g={rbox(1.86, 0.24, 1.86, 0.1)}
            m={plastic("#B9C2CC", { metal: 0.3, rough: 0.35 })}
            p={[0, -0.86, 0]}
          />
          <Blk
            g={rbox(0.16, 0.1, 0.04, 0.02)}
            m={plastic(theme.accent, { glow: 0.5 })}
            p={[0.5, -0.86, 0.94]}
          />
        </group>
      );
  }
};

const BFacialHair: React.FC<{ m: CastMember }> = ({ m }) => {
  if (m.facialHair === "none" || m.facialHair === "stubble") return null;
  const hm = plastic(HAIR[m.hairColor], { rough: 0.6 });
  return (
    <group>
      <Blk g={rbox(0.46, 0.1, 0.08, 0.04)} m={hm} p={[0, -0.155, 0.65]} />
      {m.facialHair === "beard" ? (
        <>
          <Blk g={rbox(1.24, 0.46, 0.4, 0.16)} m={hm} p={[0, -0.74, 0.46]} />
          {[-1, 1].map((s) => (
            <Blk key={s} g={rbox(0.18, 0.66, 0.5, 0.07)} m={hm} p={[s * 0.6, -0.36, 0.42]} />
          ))}
        </>
      ) : null}
    </group>
  );
};

const BGlasses: React.FC = () => {
  const fm = plastic("#2B3246", { rough: 0.4 });
  return (
    <group position={[0, 0.04, 0.665]}>
      {[-0.29, 0.29].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh
            geometry={geom("b-glass-ring", () => new THREE.TorusGeometry(0.19, 0.035, 8, 28))}
            material={fm}
            castShadow
          />
          <mesh
            geometry={geom("b-glass-lens", () => new THREE.CircleGeometry(0.18, 24))}
            material={mat("blocky", "#CFE8FF", { opacity: 0.22, raw: true, rough: 0.1 })}
            position={[0, 0, -0.004]}
          />
        </group>
      ))}
      <mesh geometry={rbox(0.22, 0.05, 0.05, 0.02)} material={fm} position={[0, 0.03, 0]} castShadow />
    </group>
  );
};

/* ---------- Person ---------- */

const FACE_R = 0.065;

export const BlockyPerson: React.FC<Character3DProps> = (props) => {
  const { member: m, action, expression, holding, mouth, blink, frame, fps, seed, theme } = props;
  const d = makeDims("blocky", m.build);
  const skin = SKIN[m.skin];
  const fem = isFeminine(m);
  const hoodie = m.outfit === "casual" && hashId(m.id) % 2 === 0;
  const base = wearOf(m);
  const w: Wear = hoodie ? { ...base, fore: base.upper } : m.outfit === "casual" && fem ? { ...base } : base;
  const { pose, xf, sHead, yaw } = personPose("blocky", props);
  const key = {
    look: "blocky" as const,
    variant: "person" as const,
    expression,
    blink,
    mouth: Math.min(1, mouth + pose.mouth),
    lookX: sHead * pose.lookX,
    lookY: pose.lookY,
    brow: mixHex(HAIR[m.hairColor], INK, m.hairColor === "white" || m.hairColor === "gray" ? 0.3 : 0.5),
    iris: IRIS[m.hairColor],
    skin,
    stubble: m.facialHair === "stubble" ? HAIR[m.hairColor] : null,
    browAdd: pose.brow,
    lashes: fem,
  };
  const upper = faceTexture(key, "upper");
  const lower = faceTexture(key, "lower");
  const sq = pose.squash;
  const t = frame / fps;
  const sway =
    Math.sin(t * 2.1 + seed) * 0.5 + (action === "run" || action.startsWith("walk") ? Math.sin(t * 6.3) : 0);
  const top = d.torsoH - d.chestY;
  const cloth = CLOTH[m.outfitColor];
  const seated = pose.seat > 0.01;
  const coins = action === "count-money" && !holding;
  const metal = w.plate ?? STEEL;
  const spec: ClothSpec = {
    outfit: m.outfit,
    feminine: fem,
    torso: w.torso,
    cloth: m.outfit === "armor" ? (w.pelvis ?? cloth) : cloth,
    second: SECOND[m.outfitColor],
    skin,
    metal,
    accent: theme.accent,
    accentAlt: theme.accentAlt,
    hoodie,
  };
  const torsoM = boxMats(`torso|${JSON.stringify(spec)}`, () => {
    const side = textured(torsoPlain(spec, true));
    const plainTop = plastic(m.outfit === "armor" ? metal : w.torso);
    return [side, side, plainTop, plainTop, textured(torsoFront(spec)), textured(torsoPlain(spec, false))];
  });
  const W = d.headW;
  const H = d.headH;
  const Dp = d.headD;
  const headR = FACE_R * (W / 0.42);
  const capeC = mixHex(cloth === CLOTH.white ? CLOTH.red : cloth, INK, 0.2);
  const pad = m.outfit === "armor" ? metal : undefined;
  return (
    <LookCtx.Provider value="blocky">
      <group rotation={[0, yaw, 0]}>
        {seated ? (
          <SeatUnder seat={props.seat} d={d} hip={pose.seat} under={d.pelvisH * 0.5} theme={theme} />
        ) : null}
        <group position={xf.root} scale={[1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)]}>
          <group position={xf.hips.p} rotation={xf.hips.r}>
            <BLeg l={xf.legs[0]} d={d} w={w} skin={skin} />
            <BLeg l={xf.legs[1]} d={d} w={w} skin={skin} />
            <Skirt d={d} w={w} seated={seated} />
            <group rotation={xf.spine}>
              <Blk g={rbox(d.torsoW, d.torsoH, d.torsoD, 0.025)} m={torsoM} p={[0, d.torsoH / 2, 0]} />
              {m.accessory === "sash" ? (
                <Blk
                  g={rbox(0.1 * d.s, d.torsoH * 1.28, d.torsoD * 1.08, 0.02)}
                  m={plastic(SECOND[m.outfitColor] === w.torso ? GOLD : SECOND[m.outfitColor])}
                  p={[0, d.torsoH * 0.5, 0]}
                  r={[0, 0, 0.72]}
                />
              ) : null}
              {w.pack ? (
                <>
                  <Blk
                    g={rbox(d.torsoW * 0.82, d.torsoH * 0.86, d.torsoD * 0.55, 0.05)}
                    m={plastic(w.pack)}
                    p={[0, d.torsoH * 0.52, -d.torsoD * 0.76]}
                  />
                  <Blk
                    g={rbox(d.torsoW * 0.5, 0.05, d.torsoD * 0.3, 0.02)}
                    m={plastic(theme.accent, { glow: 0.3 })}
                    p={[0, d.torsoH * 0.95, -d.torsoD * 0.76]}
                  />
                </>
              ) : null}
              {hoodie ? (
                <Blk
                  g={rbox(d.torsoW * 0.66, 0.15 * d.s, 0.12 * d.s, 0.05)}
                  m={plastic(shade(w.torso, 0.9))}
                  p={[0, d.torsoH - 0.06 * d.s, -d.torsoD / 2 - 0.04 * d.s]}
                  r={[-0.3, 0, 0]}
                />
              ) : null}
              <group position={[0, d.chestY, 0]} rotation={xf.chest}>
                {w.collar ? (
                  <Blk
                    g={rbox(d.torsoW * 0.9, 0.08 * d.s, d.torsoD * 1.06, 0.03)}
                    m={plastic(w.collar)}
                    p={[0, top + 0.01, 0]}
                  />
                ) : null}
                {m.outfit === "uniform"
                  ? [-1, 1].map((k) => (
                      <Blk
                        key={k}
                        g={rbox(0.2 * d.s, 0.03, d.torsoD * 0.7, 0.01)}
                        m={plastic(GOLD, { metal: 0.3, rough: 0.4 })}
                        p={[k * (d.torsoW / 2 - 0.1 * d.s), top + 0.012, 0]}
                      />
                    ))
                  : null}
                {m.accessory === "necklace" ? (
                  <>
                    <Blk
                      g={rbox(d.torsoW * 0.5, 0.025, d.torsoD * 0.5, 0.01)}
                      m={plastic(GOLD, { metal: 0.35, rough: 0.3 })}
                      p={[0, top + 0.012, 0.02]}
                    />
                    <Blk
                      g={rbox(0.07 * d.s, 0.09 * d.s, 0.03, 0.015)}
                      m={plastic(theme.accent, { glow: 0.15, rough: 0.3 })}
                      p={[0, top - 0.08 * d.s, d.torsoD / 2 + 0.012]}
                    />
                  </>
                ) : null}
                {m.accessory === "scarf" ? (
                  <>
                    <Blk
                      g={rbox(d.headW * 1.12, 0.09 * d.s, d.headD * 0.95, 0.04)}
                      m={plastic(SECOND[m.outfitColor])}
                      p={[0, top + 0.04, 0]}
                    />
                    <Blk
                      g={rbox(0.11 * d.s, 0.3 * d.s, 0.04, 0.02)}
                      m={plastic(shade(SECOND[m.outfitColor], 0.92))}
                      p={[-0.1 * d.s, top - 0.13 * d.s, d.torsoD / 2 + 0.03]}
                      r={[0.08, 0, -0.08]}
                    />
                  </>
                ) : null}
                {m.accessory === "cape" ? (
                  <group
                    position={[0, top - 0.01, -d.torsoD / 2 - 0.025]}
                    rotation={[0.1 + sway * 0.03 + (action === "run" ? 0.35 : 0), 0, 0]}
                  >
                    <Blk
                      g={rbox(d.torsoW * 0.98, d.torsoH + d.hipY * 0.72, 0.03, 0.012)}
                      m={plastic(capeC)}
                      p={[0, -(d.torsoH + d.hipY * 0.72) / 2, 0]}
                    />
                  </group>
                ) : null}
                <BArm
                  a={xf.arms[0]}
                  d={d}
                  w={w}
                  skin={skin}
                  holdKind={holding}
                  coins={false}
                  props={props}
                  pad={pad}
                />
                <BArm a={xf.arms[1]} d={d} w={w} skin={skin} coins={coins} props={props} pad={pad} />
                <group position={[0, top, 0]} rotation={xf.head}>
                  <Blk g={rbox(W, H, Dp, headR, 5)} m={plastic(skin)} p={[0, H / 2, 0]} />
                  <group position={[0, H / 2, 0]}>
                    <mesh
                      geometry={blockyFaceBand(W, H, Dp, headR, "upper")}
                      material={mat("blocky", "#FFFFFF", {
                        map: upper,
                        raw: true,
                        decal: true,
                        rough: ROUGH,
                      })}
                      renderOrder={1}
                      receiveShadow
                    />
                    <mesh
                      geometry={blockyFaceBand(W, H, Dp, headR, "lower")}
                      material={mat("blocky", "#FFFFFF", {
                        map: lower,
                        raw: true,
                        decal: true,
                        rough: ROUGH,
                      })}
                      renderOrder={1}
                      receiveShadow
                    />
                  </group>
                  <HeadUnits d={d}>
                    <BHair m={m} />
                    <BFacialHair m={m} />
                    {m.accessory === "glasses" ? <BGlasses /> : null}
                    <BHeadwear m={m} theme={theme} />
                  </HeadUnits>
                  {m.accessory === "headphones" || action === "listen" ? (
                    <Headphones W={W} H={H} c={theme.accent} />
                  ) : null}
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </LookCtx.Provider>
  );
};
