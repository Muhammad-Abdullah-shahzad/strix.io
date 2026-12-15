/**
 * What a person wears and looks like on top of the rig: outfit colours per body part and outfit extras,
 * hair styles, headwear, facial hair and accessories, for each look. Every piece is a handful of shared
 * primitives positioned from the person's proportions (Dims).
 */
import React from "react";
import type { CastMember, Theme } from "@strix/shared";
import type { Look3D } from "../types";
import { Ball, Box, Cap, Cone, Cyl, Dome, M, Ring, geom, mixHex, useLook, type V3 } from "./parts";
import {
  BRONZE,
  CLOTH,
  CREAM,
  DENIM,
  GOLD,
  HAIR,
  INK,
  LEATHER,
  SECOND,
  SHOE,
  SKIN,
  STEEL,
  SUIT_WHITE,
  WHITE,
} from "./palette";
import type { Dims } from "./rig";
import { LAYOUT_PUBLIC, SHELL } from "./face";
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Wear = {
  torso: string;
  pelvis: string;
  upper: string;
  fore: string;
  hand: string;
  thigh: string;
  shin: string;
  foot: string;
  skirt?: { c: string; len: number; flare: number; trim?: string; strips?: boolean };
  belt?: string;
  buckle?: string;
  vNeck?: string;
  tie?: string;
  lapel?: string;
  pads?: string;
  plate?: string;
  drape?: string;
  collar?: string;
  apron?: string;
  badge?: boolean;
  pack?: string;
  buttons?: string;
  /** Limb thickness factor (bulky suits, wide sleeves on the forearm). */
  bulk: number;
  foreBulk: number;
  stripe?: string;
  greaves?: string;
  pocket?: string;
  sole?: string;
};

export const isFeminine = (m: CastMember) =>
  ["long", "bun", "braids", "ponytail"].includes(m.hair) || m.headwear === "headscarf";

export function wearOf(m: CastMember): Wear {
  const cloth = CLOTH[m.outfitColor];
  const second = SECOND[m.outfitColor];
  const skin = SKIN[m.skin];
  const base = { hand: skin, bulk: 1, foreBulk: 1 };
  switch (m.outfit) {
    case "toga":
      return {
        ...base,
        torso: cloth,
        pelvis: cloth,
        upper: cloth,
        fore: skin,
        thigh: skin,
        shin: skin,
        foot: LEATHER,
        skirt: { c: cloth, len: 0.78, flare: 1.22 },
        drape: second,
        belt: undefined,
      };
    case "armor": {
      const metal = ["gold", "brown", "orange"].includes(m.outfitColor) ? BRONZE : STEEL;
      const tunic = ["gray", "white", "black"].includes(m.outfitColor) ? CLOTH.red : cloth;
      return {
        ...base,
        torso: metal,
        pelvis: tunic,
        upper: tunic,
        fore: skin,
        thigh: skin,
        shin: skin,
        foot: LEATHER,
        skirt: { c: tunic, len: 0.44, flare: 1.14, strips: true },
        plate: metal,
        pads: metal,
        belt: LEATHER,
        greaves: metal,
      };
    }
    case "robe":
      return {
        ...base,
        torso: cloth,
        pelvis: cloth,
        upper: cloth,
        fore: cloth,
        thigh: cloth,
        shin: cloth,
        foot: SHOE,
        skirt: { c: cloth, len: 1.02, flare: 1.32 },
        belt: "#C9A66B",
        foreBulk: 1.3,
      };
    case "royal":
      return {
        ...base,
        torso: cloth,
        pelvis: cloth,
        upper: cloth,
        fore: cloth,
        thigh: cloth,
        shin: cloth,
        foot: SHOE,
        skirt: { c: cloth, len: 1.02, flare: 1.26, trim: GOLD },
        collar: "#F5F2EA",
        belt: GOLD,
        buttons: GOLD,
        foreBulk: 1.12,
      };
    case "tunic":
      return {
        ...base,
        torso: cloth,
        pelvis: cloth,
        upper: cloth,
        fore: skin,
        thigh: "#6B5A48",
        shin: "#6B5A48",
        foot: LEATHER,
        skirt: { c: cloth, len: 0.38, flare: 1.14 },
        belt: LEATHER,
      };
    case "peasant":
      return isFeminine(m)
        ? {
            ...base,
            torso: cloth,
            pelvis: cloth,
            upper: CREAM,
            fore: skin,
            thigh: skin,
            shin: skin,
            foot: LEATHER,
            skirt: { c: mixHex(cloth, "#5C4A3A", 0.3), len: 0.95, flare: 1.34 },
            apron: CREAM,
            vNeck: CREAM,
          }
        : {
            ...base,
            torso: mixHex(cloth, "#8B6B4A", 0.3),
            pelvis: "#6B5A48",
            upper: mixHex(cloth, "#8B6B4A", 0.3),
            fore: skin,
            thigh: "#6B5A48",
            shin: "#6B5A48",
            foot: LEATHER,
            belt: "#C9A66B",
          };
    case "suit":
      return {
        ...base,
        torso: cloth,
        pelvis: cloth,
        upper: cloth,
        fore: cloth,
        thigh: cloth,
        shin: cloth,
        foot: SHOE,
        vNeck: WHITE,
        tie: second,
        lapel: mixHex(cloth, INK, 0.25),
        buttons: mixHex(cloth, INK, 0.4),
      };
    case "lab-coat":
      return {
        ...base,
        torso: WHITE,
        pelvis: "#4A4F5C",
        upper: WHITE,
        fore: WHITE,
        thigh: "#4A4F5C",
        shin: "#4A4F5C",
        foot: SHOE,
        skirt: { c: WHITE, len: 0.6, flare: 1.12 },
        vNeck: cloth,
        lapel: "#DCE1E6",
        pocket: "#DCE1E6",
      };
    case "uniform":
      return {
        ...base,
        torso: cloth,
        pelvis: cloth,
        upper: cloth,
        fore: cloth,
        thigh: mixHex(cloth, INK, 0.12),
        shin: mixHex(cloth, INK, 0.12),
        foot: SHOE,
        belt: "#2A2A2E",
        buckle: GOLD,
        badge: true,
        pads: GOLD,
        buttons: GOLD,
      };
    case "casual":
      return {
        ...base,
        torso: cloth,
        pelvis: DENIM,
        upper: cloth,
        fore: skin,
        thigh: DENIM,
        shin: DENIM,
        foot: WHITE,
        sole: "#C9CED6",
      };
    case "dress":
      return {
        ...base,
        torso: cloth,
        pelvis: cloth,
        upper: cloth,
        fore: skin,
        thigh: skin,
        shin: skin,
        foot: mixHex(cloth, INK, 0.35),
        skirt: { c: cloth, len: 0.74, flare: 1.55 },
        belt: second,
      };
    case "spacesuit":
      return {
        ...base,
        torso: SUIT_WHITE,
        pelvis: SUIT_WHITE,
        upper: SUIT_WHITE,
        fore: SUIT_WHITE,
        hand: "#9AA7B8",
        thigh: SUIT_WHITE,
        shin: SUIT_WHITE,
        foot: "#8C96A3",
        stripe: cloth,
        pack: "#D5DAE0",
        badge: true,
        bulk: 1.28,
        foreBulk: 1.0,
        belt: "#9AA7B8",
      };
  }
}

