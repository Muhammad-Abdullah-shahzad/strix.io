/**
 * The 3D person: a jointed rig (hips → spine → chest → neck/head, shoulders → upper arm → forearm → hand,
 * hips → thigh → shin → foot) as nested groups whose rotations come from the action pose, dressed per
 * look from the cast member's traits. Feet at y = 0, facing +z before the facing turn.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import type { CastMember, Theme } from "@strix/shared";
import { SeatFurniture } from "../props/furniture";
import { HeldProp3D } from "../props/held";
import type { Character3DProps, Look3D } from "../types";
import { personPose } from "./actions";
import { faceShell, faceTexture, LAYOUT_PUBLIC, type FaceKey } from "./face";
import { CLOTH, GOLD, HAIR, INK, IRIS, SECOND, SKIN, WOOD } from "./palette";
import {
  Ball,
  Box,
  Cap,
  Cyl,
  Frustum,
  LookCtx,
  M,
  ReceiveShadowCtx,
  Ring,
  geom,
  latheGeo,
  mixHex,
  useLook,
  type V3,
} from "./parts";
import { anchor, makeDims, type ArmXf, type Dims, type HandShape, type LegXf } from "./rig";
import { FacialHair, Glasses, Hair, Headwear, facePoint, isFeminine, wearOf, type Wear } from "./wardrobe";

/* ---------- Body pieces ---------- */

/** A limb segment hanging from its joint: from y = +top down to y = -(len + bottom). */
const Seg: React.FC<{ len: number; w: number; wz?: number; c: string; top?: number; bottom?: number }> = ({
  len,
  w,
  wz,
  c,
  top = 0,
  bottom = 0,
}) => {
  const look = useLook();
  if (look === "blocky")
    return <Box s={[w, len + top + bottom, wz ?? w]} p={[0, (top - len - bottom) / 2, 0]} c={c} />;
  return <Cap d={w} len={len + w * 0.95} dz={wz} p={[0, -len / 2, 0]} c={c} />;
};

const Hand: React.FC<{ d: Dims; shape: HandShape; c: string; side: 1 | -1; w: number }> = ({
  d,
  shape,
  c,
  side,
  w,
}) => {
  const look = useLook();
  const h = d.hand;
  if (look === "blocky") {
    if (shape === "open") return <Box s={[w * 0.96, h * 1.12, w * 0.56]} p={[0, -h * 0.56, 0]} c={c} />;
    return (
      <>
        <Box s={[w * 0.92, h * (shape === "point" ? 0.82 : 1), w * 0.92]} p={[0, -h * 0.5, 0]} c={c} />
        {shape === "point" ? (
          <Box s={[w * 0.3, h * 0.75, w * 0.3]} p={[side * w * 0.2, -h * 1.15, w * 0.25]} c={c} />
        ) : null}
      </>
    );
  }
  const palm: V3 =
    shape === "open"
      ? [w * 1.15, h * 1.18, w * 0.58]
      : shape === "fist"
        ? [w * 1.08, h * 0.92, w * 1.0]
        : [w * 1.05, h * 1.02, w * 0.82];
  return (
    <>
      <Ball s={palm} p={[0, -h * 0.46, 0]} c={c} />
      <Ball
        s={[w * 0.4, w * 0.62, w * 0.4]}
        p={[-side * w * 0.36, -h * 0.3, w * 0.34]}
        r={[0.4, 0, side * 0.5]}
        c={c}
      />
      {shape === "point" ? <Cap d={w * 0.3} len={h * 0.8} p={[0, -h * 1.05, w * 0.18]} c={c} /> : null}
    </>
  );
};

const Foot: React.FC<{ d: Dims; c: string; w: number }> = ({ d, c, w }) => {
  const look = useLook();
  const a = d.ankleY;
  if (look === "blocky")
    return <Box s={[w, a + 0.02, d.footL]} p={[0, -a / 2 + 0.01, d.footL * 0.2]} c={c} />;
  const h = a * 1.75;
  return <Ball s={[w, h, d.footL]} p={[0, -a + h / 2, d.footL * 0.24]} c={c} />;
};

