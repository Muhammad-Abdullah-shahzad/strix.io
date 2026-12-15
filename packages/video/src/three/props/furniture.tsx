/**
 * Furniture a character sits on (bed, sofa, chair, desk with a laptop), shared by the seated characters and
 * the scene props. Everything is built around the sitter: hips above the origin, facing +z, seat top at
 * y = `h`. Sizes are for an average adult; the caller scales the group for smaller builds.
 */
import React from "react";
import type { Seat, Theme } from "@strix/shared";
import { Ball, Box, Cyl, mixHex, useLook } from "../characters/parts";

const WOOD = "#9A6A42";
const DARK_WOOD = "#6E4A2E";
const SHEET = "#F4EFE6";
const INK = "#26232B";

/** A plain chair: seat top at y = h, the back behind the sitter. */
export const Chair: React.FC<{ h: number; c?: string }> = ({ h, c = "#4A5568" }) => {
  const look = useLook();
  const leg = look === "blocky" ? 0.06 : 0.045;
  return (
    <group position={[0, 0, -0.02]}>
      <Box s={[0.46, 0.06, 0.44]} p={[0, h - 0.03, 0]} c={c} round={0.02} />
      <Box s={[0.46, 0.46, 0.055]} p={[0, h + 0.3, -0.21]} r={[-0.08, 0, 0]} c={c} round={0.02} />
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <Box
            key={`${x}${z}`}
            s={[leg, z < 0 ? h + 0.1 : h - 0.06, leg]}
            p={[x * 0.19, (z < 0 ? h + 0.1 : h - 0.06) / 2, z * 0.18]}
            c={INK}
            round={0}
          />
        )),
      )}
    </group>
  );
};

/** A two-seat sofa: the sitter in the middle, seat top at y = h. */
export const Sofa: React.FC<{ h: number; c: string }> = ({ h, c }) => {
  const dark = mixHex(c, "#000000", 0.14);
  const light = mixHex(c, "#FFFFFF", 0.1);
  return (
    <group position={[0, 0, 0.05]}>
      <Box
        s={[1.7, Math.max(0.1, h - 0.14), 0.8]}
        p={[0, 0.06 + Math.max(0.1, h - 0.14) / 2, 0]}
        c={dark}
        round={0.04}
      />
      {[-1, 1].map((k) => (
        <Box key={k} s={[0.82, 0.14, 0.66]} p={[k * 0.42, h - 0.07, 0.06]} c={light} round={0.05} />
      ))}
      <Box s={[1.7, 0.6, 0.22]} p={[0, h + 0.2, -0.36]} r={[-0.1, 0, 0]} c={c} round={0.06} />
      {[-1, 1].map((k) => (
        <Box
          key={`a${k}`}
          s={[0.22, h + 0.2, 0.84]}
          p={[k * 0.95, (h + 0.2) / 2 + 0.03, 0]}
          c={c}
          round={0.07}
        />
      ))}
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <Cyl key={`${x}${z}`} s={[0.06, 0.07, 0.06]} p={[x * 0.9, 0.035, z * 0.32]} c={DARK_WOOD} />
        )),
      )}
    </group>
  );
};

/**
 * A bed, head at -z and foot at +z, the sitter propped against the headboard with the legs under the
 * blanket. `legs` is how far the legs reach (m), so the blanket rises over them.
 */
export const Bed: React.FC<{ h: number; c: string; legs?: number; feet?: boolean }> = ({
  h,
  c,
  legs = 0.6,
  feet = true,
}) => {
  const z0 = -0.5;
  const len = Math.max(1.75, legs + 1.0);
  const zc = z0 + len / 2;
  const frameH = Math.max(0.08, h * 0.5);
  const mattH = Math.max(0.1, h - frameH - 0.04);
  const fold = mixHex(c, "#FFFFFF", 0.55);
  return (
    <group>
      <Box s={[1.3, frameH, len + 0.06]} p={[0, 0.05 + frameH / 2, zc]} c={WOOD} round={0.02} />
      <Box s={[1.2, mattH + 0.04, len - 0.04]} p={[0, h - (mattH + 0.04) / 2, zc]} c={SHEET} round={0.05} />
      <Box s={[1.36, h + 0.72, 0.09]} p={[0, (h + 0.72) / 2, z0 - 0.04]} c={DARK_WOOD} round={0.04} />
      <Box
        s={[1.3, frameH + 0.16, 0.07]}
        p={[0, 0.05 + (frameH + 0.16) / 2, z0 + len + 0.02]}
        c={DARK_WOOD}
        round={0.03}
      />
      <Box s={[0.74, 0.42, 0.16]} p={[0, h + 0.2, z0 + 0.14]} r={[-0.3, 0, 0]} c="#FFFFFF" round={0.07} />
      <Box s={[1.26, 0.25, len - 0.72]} p={[0, h + 0.1, z0 + 0.7 + (len - 0.72) / 2]} c={c} round={0.08} />
      <Box s={[1.27, 0.26, 0.2]} p={[0, h + 0.1, z0 + 0.74]} c={fold} round={0.08} />
      {feet ? <Ball s={[0.5, 0.3, 0.34]} p={[0, h + 0.16, legs + 0.02]} c={c} /> : null}
    </group>
  );
};