/* ---------- Face points (for glasses, nose, facial hair) ---------- */

/** Head-space point on the face surface for a face-design coordinate (x from centre, y from the canvas top). */
export function facePoint(look: Look3D, d: Dims, x: number, y: number, lift = 0): V3 {
  const L = LAYOUT_PUBLIC[look];
  const cx = 128 + x * L.sx;
  if (look === "blocky")
    return [
      (cx / 256 - 0.5) * d.headW * 0.98,
      d.headH / 2 + (0.5 - y / 256) * d.headH * 0.98,
      d.headD / 2 + 0.004 + lift,
    ];
  const s = SHELL[look];
  const D = Math.PI / 180;
  const phi = (s.phi0 + (cx / 256) * s.phiLen) * D;
  const th = (s.th0 + (y / 256) * s.thLen) * D;
  const r = 0.5 + lift;
  return [
    -Math.cos(phi) * Math.sin(th) * r * d.headW,
    Math.cos(th) * r * d.headH + d.headH / 2,
    Math.sin(phi) * Math.sin(th) * r * d.headD,
  ];
}

/* ---------- Hair ---------- */

export const Hair: React.FC<{ m: CastMember; d: Dims; sway: number }> = ({ m, d, sway }) => {
  const look = useLook();
  if (m.hair === "bald") return null;
  const c = HAIR[m.hairColor];
  const { headW: W, headH: H, headD: Dp } = d;
  const hood = ["hood", "turban", "headscarf"].includes(m.headwear);
  if (m.headwear === "hood" || m.headwear === "turban" || m.headwear === "headscarf") {
    // Only what shows outside the cover: long hair at the back, braids, ponytail.
    if (m.headwear === "headscarf" || m.headwear === "turban") return null;
  }
  const covered = m.headwear === "helmet" || m.headwear === "hard-hat";
  if (look === "blocky") {
    const t = 0.03;
    return (
      <group>
        {!hood ? <Box s={[W + t, H * 0.2, Dp + t]} p={[0, H * 0.9 + t / 2, 0]} c={c} /> : null}
        {!hood && !covered ? <Box s={[W + t, H * 0.09, t]} p={[0, H * 0.8, Dp / 2 + 0.006]} c={c} /> : null}
        <Box
          s={[W + t, m.hair === "long" ? H * 1.15 : H * 0.72, t * 1.4]}
          p={[0, m.hair === "long" ? H * 0.42 : H * 0.62, -Dp / 2 - t * 0.5]}
          c={c}
        />
        {m.hair === "long" ? (
          <>
            <Box s={[t, H * 0.85, Dp * 0.55]} p={[W / 2 + t / 2, H * 0.5, -Dp * 0.2]} c={c} />
            <Box s={[t, H * 0.85, Dp * 0.55]} p={[-W / 2 - t / 2, H * 0.5, -Dp * 0.2]} c={c} />
          </>
        ) : null}
        {m.hair === "bun" ? (
          <Box s={[0.17 * d.s, 0.15 * d.s, 0.17 * d.s]} p={[0, H + 0.07 * d.s, -Dp * 0.18]} c={c} />
        ) : null}
        {m.hair === "curly" && !hood
          ? (
              [
                [-1, -1],
                [1, -1],
                [-1, 1],
                [1, 1],
                [0, 0],
              ] as const
            ).map(([i, k], n) => (
              <Box
                key={n}
                s={[W * 0.36, H * 0.18, Dp * 0.36]}
                p={[i * W * 0.3, H + 0.05, k * Dp * 0.28]}
                c={mixHex(c, "#000000", n % 2 ? 0.08 : 0)}
              />
            ))
          : null}
        {m.hair === "ponytail" ? (
          <group position={[0, H * 0.7, -Dp / 2 - 0.03]} rotation={[0.25 + sway * 0.1, 0, sway * 0.15]}>
            <Box s={[0.1 * d.s, 0.36 * d.s, 0.09 * d.s]} p={[0, -0.16 * d.s, -0.02]} c={c} />
          </group>
        ) : null}
        {m.hair === "braids" ? (
          <>
            <Box s={[0.075 * d.s, 0.46 * d.s, 0.075 * d.s]} p={[W / 2 - 0.01, H * 0.05, Dp * 0.18]} c={c} />
            <Box s={[0.075 * d.s, 0.46 * d.s, 0.075 * d.s]} p={[-W / 2 + 0.01, H * 0.05, Dp * 0.18]} c={c} />
          </>
        ) : null}
      </group>
    );
  }
  const tilt = look === "toon" ? -0.72 : -0.55;
  const capK = (m.hair === "curly" ? 1.12 : 1.07) + (look === "lowpoly" ? 0.07 : 0);
  return (
    <group position={[0, H / 2, 0]}>
      {!hood ? <Dome s={[W * capK, H * capK, Dp * capK]} r={[tilt, 0, 0]} c={c} /> : null}
      {!hood && !covered && look === "toon" && m.hair !== "curly" ? (
        <Ball
          s={[W * 0.62, H * 0.2, Dp * 0.32]}
          p={[W * 0.08, H * 0.38, Dp * 0.33]}
          r={[0.55, 0, -0.25]}
          c={c}
        />
      ) : null}
      {m.hair === "long" ? (
        <>
          <Ball s={[W * 1.02, H * 1.12, Dp * 0.5]} p={[0, -H * 0.12, -Dp * 0.3]} c={c} />
          <Cap d={W * 0.22} len={H * 0.95} p={[W * 0.45, -H * 0.12, -Dp * 0.06]} c={c} />
          <Cap d={W * 0.22} len={H * 0.95} p={[-W * 0.45, -H * 0.12, -Dp * 0.06]} c={c} />
        </>
      ) : null}
      {m.hair === "bun" ? <Ball s={W * 0.42} p={[0, H * 0.5, -Dp * 0.28]} c={c} /> : null}
      {m.hair === "curly" && !hood
        ? (
            [
              [-0.34, 0.36, 0.12],
              [0.34, 0.36, 0.12],
              [0, 0.46, -0.05],
              [-0.4, 0.1, -0.3],
              [0.4, 0.1, -0.3],
              [0, 0.25, -0.42],
            ] as const
          ).map(([x, y, z], i) => <Ball key={i} s={W * 0.4} p={[x * W, y * H, z * Dp]} c={c} />)
        : null}
      {m.hair === "ponytail" ? (
        <group position={[0, H * 0.12, -Dp * 0.52]} rotation={[0.35 + sway * 0.12, 0, sway * 0.2]}>
          <Ball s={W * 0.16} c={mixHex(c, INK, 0.2)} />
          <Cap d={W * 0.24} len={H * 0.85} p={[0, -H * 0.4, -0.01]} c={c} />
        </group>
      ) : null}
      {m.hair === "braids" ? (
        <>
          {[-1, 1].map((s) => (
            <group key={s} position={[s * W * 0.44, -H * 0.15, -Dp * 0.02]} rotation={[0.05, 0, s * 0.06]}>
              <Cap d={W * 0.15} len={H * 0.95} p={[0, -H * 0.3, 0]} c={c} />
              <Ball s={W * 0.1} p={[0, -H * 0.78, 0]} c={CLOTH[m.outfitColor]} />
            </group>
          ))}
        </>
      ) : null}
    </group>
  );
};