const torsoGeo = (look: Look3D, ratio: number) => {
  const r = Math.round(ratio * 20) / 20;
  const pts: Array<[number, number]> = [];
  const N = look === "toon" ? 12 : 6;
  for (let i = 0; i <= N; i++) {
    const y = i / N;
    const k = Math.min(1, Math.max(0, (y - 0.1) / 0.6));
    const sk = k * k * (3 - 2 * k);
    let rad = 0.5 * (r + (1 - r) * sk);
    if (y < 0.12) rad *= 0.82 + (y / 0.12) * 0.18;
    if (y > 0.78) rad *= Math.cos(((y - 0.78) / 0.22) * Math.PI * 0.42);
    pts.push([Math.max(0.001, rad), y]);
  }
  pts.unshift([0.001, 0]);
  pts.push([0.001, 1]);
  return latheGeo(`torso|${look}|${r}`, pts, look === "toon" ? 24 : 7);
};

const capeGeo = (look: Look3D) =>
  geom(
    `cape|${look}`,
    () => new THREE.CylinderGeometry(0.5, 0.78, 1, look === "toon" ? 16 : 4, 1, true, Math.PI / 2, Math.PI),
  );

/* ---------- Torso dressing ---------- */

const TorsoDress: React.FC<{ d: Dims; w: Wear; m: CastMember; theme: Theme; sM: 1 | -1 }> = ({
  d,
  w,
  m,
  theme,
  sM,
}) => {
  const look = useLook();
  const blocky = look === "blocky";
  const fz = d.torsoD / 2 + (blocky ? 0.004 : -0.012);
  const top = d.torsoH;
  const s = d.s;
  const out: React.ReactNode[] = [];
  if (w.vNeck) {
    out.push(
      blocky ? (
        <Box
          key="v"
          s={[d.torsoW * 0.3, d.torsoH * 0.42, 0.01]}
          p={[0, top - d.torsoH * 0.21, fz]}
          c={w.vNeck}
        />
      ) : (
        <Ball
          key="v"
          s={[d.torsoW * 0.32, d.torsoH * 0.5, d.torsoD * 0.3]}
          p={[0, top - d.torsoH * 0.22, d.torsoD * 0.34]}
          c={w.vNeck}
        />
      ),
    );
  }
  if (w.tie)
    out.push(
      <Box
        key="tie"
        s={[0.045 * s, d.torsoH * 0.5, 0.014]}
        p={[0, top - d.torsoH * 0.3, fz + (blocky ? 0.01 : d.torsoD * 0.06)]}
        c={w.tie}
      />,
    );
  if (w.lapel)
    for (const k of [-1, 1])
      out.push(
        <Box
          key={`lap${k}`}
          s={[0.05 * s, d.torsoH * 0.46, 0.014]}
          p={[k * d.torsoW * 0.15, top - d.torsoH * 0.23, fz + (blocky ? 0.01 : d.torsoD * 0.04)]}
          r={[0, 0, -k * 0.3]}
          c={w.lapel}
        />,
      );
  if (w.buttons)
    for (const k of [0.45, 0.68])
      out.push(
        <Ball
          key={`b${k}`}
          s={0.028 * s}
          p={[w.vNeck ? d.torsoW * 0.02 : 0, top - d.torsoH * k, fz + 0.012]}
          c={w.buttons}
          round
        />,
      );
  if (w.plate) {
    out.push(
      blocky ? (
        <Box
          key="pl"
          s={[d.torsoW * 0.8, d.torsoH * 0.5, 0.03]}
          p={[0, top - d.torsoH * 0.3, fz + 0.012]}
          c={mixHex(w.plate, "#FFFFFF", 0.15)}
          o={{ metal: 0.25, rough: 0.3 }}
        />
      ) : (
        <Ball
          key="pl"
          s={[d.torsoW * 0.88, d.torsoH * 0.62, d.torsoD * 0.5]}
          p={[0, top - d.torsoH * 0.33, d.torsoD * 0.24]}
          c={mixHex(w.plate, "#FFFFFF", 0.12)}
          o={{ metal: 0.25, rough: 0.3 }}
        />
      ),
    );
  }
  if (w.drape) {
    out.push(
      <Box
        key="dr"
        s={[0.1 * s, d.torsoH * 1.25, d.torsoD * (blocky ? 1.06 : 1.0)]}
        p={[0, top * 0.52, 0]}
        r={[0, 0, sM * 0.62]}
        c={w.drape}
      />,
    );
  }
  if (w.badge)
    out.push(
      <Box
        key="bd"
        s={[0.06 * s, 0.07 * s, 0.016]}
        p={[-sM * d.torsoW * 0.22, top - d.torsoH * 0.26, fz + (blocky ? 0.01 : d.torsoD * 0.02)]}
        c={theme.accent}
        o={{ glow: 0.12 }}
      />,
    );
  if (w.pocket) {
    out.push(
      <Box
        key="pk"
        s={[0.08 * s, 0.07 * s, 0.012]}
        p={[-sM * d.torsoW * 0.24, top - d.torsoH * 0.33, fz + (blocky ? 0.008 : d.torsoD * 0.0)]}
        c={w.pocket}
      />,
    );
    out.push(
      <Box
        key="pen"
        s={[0.012 * s, 0.07 * s, 0.012]}
        p={[-sM * d.torsoW * 0.21, top - d.torsoH * 0.28, fz + (blocky ? 0.018 : d.torsoD * 0.01)]}
        c={theme.accentAlt}
      />,
    );
  }
  if (w.pack) {
    out.push(
      <Box
        key="pack"
        s={[d.torsoW * 0.85, d.torsoH * 0.82, d.torsoD * 0.5]}
        p={[0, top * 0.55, -d.torsoD * 0.62]}
        c={w.pack}
      />,
    );
    out.push(
      <Box
        key="panel"
        s={[d.torsoW * 0.42, d.torsoH * 0.24, 0.04]}
        p={[0, top - d.torsoH * 0.42, fz + (blocky ? 0.015 : d.torsoD * 0.06)]}
        c="#D0D6DE"
      />,
    );
    out.push(
      <Box
        key="lights"
        s={[d.torsoW * 0.24, 0.03 * s, 0.02]}
        p={[0, top - d.torsoH * 0.42, fz + (blocky ? 0.035 : d.torsoD * 0.1)]}
        c={theme.accent}
        o={{ glow: 0.5 }}
      />,
    );
  }
  if (w.stripe)
    out.push(
      <Box
        key="st"
        s={[d.torsoW * (blocky ? 1.02 : 0.96), 0.05 * s, d.torsoD * (blocky ? 1.02 : 0.98)]}
        p={[0, top * 0.56, 0]}
        c={w.stripe}
      />,
    );
  if (m.accessory === "sash") {
    out.push(
      <Box
        key="sash"
        s={[0.09 * s, d.torsoH * 1.3, d.torsoD * (blocky ? 1.08 : 1.02)]}
        p={[0, top * 0.48, 0]}
        r={[0, 0, -sM * 0.66]}
        c={SECOND[m.outfitColor] === w.torso ? GOLD : SECOND[m.outfitColor]}
      />,
    );
  }
  return <>{out}</>;
};

