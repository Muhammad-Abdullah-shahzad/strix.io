/**
 * The hand-held props (14 classic, 15 everyday), hand-sized, for every look. Grip at the origin, the item pointing up (+y);
 * a flat item (shield, phone, coin, book) faces +z. Flames and bulbs glow and flicker from the frame.
 */
import React from "react";
import type { HandheldProp } from "@strix/shared";
import type { HeldProp3DProps } from "../types";
import { Ball, Box, Cap, Cone, Cyl, Halo, LookCtx, Ring, useLook, type V3 } from "../characters/parts";
import { HeldProduct } from "./product";

export const GOLD = "#E3B23C";
export const STEEL = "#C3CBD5";
export const WOOD = "#9A6A42";
const DARK_WOOD = "#6E4A2E";
const PARCH = "#EAD9AE";
const FLAME = "#FF9A2E";
const FLAME_IN = "#FFE27A";

/** A flickering flame of the given height, base at the origin. */
export const Flame: React.FC<{ h: number; frame: number; seed: number; glow?: number; halo?: number }> = ({
  h,
  frame,
  seed,
  glow = 1,
  halo = 0.45,
}) => {
  const look = useLook();
  const f = frame / 30;
  const k1 = 1 + 0.12 * Math.sin(f * 11 + seed) + 0.06 * Math.sin(f * 23 + seed * 2);
  const k2 = 1 + 0.15 * Math.sin(f * 14 + seed * 3 + 1);
  const lean = 0.12 * Math.sin(f * 5 + seed);
  return (
    <group>
      <group rotation={[0, 0, lean]} scale={[1, k1, 1]}>
        {look === "blocky" ? (
          <>
            <Box
              s={[h * 0.5, h * 0.55, h * 0.5]}
              p={[0, h * 0.28, 0]}
              c={FLAME}
              o={{ glow: 0.9 * glow, basic: true }}
            />
            <Box
              s={[h * 0.3, h * 0.4, h * 0.3]}
              p={[0, h * 0.68, 0]}
              r={[0, 0.6, 0]}
              c={FLAME}
              o={{ glow: 0.9 * glow, basic: true }}
            />
            <Box s={[h * 0.28, h * 0.32, h * 0.52]} p={[0, h * 0.24, 0]} c={FLAME_IN} o={{ basic: true }} />
          </>
        ) : (
          <>
            <Cone
              s={[h * 0.55, h, h * 0.55]}
              p={[0, h * 0.5, 0]}
              c={FLAME}
              o={{ glow: 0.9 * glow, basic: true }}
            />
            <Ball s={[h * 0.55, h * 0.45, h * 0.55]} p={[0, h * 0.2, 0]} c={FLAME} o={{ basic: true }} />
          </>
        )}
      </group>
      {look !== "blocky" ? (
        <group scale={[1, k2, 1]}>
          <Cone s={[h * 0.3, h * 0.6, h * 0.3]} p={[0, h * 0.32, 0.01]} c={FLAME_IN} o={{ basic: true }} />
        </group>
      ) : null}
      <Halo p={[0, h * 0.4, 0]} size={h * 2.6} color="#FFB347" strength={0.55 * halo * (0.9 + 0.1 * k1)} />
    </group>
  );
};