/* ---------- Headwear ---------- */

/** A hood / headscarf shell: a closed cap over the crown, open only around the face below the hairline. */
const hoodGeo = (look: Look3D) =>
  geom(`hood|${look}`, () => {
    const seg = look === "toon" ? 24 : look === "lowpoly" ? 8 : 4;
    const rows = look === "toon" ? 16 : 6;
    const capT = Math.PI * 0.3;
    const cap = new THREE.SphereGeometry(
      0.5,
      seg,
      Math.max(2, Math.round(rows * 0.4)),
      0,
      Math.PI * 2,
      0,
      capT,
    );
    const band = new THREE.SphereGeometry(
      0.5,
      seg,
      Math.max(2, Math.round(rows * 0.6)),
      Math.PI * 0.5 + 1.0,
      Math.PI * 2 - 2.0,
      capT,
      Math.PI * 0.8 - capT,
    );
    const parts = [cap, band].map((g) => g.toNonIndexed());
    const g = mergeGeometries(parts)!;
    if (look !== "lowpoly") {
      g.deleteAttribute("normal");
      const merged = mergeVertices(g);
      merged.computeVertexNormals();
      return merged;
    }
    g.computeVertexNormals();
    return g;
  });

export const Headwear: React.FC<{ m: CastMember; d: Dims; theme: Theme; frame: number }> = ({
  m,
  d,
  theme,
}) => {
  const look = useLook();
  const { headW: W, headH: H, headD: Dp } = d;
  const hairT = m.hair === "bald" ? 0 : m.hair === "curly" ? 0.06 * d.s : 0.025 * d.s;
  const top = H + hairT;
  const cloth = CLOTH[m.outfitColor];
  const second = SECOND[m.outfitColor];
  const blocky = look === "blocky";
  const R = Math.max(W, Dp) * (blocky ? 0.5 : 0.52);
  switch (m.headwear) {
    case "none":
      return null;
    case "crown": {
      const y = top - (blocky ? 0.01 : H * 0.1);
      const pts = blocky
        ? [
            [-1, 1],
            [1, 1],
            [-1, -1],
            [1, -1],
            [0, 1],
          ]
        : [0, 1, 2, 3, 4, 5].map((i) => [
            Math.cos((i / 6) * Math.PI * 2 + Math.PI / 2),
            Math.sin((i / 6) * Math.PI * 2 + Math.PI / 2),
          ]);
      return (
        <group position={[0, y, 0]}>
          {blocky ? (
            <Box s={[W * 0.96, 0.08, Dp * 0.96]} p={[0, 0.04, 0]} c={GOLD} o={{ metal: 0.3, rough: 0.35 }} />
          ) : (
            <Cyl
              s={[R * 1.75, 0.09 * d.s, R * 1.75 * (Dp / W)]}
              taper={1.12}
              p={[0, 0.045 * d.s, 0]}
              c={GOLD}
              o={{ metal: 0.3, rough: 0.35, double: true }}
              open
            />
          )}
          {pts.map(([x, z], i) =>
            blocky ? (
              <Box
                key={i}
                s={[0.06, 0.08, 0.06]}
                p={[(x as number) * W * 0.4, 0.12, (z as number) * Dp * 0.4]}
                c={GOLD}
                o={{ metal: 0.3, rough: 0.35 }}
              />
            ) : (
              <Cone
                key={i}
                s={[0.05 * d.s, 0.09 * d.s, 0.05 * d.s]}
                p={[(x as number) * R * 0.9, 0.13 * d.s, (z as number) * R * 0.9 * (Dp / W)]}
                c={GOLD}
                o={{ metal: 0.3, rough: 0.35 }}
              />
            ),
          )}
          <Ball
            s={0.045 * d.s}
            p={[0, 0.05 * d.s, (blocky ? Dp * 0.48 : R * 0.9 * (Dp / W)) + 0.005]}
            c={theme.accent}
            o={{ glow: 0.15 }}
          />
        </group>
      );
    }
    case "laurel": {
      const y = H * (blocky ? 0.78 : 0.72);
      const leaf = "#5E9B3E";
      if (blocky)
        return (
          <group position={[0, y, 0]}>
            {[-3, -2, -1, 1, 2, 3].map((i) => (
              <Box
                key={i}
                s={[0.07, 0.06, 0.09]}
                p={[
                  Math.sign(i) * (W / 2 + 0.02),
                  0.02 + Math.abs(i) * 0.012,
                  Dp * 0.35 - Math.abs(i) * 0.11,
                ]}
                r={[0, 0, Math.sign(i) * 0.4]}
                c={i % 2 ? leaf : "#4C8A32"}
              />
            ))}
            <Box s={[W + 0.03, 0.04, 0.03]} p={[0, 0.0, -Dp / 2 - 0.01]} c={leaf} />
          </group>
        );
      return (
        <group position={[0, y, 0]} rotation={[0.2, 0, 0]}>
          <Ring s={[W * 1.08, Dp * 1.08, 1]} tube={0.035} r={[Math.PI / 2, 0, 0]} c={leaf} />
          {[-1, 1].flatMap((s) =>
            [0.35, 0.75, 1.15, 1.55].map((a) => (
              <Ball
                key={`${s}-${a}`}
                s={[0.055 * d.s, 0.03 * d.s, 0.1 * d.s]}
                p={[s * Math.sin(a) * W * 0.55, 0.02 + a * 0.012, Math.cos(a) * Dp * 0.55]}
                r={[0, s * (a + 0.4), s * 0.5]}
                c={a > 1 ? "#4C8A32" : leaf}
              />
            )),
          )}
        </group>
      );
    }
    case "helmet": {
      const metal =
        m.outfit === "armor" && ["gold", "brown", "orange"].includes(m.outfitColor) ? BRONZE : STEEL;
      const crest = m.outfit === "armor" ? CLOTH.red : cloth;
      if (blocky)
        return (
          <group>
            <Box
              s={[W + 0.05, H * 0.38, Dp + 0.05]}
              p={[0, H * 0.82, 0]}
              c={metal}
              o={{ metal: 0.25, rough: 0.35 }}
            />
            <Box
              s={[0.06, H * 0.42, Dp * 0.45]}
              p={[W / 2 + 0.03, H * 0.42, Dp * 0.1]}
              c={metal}
              o={{ metal: 0.25, rough: 0.35 }}
            />
            <Box
              s={[0.06, H * 0.42, Dp * 0.45]}
              p={[-W / 2 - 0.03, H * 0.42, Dp * 0.1]}
              c={metal}
              o={{ metal: 0.25, rough: 0.35 }}
            />
            <Box s={[0.08, H * 0.26, Dp * 1.0]} p={[0, H * 1.12, -0.02]} c={crest} />
          </group>
        );
      return (
        <group position={[0, H / 2, 0]}>
          <Dome
            s={[W * 1.14, H * 1.12, Dp * 1.14]}
            r={[-0.42, 0, 0]}
            c={metal}
            o={{ metal: 0.25, rough: 0.35 }}
          />
          <Box
            s={[0.035 * d.s, H * 0.42, Dp * 0.36]}
            p={[W * 0.53, -H * 0.12, Dp * 0.08]}
            r={[0, 0, -0.08]}
            c={metal}
            o={{ metal: 0.25, rough: 0.35 }}
          />
          <Box
            s={[0.035 * d.s, H * 0.42, Dp * 0.36]}
            p={[-W * 0.53, -H * 0.12, Dp * 0.08]}
            r={[0, 0, 0.08]}
            c={metal}
            o={{ metal: 0.25, rough: 0.35 }}
          />
          <Ball s={[0.07 * d.s, H * 0.42, Dp * 1.05]} p={[0, H * 0.62, -Dp * 0.06]} c={crest} />
          <Cyl
            s={[W * 1.12, 0.03 * d.s, Dp * 1.12]}
            p={[0, -H * 0.02, -Dp * 0.06]}
            r={[-0.42, 0, 0]}
            c={metal}
            o={{ metal: 0.25, rough: 0.35 }}
          />
        </group>
      );
    }
    case "hat": {
      const hc = m.outfit === "peasant" || m.outfit === "casual" ? "#D9B86A" : "#5B4636";
      const band = m.outfit === "peasant" || m.outfit === "casual" ? "#8B5A39" : "#2F2A33";
      const y = top - H * 0.16;
      return (
        <group position={[0, y, 0]} rotation={[-0.06, 0, 0]}>
          <Cyl s={[W * 1.9, 0.025 * d.s, Dp * 1.9]} c={hc} square />
          <Cyl s={[W * 1.0, H * 0.42, Dp * 1.0]} taper={0.86} p={[0, H * 0.21, 0]} c={hc} square />
          <Cyl s={[W * 1.03, H * 0.09, Dp * 1.03]} p={[0, H * 0.06, 0]} c={band} square />
        </group>
      );
    }
    case "cap": {
      const cc = m.outfit === "uniform" ? cloth : m.outfit === "casual" ? second : cloth;
      const y = top - H * 0.24;
      return (
        <group position={[0, y, 0]}>
          {blocky ? (
            <Box s={[W + 0.04, H * 0.26, Dp + 0.04]} p={[0, H * 0.13, 0]} c={cc} />
          ) : (
            <Dome s={[W * 1.12, H * 0.62, Dp * 1.12]} c={cc} />
          )}
          <Box
            s={[W * 0.8, 0.02 * d.s, Dp * 0.42]}
            p={[0, 0.012, Dp * 0.62]}
            r={[0.12, 0, 0]}
            c={mixHex(cc, INK, 0.25)}
          />
          {m.outfit === "uniform" ? (
            <Ball
              s={[0.06 * d.s, 0.06 * d.s, 0.02]}
              p={[0, H * 0.13, Dp * 0.54 + (blocky ? 0.02 : 0.0)]}
              c={theme.accent}
              o={{ metal: 0.3 }}
              round
            />
          ) : null}
        </group>
      );
    }
    case "hood": {
      const hc = m.outfit === "robe" || m.outfit === "peasant" ? cloth : mixHex(cloth, INK, 0.15);
      if (blocky)
        return (
          <group>
            <Box s={[W + 0.07, 0.05, Dp + 0.08]} p={[0, H + 0.04, -0.01]} c={hc} />
            <Box s={[W + 0.07, H + 0.1, 0.05]} p={[0, H * 0.5, -Dp / 2 - 0.035]} c={hc} />
            <Box s={[0.05, H + 0.06, Dp + 0.06]} p={[W / 2 + 0.035, H * 0.5, 0]} c={hc} />
            <Box s={[0.05, H + 0.06, Dp + 0.06]} p={[-W / 2 - 0.035, H * 0.5, 0]} c={hc} />
          </group>
        );
      return (
        <M
          g={hoodGeo(look)}
          s={[W * 1.3, H * 1.28, Dp * 1.3]}
          p={[0, H * 0.5, -Dp * 0.04]}
          c={hc}
          o={{ double: true }}
        />
      );
    }
    case "turban": {
      const tc = mixHex(cloth === CLOTH.white ? "#F2EEE4" : cloth, "#FFFFFF", 0.25);
      if (blocky)
        return (
          <group>
            <Box s={[W + 0.06, H * 0.42, Dp + 0.06]} p={[0, H * 0.92, 0]} c={tc} />
            <Box s={[W * 0.8, H * 0.12, Dp * 0.8]} p={[0, H * 1.18, 0]} c={mixHex(tc, INK, 0.08)} />
            <Box s={[0.06, 0.06, 0.02]} p={[0, H * 0.9, Dp / 2 + 0.04]} c={theme.accent} />
          </group>
        );
      return (
        <group position={[0, H * 0.78, 0]}>
          <Ball s={[W * 1.16, H * 0.62, Dp * 1.18]} p={[0, H * 0.1, -Dp * 0.02]} c={tc} />
          <Ring
            s={[W * 1.08, Dp * 1.1, 1]}
            tube={0.11}
            r={[Math.PI / 2 + 0.18, 0, 0]}
            p={[0, 0.0, 0]}
            c={mixHex(tc, INK, 0.08)}
          />
          <Ball s={0.05 * d.s} p={[0, H * 0.02, Dp * 0.6]} c={theme.accent} o={{ glow: 0.1 }} />
        </group>
      );
    }
    case "headscarf": {
      const sc = second;
      if (blocky)
        return (
          <group>
            <Box s={[W + 0.05, 0.05, Dp + 0.05]} p={[0, H + 0.025, 0]} c={sc} />
            <Box s={[W + 0.05, H * 0.9, 0.05]} p={[0, H * 0.55, -Dp / 2 - 0.025]} c={sc} />
            <Box s={[0.04, H * 0.85, Dp + 0.02]} p={[W / 2 + 0.02, H * 0.55, 0]} c={sc} />
            <Box s={[0.04, H * 0.85, Dp + 0.02]} p={[-W / 2 - 0.02, H * 0.55, 0]} c={sc} />
            <Box s={[0.08, 0.08, 0.06]} p={[0, 0.0, Dp * 0.3]} c={mixHex(sc, INK, 0.15)} />
          </group>
        );
      return (
        <group>
          <M
            g={hoodGeo(look)}
            s={[W * 1.12, H * 1.16, Dp * 1.14]}
            p={[0, H * 0.53, -Dp * 0.03]}
            c={sc}
            o={{ double: true }}
          />
          <Ball s={[W * 0.2, H * 0.14, Dp * 0.18]} p={[0, H * 0.04, Dp * 0.2]} c={mixHex(sc, INK, 0.12)} />
        </group>
      );
    }
    case "hard-hat": {
      const hc = "#F2C230";
      if (blocky)
        return (
          <group>
            <Box s={[W + 0.05, H * 0.3, Dp + 0.05]} p={[0, H * 0.94, 0]} c={hc} />
            <Box s={[W + 0.12, 0.03, Dp + 0.16]} p={[0, H * 0.78, 0.03]} c={hc} />
          </group>
        );
      return (
        <group position={[0, H * 0.72, 0]}>
          <Dome s={[W * 1.12, H * 0.78, Dp * 1.14]} c={hc} />
          <Cyl s={[W * 1.34, 0.025 * d.s, Dp * 1.4]} p={[0, 0.01, Dp * 0.05]} c={hc} />
          <Box s={[0.05 * d.s, H * 0.06, Dp * 0.9]} p={[0, H * 0.4, 0]} c={mixHex(hc, INK, 0.1)} />
        </group>
      );
    }
    case "space-helmet": {
      const ringC = "#B9C2CC";
      const k = blocky ? 1.32 : 1.4;
      return (
        <group>
          {blocky ? (
            <Box
              s={[W * 1.35, H * 1.3, Dp * 1.38]}
              p={[0, H * 0.5, 0.02]}
              c="#BFE3FF"
              o={{ opacity: 0.22, raw: true }}
              shadow={false}
              renderOrder={5}
            />
          ) : (
            <Ball
              s={[W * k, H * k, Dp * k * 1.05]}
              p={[0, H * 0.5, 0.01]}
              c="#BFE3FF"
              o={{ opacity: 0.2, raw: true }}
              shadow={false}
              renderOrder={5}
              round
            />
          )}
          <Ball
            s={[W * 0.36, H * 0.26, 0.02]}
            p={[-W * 0.32, H * 0.85, Dp * 0.58]}
            r={[0, -0.5, 0.4]}
            c="#FFFFFF"
            o={{ opacity: 0.35, raw: true }}
            shadow={false}
            renderOrder={6}
            round
          />
          <Cyl
            s={[W * 1.12, 0.08 * d.s, Dp * 1.2]}
            p={[0, -d.neck * 0.6, 0]}
            c={ringC}
            o={{ metal: 0.3, rough: 0.35 }}
          />
          <Box
            s={[0.05 * d.s, 0.03 * d.s, 0.02]}
            p={[W * 0.25, -d.neck * 0.6, Dp * 0.6]}
            c={theme.accent}
            o={{ glow: 0.4 }}
          />
        </group>
      );
    }
  }
};