/** Skirts, robes, coat tails and tunics hang from the hips. When seated they fold over the thighs. */
export const Skirt: React.FC<{ d: Dims; w: Wear; seated: boolean }> = ({ d, w, seated }) => {
  const look = useLook();
  const sk = w.skirt;
  if (!sk) return null;
  const blocky = look === "blocky";
  const waist = (blocky ? d.torsoW : d.waistW) * 1.06;
  const depthK = (blocky ? d.torsoD * 1.25 : d.torsoD * 0.95) / waist;
  const topY = d.pelvisH * 0.4;
  const fullLen = topY + (d.hipY - d.ankleY * 0.5) * sk.len;
  if (seated) {
    const lap = Math.min(fullLen, topY + d.thigh * 1.05);
    const hang = fullLen - lap;
    return (
      <group>
        <group position={[0, topY, 0]} rotation={[1.35, 0, 0]}>
          <Frustum
            s={[waist * 1.08, lap, waist * depthK * 1.05]}
            taper={0.94}
            p={[0, -lap / 2, -0.02]}
            c={sk.c}
          />
        </group>
        {hang > 0.08 ? (
          <Box
            s={[waist * sk.flare * 0.95, hang, 0.04 * d.s]}
            p={[0, -hang / 2 + 0.02, d.thigh * 1.0]}
            c={sk.c}
          />
        ) : null}
      </group>
    );
  }
  const bottom = waist * sk.flare;
  return (
    <group>
      <Frustum
        s={[bottom, fullLen, bottom * depthK]}
        taper={1 / sk.flare}
        p={[0, topY - fullLen / 2, 0]}
        c={sk.c}
      />
      {sk.trim ? (
        <Frustum
          s={[bottom * 1.02, 0.05 * d.s, bottom * depthK * 1.02]}
          taper={0.98}
          p={[0, topY - fullLen + 0.025 * d.s, 0]}
          c={sk.trim}
          o={{ metal: 0.2 }}
        />
      ) : null}
      {sk.strips
        ? [-1, 0, 1].map((k) => (
            <Box
              key={k}
              s={[0.06 * d.s, fullLen * 0.6, 0.02]}
              p={[k * waist * 0.3, topY - fullLen * 0.6, bottom * depthK * 0.46]}
              r={[-0.12, 0, 0]}
              c="#7A4A2A"
            />
          ))
        : null}
      {w.apron ? (
        <Box
          s={[waist * 0.72, fullLen * 0.72, 0.016]}
          p={[0, topY - fullLen * 0.45, (waist * depthK * (1 + sk.flare)) / 4 + 0.01]}
          r={[-Math.atan(((sk.flare - 1) * waist * depthK) / 2 / fullLen), 0, 0]}
          c={w.apron}
        />
      ) : null}
    </group>
  );
};