const Crown: React.FC<{ r: number; h: number; accent: string }> = ({ r, h, accent }) => {
  const look = useLook();
  const o = { metal: 0.3, rough: 0.35 };
  if (look === "blocky")
    return (
      <group>
        <Box s={[r * 2, h * 0.5, r * 2]} p={[0, h * 0.25, 0]} c={GOLD} o={o} />
        {[
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].map(([x, z], i) => (
          <Box
            key={i}
            s={[r * 0.4, h * 0.45, r * 0.4]}
            p={[x! * r * 0.8, h * 0.7, z! * r * 0.8]}
            c={GOLD}
            o={o}
          />
        ))}
        <Box s={[r * 0.4, r * 0.4, 0.02]} p={[0, h * 0.25, r + 0.005]} c={accent} o={{ glow: 0.2 }} />
      </group>
    );
  return (
    <group>
      <Cyl
        s={[r * 2, h * 0.5, r * 2]}
        taper={1.1}
        p={[0, h * 0.25, 0]}
        c={GOLD}
        o={{ ...o, double: true }}
        open
      />
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <Cone
            key={i}
            s={[r * 0.45, h * 0.6, r * 0.45]}
            p={[Math.sin(a) * r * 1.02, h * 0.75, Math.cos(a) * r * 1.02]}
            c={GOLD}
            o={o}
          />
        );
      })}
      <Ball s={r * 0.35} p={[0, h * 0.25, r * 1.08]} c={accent} o={{ glow: 0.2 }} round />
    </group>
  );
};
export { Crown as CrownShape };