/* ---------- Facial hair ---------- */

export const FacialHair: React.FC<{ m: CastMember; d: Dims }> = ({ m, d }) => {
  const look = useLook();
  if (m.facialHair === "none" || m.facialHair === "stubble") return null;
  const c = HAIR[m.hairColor];
  const L = LAYOUT_PUBLIC[look];
  const { headW: W, headH: H, headD: Dp } = d;
  const mustY = L.mouthY - (look === "toon" ? 16 : 14);
  const must = facePoint(look, d, 0, mustY, look === "blocky" ? 0.012 : 0.03);
  if (look === "blocky") {
    return (
      <group>
        <Box s={[W * 0.42, H * 0.06, 0.03]} p={[0, must[1], Dp / 2 + 0.015]} c={c} />
        {m.facialHair === "beard" ? (
          <>
            <Box s={[W * 0.9, H * 0.24, 0.05]} p={[0, H * 0.1, Dp / 2 + 0.02]} c={c} />
            <Box s={[0.05, H * 0.3, Dp * 0.5]} p={[W / 2 + 0.02, H * 0.2, Dp * 0.25]} c={c} />
            <Box s={[0.05, H * 0.3, Dp * 0.5]} p={[-W / 2 - 0.02, H * 0.2, Dp * 0.25]} c={c} />
          </>
        ) : null}
      </group>
    );
  }
  const chin = facePoint(look, d, 0, 256, 0);
  return (
    <group>
      {[-1, 1].map((s) => (
        <Ball
          key={s}
          s={[W * 0.2, H * 0.06, Dp * 0.1]}
          p={[s * W * 0.085, must[1], must[2]]}
          r={[0, s * 0.35, -s * 0.28]}
          c={c}
        />
      ))}
      {m.facialHair === "beard" ? (
        <Ball s={[W * 0.78, H * 0.42, Dp * 0.62]} p={[0, chin[1] + H * 0.06, chin[2] - Dp * 0.2]} c={c} />
      ) : null}
    </group>
  );
};