/* ---------- Arms and legs ---------- */

const Arm: React.FC<{
  a: ArmXf;
  d: Dims;
  w: Wear;
  holdKind?: Character3DProps["holding"];
  coins: boolean;
  props: Pick<Character3DProps, "look" | "frame" | "fps" | "seed" | "theme">;
  stripe?: string;
}> = ({ a, d, w, holdKind, coins, props, stripe }) => {
  const look = useLook();
  const aw = d.armW * w.bulk;
  const fw = d.foreW * Math.max(w.bulk, w.foreBulk);
  const topExtra = look === "blocky" ? d.shoulderDrop : 0;
  return (
    <group position={a.S} quaternion={a.qU}>
      <Seg len={d.upper} w={aw} c={w.upper} top={topExtra} bottom={look === "blocky" ? aw * 0.25 : 0} />
      {stripe ? (
        <Cyl s={[aw * 1.08, 0.04 * d.s, aw * 1.08]} p={[0, -d.upper * 0.3, 0]} c={stripe} square />
      ) : null}
      <group position={[0, -d.upper, 0]} quaternion={a.qF}>
        <Seg len={d.fore} w={fw} c={w.fore} />
        <group position={[0, -d.fore, 0]} rotation={a.wrist}>
          <Hand d={d} shape={a.hand} c={w.hand} side={a.side} w={d.foreW * (w.bulk > 1 ? 1.15 : 1)} />
          {holdKind ? (
            <group
              position={[0, -d.hand * 0.5, d.foreW * 0.1]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={Math.min(1, d.s * 1.1)}
            >
              <HeldProp3D
                look={props.look}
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
                <Cyl
                  key={i}
                  s={[0.05 * d.s, 0.012 * d.s, 0.05 * d.s]}
                  p={[0, -d.hand * 0.4, d.foreW * 0.55 + i * 0.002]}
                  r={[Math.PI / 2, 0, 0]}
                  c={GOLD}
                  o={{ metal: 0.35, rough: 0.35 }}
                />
              ))
            : null}
        </group>
      </group>
    </group>
  );
};