/** An open laptop, its screen facing -z (towards whoever sits at it), base centre at the origin. */
export const Laptop: React.FC<{ accent: string; glow?: number }> = ({ accent, glow = 0.8 }) => (
  <group>
    <Box s={[0.36, 0.018, 0.25]} p={[0, 0.009, 0]} c="#C9CED6" round={0.006} o={{ metal: 0.3, rough: 0.4 }} />
    <Box s={[0.3, 0.004, 0.11]} p={[0, 0.02, -0.04]} c="#8E95A1" round={0} />
    <group position={[0, 0.018, 0.125]} rotation={[0.3, 0, 0]}>
      <Box
        s={[0.36, 0.25, 0.014]}
        p={[0, 0.125, 0]}
        c="#C9CED6"
        round={0.006}
        o={{ metal: 0.3, rough: 0.4 }}
      />
      <Box
        s={[0.33, 0.21, 0.004]}
        p={[0, 0.128, -0.008]}
        c="#DDF1FF"
        o={{ glow, raw: true }}
        round={0}
        shadow={false}
      />
      <Box
        s={[0.2, 0.02, 0.004]}
        p={[-0.04, 0.19, -0.011]}
        c={accent}
        o={{ glow: 0.5, raw: true }}
        round={0}
        shadow={false}
      />
      {[0.15, 0.115, 0.08].map((y, i) => (
        <Box
          key={y}
          s={[0.24 - i * 0.05, 0.012, 0.004]}
          p={[-0.02 - i * 0.025, y, -0.011]}
          c="#7C9CC4"
          o={{ raw: true }}
          round={0}
          shadow={false}
        />
      ))}
      <Ball s={[0.045, 0.045, 0.006]} p={[0, 0.125, 0.008]} c={accent} o={{ glow: 0.4 }} round />
    </group>
  </group>
);

/** A desk: top at y = top, centred on the origin, as wide as `w`. */
export const DeskTable: React.FC<{ top: number; w?: number; dp?: number; c?: string }> = ({
  top,
  w = 1.3,
  dp = 0.62,
  c = "#D9B98C",
}) => (
  <group>
    <Box s={[w, 0.05, dp]} p={[0, top - 0.025, 0]} c={c} round={0.015} />
    {[-1, 1].map((k) => (
      <Box
        key={k}
        s={[0.05, top - 0.05, dp - 0.08]}
        p={[k * (w / 2 - 0.06), (top - 0.05) / 2, 0]}
        c={mixHex(c, "#000000", 0.18)}
        round={0.01}
      />
    ))}
    <Box
      s={[w - 0.14, 0.22, 0.03]}
      p={[0, top - 0.17, dp / 2 - 0.08]}
      c={mixHex(c, "#000000", 0.1)}
      round={0.01}
    />
  </group>
);

/**
 * What a seated character sits on. `h` is the seat-top height, `hands` where the typing hands rest
 * (y above the floor, z in front of the hips) for the desk, `legs` the leg reach for the bed.
 */
export const SeatFurniture: React.FC<{
  seat: Seat;
  h: number;
  hands: { y: number; z: number };
  legs: number;
  theme: Theme;
}> = ({ seat, h, hands, legs, theme }) => {
  switch (seat) {
    case "chair":
      return <Chair h={h} />;
    case "sofa":
      return <Sofa h={h} c={mixHex(theme.accentAlt, "#6B7280", 0.45)} />;
    case "bed":
      return <Bed h={h} legs={legs} c={mixHex(theme.accent, "#FFFFFF", 0.15)} />;
    case "desk": {
      const top = Math.max(h + 0.12, hands.y - 0.045);
      const z = hands.z + 0.08;
      return (
        <group>
          <Chair h={h} />
          <group position={[0, 0, z]}>
            <DeskTable top={top} />
            <group position={[0, top, 0.02]}>
              <Laptop accent={theme.accent} />
            </group>
            <group position={[0.46, top, 0.06]}>
              <Cyl s={[0.075, 0.09, 0.075]} taper={0.85} p={[0, 0.045, 0]} c="#F4F0E8" />
              <Cyl s={[0.06, 0.008, 0.06]} p={[0, 0.088, 0]} c="#6B4226" />
            </group>
          </group>
        </group>
      );
    }
  }
};