/* ---------- Glasses ---------- */

/**
 * A point on a round head's drawn surface, in head space (feet of the head at y = 0), from sphere angles
 * (degrees; phi 90 = the front, theta from the top) at radius 0.5 + lift of the unit head. Lowpoly follows
 * the faceted 10 × 7 head the face decal is painted on, so frames sit on the facets.
 */
function headSurface(look: Look3D, d: Dims, phi: number, th: number, lift: number): THREE.Vector3 {
  const D = Math.PI / 180;
  const r = 0.5 + lift;
  const at = (p: number, t: number) =>
    new THREE.Vector3(
      -Math.cos(p * D) * Math.sin(t * D) * r,
      Math.cos(t * D) * r,
      Math.sin(p * D) * Math.sin(t * D) * r,
    );
  let v: THREE.Vector3;
  if (look === "lowpoly") {
    const ps = 36;
    const ts = 180 / 7;
    const k = Math.floor(phi / ps);
    const j = Math.floor(th / ts);
    const fu = phi / ps - k;
    const fv = th / ts - j;
    const b = at(k * ps, j * ts);
    const a = at((k + 1) * ps, j * ts);
    const c = at(k * ps, (j + 1) * ts);
    const e = at((k + 1) * ps, (j + 1) * ts);
    // SphereGeometry's two triangles per cell: (a, b, e) where fv <= fu, (b, c, e) otherwise.
    v =
      fv <= fu
        ? b.clone().addScaledVector(a.clone().sub(b), fu).addScaledVector(e.clone().sub(a), fv)
        : b.clone().addScaledVector(c.clone().sub(b), fv).addScaledVector(e.clone().sub(c), fu);
  } else v = at(phi, th);
  return new THREE.Vector3(v.x * d.headW, v.y * d.headH + d.headH / 2, v.z * d.headD);
}