const Leg: React.FC<{ l: LegXf; d: Dims; w: Wear }> = ({ l, d, w }) => {
  const look = useLook();
  const lw = d.legW * w.bulk;
  const sw = d.shinW * w.bulk;
  return (
    <group position={l.H} quaternion={l.qT}>
      <Seg len={d.thigh} w={lw} c={w.thigh} top={look === "blocky" ? d.pelvisH * 0.3 : 0} />
      <group position={[0, -d.thigh, 0]} quaternion={l.qK}>
        <Seg len={d.shin} w={sw} c={w.shin} bottom={look === "blocky" ? 0 : 0} />
        <group position={[0, -d.shin, 0]} quaternion={l.qA}>
          <Foot d={d} c={w.foot} w={look === "blocky" ? sw : d.footW * w.bulk} />
        </group>
      </group>
    </group>
  );
};

export const Stool: React.FC<{ h: number }> = ({ h }) => {
  const look = useLook();
  if (look === "blocky") return <Box s={[0.42, h, 0.38]} p={[0, h / 2, -0.04]} c={WOOD} />;
  return (
    <group position={[0, 0, -0.04]}>
      <Cyl s={[0.44, 0.06, 0.4]} p={[0, h - 0.03, 0]} c={WOOD} />
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        return (
          <Cyl
            key={i}
            s={[0.045, h - 0.04, 0.045]}
            p={[Math.sin(a) * 0.15, (h - 0.04) / 2, Math.cos(a) * 0.14]}
            c={mixHex(WOOD, INK, 0.15)}
          />
        );
      })}
    </group>
  );
};

/** Over-ear headphones in head space (head base at the origin, the head W × H × Dp). */
export const Headphones: React.FC<{ W: number; H: number; c: string }> = ({ W, H, c }) => (
  <group>
    <Ring s={[W * 1.1, H * 1.42, W * 1.1]} tube={0.045} arc={Math.PI} p={[0, H * 0.5, 0]} c={INK} />
    {[-1, 1].map((k) => (
      <group key={k} position={[k * W * 0.53, H * 0.46, 0]} rotation={[0, 0, Math.PI / 2]}>
        <Cyl s={[H * 0.4, W * 0.14, H * 0.4]} c={INK} />
        <Cyl s={[H * 0.3, W * 0.16, H * 0.3]} c={c} o={{ glow: 0.15 }} />
      </group>
    ))}
  </group>
);

/** The furniture under a seated character (its own stool when the stage names no seat). */
export const SeatUnder: React.FC<{
  seat: Character3DProps["seat"];
  d: Dims;
  hip: number;
  under: number;
  theme: Theme;
}> = ({ seat, d, hip, under, theme }) => {
  if (!seat) return <Stool h={hip - under} />;
  const belly = anchor(d, "belly");
  return (
    <group scale={d.s}>
      <SeatFurniture
        seat={seat}
        h={(hip - under) / d.s}
        hands={{
          y: (hip + d.chestY + belly[1]) / d.s + 0.04,
          z: belly[2] / d.s + 0.25 + (d.hand * 0.5) / d.s,
        }}
        legs={((d.thigh + d.shin) * 0.97) / d.s}
        theme={theme}
      />
    </group>
  );
};

/* ---------- Head ---------- */

const lowHeadGeo = () => geom("head-low", () => new THREE.SphereGeometry(0.5, 10, 7));