const Item: React.FC<{
  kind: Exclude<HandheldProp, "product">;
  frame: number;
  seed: number;
  accent: string;
}> = ({ kind, frame, seed, accent }) => {
  const look = useLook();
  switch (kind) {
    case "coin":
      return (
        <group position={[0, 0.05, 0.03]}>
          <Cyl
            s={[0.085, 0.014, 0.085]}
            r={[Math.PI / 2, 0, 0]}
            c={GOLD}
            o={{ metal: 0.4, rough: 0.3 }}
            seg={look === "lowpoly" ? 8 : 24}
          />
          <Cyl
            s={[0.055, 0.016, 0.055]}
            r={[Math.PI / 2, 0, 0]}
            c="#F1CB5A"
            o={{ metal: 0.4, rough: 0.3 }}
            seg={look === "lowpoly" ? 8 : 24}
          />
        </group>
      );
    case "money-bag":
      return (
        <group>
          <Ball s={[0.22, 0.22, 0.2]} p={[0, 0.12, 0]} c="#C9A66B" />
          <Cyl s={[0.08, 0.06, 0.08]} taper={1.5} p={[0, 0.25, 0]} c="#C9A66B" />
          <Ring s={0.085} tube={0.12} r={[Math.PI / 2, 0, 0]} p={[0, 0.235, 0]} c={accent} />
          <Box s={[0.06, 0.07, 0.01]} p={[0, 0.12, 0.1]} c={GOLD} o={{ metal: 0.3 }} />
        </group>
      );
    case "scroll":
      return (
        <group position={[0, 0.03, 0.02]}>
          <Cyl s={[0.05, 0.26, 0.05]} r={[0, 0, Math.PI / 2]} c={PARCH} />
          <Cyl s={[0.028, 0.32, 0.028]} r={[0, 0, Math.PI / 2]} c={DARK_WOOD} />
          <Box s={[0.02, 0.055, 0.056]} p={[0.04, 0, 0]} c="#B8322D" />
        </group>
      );
    case "book":
      return (
        <group position={[0, 0.1, 0.02]}>
          <Box s={[0.17, 0.23, 0.045]} c={accent} />
          <Box s={[0.155, 0.215, 0.05]} p={[0.012, 0, 0]} c="#F4EEDC" />
          <Box s={[0.018, 0.235, 0.05]} p={[-0.085, 0, 0]} c={accent} />
          <Box s={[0.09, 0.03, 0.005]} p={[0.01, 0.05, 0.026]} c={GOLD} />
        </group>
      );
    case "sword":
      return (
        <group>
          <Cyl s={[0.032, 0.13, 0.032]} p={[0, 0, 0]} c={DARK_WOOD} />
          <Ball s={0.045} p={[0, -0.075, 0]} c={GOLD} o={{ metal: 0.3 }} />
          <Box s={[0.2, 0.03, 0.04]} p={[0, 0.075, 0]} c={GOLD} o={{ metal: 0.3 }} />
          <Box s={[0.055, 0.62, 0.012]} p={[0, 0.4, 0]} c={STEEL} o={{ metal: 0.35, rough: 0.25 }} />
          <Box
            s={[0.039, 0.039, 0.012]}
            p={[0, 0.71, 0]}
            r={[0, 0, Math.PI / 4]}
            c={STEEL}
            o={{ metal: 0.35, rough: 0.25 }}
          />
        </group>
      );
    case "shield":
      return (
        <group position={[0, 0.05, 0.05]}>
          <Cyl s={[0.56, 0.04, 0.56]} r={[Math.PI / 2, 0, 0]} c="#B8432F" />
          <Ring s={0.56} tube={0.035} p={[0, 0, 0.005]} c={STEEL} o={{ metal: 0.3 }} />
          <Ball s={[0.13, 0.13, 0.07]} p={[0, 0, 0.025]} c={accent} o={{ metal: 0.3 }} />
          <Box s={[0.05, 0.4, 0.01]} p={[0, 0, 0.022]} c={GOLD} />
          <Box s={[0.4, 0.05, 0.01]} p={[0, 0, 0.022]} c={GOLD} />
        </group>
      );
    case "spear":
      return (
        <group>
          <Cyl s={[0.032, 1.9, 0.032]} p={[0, 0.35, 0]} c={WOOD} seg={look === "toon" ? 12 : 6} />
          <Cone s={[0.07, 0.2, 0.03]} p={[0, 1.4, 0]} c={STEEL} o={{ metal: 0.35, rough: 0.25 }} seg={4} />
          <Cyl s={[0.045, 0.05, 0.045]} p={[0, 1.29, 0]} c={DARK_WOOD} />
        </group>
      );
    case "torch":
      return (
        <group>
          <Cyl s={[0.045, 0.46, 0.045]} taper={1.25} p={[0, 0.1, 0]} c={WOOD} />
          <Cyl s={[0.085, 0.1, 0.085]} taper={1.2} p={[0, 0.36, 0]} c="#4A3A30" />
          <group position={[0, 0.4, 0]}>
            <Flame h={0.2} frame={frame} seed={seed} />
          </group>
        </group>
      );
    case "flag": {
      const f = frame / 30;
      const segs = 3;
      return (
        <group>
          <Cyl s={[0.03, 1.35, 0.03]} p={[0, 0.45, 0]} c={WOOD} />
          <Ball s={0.05} p={[0, 1.14, 0]} c={GOLD} round />
          <group position={[0, 0.95, 0]}>
            <Wave n={segs} w={0.5} h={0.32} t={f} seed={seed} color="#C8423A" stripe={accent} />
          </group>
        </group>
      );
    }
    case "crown":
      return (
        <group position={[0, 0.02, 0]}>
          <Crown r={0.08} h={0.12} accent={accent} />
        </group>
      );
    case "phone":
      return (
        <group position={[0, 0.07, 0.015]}>
          <Box s={[0.075, 0.15, 0.012]} c="#26232B" round={0.008} />
          <Box s={[0.064, 0.128, 0.002]} p={[0, 0.002, 0.0065]} c="#8FD3FF" o={{ glow: 0.6 }} round={0} />
          <Box s={[0.04, 0.012, 0.002]} p={[0, 0.03, 0.008]} c={accent} o={{ glow: 0.4 }} round={0} />
        </group>
      );
    case "test-tube": {
      const b = (frame / 30) % 1;
      return (
        <group position={[0, 0.03, 0]}>
          <Cyl
            s={[0.032, 0.17, 0.032]}
            p={[0, 0.06, 0]}
            c="#DFF2FF"
            o={{ opacity: 0.35, raw: true }}
            shadow={false}
          />
          <Cap d={0.026} len={0.1} p={[0, 0.01, 0]} c="#59D98E" o={{ glow: 0.5 }} />
          <Ring
            s={0.036}
            tube={0.15}
            r={[Math.PI / 2, 0, 0]}
            p={[0, 0.145, 0]}
            c="#DFF2FF"
            o={{ opacity: 0.6, raw: true }}
          />
          <Ball s={0.008} p={[0.004, 0.02 + b * 0.05, 0.004]} c="#E9FFF2" o={{ basic: true }} round />
        </group>
      );
    }
    case "lightbulb":
      return (
        <group position={[0, 0.02, 0]}>
          <Cyl s={[0.05, 0.05, 0.05]} p={[0, 0.03, 0]} c="#A9B2BC" o={{ metal: 0.3 }} />
          <Cyl s={[0.04, 0.02, 0.04]} p={[0, 0.0, 0]} c="#3A3640" />
          <Ball s={[0.1, 0.11, 0.1]} p={[0, 0.11, 0]} c="#FFE98A" o={{ glow: 1.0 }} round />
          <Halo p={[0, 0.11, 0]} size={0.32} color="#FFE07A" strength={0.3} />
        </group>
      );
    case "bread":
      return (
        <group position={[0, 0.05, 0.02]}>
          <Ball s={[0.24, 0.11, 0.13]} c="#C98A4B" />
          {[-0.06, 0, 0.06].map((x) => (
            <Box key={x} s={[0.012, 0.02, 0.09]} p={[x, 0.05, 0]} r={[0, 0.5, 0]} c="#EBC48A" />
          ))}
        </group>
      );
    /* ---------- Everyday things ---------- */
    case "laptop":
      // Closed, carried under the arm.
      return (
        <group position={[0, 0.12, 0.02]}>
          <Box s={[0.3, 0.21, 0.022]} c="#C9CED6" round={0.006} o={{ metal: 0.3, rough: 0.4 }} />
          <Ball s={[0.035, 0.035, 0.004]} p={[0, 0, 0.012]} c={accent} round />
        </group>
      );
    case "tablet":
      return (
        <group position={[0, 0.1, 0.015]}>
          <Box s={[0.17, 0.23, 0.012]} c="#26232B" round={0.008} />
          <Box s={[0.15, 0.2, 0.002]} p={[0, 0, 0.0065]} c="#8FD3FF" o={{ glow: 0.6 }} round={0} />
          <Box s={[0.1, 0.02, 0.002]} p={[0, 0.06, 0.008]} c={accent} o={{ glow: 0.4 }} round={0} />
        </group>
      );
    case "cup":
      return (
        <group position={[0, 0.02, 0.03]}>
          <Cyl s={[0.085, 0.1, 0.085]} taper={0.85} p={[0, 0.03, 0]} c="#F4F0E8" />
          <Cyl s={[0.07, 0.01, 0.07]} p={[0, 0.076, 0]} c="#6B4226" />
          <Ring s={0.06} tube={0.2} p={[0.05, 0.03, 0]} c="#F4F0E8" />
          <Box s={[0.086, 0.03, 0.002]} p={[0, 0.03, 0.04]} c={accent} round={0} />
        </group>
      );
    case "package":
      return (
        <group position={[0.12, 0.09, 0.06]}>
          <Box s={[0.34, 0.24, 0.26]} c="#C99A5B" round={0.01} />
          <Box s={[0.345, 0.05, 0.265]} p={[0, 0.04, 0]} c="#E6D3A8" round={0} />
          <Box s={[0.06, 0.245, 0.265]} c="#E6D3A8" round={0} />
          <Box s={[0.09, 0.06, 0.004]} p={[-0.09, -0.05, 0.132]} c={accent} round={0} />
        </group>
      );
    case "shopping-bag":
      return (
        <group position={[0, -0.2, 0.02]}>
          <Box s={[0.24, 0.26, 0.1]} c={accent} round={0.008} />
          <Box
            s={[0.24, 0.05, 0.102]}
            p={[0, 0.105, 0]}
            c="#FFFFFF"
            o={{ opacity: 0.25, raw: true }}
            round={0}
            shadow={false}
          />
          <Ring s={[0.12, 0.14, 1]} tube={0.07} arc={Math.PI} p={[0, 0.13, 0]} c="#3A3640" />
        </group>
      );
    case "microphone":
      return (
        <group>
          <Cyl s={[0.03, 0.17, 0.03]} p={[0, 0.03, 0]} c="#2B2E35" />
          <Ball
            s={[0.065, 0.075, 0.065]}
            p={[0, 0.15, 0]}
            c="#9AA3AE"
            o={{ metal: 0.4, rough: 0.35 }}
            round
          />
          <Cyl s={[0.045, 0.012, 0.045]} p={[0, 0.115, 0]} c={accent} />
        </group>
      );
    case "camera":
      return (
        <group position={[0, 0.09, 0.03]}>
          <Box s={[0.17, 0.11, 0.07]} c="#2B2E35" round={0.01} />
          <Cyl s={[0.075, 0.06, 0.075]} r={[Math.PI / 2, 0, 0]} p={[0, -0.005, 0.06]} c="#3A3E46" />
          <Cyl
            s={[0.05, 0.062, 0.05]}
            r={[Math.PI / 2, 0, 0]}
            p={[0, -0.005, 0.062]}
            c="#7FB7E8"
            o={{ glow: 0.2 }}
          />
          <Box s={[0.04, 0.02, 0.04]} p={[-0.05, 0.062, 0]} c={accent} />
        </group>
      );
    case "card":
      return (
        <group position={[0, 0.06, 0.02]}>
          <Box s={[0.11, 0.07, 0.004]} c={accent} round={0.004} o={{ metal: 0.2, rough: 0.4 }} />
          <Box s={[0.11, 0.012, 0.005]} p={[0, 0.014, 0]} c="#26232B" round={0} />
          <Box s={[0.02, 0.015, 0.005]} p={[-0.03, -0.012, 0]} c={GOLD} round={0} />
        </group>
      );
    case "notebook":
      return (
        <group position={[0, 0.1, 0.02]}>
          <Box s={[0.16, 0.22, 0.02]} c={accent} round={0.004} />
          <Box s={[0.15, 0.21, 0.022]} p={[0.008, 0, 0]} c="#F8F4E6" round={0} />
          {[0.06, 0.03, 0, -0.03].map((y) => (
            <Box key={y} s={[0.1, 0.005, 0.001]} p={[0.008, y, 0.0115]} c="#9AA3AE" round={0} />
          ))}
        </group>
      );
    case "pen":
      return (
        <group>
          <Cyl s={[0.014, 0.15, 0.014]} p={[0, 0.03, 0]} c={accent} />
          <Cone s={[0.014, 0.03, 0.014]} p={[0, -0.06, 0]} r={[Math.PI, 0, 0]} c="#2B2E35" />
        </group>
      );
    case "dumbbell":
      return (
        <group rotation={[0, 0, Math.PI / 2]}>
          <Cyl s={[0.03, 0.2, 0.03]} c="#9AA3AE" o={{ metal: 0.4, rough: 0.35 }} />
          {[-1, 1].map((k) => (
            <Cyl key={k} s={[0.11, 0.06, 0.11]} p={[0, k * 0.11, 0]} c="#2B2E35" />
          ))}
          {[-1, 1].map((k) => (
            <Cyl key={`a${k}`} s={[0.112, 0.012, 0.112]} p={[0, k * 0.11, 0]} c={accent} />
          ))}
        </group>
      );
    case "pan": {
      const f = frame / 30;
      return (
        <group position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <Cyl s={[0.03, 0.2, 0.03]} p={[0, -0.02, 0]} c="#3A3640" />
          <group position={[0, 0.2, 0.0]} rotation={[Math.PI / 2, 0, 0]}>
            <Cyl s={[0.26, 0.04, 0.26]} taper={0.85} c="#3A3E46" o={{ metal: 0.3, rough: 0.4 }} />
            <Cyl s={[0.22, 0.01, 0.22]} p={[0, 0.018, 0]} c="#2B2E35" />
            <Ball
              s={[0.1, 0.04, 0.09]}
              p={[0.02 * Math.sin(f * 3 + seed), 0.035, 0.02 * Math.cos(f * 3 + seed)]}
              c="#F2C14E"
            />
            <Ball s={[0.05, 0.03, 0.05]} p={[-0.05, 0.035, -0.03]} c="#D9534F" />
          </group>
        </group>
      );
    }
    case "wrench":
      return (
        <group>
          <Box s={[0.03, 0.24, 0.012]} p={[0, 0.08, 0]} c={STEEL} o={{ metal: 0.4, rough: 0.3 }} />
          <Ring
            s={0.07}
            tube={0.3}
            arc={Math.PI * 1.5}
            r={[0, 0, Math.PI * 0.75]}
            p={[0, 0.22, 0]}
            c={STEEL}
            o={{ metal: 0.4, rough: 0.3 }}
          />
        </group>
      );
    case "key":
      return (
        <group position={[0, 0.05, 0.02]}>
          <Ring s={0.06} tube={0.22} p={[0, 0.07, 0]} c={GOLD} o={{ metal: 0.4, rough: 0.3 }} />
          <Box s={[0.016, 0.11, 0.01]} p={[0, -0.01, 0]} c={GOLD} o={{ metal: 0.4, rough: 0.3 }} />
          <Box s={[0.035, 0.014, 0.01]} p={[0.018, -0.05, 0]} c={GOLD} o={{ metal: 0.4, rough: 0.3 }} />
          <Box s={[0.03, 0.014, 0.01]} p={[0.015, -0.025, 0]} c={GOLD} o={{ metal: 0.4, rough: 0.3 }} />
        </group>
      );
    case "bottle":
      return (
        <group position={[0, 0.0, 0.02]}>
          <Cyl s={[0.07, 0.16, 0.07]} p={[0, 0.05, 0]} c={accent} o={{ opacity: 0.85 }} />
          <Cyl s={[0.035, 0.05, 0.035]} p={[0, 0.155, 0]} c={accent} />
          <Cyl s={[0.04, 0.02, 0.04]} p={[0, 0.185, 0]} c="#F4F0E8" />
          <Box s={[0.072, 0.05, 0.072]} p={[0, 0.05, 0]} c="#F4F0E8" round={0} />
        </group>
      );
  }
};