/**
 * Round-look glasses: one merged mesh of thin dark wire, rims just around the painted eyes, a bridge and
 * temples running back over the head to the ears, all laid on the head's surface (no lenses, so the eyes
 * always read). Cached per look and head size.
 */
function roundGlassesGeo(look: "toon" | "lowpoly", d: Dims): THREE.BufferGeometry {
  const f = (v: number) => v.toFixed(3);
  return geom(`glasses|${look}|${f(d.headW)}|${f(d.headH)}|${f(d.headD)}`, () => {
    const L = LAYOUT_PUBLIC[look];
    const S = SHELL[look];
    const lift = look === "toon" ? 0.018 : 0.03;
    // Design units → metres (vertical), for the wire thickness.
    const unit = ((S.thLen * Math.PI) / 180 / 256) * 0.5 * d.headH;
    const tube = (look === "toon" ? 3.4 : 4) * unit;
    const radial = look === "toon" ? 6 : 4;
    const angles = (x: number, y: number): [number, number] => [
      S.phi0 + ((128 + x * L.sx) / 256) * S.phiLen,
      S.th0 + (y / 256) * S.thLen,
    ];
    const onFace = (x: number, y: number, extra = 0) => {
      const [p, t] = angles(x, y);
      return headSurface(look, d, p, t, lift + extra);
    };
    // Rims: just outside the eye whites (surprised eyes grow 1.2× and still fit).
    const Rx = L.rx * 1.22 + 4;
    const Ry = L.ry * 1.2 + 4;
    const parts: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        pts.push(onFace(s * L.eyeX + Math.cos(a) * Rx, L.eyeY + Math.sin(a) * Ry));
      }
      parts.push(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(pts, true),
          look === "toon" ? 40 : 20,
          tube,
          radial,
          true,
        ),
      );
      // Temple: from the rim's outer edge back along the head, at eye level, to just past the ear.
      const y = L.eyeY - L.ry * 0.15;
      const [p0, t0] = angles(s * (L.eyeX + Rx), y);
      const p1 = s < 0 ? -8 : 188;
      const tp: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        tp.push(headSurface(look, d, p0 + (p1 - p0) * u, t0 + 4 * u, lift + 0.004 * u));
      }
      parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tp), 16, tube * 0.85, radial, false));
    }
    // Bridge over the nose, a little above the eye centres, arching slightly off the face.
    const bp: THREE.Vector3[] = [];
    const xb = L.eyeX - Rx;
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      bp.push(onFace(-xb + 2 * xb * u, L.eyeY - L.ry * 0.25, 0.012 * Math.sin(Math.PI * u)));
    }
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bp), 10, tube * 0.9, radial, false));
    const merged = mergeGeometries(parts.map((g) => g.toNonIndexed()));
    parts.forEach((g) => g.dispose());
    return merged ?? new THREE.BufferGeometry();
  });
}

export const Glasses: React.FC<{ d: Dims }> = ({ d }) => {
  const look = useLook();
  const frame = "#2A2630";
  if (look !== "blocky") return <M g={roundGlassesGeo(look, d)} c={frame} o={{ rough: 0.4 }} />;
  const L = LAYOUT_PUBLIC[look];
  const [lx, ly, lz] = facePoint(look, d, -L.eyeX, L.eyeY, 0.02);
  const r = L.rx * 1.6 * (d.headH / 256);
  const ry = r * (L.ry / L.rx);
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Ring s={[r * 2.1, ry * 2.1, 1]} tube={0.07} p={[s * Math.abs(lx), ly, lz]} c={frame} />
          <M
            g={geom("lens-disc", () => new THREE.CircleGeometry(0.5, 24))}
            s={[r * 2, ry * 2, 1]}
            p={[s * Math.abs(lx), ly, lz - 0.002]}
            c="#CFE8FF"
            o={{ opacity: 0.25, raw: true }}
            shadow={false}
          />
        </group>
      ))}
      <Box s={[Math.abs(lx) * 2 - r * 2, 0.008, 0.008]} p={[0, ly + ry * 0.2, lz + 0.004]} c={frame} />
    </group>
  );
};