const Head: React.FC<{
  d: Dims;
  m: CastMember;
  theme: Theme;
  face: [THREE.Texture, THREE.Texture];
  frame: number;
  sway: number;
  phones: boolean;
}> = ({ d, m, theme, face, frame, sway, phones }) => {
  const look = useLook();
  const skin = SKIN[m.skin];
  const { headW: W, headH: H, headD: Dp } = d;
  const L = LAYOUT_PUBLIC[look];
  const earsHidden = ["long"].includes(m.hair) || ["hood", "headscarf", "turban"].includes(m.headwear);
  return (
    <group>
      {look === "blocky" ? (
        <>
          <Box s={[W, H, Dp]} p={[0, H / 2, 0]} c={skin} />
          <M
            g={faceShell("blocky", "upper")}
            s={[W * 0.98, H * 0.98, 1]}
            p={[0, H / 2, Dp / 2 + 0.003]}
            c="#FFFFFF"
            o={{ map: face[0], raw: true, decal: true }}
            shadow={false}
          />
        </>
      ) : (
        <group position={[0, H / 2, 0]} scale={[W, H, Dp]}>
          {look === "lowpoly" ? <M g={lowHeadGeo()} c={skin} /> : <Ball s={1} c={skin} />}
          <M
            g={faceShell(look, "upper")}
            c="#FFFFFF"
            o={{ map: face[0], raw: true, decal: true }}
            shadow={false}
          />
          <M
            g={faceShell(look, "lower")}
            c="#FFFFFF"
            o={{ map: face[1], raw: true, decal: true }}
            shadow={false}
          />
        </group>
      )}
      {look !== "blocky" ? (
        <Ball
          s={[W * 0.13, H * 0.11, Dp * 0.12]}
          p={facePoint(look, d, 0, (L.eyeY + L.mouthY) / 2 + 4, look === "toon" ? 0.005 : 0.01)}
          c={mixHex(skin, "#C0504A", 0.12)}
          detail={0}
        />
      ) : null}
      {look !== "blocky" && !earsHidden
        ? [-1, 1].map((s) => (
            <Ball
              key={s}
              s={[W * 0.12, H * 0.2, Dp * 0.13]}
              p={[s * W * 0.49, H * 0.46, -Dp * 0.02]}
              c={skin}
              detail={0}
            />
          ))
        : null}
      <Hair m={m} d={d} sway={sway} />
      <FacialHair m={m} d={d} />
      {m.accessory === "glasses" ? <Glasses d={d} /> : null}
      <Headwear m={m} d={d} theme={theme} frame={frame} />
      {phones ? <Headphones W={W} H={H} c={theme.accent} /> : null}
    </group>
  );
};

/* ---------- Person ---------- */