/** A waving cloth of n vertical strips, attached along its left edge at the origin. */
export const Wave: React.FC<{
  n: number;
  w: number;
  h: number;
  t: number;
  seed: number;
  color: string;
  stripe?: string;
}> = ({ n, w, h, t, seed, color, stripe }) => {
  const sw = w / n;
  let node: React.ReactNode = null;
  for (let i = n - 1; i >= 0; i--) {
    const a = 0.22 * Math.sin(t * 4 - i * 1.1 + seed) * (i === 0 ? 0.6 : 1);
    node = (
      <group position={[i === 0 ? 0 : sw, 0, 0]} rotation={[0, a, 0]}>
        <Box s={[sw * 1.02, h, 0.012]} p={[sw / 2, 0, 0]} c={color} round={0} />
        {stripe && i === 0 ? (
          <Box s={[sw * 1.03, h * 0.18, 0.014]} p={[sw / 2, 0, 0]} c={stripe} round={0} />
        ) : null}
        {stripe && i > 0 ? (
          <Box s={[sw * 1.03, h * 0.18, 0.014]} p={[sw / 2, 0, 0]} c={stripe} round={0} />
        ) : null}
        {node}
      </group>
    );
  }
  return <>{node}</>;
};

export const HeldProp3D: React.FC<HeldProp3DProps> = ({ look, kind, frame, seed, theme }) => (
  <LookCtx.Provider value={look}>
    {kind === "product" ? (
      <HeldProduct theme={theme} />
    ) : (
      <Item kind={kind} frame={frame} seed={seed} accent={theme.accent} />
    )}
  </LookCtx.Provider>
);

export type { V3 };