export const Person: React.FC<Character3DProps> = (props) => {
  const { look, member: m, action, expression, holding, mouth, blink, frame, fps, seed, theme } = props;
  const d = useMemo(() => makeDims(look, m.build), [look, m.build]);
  const w = useMemo(() => wearOf(m), [m]);
  const { pose, xf, sHead, yaw } = personPose(look, props);
  const faceKey: FaceKey = {
    look,
    variant: "person",
    expression,
    blink,
    mouth: Math.min(1, mouth + pose.mouth),
    lookX: sHead * pose.lookX,
    lookY: pose.lookY,
    brow: mixHex(HAIR[m.hairColor], INK, m.hairColor === "white" || m.hairColor === "gray" ? 0.25 : 0.45),
    iris: IRIS[m.hairColor],
    skin: SKIN[m.skin],
    stubble: m.facialHair === "stubble" ? HAIR[m.hairColor] : null,
    browAdd: pose.brow,
    lashes: isFeminine(m) && look !== "blocky",
  };
  const face: [THREE.Texture, THREE.Texture] = [faceTexture(faceKey, "upper"), faceTexture(faceKey, "lower")];
  const sq = pose.squash;
  const t = frame / fps;
  const sway =
    Math.sin(t * 2.1 + seed) * 0.5 + (action === "run" || action.startsWith("walk") ? Math.sin(t * 6.3) : 0);
  const top = d.torsoH - d.chestY;
  const cloth = CLOTH[m.outfitColor];
  const capeC = mixHex(cloth === CLOTH.white ? CLOTH.red : cloth, INK, 0.2);
  const seated = pose.seat > 0.01;
  const coins = action === "count-money" && !holding;
  const neckC = m.outfit === "spacesuit" ? "#D5DAE0" : SKIN[m.skin];
  return (
    <LookCtx.Provider value={look}>
      <ReceiveShadowCtx.Provider value={look === "blocky"}>
        <group rotation={[0, yaw, 0]}>
          {seated ? (
            <SeatUnder
              seat={props.seat}
              d={d}
              hip={pose.seat}
              under={d.pelvisH * (look === "toon" ? 0.55 : 0.5)}
              theme={theme}
            />
          ) : null}
          <group position={xf.root} scale={[1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)]}>
            <group position={xf.hips.p} rotation={xf.hips.r}>
              {look === "blocky" ? (
                <Box s={[d.torsoW, d.pelvisH, d.torsoD * 0.98]} p={[0, -d.pelvisH * 0.2, 0]} c={w.pelvis} />
              ) : (
                <Ball
                  s={[d.waistW * 1.02, d.pelvisH * 1.45, d.torsoD * 0.92]}
                  p={[0, -d.pelvisH * 0.12, 0]}
                  c={w.pelvis}
                />
              )}
              <Leg l={xf.legs[0]} d={d} w={w} />
              <Leg l={xf.legs[1]} d={d} w={w} />
              <Skirt d={d} w={w} seated={seated} />
              {w.belt ? (
                <Cyl
                  s={[
                    (look === "blocky" ? d.torsoW : d.waistW) * 1.07,
                    0.055 * d.s,
                    d.torsoD * (look === "blocky" ? 1.06 : 1.0),
                  ]}
                  p={[0, d.pelvisH * 0.3, 0]}
                  c={w.belt}
                  square
                />
              ) : null}
              {w.buckle ? (
                <Box
                  s={[0.07 * d.s, 0.06 * d.s, 0.02]}
                  p={[0, d.pelvisH * 0.3, d.torsoD * 0.5 + 0.01]}
                  c={w.buckle}
                  o={{ metal: 0.3 }}
                />
              ) : null}
              <group rotation={xf.spine}>
                {look === "blocky" ? (
                  <Box s={[d.torsoW, d.torsoH, d.torsoD]} p={[0, d.torsoH / 2, 0]} c={w.torso} />
                ) : (
                  <M
                    g={torsoGeo(look, d.waistW / d.torsoW)}
                    s={[d.torsoW * 1.02, d.torsoH * 1.02, d.torsoD]}
                    p={[0, -0.01, 0]}
                    c={w.torso}
                  />
                )}
                <TorsoDress d={d} w={w} m={m} theme={theme} sM={-1} />
                <group position={[0, d.chestY, 0]} rotation={xf.chest}>
                  <Cyl
                    s={[d.neckW, d.neck + 0.06 * d.s, d.neckW]}
                    p={[0, top + d.neck / 2 - 0.02, 0]}
                    c={neckC}
                    square
                  />
                  {w.collar ? (
                    look === "blocky" ? (
                      <Box s={[d.torsoW + 0.05, 0.09, d.torsoD + 0.05]} p={[0, top - 0.02, 0]} c={w.collar} />
                    ) : (
                      <Ring
                        s={[d.torsoW * 0.72, d.torsoD * 0.85, 1]}
                        tube={0.2}
                        r={[Math.PI / 2, 0, 0]}
                        p={[0, top - 0.015, 0]}
                        c={w.collar}
                      />
                    )
                  ) : null}
                  {w.pads
                    ? [-1, 1].map((k) => (
                        <Ball
                          key={k}
                          s={[d.armW * 1.7, d.armW * 0.75, d.torsoD * 0.85]}
                          p={[k * d.shoulderW * 0.95, top - d.shoulderDrop * 0.2, 0]}
                          r={[0, 0, k * -0.35]}
                          c={w.pads!}
                          o={{ metal: 0.25, rough: 0.35 }}
                        />
                      ))
                    : null}
                  {m.accessory === "necklace" ? (
                    <>
                      <Ring
                        s={[d.neckW * 2.0, d.torsoD * 0.75, 1]}
                        tube={0.045}
                        r={[1.25, 0, 0]}
                        p={[0, top - 0.02, d.torsoD * 0.08]}
                        c={GOLD}
                        o={{ metal: 0.3, rough: 0.3 }}
                      />
                      <Ball
                        s={0.04 * d.s}
                        p={[0, top - d.torsoD * 0.32, d.torsoD * 0.46]}
                        c={theme.accent}
                        o={{ glow: 0.15 }}
                        round
                      />
                    </>
                  ) : null}
                  {m.accessory === "scarf" ? (
                    <>
                      {look === "blocky" ? (
                        <Box
                          s={[d.neckW + 0.1, 0.08, d.neckW + 0.1]}
                          p={[0, top + 0.02, 0]}
                          c={SECOND[m.outfitColor]}
                        />
                      ) : (
                        <Ring
                          s={[d.neckW * 1.8, d.neckW * 1.8, 1]}
                          tube={0.24}
                          r={[Math.PI / 2, 0, 0]}
                          p={[0, top + 0.015, 0]}
                          c={SECOND[m.outfitColor]}
                        />
                      )}
                      <Box
                        s={[0.07 * d.s, 0.26 * d.s, 0.025]}
                        p={[-d.neckW * 0.4, top - 0.12 * d.s, d.torsoD * 0.5 + 0.01]}
                        r={[0.1, 0, -0.1]}
                        c={mixHex(SECOND[m.outfitColor], INK, 0.08)}
                      />
                    </>
                  ) : null}
                  {m.accessory === "cape" ? (
                    look === "blocky" ? (
                      <group
                        position={[0, top + 0.01, -d.torsoD / 2 - 0.02]}
                        rotation={[0.08 + sway * 0.03, 0, 0]}
                      >
                        <Box
                          s={[d.torsoW + 0.08, d.torsoH + d.hipY * 0.72, 0.035]}
                          p={[0, -(d.torsoH + d.hipY * 0.72) / 2, 0]}
                          c={capeC}
                        />
                      </group>
                    ) : (
                      <group
                        position={[0, top + 0.01, -d.torsoD * 0.1]}
                        rotation={[0.06 + sway * 0.03, 0, 0]}
                      >
                        <M
                          g={capeGeo(look)}
                          s={[d.torsoW * 1.08, d.torsoH + d.hipY * 0.72, d.torsoD * 1.15]}
                          p={[0, -(d.torsoH + d.hipY * 0.72) / 2, 0]}
                          c={capeC}
                          o={{ double: true }}
                        />
                      </group>
                    )
                  ) : null}
                  <Arm
                    a={xf.arms[0]}
                    d={d}
                    w={w}
                    holdKind={holding}
                    coins={false}
                    props={props}
                    stripe={w.stripe}
                  />
                  <Arm a={xf.arms[1]} d={d} w={w} coins={coins} props={props} stripe={w.stripe} />
                  <group position={[0, top + d.neck, 0]} rotation={xf.head}>
                    <Head
                      d={d}
                      m={m}
                      theme={theme}
                      face={face}
                      frame={frame}
                      sway={sway}
                      phones={m.accessory === "headphones" || action === "listen"}
                    />
                  </group>
                </group>
              </group>
            </group>
          </group>
        </group>
      </ReceiveShadowCtx.Provider>
    </LookCtx.Provider>
  );
};

/** Head-top and mouth heights (m above the feet) of a standing person in this look and build. */
export function personHeights(
  look: Look3D,
  build: CastMember["build"],
): { headTop: number; mouth: number; hand: number } {
  const d = makeDims(look, build);
  const base = d.hipY + d.torsoH + d.neck;
  const mouthY = base + d.headH * (look === "blocky" ? 0.32 : look === "toon" ? 0.25 : 0.27);
  return {
    headTop: base + d.headH + 0.03 * d.s,
    mouth: mouthY,
    hand: d.hipY + d.torsoH - d.shoulderDrop - (d.upper + d.fore) * 0.95 - d.hand * 0.5,
  };
}
