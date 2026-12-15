/**
 * The scene props (36 classic, 20 everyday) for every look, at believable sizes in metres, base centre at the origin, front +z.
 * Built from the shared look-aware primitives (blocky = rounded toy blocks, lowpoly = faceted, toon = smooth
 * and banded). Light sources glow more at night (torch, fire, lightbulb, windows, screens); ambient motion
 * comes from the frame (flames, flags, clock hands and pendulum, hourglass sand, bubbles, a turning globe).
 * Canvas-drawn textures (map, chart, screen) are generated in code and cached.
 */
import React from "react";
import * as THREE from "three";
import type { SceneProp, Theme, TimeOfDay } from "@strix/shared";
import {
  Ball,
  Box,
  Cap,
  Cone,
  Cyl,
  Dome,
  Frustum,
  Halo,
  M,
  Ring,
  geom,
  mixHex,
  useLook,
  type V3,
} from "../characters/parts";
import { canvasTex } from "../characters/blockyTex";
import { Bed, DeskTable, Laptop, Sofa } from "./furniture";
import { CrownShape, Flame, GOLD, STEEL, WOOD, Wave } from "./held";

const DARK_WOOD = "#6E4A2E";
const STONE = "#A9A59C";
const STONE_DARK = "#8C877E";
const MARBLE = "#EDE8DF";
const PARCH = "#EAD9AE";
const LEAF = "#5E9B3E";
const LEAF_DARK = "#4A7F31";
const ROOF = "#B8513A";
const IRON = "#4A4750";
const BRASS = "#C9A04A";
const GLASS = "#DFF2FF";
const RED = "#C8423A";
const INK2 = "#2B2E35";

type Ctx = { frame: number; fps: number; seed: number; theme: Theme; night: number; t: number; fill: number };

/* ---------- Canvas textures ---------- */

const mapTex = () =>
  canvasTex("prop-map", 512, 384, (g, w, h) => {
    g.fillStyle = "#EAD9AE";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#9CC7D9";
    g.fillRect(16, 16, w - 32, h - 32);
    const land = (pts: number[][], c: string) => {
      g.fillStyle = c;
      g.strokeStyle = "#7A5A3A";
      g.lineWidth = 4;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x!, y!) : g.moveTo(x!, y!)));
      g.closePath();
      g.fill();
      g.stroke();
    };
    land(
      [
        [60, 80],
        [170, 50],
        [230, 110],
        [210, 200],
        [140, 250],
        [70, 200],
        [50, 140],
      ],
      "#B8C98A",
    );
    land(
      [
        [280, 70],
        [420, 60],
        [470, 150],
        [430, 260],
        [330, 300],
        [290, 220],
        [310, 150],
      ],
      "#C9C08A",
    );
    land(
      [
        [120, 290],
        [200, 280],
        [230, 330],
        [150, 345],
      ],
      "#B8C98A",
    );
    g.strokeStyle = "#B8322D";
    g.lineWidth = 5;
    g.setLineDash([10, 8]);
    g.beginPath();
    g.moveTo(150, 150);
    g.quadraticCurveTo(260, 120, 370, 200);
    g.stroke();
    g.setLineDash([]);
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(355, 185);
    g.lineTo(385, 215);
    g.moveTo(385, 185);
    g.lineTo(355, 215);
    g.stroke();
    g.strokeStyle = "#7A5A3A";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(450, 320, 26, 0, Math.PI * 2);
    g.moveTo(450, 288);
    g.lineTo(450, 352);
    g.moveTo(418, 320);
    g.lineTo(482, 320);
    g.stroke();
  });

const chartTex = (accent: string, accentAlt: string) =>
  canvasTex(`prop-chart|${accent}|${accentAlt}`, 512, 384, (g, w, h) => {
    g.fillStyle = "#FBFBF8";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#C9CED6";
    g.lineWidth = 2;
    for (let y = 60; y < h - 40; y += 50) {
      g.beginPath();
      g.moveTo(50, y);
      g.lineTo(w - 30, y);
      g.stroke();
    }
    const bars = [0.35, 0.5, 0.42, 0.68, 0.84];
    const cols = ["#5B8DEF", "#5B8DEF", "#5B8DEF", "#5B8DEF", accent];
    bars.forEach((b, i) => {
      g.fillStyle = cols[i]!;
      const bh = b * (h - 110);
      g.fillRect(70 + i * 84, h - 50 - bh, 56, bh);
    });
    g.strokeStyle = accentAlt;
    g.lineWidth = 7;
    g.lineJoin = "round";
    g.beginPath();
    bars.forEach((b, i) => {
      const x = 98 + i * 84;
      const y = h - 70 - b * (h - 110) - 20;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
    g.stroke();
    g.strokeStyle = "#2B3246";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(50, 30);
    g.lineTo(50, h - 50);
    g.lineTo(w - 30, h - 50);
    g.stroke();
  });

const screenTex = (accent: string) =>
  canvasTex(`prop-screen|${accent}`, 512, 320, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#1C3A5E");
    gr.addColorStop(1, "#12243D");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2C5A8C";
    g.fillRect(0, 0, w, 34);
    g.fillStyle = accent;
    g.fillRect(16, 10, 14, 14);
    g.fillStyle = "#8FD3FF";
    for (let i = 0; i < 6; i++) g.fillRect(30, 60 + i * 34, 120 + ((i * 97) % 200), 14);
    g.strokeStyle = "#59D98E";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(300, 270);
    g.lineTo(350, 220);
    g.lineTo(390, 240);
    g.lineTo(470, 120);
    g.stroke();
  });

/* ---------- Small reusable bits ---------- */

const Planks: React.FC<{ w: number; h: number; d: number; n: number; c: string; p?: V3 }> = ({
  w,
  h,
  d,
  n,
  c,
  p = [0, 0, 0],
}) => (
  <group position={p}>
    {Array.from({ length: n }, (_, i) => (
      <Box
        key={i}
        s={[w, h / n - 0.008, d]}
        p={[0, (i + 0.5) * (h / n), 0]}
        c={i % 2 ? c : mixHex(c, "#000000", 0.07)}
      />
    ))}
  </group>
);

const Window: React.FC<{ s: [number, number]; p: V3; night: number; frame?: string }> = ({
  s,
  p,
  night,
  frame = "#F3EEE4",
}) => (
  <group position={p}>
    <Box s={[s[0] + 0.1, s[1] + 0.1, 0.06]} c={frame} />
    <Box
      s={[s[0], s[1], 0.07]}
      c={night > 0 ? "#FFD772" : "#7FB3D9"}
      o={{ glow: night * 1.1 + 0.02, raw: night > 0 }}
    />
    <Box s={[0.04, s[1], 0.08]} c={frame} />
    <Box s={[s[0], 0.04, 0.08]} c={frame} />
  </group>
);

/* ---------- The props ---------- */

const Item: React.FC<{ kind: SceneProp; c: Ctx }> = ({ kind, c }) => {
  const look = useLook();
  const blocky = look === "blocky";
  const { t, night, theme, frame, seed, fill } = c;
  const metal = { metal: 0.35, rough: 0.3 };
  switch (kind) {
    case "coin-pile": {
      const coins: V3[] = [];
      for (let layer = 0; layer < 4; layer++) {
        const n = 7 - layer * 2;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + layer;
          const r = (3 - layer) * 0.035;
          coins.push([Math.cos(a) * r * 1.3, 0.012 + layer * 0.03, Math.sin(a) * r]);
        }
      }
      return (
        <group>
          <Dome s={[0.36, 0.26, 0.28]} c={GOLD} o={metal} />
          {coins.slice(0, 12).map((p, i) => (
            <Cyl
              key={i}
              s={[0.07, 0.014, 0.07]}
              p={[p[0] * 1.4, 0.06 + p[1], p[2] * 1.4 + 0.03]}
              r={[0.3 * Math.sin(i), 0, 0.35 * Math.cos(i * 2)]}
              c={i % 3 ? GOLD : "#F1CB5A"}
              o={metal}
              seg={look === "lowpoly" ? 8 : 18}
            />
          ))}
          {[-0.14, 0.15].map((x, i) => (
            <Cyl
              key={x}
              s={[0.07, 0.014, 0.07]}
              p={[x, 0.007, 0.13 - i * 0.02]}
              c={GOLD}
              o={metal}
              seg={look === "lowpoly" ? 8 : 18}
            />
          ))}
        </group>
      );
    }
    case "money-bag":
      return (
        <group>
          <Ball s={[0.4, 0.36, 0.34]} p={[0, 0.18, 0]} c="#C9A66B" />
          <Cyl s={[0.13, 0.1, 0.13]} taper={1.6} p={[0, 0.39, 0]} c="#C9A66B" />
          <Ring s={0.14} tube={0.12} r={[Math.PI / 2, 0, 0]} p={[0, 0.36, 0]} c={theme.accent} />
          <Box s={[0.12, 0.12, 0.02]} p={[0, 0.17, 0.17]} c={GOLD} o={metal} />
          <Cyl s={[0.06, 0.012, 0.06]} p={[0.2, 0.006, 0.12]} c={GOLD} o={metal} />
        </group>
      );
    case "treasure-chest": {
      const lid = 0.28 + 0.06 * Math.sin(t * 1.3 + seed);
      return (
        <group>
          <Box s={[0.8, 0.36, 0.5]} p={[0, 0.18, 0]} c={DARK_WOOD} />
          {[-0.3, 0.3].map((x) => (
            <Box key={x} s={[0.06, 0.37, 0.52]} p={[x, 0.18, 0]} c={BRASS} o={metal} />
          ))}
          <Box s={[0.76, 0.06, 0.46]} p={[0, 0.36, 0]} c={GOLD} o={{ ...metal, glow: 0.15 + night * 0.2 }} />
          {[
            [-0.15, 0.05],
            [0.1, -0.05],
            [0.22, 0.08],
            [-0.25, -0.08],
          ].map(([x, z], i) => (
            <Ball
              key={i}
              s={[0.1, 0.07, 0.1]}
              p={[x!, 0.4, z!]}
              c={i === 1 ? theme.accent : GOLD}
              o={metal}
              round
            />
          ))}
          <group position={[0, 0.36, -0.25]} rotation={[-lid - 0.9, 0, 0]}>
            {blocky ? (
              <Box s={[0.8, 0.5, 0.12]} p={[0, 0.25, 0]} c={DARK_WOOD} />
            ) : (
              <Cyl s={[0.5, 0.8, 0.24]} p={[0, 0.25, 0]} r={[0, 0, Math.PI / 2]} c={DARK_WOOD} />
            )}
            <Box s={[0.82, 0.06, 0.13]} p={[0, 0.48, 0]} c={BRASS} o={metal} />
          </group>
          <Box s={[0.1, 0.12, 0.03]} p={[0, 0.3, 0.26]} c={BRASS} o={metal} />
        </group>
      );
    }
    case "scroll": {
      const sway = 0.02 * Math.sin(t * 1.1 + seed);
      return (
        <group>
          {[-0.22, 0.22].map((x) => (
            <Box key={x} s={[0.05, 0.85, 0.05]} p={[x, 0.425, -0.03]} r={[-0.08, 0, 0]} c={WOOD} />
          ))}
          <Box s={[0.5, 0.05, 0.12]} p={[0, 0.04, 0]} c={WOOD} />
          <group position={[0, 0.82, 0.01]} rotation={[sway, 0, 0]}>
            <Cyl s={[0.05, 0.6, 0.05]} r={[0, 0, Math.PI / 2]} c={DARK_WOOD} />
            <Box s={[0.5, 0.56, 0.01]} p={[0, -0.3, 0]} c={PARCH} />
            {[0.12, 0.2, 0.28, 0.36].map((y, i) => (
              <Box
                key={y}
                s={[0.36 - (i % 2) * 0.08, 0.018, 0.012]}
                p={[-(i % 2) * 0.04, -y, 0.004]}
                c="#8A6E4E"
              />
            ))}
            <Box s={[0.08, 0.08, 0.012]} p={[0.14, -0.46, 0.004]} c="#B8322D" />
            <Cyl s={[0.065, 0.56, 0.065]} p={[0, -0.6, 0]} r={[0, 0, Math.PI / 2]} c={PARCH} />
          </group>
        </group>
      );
    }
    case "books": {
      const cols = ["#3F6FB4", "#C8423A", "#4E8D4C", "#7B4FA6", "#DDA935"];
      return (
        <group>
          {[0, 1, 2].map((i) => (
            <group
              key={i}
              position={[(i % 2) * 0.03 - 0.015, 0.035 + i * 0.07, 0]}
              rotation={[0, (i - 1) * 0.18, 0]}
            >
              <Box s={[0.36, 0.07, 0.26]} c={cols[i]!} />
              <Box s={[0.34, 0.06, 0.24]} p={[0.012, 0, 0]} c="#F4EEDC" />
            </group>
          ))}
          <group position={[0.06, 0.21 + 0.11, -0.02]} rotation={[0, 0, 0.12]}>
            <Box s={[0.05, 0.22, 0.17]} c={cols[3]!} />
          </group>
          <group position={[0.12, 0.21 + 0.1, -0.02]} rotation={[0, 0, -0.05]}>
            <Box s={[0.045, 0.2, 0.16]} c={theme.accent} />
          </group>
        </group>
      );
    }
    case "crown":
      return (
        <group>
          <Cyl
            s={[0.3, 0.12, 0.3]}
            taper={0.9}
            p={[0, 0.06, 0]}
            c={mixHex(MARBLE, STONE, 0.3)}
            seg={blocky ? 4 : undefined}
          />
          <Box s={[0.34, 0.08, 0.34]} p={[0, 0.16, 0]} c="#B8322D" round={blocky ? 0.02 : 0.035} />
          {[
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ].map(([x, z], i) => (
            <Ball key={i} s={0.035} p={[x! * 0.16, 0.14, z! * 0.16]} c={GOLD} round />
          ))}
          <group position={[0, 0.2, 0]}>
            <CrownShape r={0.1} h={0.15} accent={theme.accent} />
          </group>
        </group>
      );
    case "sword":
      return (
        <group>
          <Ball s={[0.62, 0.36, 0.5]} p={[0, 0.12, 0]} c={STONE} detail={0} />
          <Ball s={[0.3, 0.2, 0.26]} p={[0.22, 0.06, 0.12]} c={STONE_DARK} detail={0} />
          <group position={[0, 0.22, 0]} rotation={[0, 0, 0.05]}>
            <Box s={[0.07, 0.62, 0.018]} p={[0, 0.25, 0]} c={STEEL} o={metal} />
            <Box s={[0.26, 0.04, 0.05]} p={[0, 0.58, 0]} c={GOLD} o={metal} />
            <Cyl s={[0.04, 0.17, 0.04]} p={[0, 0.69, 0]} c={DARK_WOOD} />
            <Ball s={0.06} p={[0, 0.79, 0]} c={theme.accent} o={{ glow: 0.25 }} round />
          </group>
        </group>
      );
    case "shield":
      return (
        <group>
          <Box s={[0.5, 0.05, 0.22]} p={[0, 0.025, -0.02]} c={DARK_WOOD} />
          <group position={[0, 0.42, 0.02]} rotation={[-0.12, 0, 0]}>
            <Cyl s={[0.72, 0.06, 0.72]} r={[Math.PI / 2, 0, 0]} c="#B8432F" seg={blocky ? 8 : undefined} />
            <Ring s={0.72} tube={0.035} p={[0, 0, 0.01]} c={STEEL} o={metal} />
            <Box s={[0.07, 0.6, 0.02]} p={[0, 0, 0.035]} c={GOLD} />
            <Box s={[0.6, 0.07, 0.02]} p={[0, 0, 0.035]} c={GOLD} />
            <Ball s={[0.16, 0.16, 0.08]} p={[0, 0, 0.045]} c={theme.accent} o={metal} round />
          </group>
        </group>
      );
    case "flag":
      return (
        <group>
          <Cyl s={[0.3, 0.12, 0.3]} p={[0, 0.06, 0]} c={STONE} />
          <Cyl s={[0.05, 2.55, 0.05]} p={[0, 1.3, 0]} c={WOOD} seg={look === "toon" ? 12 : 6} />
          <Ball s={0.09} p={[0, 2.6, 0]} c={GOLD} o={metal} round />
          <group position={[0.02, 2.2, 0]}>
            <Wave n={4} w={0.9} h={0.56} t={t} seed={seed} color={RED} stripe={theme.accent} />
          </group>
        </group>
      );
    case "torch":
      return (
        <group>
          <Cyl s={[0.26, 0.08, 0.26]} p={[0, 0.04, 0]} c={IRON} />
          <Cyl s={[0.06, 1.3, 0.06]} p={[0, 0.7, 0]} c={IRON} />
          <Cyl s={[0.22, 0.14, 0.22]} taper={1.4} p={[0, 1.38, 0]} c={IRON} o={{ metal: 0.3 }} />
          <group position={[0, 1.44, 0]}>
            <Flame h={0.32} frame={frame} seed={seed} glow={1 + night} halo={0.25 + night * 1.5} />
          </group>
        </group>
      );
    case "cart": {
      const wheel = (x: number, z: number) => (
        <group key={`${x}${z}`} position={[x, 0.3, z]}>
          <Cyl
            s={[0.6, 0.07, 0.6]}
            r={[Math.PI / 2, 0, 0]}
            c={DARK_WOOD}
            seg={blocky ? 8 : look === "lowpoly" ? 8 : 20}
          />
          <Cyl s={[0.14, 0.1, 0.14]} r={[Math.PI / 2, 0, 0]} c={IRON} />
          <Box s={[0.5, 0.04, 0.08]} c={WOOD} />
          <Box s={[0.04, 0.5, 0.08]} c={WOOD} />
        </group>
      );
      return (
        <group>
          {wheel(-0.45, 0.5)}
          {wheel(-0.45, -0.5)}
          {wheel(0.45, 0.5)}
          {wheel(0.45, -0.5)}
          <Box s={[1.4, 0.08, 0.9]} p={[0, 0.5, 0]} c={WOOD} />
          <Planks w={1.4} h={0.36} d={0.05} n={3} c={WOOD} p={[0, 0.54, 0.43]} />
          <Planks w={1.4} h={0.36} d={0.05} n={3} c={WOOD} p={[0, 0.54, -0.43]} />
          <Box s={[0.05, 0.36, 0.9]} p={[-0.68, 0.72, 0]} c={WOOD} />
          <Box s={[0.05, 0.36, 0.9]} p={[0.68, 0.72, 0]} c={WOOD} />
          {[-0.3, 0.05, 0.35].map((x, i) => (
            <Ball
              key={x}
              s={[0.32, 0.26, 0.3]}
              p={[x, 0.82, (i - 1) * 0.12]}
              c={i === 1 ? "#C9A66B" : "#D9B86A"}
            />
          ))}
          <Box s={[0.06, 0.06, 1.0]} p={[0.95, 0.5, 0.25]} r={[0, 0.25, 0.2]} c={WOOD} />
          <Box s={[0.06, 0.06, 1.0]} p={[0.95, 0.5, -0.25]} r={[0, -0.25, 0.2]} c={WOOD} />
        </group>
      );
    }
    case "ship": {
      const bob = Math.sin(t * 0.9 + seed) * 0.03;
      const roll = Math.sin(t * 0.7 + seed) * 0.02;
      return (
        <group position={[0, bob, 0]} rotation={[0, 0, roll]}>
          <Frustum s={[4.2, 0.9, 1.5]} taper={1.25} p={[0, 0.45, 0]} c="#7A4E2E" />
          <Box s={[4.6, 0.14, 1.7]} p={[0, 0.95, 0]} c={DARK_WOOD} />
          <Box s={[4.4, 0.06, 1.62]} p={[0, 0.62, 0]} c="#E8D7B0" />
          <Cone
            s={[1.5, 1.2, 0.9]}
            p={[2.6, 0.62, 0]}
            r={[0, 0, -Math.PI / 2]}
            c="#7A4E2E"
            seg={blocky ? 4 : look === "lowpoly" ? 5 : 16}
          />
          <Box s={[1.0, 0.6, 1.4]} p={[-1.6, 1.3, 0]} c="#8E5E38" />
          <Cyl s={[0.14, 4.0, 0.14]} p={[0.2, 2.9, 0]} c={WOOD} />
          <Box s={[0.08, 0.08, 2.0]} p={[0.2, 4.4, 0]} c={WOOD} />
          <Box s={[0.08, 0.08, 1.7]} p={[0.2, 2.2, 0]} c={WOOD} />
          <group position={[0.2, 3.3, 0.12]} rotation={[0.04 * Math.sin(t * 1.3 + seed), 0, 0]}>
            <Box s={[1.9, 2.1, 0.04]} c="#F4EEDF" />
            <Box s={[1.92, 0.22, 0.05]} p={[0, 0.4, 0.005]} c={RED} />
          </group>
          <group position={[0.2, 5.0, 0]}>
            <Wave n={3} w={0.6} h={0.3} t={t} seed={seed} color={RED} stripe={theme.accent} />
          </group>
          {[-1, 0, 1].map((i) => (
            <Ball key={i} s={[0.16, 0.16, 0.05]} p={[i * 0.9 - 0.3, 0.55, 0.76]} c="#3B2A1E" round />
          ))}
        </group>
      );
    }
    case "tent": {
      const cloth = "#E9DFC8";
      const stripe = "#C8423A";
      return (
        <group>
          {blocky ? (
            <>
              <Box s={[0.62, 0.12, 0.56]} p={[0, 1.95, 0]} c={stripe} />
              <Frustum s={[2.3, 1.9, 2.1]} taper={0.25} p={[0, 0.95, 0]} c={cloth} />
            </>
          ) : (
            <Cone s={[2.4, 2.0, 2.2]} p={[0, 1.0, 0]} c={cloth} seg={look === "lowpoly" ? 6 : 24} />
          )}
          {[0, 1, 2].map((i) => (
            <Box
              key={i}
              s={[0.12, 1.9, 0.02]}
              p={[(i - 1) * 0.42, 0.95, 0.9 - Math.abs(i - 1) * 0.08]}
              r={[0.47, 0, -(i - 1) * 0.2]}
              c={stripe}
            />
          ))}
          <Box s={[0.7, 1.1, 0.05]} p={[0, 0.55, 1.02]} r={[0.48, 0, 0]} c="#3B2F2A" />
          <Cyl s={[0.05, 0.45, 0.05]} p={[0, 2.15, 0]} c={WOOD} />
          <group position={[0.02, 2.3, 0]}>
            <Wave n={2} w={0.36} h={0.2} t={t} seed={seed} color={theme.accent} />
          </group>
        </group>
      );
    }
    case "column":
      return (
        <group>
          <Box s={[0.7, 0.16, 0.7]} p={[0, 0.08, 0]} c={MARBLE} />
          <Cyl s={[0.56, 0.12, 0.56]} p={[0, 0.22, 0]} c={MARBLE} />
          <Cyl
            s={[0.46, 2.6, 0.46]}
            taper={0.9}
            p={[0, 1.58, 0]}
            c={MARBLE}
            seg={blocky ? 8 : look === "lowpoly" ? 8 : 20}
          />
          {Array.from({ length: look === "lowpoly" ? 0 : 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return (
              <Box
                key={i}
                s={[0.03, 2.5, 0.03]}
                p={[Math.sin(a) * 0.22, 1.58, Math.cos(a) * 0.22]}
                c={mixHex(MARBLE, STONE, 0.35)}
              />
            );
          })}
          <Cyl s={[0.6, 0.14, 0.6]} taper={1.2} p={[0, 2.95, 0]} c={MARBLE} />
          <Box s={[0.72, 0.16, 0.72]} p={[0, 3.12, 0]} c={MARBLE} />
        </group>
      );
    case "statue":
      return (
        <group>
          <Box s={[0.9, 0.7, 0.9]} p={[0, 0.35, 0]} c={STONE} />
          <Box s={[0.96, 0.08, 0.96]} p={[0, 0.72, 0]} c={MARBLE} />
          <Box s={[0.3, 0.06, 0.02]} p={[0, 0.4, 0.46]} c={GOLD} o={metal} />
          <group position={[0, 0.76, 0]}>
            <Cap d={0.15} len={0.75} p={[-0.1, 0.38, 0]} c={MARBLE} />
            <Cap d={0.15} len={0.75} p={[0.1, 0.38, 0]} c={MARBLE} />
            <Frustum s={[0.46, 0.75, 0.3]} taper={1.15} p={[0, 0.95, 0]} c={MARBLE} />
            <Ball s={[0.28, 0.32, 0.28]} p={[0, 1.52, 0]} c={MARBLE} />
            <Cap d={0.12} len={0.62} p={[-0.3, 1.0, 0]} r={[0, 0, 0.12]} c={MARBLE} />
            <group position={[0.28, 1.25, 0]} rotation={[0, 0, -2.6]}>
              <Cap d={0.12} len={0.62} p={[0, -0.28, 0]} c={MARBLE} />
            </group>
            <Ring s={0.3} tube={0.08} r={[Math.PI / 2 - 0.2, 0, 0]} p={[0, 1.62, 0]} c={LEAF} />
          </group>
        </group>
      );
    case "throne":
      return (
        <group>
          <Box s={[1.0, 0.16, 0.9]} p={[0, 0.08, 0]} c={GOLD} o={metal} />
          <Box s={[0.84, 0.4, 0.74]} p={[0, 0.36, 0.02]} c={GOLD} o={metal} />
          <Box s={[0.72, 0.1, 0.62]} p={[0, 0.6, 0.06]} c="#9B2D3A" round={blocky ? 0.02 : 0.04} />
          <Box s={[0.84, 1.0, 0.14]} p={[0, 1.04, -0.32]} c={GOLD} o={metal} />
          <Box s={[0.62, 0.78, 0.04]} p={[0, 1.0, -0.24]} c="#9B2D3A" />
          {[-1, 1].map((s) => (
            <group key={s}>
              <Box s={[0.12, 0.3, 0.66]} p={[s * 0.42, 0.78, 0.02]} c={GOLD} o={metal} />
              <Ball s={0.12} p={[s * 0.42, 1.6, -0.32]} c={GOLD} o={metal} round />
            </group>
          ))}
          <Cone s={[0.24, 0.26, 0.1]} p={[0, 1.66, -0.32]} c={GOLD} o={metal} seg={blocky ? 4 : undefined} />
          <Ball s={0.08} p={[0, 1.42, -0.24]} c={theme.accent} o={{ glow: 0.2 }} round />
        </group>
      );
    case "tree": {
      const sway = Math.sin(t * 0.8 + seed) * 0.03;
      return (
        <group>
          <Cyl s={[0.36, 2.0, 0.36]} taper={0.7} p={[0, 1.0, 0]} c="#7A5236" />
          <group position={[0, 2.0, 0]} rotation={[0, 0, sway]}>
            {blocky ? (
              <>
                <Box s={[2.2, 1.3, 2.2]} p={[0, 0.7, 0]} c={LEAF} />
                <Box s={[1.6, 0.9, 1.6]} p={[0, 1.6, 0]} c={LEAF_DARK} />
                <Box s={[0.8, 0.5, 0.8]} p={[0.3, 2.2, 0.2]} c={LEAF} />
              </>
            ) : (
              <>
                <Ball s={[2.2, 1.7, 2.1]} p={[0, 0.85, 0]} c={LEAF} />
                <Ball s={[1.4, 1.2, 1.4]} p={[0.55, 1.5, 0.2]} c={LEAF_DARK} />
                <Ball s={[1.3, 1.1, 1.3]} p={[-0.6, 1.3, -0.1]} c={mixHex(LEAF, LEAF_DARK, 0.5)} />
              </>
            )}
          </group>
        </group>
      );
    }
    case "rock":
      return (
        <group>
          <Ball s={[1.1, 0.7, 0.9]} p={[0, 0.3, 0]} c={STONE} detail={0} />
          <Ball s={[0.5, 0.36, 0.45]} p={[0.42, 0.14, 0.22]} c={STONE_DARK} detail={0} />
          <Ball s={[0.5, 0.18, 0.4]} p={[-0.2, 0.6, -0.05]} c={mixHex(STONE, LEAF, 0.35)} detail={0} />
        </group>
      );
    case "house":
      return (
        <group>
          <Box s={[3.0, 2.3, 2.6]} p={[0, 1.15, 0]} c="#EFE4CF" />
          <Box s={[3.1, 0.24, 2.7]} p={[0, 0.12, 0]} c={STONE} />
          <group position={[0, 2.3, 0]}>
            {blocky ? (
              <>
                <Box s={[3.5, 0.5, 3.0]} p={[0, 0.25, 0]} c={ROOF} />
                <Box s={[2.6, 0.5, 2.4]} p={[0, 0.75, 0]} c={mixHex(ROOF, "#000000", 0.08)} />
                <Box s={[1.6, 0.45, 1.8]} p={[0, 1.2, 0]} c={ROOF} />
              </>
            ) : (
              <M
                g={geom(`roof|${look}`, () => {
                  const g = new THREE.CylinderGeometry(0.001, 1, 1, 4, 1);
                  g.rotateY(Math.PI / 4);
                  return look === "lowpoly" ? g.toNonIndexed() : g;
                })}
                s={[2.6, 1.5, 2.2]}
                p={[0, 0.75, 0]}
                c={ROOF}
              />
            )}
          </group>
          <Box s={[0.36, 0.9, 0.36]} p={[0.8, 3.4, -0.3]} c="#9C5A44" />
          <Box s={[0.8, 1.4, 0.1]} p={[0, 0.7, 1.31]} c="#8B5A39" />
          <Ball s={0.08} p={[0.25, 0.7, 1.38]} c={BRASS} o={metal} round />
          <Window s={[0.6, 0.6]} p={[-0.95, 1.4, 1.3]} night={night} />
          <Window s={[0.6, 0.6]} p={[0.95, 1.4, 1.3]} night={night} />
        </group>
      );
    case "tower":
      return (
        <group>
          <Cyl
            s={[2.2, 5.6, 2.2]}
            taper={0.92}
            p={[0, 2.8, 0]}
            c={STONE}
            seg={blocky ? 4 : look === "lowpoly" ? 8 : 24}
          />
          <Cyl
            s={[2.5, 0.5, 2.5]}
            p={[0, 5.85, 0]}
            c={STONE_DARK}
            seg={blocky ? 4 : look === "lowpoly" ? 8 : 24}
          />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
            return (
              <Box
                key={i}
                s={[0.4, 0.4, 0.4]}
                p={[Math.sin(a) * 1.1, 6.3, Math.cos(a) * 1.1]}
                r={[0, a, 0]}
                c={STONE_DARK}
              />
            );
          })}
          <Box s={[0.9, 1.5, 0.2]} p={[0, 0.75, 1.02]} c="#5B3E2A" />
          <Window s={[0.4, 0.7]} p={[0, 3.2, 1.04]} night={night} frame={STONE_DARK} />
          <Window s={[0.4, 0.7]} p={[0, 4.6, 1.0]} night={night} frame={STONE_DARK} />
          <Cyl s={[0.05, 1.0, 0.05]} p={[0, 6.6, 0]} c={WOOD} />
          <group position={[0.02, 6.9, 0]}>
            <Wave n={3} w={0.6} h={0.36} t={t} seed={seed} color={RED} stripe={theme.accent} />
          </group>
        </group>
      );
    case "wall":
      return (
        <group>
          <Box s={[4.0, 1.8, 0.6]} p={[0, 0.9, 0]} c={STONE} />
          {[0, 1, 2, 3].flatMap((row) =>
            [0, 1, 2, 3, 4].map((i) => (
              <Box
                key={`${row}${i}`}
                s={[0.7, 0.38, 0.03]}
                p={[
                  -1.6 + i * 0.8 + (row % 2) * 0.4 - (row % 2 && i === 4 ? 0.4 : 0),
                  0.24 + row * 0.44,
                  0.3,
                ]}
                c={(row + i) % 3 ? STONE : STONE_DARK}
              />
            )),
          )}
          {[0, 1, 2, 3, 4].map((i) => (
            <Box key={i} s={[0.5, 0.4, 0.6]} p={[-1.75 + i * 0.875, 2.0, 0]} c={STONE} />
          ))}
        </group>
      );
    case "gate":
      return (
        <group>
          {[-1, 1].map((s) => (
            <group key={s}>
              <Box s={[0.8, 3.0, 0.8]} p={[s * 1.2, 1.5, 0]} c={STONE} />
              <Box s={[0.9, 0.3, 0.9]} p={[s * 1.2, 3.15, 0]} c={STONE_DARK} />
            </group>
          ))}
          <Box s={[3.2, 0.6, 0.8]} p={[0, 3.0, 0]} c={STONE} />
          <Box s={[1.6, 2.6, 0.14]} p={[0, 1.3, 0.05]} c={DARK_WOOD} />
          {[-0.5, 0, 0.5].map((x) => (
            <Box key={x} s={[0.06, 2.6, 0.18]} p={[x, 1.3, 0.06]} c={IRON} />
          ))}
          {[0.6, 1.6].map((y) => (
            <Box key={y} s={[1.6, 0.08, 0.18]} p={[0, y, 0.06]} c={IRON} />
          ))}
          <Ball s={[0.36, 0.3, 0.06]} p={[0, 3.0, 0.42]} c={theme.accent} round />
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 1.2, 2.4, 0.45]}>
              <Box s={[0.12, 0.2, 0.12]} c={IRON} />
              <group position={[0, 0.1, 0.02]}>
                <Flame h={0.16} frame={frame} seed={seed + s} glow={0.5 + night} halo={night} />
              </group>
            </group>
          ))}
        </group>
      );
    case "table":
      return (
        <group>
          <Box s={[1.4, 0.07, 0.8]} p={[0, 0.715, 0]} c={WOOD} />
          {[
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ].map(([x, z], i) => (
            <Box key={i} s={[0.08, 0.68, 0.08]} p={[x! * 0.6, 0.34, z! * 0.32]} c={DARK_WOOD} />
          ))}
          <Box s={[1.2, 0.08, 0.04]} p={[0, 0.62, 0.32]} c={DARK_WOOD} />
        </group>
      );
    case "computer": {
      const scr = screenTex(theme.accent);
      return (
        <group>
          <Box s={[1.0, 0.05, 0.6]} p={[0, 0.725, 0]} c="#C9CED6" />
          {[-1, 1].map((s) => (
            <Box key={s} s={[0.05, 0.7, 0.56]} p={[s * 0.46, 0.35, 0]} c="#9AA3AE" />
          ))}
          <Box s={[0.08, 0.22, 0.08]} p={[0, 0.86, -0.12]} c="#3A3E46" />
          <Box s={[0.26, 0.02, 0.18]} p={[0, 0.76, -0.12]} c="#3A3E46" />
          <Box s={[0.68, 0.44, 0.05]} p={[0, 1.17, -0.12]} c="#2B2E35" />
          <M
            g={geom("unit-plane", () => new THREE.PlaneGeometry(1, 1))}
            s={[0.62, 0.38, 1]}
            p={[0, 1.17, -0.093]}
            c="#FFFFFF"
            o={{ map: scr, raw: true, glow: 0.35 + night * 0.6, glowColor: "#9FD0FF" }}
            shadow={false}
          />
          <Box s={[0.5, 0.02, 0.16]} p={[0, 0.76, 0.12]} c="#E6E9EE" />
          <Box s={[0.07, 0.025, 0.1]} p={[0.34, 0.76, 0.13]} c="#E6E9EE" />
          {night > 0 ? <Halo p={[0, 1.17, 0.1]} size={0.9} color="#8FC8FF" strength={night * 0.4} /> : null}
        </group>
      );
    }
    case "chart-board": {
      const tex = chartTex(theme.accent, theme.accentAlt);
      return (
        <group>
          {[-1, 1].map((s) => (
            <Box key={s} s={[0.05, 1.75, 0.05]} p={[s * 0.42, 0.875, 0]} r={[0, 0, -s * 0.04]} c={IRON} />
          ))}
          <Box s={[0.05, 1.1, 0.05]} p={[0, 0.55, -0.3]} r={[0.5, 0, 0]} c={IRON} />
          <Box s={[1.0, 0.76, 0.05]} p={[0, 1.32, 0.02]} c="#E6E9EE" />
          <M
            g={geom("unit-plane", () => new THREE.PlaneGeometry(1, 1))}
            s={[0.92, 0.68, 1]}
            p={[0, 1.32, 0.047]}
            c="#FFFFFF"
            o={{ map: tex, raw: true }}
            shadow={false}
          />
          <Box s={[0.9, 0.04, 0.08]} p={[0, 0.92, 0.06]} c="#9AA3AE" />
        </group>
      );
    }
    case "globe": {
      const spin = t * 0.5 + seed;
      return (
        <group>
          <Cyl s={[0.34, 0.06, 0.34]} p={[0, 0.03, 0]} c={DARK_WOOD} />
          <Cyl s={[0.05, 0.42, 0.05]} p={[0, 0.27, 0]} c={BRASS} o={metal} />
          <group position={[0, 0.7, 0]} rotation={[0, 0, 0.4]}>
            <Ring s={0.56} tube={0.03} r={[0, Math.PI / 2, 0]} c={BRASS} o={metal} />
            <group rotation={[0, spin, 0]}>
              <Ball s={0.48} c="#5AA6D6" round />
              {[
                [0.3, 0.6],
                [2.2, -0.2],
                [4.0, 0.3],
                [1.2, -0.7],
              ].map(([a, y], i) => (
                <Ball
                  key={i}
                  s={[0.2, 0.16, 0.12]}
                  p={[Math.sin(a!) * 0.2, y! * 0.18, Math.cos(a!) * 0.2]}
                  r={[0, a!, 0]}
                  c={i % 2 ? "#7FB069" : "#9CC07A"}
                />
              ))}
            </group>
          </group>
          <Ball s={0.04} p={[0, 0.98, 0]} c={theme.accent} round />
        </group>
      );
    }
    case "map": {
      const tex = mapTex();
      return (
        <group>
          {[-1, 1].map((s) => (
            <Box key={s} s={[0.05, 1.45, 0.05]} p={[s * 0.5, 0.72, 0]} r={[0, 0, -s * 0.05]} c={WOOD} />
          ))}
          <Box s={[0.05, 1.0, 0.05]} p={[0, 0.5, -0.24]} r={[0.45, 0, 0]} c={WOOD} />
          <Box s={[1.14, 0.86, 0.04]} p={[0, 1.05, 0.02]} c={DARK_WOOD} />
          <M
            g={geom("unit-plane", () => new THREE.PlaneGeometry(1, 1))}
            s={[1.06, 0.78, 1]}
            p={[0, 1.05, 0.042]}
            c="#FFFFFF"
            o={{ map: tex, raw: true }}
            shadow={false}
          />
          <Ball s={0.05} p={[0.24, 1.07, 0.06]} c={theme.accent} round />
        </group>
      );
    }
    case "rocket": {
      const body = "#F2F2F0";
      const seg = blocky ? 8 : look === "lowpoly" ? 8 : 24;
      const flick = 0.85 + 0.15 * Math.sin(t * 30);
      return (
        <group>
          <Box s={[1.6, 0.2, 1.6]} p={[0, 0.1, 0]} c="#8C96A3" />
          <Cyl s={[1.0, 3.6, 1.0]} p={[0, 2.4, 0]} c={body} seg={seg} />
          <Cone s={[1.0, 1.5, 1.0]} p={[0, 4.95, 0]} c={RED} seg={seg} />
          <Cyl s={[1.02, 0.3, 1.02]} p={[0, 3.6, 0]} c={RED} seg={seg} />
          <Cyl s={[0.8, 0.4, 0.8]} taper={1.3} p={[0, 0.5, 0]} c="#5A6270" seg={seg} />
          {[0, 1, 2].map((i) => {
            const a = (i / 3) * Math.PI * 2;
            return (
              <Box
                key={i}
                s={[0.08, 1.0, 0.6]}
                p={[Math.sin(a) * 0.6, 0.95, Math.cos(a) * 0.6]}
                r={[0, a + Math.PI / 2, 0]}
                c={RED}
              />
            );
          })}
          <Ring s={0.42} tube={0.12} p={[0, 2.9, 0.5]} c={theme.accent} o={metal} />
          <Ball s={[0.34, 0.34, 0.1]} p={[0, 2.9, 0.48]} c="#8FD3FF" o={{ glow: 0.2 + night * 0.5 }} round />
          <group position={[0, 0.3, 0]} rotation={[Math.PI, 0, 0]} scale={[1, flick, 1]}>
            <Cone
              s={[0.5, 0.5, 0.5]}
              p={[0, 0.25, 0]}
              c="#FFB347"
              o={{ glow: 0.6 + night * 0.5, basic: true }}
              seg={blocky ? 4 : 8}
            />
          </group>
        </group>
      );
    }
    case "planet": {
      const spin = t * 0.25 + seed;
      return (
        <group>
          <Cyl s={[0.5, 0.06, 0.5]} p={[0, 0.03, 0]} c="#3A3E46" />
          <Cyl s={[0.06, 0.55, 0.06]} p={[0, 0.3, 0]} c="#6A7180" />
          <group position={[0, 1.25, 0]} rotation={[0.3, 0, 0.35]}>
            <group rotation={[0, spin, 0]}>
              <Ball s={1.25} c="#E0A35A" round />
              <Cyl s={[1.27, 0.12, 1.27]} p={[0, 0.2, 0]} c="#C9803F" />
              <Cyl s={[1.26, 0.08, 1.26]} p={[0, -0.25, 0]} c="#F0C27E" />
            </group>
            <Ring s={[2.0, 2.0, 0.08]} tube={0.07} r={[Math.PI / 2, 0, 0]} c="#D9C6A0" />
          </group>
        </group>
      );
    }
    case "test-tubes": {
      const cols = ["#59D98E", "#5BB8F0", "#F07CA8", "#F5C542"];
      return (
        <group>
          <Box s={[0.8, 0.05, 0.5]} p={[0, 0.8, 0]} c="#E6E9EE" />
          {[
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ].map(([x, z], i) => (
            <Box key={i} s={[0.05, 0.8, 0.05]} p={[x! * 0.36, 0.4, z! * 0.2]} c="#9AA3AE" />
          ))}
          <Box s={[0.6, 0.05, 0.12]} p={[0, 0.98, 0]} c={WOOD} />
          {cols.map((c, i) => {
            const x = -0.22 + i * 0.145;
            const b = (((c.length + t * (0.6 + i * 0.2) + i * 0.3) % 1) + 1) % 1;
            return (
              <group key={c} position={[x, 0.83, 0]}>
                <Cyl
                  s={[0.06, 0.3, 0.06]}
                  p={[0, 0.15, 0]}
                  c={GLASS}
                  o={{ opacity: 0.35, raw: true }}
                  shadow={false}
                />
                <Cap d={0.05} len={0.17 - i * 0.02} p={[0, 0.09, 0]} c={c} o={{ glow: 0.25 + night * 0.5 }} />
                <Ball s={0.018} p={[0.006, 0.04 + b * 0.18, 0.006]} c="#FFFFFF" o={{ basic: true }} round />
              </group>
            );
          })}
          <group position={[0.25, 0.83, 0.12]}>
            <Ball
              s={[0.18, 0.16, 0.18]}
              p={[0, 0.08, 0]}
              c={GLASS}
              o={{ opacity: 0.35, raw: true }}
              round
              shadow={false}
            />
            <Ball s={[0.14, 0.09, 0.14]} p={[0, 0.06, 0]} c="#9B6CF0" o={{ glow: 0.3 + night * 0.5 }} round />
            <Cyl
              s={[0.05, 0.12, 0.05]}
              p={[0, 0.2, 0]}
              c={GLASS}
              o={{ opacity: 0.4, raw: true }}
              shadow={false}
            />
          </group>
        </group>
      );
    }
    case "lightbulb": {
      const pulse = 0.85 + 0.15 * Math.sin(t * 2.2 + seed);
      const glow = (0.5 + night * 0.8) * pulse;
      return (
        <group>
          <Cyl s={[0.34, 0.08, 0.34]} p={[0, 0.04, 0]} c="#3A3E46" />
          <Cyl s={[0.24, 0.16, 0.24]} p={[0, 0.16, 0]} c="#A9B2BC" o={metal} />
          {[0.11, 0.17, 0.23].map((y) => (
            <Cyl key={y} s={[0.26, 0.025, 0.26]} p={[0, y + 0.02, 0]} c="#8C96A3" o={metal} />
          ))}
          <Cyl s={[0.22, 0.14, 0.22]} taper={1.6} p={[0, 0.34, 0]} c="#FFF4C2" o={{ glow, raw: true }} />
          <Ball s={[0.56, 0.6, 0.56]} p={[0, 0.66, 0]} c="#FFF0A8" o={{ glow, raw: true }} round />
          <Cyl
            s={[0.04, 0.22, 0.04]}
            p={[-0.06, 0.55, 0]}
            c="#F2A93B"
            o={{ glow: glow * 1.2, basic: true }}
          />
          <Cyl s={[0.04, 0.22, 0.04]} p={[0.06, 0.55, 0]} c="#F2A93B" o={{ glow: glow * 1.2, basic: true }} />
          <Halo p={[0, 0.66, 0]} size={1.5} color="#FFE07A" strength={(0.12 + night * 0.88) * pulse} />
        </group>
      );
    }
    case "clock": {
      const sec = c.frame / c.fps;
      const minute = (sec / 60) * Math.PI * 2 + seed;
      const hour = minute / 12 + 1.3;
      const pend = Math.sin(sec * Math.PI) * 0.22;
      return (
        <group>
          <Box s={[0.6, 0.3, 0.4]} p={[0, 0.15, 0]} c={DARK_WOOD} />
          <Box s={[0.48, 1.2, 0.34]} p={[0, 0.9, 0]} c={WOOD} />
          <Box
            s={[0.32, 0.9, 0.02]}
            p={[0, 0.88, 0.175]}
            c={GLASS}
            o={{ opacity: 0.3, raw: true }}
            shadow={false}
          />
          <group position={[0, 1.35, 0.1]} rotation={[0, 0, pend]}>
            <Box s={[0.02, 0.62, 0.02]} p={[0, -0.31, 0]} c={BRASS} o={metal} />
            <Cyl s={[0.13, 0.02, 0.13]} p={[0, -0.62, 0]} r={[Math.PI / 2, 0, 0]} c={GOLD} o={metal} />
          </group>
          <Box s={[0.6, 0.56, 0.42]} p={[0, 1.78, 0]} c={DARK_WOOD} />
          <Cyl
            s={[0.44, 0.03, 0.44]}
            p={[0, 1.78, 0.215]}
            r={[Math.PI / 2, 0, 0]}
            c="#F4EEDC"
            seg={blocky ? 24 : undefined}
          />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return (
              <Box
                key={i}
                s={[0.015, i % 3 ? 0.025 : 0.045, 0.01]}
                p={[Math.sin(a) * 0.18, 1.78 + Math.cos(a) * 0.18, 0.233]}
                r={[0, 0, -a]}
                c="#2B2233"
              />
            );
          })}
          <group position={[0, 1.78, 0.24]}>
            <group rotation={[0, 0, -hour]}>
              <Box s={[0.022, 0.11, 0.01]} p={[0, 0.05, 0]} c="#2B2233" />
            </group>
            <group rotation={[0, 0, -minute]}>
              <Box s={[0.014, 0.16, 0.01]} p={[0, 0.075, 0.006]} c="#2B2233" />
            </group>
            <Ball s={0.025} p={[0, 0, 0.01]} c={theme.accent} round />
          </group>
          <Cone s={[0.66, 0.2, 0.46]} p={[0, 2.16, 0]} c={DARK_WOOD} seg={4} r={[0, Math.PI / 4, 0]} />
        </group>
      );
    }
    case "hourglass": {
      const u = (((c.frame / c.fps / 8 + (seed % 10) * 0.07) % 1) + 1) % 1;
      const top = 1 - u;
      return (
        <group>
          <Cyl s={[0.4, 0.06, 0.4]} p={[0, 0.03, 0]} c={DARK_WOOD} seg={blocky ? 4 : undefined} />
          <Cyl s={[0.4, 0.06, 0.4]} p={[0, 0.67, 0]} c={DARK_WOOD} seg={blocky ? 4 : undefined} />
          {[0, 1, 2].map((i) => {
            const a = (i / 3) * Math.PI * 2;
            return (
              <Cyl
                key={i}
                s={[0.035, 0.6, 0.035]}
                p={[Math.sin(a) * 0.16, 0.35, Math.cos(a) * 0.16]}
                c={WOOD}
              />
            );
          })}
          <Cyl
            s={[0.26, 0.29, 0.26]}
            taper={2.0}
            p={[0, 0.505, 0]}
            c={GLASS}
            o={{ opacity: 0.3, raw: true }}
            shadow={false}
          />
          <Cyl
            s={[0.26, 0.29, 0.26]}
            taper={0.12}
            p={[0, 0.205, 0]}
            c={GLASS}
            o={{ opacity: 0.3, raw: true }}
            shadow={false}
          />
          {top > 0.02 ? (
            <Cone
              s={[0.22 * Math.sqrt(top), 0.24 * top, 0.22 * Math.sqrt(top)]}
              p={[0, 0.375 + 0.12 * top, 0]}
              r={[Math.PI, 0, 0]}
              c="#E9C46A"
            />
          ) : null}
          <Cone
            s={[0.24 * Math.sqrt(u + 0.05), 0.22 * u + 0.01, 0.24 * Math.sqrt(u + 0.05)]}
            p={[0, 0.07 + (0.22 * u + 0.01) / 2, 0]}
            c="#E9C46A"
          />
          {u < 0.98 ? <Cyl s={[0.012, 0.28, 0.012]} p={[0, 0.215, 0]} c="#E9C46A" /> : null}
        </group>
      );
    }
    case "wheat": {
      const sway = Math.sin(t * 1.4 + seed) * 0.06;
      const stalks = Array.from({ length: 9 }, (_, i) => i);
      return (
        <group>
          <Ball s={[0.5, 0.12, 0.3]} p={[0, 0.06, 0]} c="#A98A55" />
          {stalks.map((i) => {
            const x = (i - 4) * 0.1;
            const z = (((i * 37) % 5) - 2) * 0.05;
            const lean = (i - 4) * 0.06 + sway;
            return (
              <group key={i} position={[x * 0.6, 0.05, z]} rotation={[z * 0.6, 0, -lean]}>
                <Cyl s={[0.02, 0.85, 0.02]} p={[0, 0.42, 0]} c="#C9A44E" seg={5} />
                <Cap d={0.065} len={0.2} p={[0, 0.92, 0]} c={i % 2 ? "#E3B95A" : "#D9A945"} />
              </group>
            );
          })}
          <Cyl s={[0.36, 0.06, 0.24]} p={[0, 0.42, 0]} c="#B8322D" />
        </group>
      );
    }
    case "barrel":
      return (
        <group>
          {blocky ? (
            <Box s={[0.56, 0.85, 0.56]} p={[0, 0.425, 0]} c={WOOD} />
          ) : (
            <Ball s={[0.6, 0.95, 0.6]} p={[0, 0.425, 0]} c={WOOD} />
          )}
          {!blocky ? <Cyl s={[0.5, 0.86, 0.5]} p={[0, 0.425, 0]} c={WOOD} /> : null}
          {[0.12, 0.73].map((y) => (
            <Cyl
              key={y}
              s={blocky ? [0.58, 0.05, 0.58] : [0.55, 0.05, 0.55]}
              p={[0, y, 0]}
              c={IRON}
              square={blocky}
              o={{ metal: 0.3 }}
            />
          ))}
          <Cyl
            s={blocky ? [0.6, 0.05, 0.6] : [0.61, 0.05, 0.61]}
            p={[0, 0.425, 0]}
            c={IRON}
            square={blocky}
            o={{ metal: 0.3 }}
          />
          <Cyl s={[0.46, 0.02, 0.46]} p={[0, 0.85, 0]} c={DARK_WOOD} square={blocky} />
        </group>
      );
    case "fire":
      return (
        <group>
          {Array.from({ length: 7 }, (_, i) => {
            const a = (i / 7) * Math.PI * 2;
            return (
              <Ball
                key={i}
                s={[0.22, 0.16, 0.2]}
                p={[Math.sin(a) * 0.36, 0.07, Math.cos(a) * 0.36]}
                c={i % 2 ? STONE : STONE_DARK}
                detail={0}
              />
            );
          })}
          {[0, 1, 2].map((i) => (
            <Cyl
              key={i}
              s={[0.1, 0.62, 0.1]}
              p={[0, 0.1, 0]}
              r={[Math.PI / 2 - 0.25, (i / 3) * Math.PI * 2, 0]}
              c={i % 2 ? DARK_WOOD : WOOD}
            />
          ))}
          <group position={[0, 0.12, 0]}>
            <Flame h={0.62} frame={frame} seed={seed} glow={1 + night} halo={0.3 + night * 1.8} />
          </group>
          <group position={[0.12, 0.1, 0.06]}>
            <Flame h={0.36} frame={frame + 7} seed={seed + 3} glow={1 + night} halo={0} />
          </group>
        </group>
      );

    /* ---------- Everyday things (product stories) ---------- */

    case "desk":
      return (
        <group>
          <DeskTable top={0.74} w={1.4} dp={0.7} />
          <group position={[-0.12, 0.74, 0.02]} rotation={[0, Math.PI * 0.86, 0]}>
            <Laptop accent={theme.accent} glow={0.7 + night * 0.6} />
          </group>
          <Cyl s={[0.16, 0.02, 0.16]} p={[0.5, 0.75, -0.14]} c={INK2} />
          <Cyl s={[0.025, 0.36, 0.025]} p={[0.5, 0.93, -0.14]} c={INK2} />
          <group position={[0.5, 1.1, -0.14]} rotation={[0, 0, 0.9]}>
            <Cyl s={[0.025, 0.24, 0.025]} p={[0, 0.1, 0]} c={INK2} />
            <Cone s={[0.2, 0.14, 0.2]} p={[0, 0.24, 0]} c={theme.accent} o={{ glow: night * 0.4 }} />
          </group>
          <Cyl s={[0.09, 0.1, 0.09]} taper={0.85} p={[0.3, 0.79, 0.2]} c="#F4F0E8" />
          {night > 0 ? (
            <Halo p={[0.35, 1.0, 0.1]} size={1.0} color="#FFE2A0" strength={night * 0.35} />
          ) : null}
        </group>
      );
    case "sofa":
      return (
        <group>
          <Sofa h={0.42} c={mixHex(theme.accentAlt, "#6B7280", 0.45)} />
          <Box
            s={[0.36, 0.34, 0.12]}
            p={[-0.5, 0.6, -0.14]}
            r={[-0.2, 0.2, 0.1]}
            c={theme.accent}
            round={0.05}
          />
        </group>
      );
    case "bed":
      // Seen from the side: head on the left.
      return (
        <group position={[-0.42, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <Bed h={0.46} c={mixHex(theme.accent, "#FFFFFF", 0.15)} legs={0.85} feet={false} />
        </group>
      );
    case "package":
      return <Parcel s={[0.5, 0.38, 0.4]} p={[0, 0, 0]} accent={theme.accent} />;
    case "package-pile": {
      // A pyramid of parcels; `fill` stacks them up one at a time.
      const boxes: Array<{ s: V3; p: V3; r: number }> = [
        { s: [0.5, 0.36, 0.42], p: [-0.46, 0, 0], r: 0.06 },
        { s: [0.46, 0.4, 0.4], p: [0.06, 0, 0.03], r: -0.1 },
        { s: [0.42, 0.32, 0.4], p: [0.54, 0, -0.02], r: 0.14 },
        { s: [0.46, 0.34, 0.4], p: [-0.22, 0.38, 0], r: -0.12 },
        { s: [0.44, 0.3, 0.38], p: [0.3, 0.37, 0.02], r: 0.1 },
        { s: [0.4, 0.3, 0.36], p: [0.02, 0.7, 0], r: 0.2 },
        { s: [0.3, 0.24, 0.3], p: [0.04, 1.0, 0.01], r: -0.25 },
        { s: [0.24, 0.2, 0.24], p: [0.0, 1.24, 0], r: 0.3 },
      ];
      const n = Math.max(1, Math.round(boxes.length * fill));
      return (
        <group>
          {boxes.slice(0, n).map((b, i) => (
            <group key={i} rotation={[0, b.r, 0]}>
              <Parcel
                s={b.s}
                p={b.p}
                accent={i % 3 === 0 ? theme.accent : i % 3 === 1 ? theme.accentAlt : "#E6D3A8"}
              />
            </group>
          ))}
        </group>
      );
    }
    case "shopping-bags":
      return (
        <group>
          {[
            { x: -0.28, c: theme.accent, h: 0.5, r: 0.15 },
            { x: 0.02, c: "#F4F0E8", h: 0.58, r: -0.08 },
            { x: 0.3, c: theme.accentAlt, h: 0.44, r: 0.25 },
          ].map((b, i) => (
            <group key={i} position={[b.x, 0, i === 1 ? -0.06 : 0.04]} rotation={[0, b.r, 0]}>
              <Box s={[0.3, b.h, 0.14]} p={[0, b.h / 2, 0]} c={b.c} round={0.01} />
              <Box s={[0.3, 0.06, 0.142]} p={[0, b.h - 0.03, 0]} c={mixHex(b.c, "#000000", 0.12)} round={0} />
              <Ring s={[0.16, 0.2, 1]} tube={0.06} arc={Math.PI} p={[0, b.h, 0]} c={INK2} />
            </group>
          ))}
        </group>
      );
    case "shopping-cart":
      return (
        <group>
          {[-1, 1].flatMap((x) =>
            [-1, 1].map((z) => (
              <Cyl
                key={`${x}${z}`}
                s={[0.12, 0.04, 0.12]}
                r={[Math.PI / 2, 0, 0]}
                p={[x * 0.32, 0.06, z * 0.22]}
                c={INK2}
              />
            )),
          )}
          <Box s={[0.8, 0.03, 0.5]} p={[0, 0.16, 0]} c={STEEL} o={metal} />
          <Box s={[0.84, 0.035, 0.54]} p={[0, 0.5, 0]} c={STEEL} o={metal} />
          <Box
            s={[0.9, 0.035, 0.58]}
            p={[0, 0.9, 0]}
            c={STEEL}
            o={{ ...metal, opacity: 0.001 }}
            shadow={false}
          />
          {[-1, 1].map((x) => (
            <Box key={x} s={[0.03, 0.44, 0.56]} p={[x * 0.43, 0.7, 0]} c={STEEL} o={metal} />
          ))}
          {[-1, 1].map((z) => (
            <Box
              key={`f${z}`}
              s={[0.86, 0.44, 0.02]}
              p={[0, 0.7, z * 0.27]}
              c="#BFC8D2"
              o={{ opacity: 0.45 }}
            />
          ))}
          {[-0.3, -0.1, 0.1, 0.3].map((x) => (
            <Box key={x} s={[0.02, 0.44, 0.022]} p={[x, 0.7, 0.275]} c={STEEL} o={metal} />
          ))}
          {[-1, 1].flatMap((x) =>
            [-1, 1].map((z) => (
              <Box
                key={`l${x}${z}`}
                s={[0.03, 0.36, 0.03]}
                p={[x * 0.36, 0.33, z * 0.22]}
                c={STEEL}
                o={metal}
              />
            )),
          )}
          <Cyl s={[0.035, 0.6, 0.035]} r={[Math.PI / 2, 0, 0]} p={[-0.52, 1.0, 0]} c={theme.accent} />
          {[-1, 1].map((z) => (
            <Box
              key={`h${z}`}
              s={[0.14, 0.03, 0.03]}
              p={[-0.47, 0.96, z * 0.27]}
              r={[0, 0, -0.6]}
              c={STEEL}
              o={metal}
            />
          ))}
          <Parcel s={[0.3, 0.26, 0.28]} p={[-0.18, 0.52, 0]} accent={theme.accent} />
          <Box
            s={[0.2, 0.42, 0.2]}
            p={[0.18, 0.73, 0.02]}
            r={[0, 0.3, 0.1]}
            c={theme.accentAlt}
            round={0.02}
          />
          <Ball s={[0.2, 0.2, 0.2]} p={[0.02, 0.86, -0.08]} c="#E8743B" />
        </group>
      );
    case "speaker": {
      const beat = Math.abs(Math.sin(t * 5.2 + seed));
      return (
        <group>
          <Box s={[0.46, 0.96, 0.38]} p={[0, 0.48, 0]} c="#2B2E35" round={0.03} />
          <group position={[0, 0.34, 0.19]} scale={1 + beat * 0.05}>
            <Cyl s={[0.32, 0.03, 0.32]} r={[Math.PI / 2, 0, 0]} c="#4A4E57" />
            <Cyl s={[0.2, 0.05, 0.2]} r={[Math.PI / 2, 0, 0]} c="#1B1D22" />
            <Ball s={[0.09, 0.09, 0.05]} p={[0, 0, 0.02]} c={theme.accent} o={{ glow: 0.3 + beat * 0.4 }} />
          </group>
          <group position={[0, 0.74, 0.19]}>
            <Cyl s={[0.16, 0.03, 0.16]} r={[Math.PI / 2, 0, 0]} c="#4A4E57" />
            <Cyl s={[0.09, 0.045, 0.09]} r={[Math.PI / 2, 0, 0]} c="#1B1D22" />
          </group>
          <Box
            s={[0.1, 0.012, 0.01]}
            p={[0, 0.9, 0.192]}
            c={theme.accent}
            o={{ glow: 0.8, raw: true }}
            round={0}
          />
        </group>
      );
    }
    case "microphone":
      return (
        <group>
          <Cyl s={[0.4, 0.03, 0.4]} p={[0, 0.015, 0]} c={INK2} />
          <Cyl s={[0.03, 1.3, 0.03]} p={[0, 0.66, 0]} c="#6B7078" o={metal} />
          <group position={[0, 1.32, 0]} rotation={[0.5, 0, 0]}>
            <Cyl s={[0.05, 0.2, 0.05]} p={[0, 0.02, 0]} c={INK2} />
            <Ball s={[0.12, 0.14, 0.12]} p={[0, 0.17, 0]} c="#9AA3AE" o={metal} round />
            <Cyl s={[0.075, 0.02, 0.075]} p={[0, 0.11, 0]} c={theme.accent} />
          </group>
        </group>
      );
    case "camera": {
      const rec = Math.sin(t * 4) > 0 ? 1 : 0.15;
      return (
        <group>
          {[0, 1, 2].map((i) => {
            const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
            return (
              <group key={i} position={[0, 1.08, 0]} rotation={[0, a, 0]}>
                <Cyl s={[0.03, 1.14, 0.03]} p={[0, -0.53, 0.17]} r={[0.31, 0, 0]} c={INK2} />
              </group>
            );
          })}
          <Cyl s={[0.1, 0.08, 0.1]} p={[0, 1.1, 0]} c="#4A4E57" />
          <Box s={[0.34, 0.22, 0.2]} p={[0, 1.26, 0]} c="#2B2E35" round={0.02} />
          <Cyl s={[0.16, 0.14, 0.16]} r={[Math.PI / 2, 0, 0]} p={[0, 1.25, 0.16]} c="#3A3E46" />
          <Cyl
            s={[0.12, 0.15, 0.12]}
            r={[Math.PI / 2, 0, 0]}
            p={[0, 1.25, 0.165]}
            c="#7FB7E8"
            o={{ glow: 0.2 }}
          />
          <Box s={[0.08, 0.05, 0.1]} p={[-0.08, 1.39, 0]} c="#3A3E46" />
          <Ball s={0.035} p={[0.13, 1.33, 0.1]} c="#FF3B30" o={{ glow: rec, raw: true }} round />
        </group>
      );
    }
    case "tv": {
      const scr = screenTex(theme.accent);
      return (
        <group>
          <Box s={[1.5, 0.42, 0.42]} p={[0, 0.25, 0]} c={WOOD} round={0.02} />
          {[-0.37, 0.37].map((x) => (
            <Box key={x} s={[0.7, 0.3, 0.02]} p={[x, 0.25, 0.212]} c={DARK_WOOD} round={0.01} />
          ))}
          {[-1, 1].map((x) => (
            <Box key={`f${x}`} s={[0.06, 0.05, 0.36]} p={[x * 0.66, 0.025, 0]} c={INK2} round={0} />
          ))}
          <Box s={[0.36, 0.03, 0.2]} p={[0, 0.475, 0]} c={INK2} />
          <Box s={[0.08, 0.1, 0.05]} p={[0, 0.53, 0]} c={INK2} />
          <Box s={[1.36, 0.8, 0.05]} p={[0, 0.98, 0]} c="#1B1D22" round={0.015} />
          <M
            g={geom("unit-plane", () => new THREE.PlaneGeometry(1, 1))}
            s={[1.28, 0.72, 1]}
            p={[0, 0.98, 0.027]}
            c="#FFFFFF"
            o={{ map: scr, raw: true, glow: 0.35 + night * 0.6, glowColor: "#9FD0FF" }}
            shadow={false}
          />
          {night > 0 ? <Halo p={[0, 0.98, 0.2]} size={1.6} color="#8FC8FF" strength={night * 0.4} /> : null}
        </group>
      );
    }
    case "plant": {
      const sway = Math.sin(t * 1.1 + seed) * 0.04;
      return (
        <group>
          <Cyl s={[0.36, 0.36, 0.36]} taper={1.25} p={[0, 0.18, 0]} c="#C8704A" />
          <Cyl s={[0.42, 0.05, 0.42]} p={[0, 0.36, 0]} c="#B5603E" />
          <Cyl s={[0.36, 0.02, 0.36]} p={[0, 0.385, 0]} c="#4A3626" />
          <group position={[0, 0.38, 0]} rotation={[0, 0, sway]}>
            {Array.from({ length: 7 }, (_, i) => {
              const a = (i / 7) * Math.PI * 2 + 0.4;
              const tilt = 0.35 + (i % 3) * 0.16;
              const len = 0.55 + (i % 2) * 0.2;
              return (
                <group key={i} rotation={[0, a, 0]}>
                  <group rotation={[tilt, 0, 0]}>
                    <Ball
                      s={[0.16, len, 0.05]}
                      p={[0, len / 2, 0]}
                      c={i % 2 ? LEAF : LEAF_DARK}
                      detail={blocky ? 0 : 1}
                    />
                  </group>
                </group>
              );
            })}
            <Ball s={[0.14, 0.7, 0.05]} p={[0, 0.35, 0]} c={LEAF} detail={blocky ? 0 : 1} />
          </group>
        </group>
      );
    }
    case "lamp": {
      const glow = 0.35 + night * 0.9;
      return (
        <group>
          <Cyl s={[0.34, 0.04, 0.34]} p={[0, 0.02, 0]} c={INK2} />
          <Cyl s={[0.03, 1.36, 0.03]} p={[0, 0.7, 0]} c="#6B7078" o={metal} />
          <Frustum
            s={[0.46, 0.34, 0.46]}
            taper={0.62}
            p={[0, 1.5, 0]}
            c="#FFE9B8"
            o={{ glow, raw: night > 0 }}
          />
          <Halo p={[0, 1.45, 0]} size={1.9} color="#FFE2A0" strength={0.08 + night * 0.75} />
        </group>
      );
    }
    case "fridge":
      return (
        <group>
          <Box s={[0.8, 1.78, 0.68]} p={[0, 0.9, 0]} c="#E4E8EC" round={0.04} />
          <Box s={[0.76, 0.56, 0.02]} p={[0, 1.47, 0.342]} c="#F2F5F7" round={0.02} />
          <Box s={[0.76, 1.08, 0.02]} p={[0, 0.62, 0.342]} c="#F2F5F7" round={0.02} />
          <Box s={[0.03, 0.3, 0.035]} p={[-0.3, 1.42, 0.365]} c="#8E95A1" o={metal} />
          <Box s={[0.03, 0.44, 0.035]} p={[-0.3, 0.86, 0.365]} c="#8E95A1" o={metal} />
          <Box s={[0.12, 0.1, 0.004]} p={[0.18, 1.5, 0.354]} r={[0, 0, 0.1]} c={theme.accent} round={0} />
          <Box s={[0.1, 0.12, 0.004]} p={[0.05, 1.36, 0.354]} r={[0, 0, -0.12]} c="#FFE27A" round={0} />
        </group>
      );
    case "car": {
      const body = theme.accent;
      const dark = mixHex(body, "#000000", 0.22);
      return (
        <group>
          <Box s={[3.5, 0.6, 1.5]} p={[0, 0.58, 0]} c={body} round={0.14} o={{ metal: 0.2, rough: 0.35 }} />
          <Box
            s={[1.9, 0.56, 1.36]}
            p={[-0.15, 1.08, 0]}
            c={body}
            round={0.16}
            o={{ metal: 0.2, rough: 0.35 }}
          />
          {[-1, 1].map((z) => (
            <React.Fragment key={z}>
              <Box
                s={[0.74, 0.36, 0.02]}
                p={[-0.58, 1.1, z * 0.685]}
                c={GLASS}
                o={{ glow: night * 0.3 }}
                round={0.03}
              />
              <Box
                s={[0.74, 0.36, 0.02]}
                p={[0.28, 1.1, z * 0.685]}
                c={GLASS}
                o={{ glow: night * 0.3 }}
                round={0.03}
              />
              <Box s={[3.3, 0.06, 0.02]} p={[0, 0.5, z * 0.755]} c={dark} round={0} />
              {[-1.1, 1.1].map((x) => (
                <group key={x} position={[x, 0.32, z * 0.7]}>
                  <Cyl s={[0.64, 0.2, 0.64]} r={[Math.PI / 2, 0, 0]} c="#1F2126" />
                  <Cyl s={[0.34, 0.22, 0.34]} r={[Math.PI / 2, 0, 0]} c="#C9CED6" o={metal} />
                </group>
              ))}
            </React.Fragment>
          ))}
          <Box s={[0.02, 0.4, 1.2]} p={[0.8, 1.08, 0]} r={[0, 0, -0.25]} c={GLASS} round={0} />
          <Box s={[0.02, 0.4, 1.2]} p={[-1.1, 1.08, 0]} r={[0, 0, 0.25]} c={GLASS} round={0} />
          {[-1, 1].map((z) => (
            <React.Fragment key={`l${z}`}>
              <Ball
                s={[0.08, 0.16, 0.3]}
                p={[1.74, 0.64, z * 0.5]}
                c="#FFF4C2"
                o={{ glow: 0.4 + night * 1.2, raw: true }}
              />
              <Box
                s={[0.05, 0.12, 0.28]}
                p={[-1.74, 0.66, z * 0.5]}
                c="#E0443A"
                o={{ glow: 0.2 + night * 0.8, raw: true }}
                round={0.02}
              />
            </React.Fragment>
          ))}
          <Box s={[0.1, 0.14, 1.52]} p={[1.74, 0.4, 0]} c={dark} round={0.04} />
          <Box s={[0.1, 0.14, 1.52]} p={[-1.74, 0.4, 0]} c={dark} round={0.04} />
          {night > 0 ? <Halo p={[2.0, 0.64, 0]} size={1.6} color="#FFF0B0" strength={night * 0.5} /> : null}
        </group>
      );
    }
    case "bike": {
      const tube = (a: V3, b: V3, key: string, col = theme.accent, w = 0.035) => {
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const len = Math.hypot(dx, dy);
        return (
          <Cyl
            key={key}
            s={[w, len, w]}
            p={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]}
            r={[0, 0, Math.atan2(dy, dx) - Math.PI / 2]}
            c={col}
          />
        );
      };
      const rear: V3 = [-0.52, 0.34, 0];
      const front: V3 = [0.54, 0.34, 0];
      const crank: V3 = [-0.06, 0.32, 0];
      const seatTop: V3 = [-0.22, 0.8, 0];
      const head: V3 = [0.38, 0.82, 0];
      return (
        <group>
          {[rear, front].map((w, i) => (
            <group key={i} position={w}>
              <Ring s={0.68} tube={0.05} c="#1F2126" />
              <Ring s={0.6} tube={0.015} c="#C9CED6" o={metal} />
              {[0, 1, 2, 3].map((k) => (
                <Box
                  key={k}
                  s={[0.58, 0.008, 0.008]}
                  r={[0, 0, (k / 4) * Math.PI + t * 0]}
                  c="#C9CED6"
                  round={0}
                />
              ))}
              <Cyl s={[0.06, 0.06, 0.06]} r={[Math.PI / 2, 0, 0]} c="#6B7078" />
            </group>
          ))}
          {tube(rear, crank, "a")}
          {tube(crank, seatTop, "b")}
          {tube(rear, seatTop, "c", theme.accent, 0.025)}
          {tube(seatTop, head, "d")}
          {tube(crank, head, "e")}
          {tube(head, front, "f", "#6B7078", 0.03)}
          {tube(head, [0.36, 0.98, 0], "g", "#6B7078", 0.03)}
          <Cyl s={[0.03, 0.46, 0.03]} r={[Math.PI / 2, 0, 0]} p={[0.36, 0.98, 0]} c={INK2} />
          <Box s={[0.24, 0.05, 0.12]} p={[-0.24, 0.84, 0]} c={INK2} round={0.02} />
          <Cyl s={[0.14, 0.02, 0.14]} r={[Math.PI / 2, 0, 0]} p={crank} c="#6B7078" o={metal} />
          <Box s={[0.1, 0.02, 0.06]} p={[0.02, 0.22, 0.09]} c={INK2} round={0} />
          <Box s={[0.03, 0.34, 0.03]} p={[-0.2, 0.16, 0.12]} r={[0.35, 0, 0]} c="#6B7078" round={0} />
        </group>
      );
    }
    case "paper-pile": {
      // A leaning tower of paper; `fill` adds sheets.
      const total = 16;
      const n = Math.max(2, Math.round(total * fill));
      return (
        <group>
          {Array.from({ length: n }, (_, i) => {
            const r = Math.sin(i * 12.9898 + seed) * 43758.5453;
            const j = r - Math.floor(r);
            const lean = i * 0.006;
            return (
              <Box
                key={i}
                s={[0.36, 0.05, 0.28]}
                p={[lean + (j - 0.5) * 0.05, 0.027 + i * 0.054, (j - 0.5) * 0.03]}
                r={[0, (j - 0.5) * 0.5, 0]}
                c={i % 5 === 3 ? mixHex(theme.accent, "#FFFFFF", 0.6) : i % 2 ? "#FBFBF8" : "#ECE9E0"}
                round={0.004}
              />
            );
          })}
          <Box
            s={[0.3, 0.004, 0.22]}
            p={[n * 0.006 + 0.03, 0.054 * n + 0.006, 0.02]}
            r={[0, 0.45, 0]}
            c="#FFFFFF"
            round={0}
          />
          <Box s={[0.3, 0.004, 0.22]} p={[0.3, 0.004, 0.16]} r={[0, -0.7, 0]} c="#FBFBF8" round={0} />
        </group>
      );
    }
    case "trash-bin":
      return (
        <group>
          <Cyl s={[0.4, 0.6, 0.4]} taper={1.22} p={[0, 0.3, 0]} c="#6B7480" />
          <Cyl s={[0.5, 0.04, 0.5]} p={[0, 0.6, 0]} c="#565E69" />
          {[
            [-0.08, 0.66, 0.02, 0.16],
            [0.08, 0.68, -0.04, 0.14],
            [0.02, 0.74, 0.06, 0.12],
          ].map(([x, y, z, d], i) => (
            <Ball
              key={i}
              s={d!}
              p={[x!, y!, z!]}
              c={i === 1 ? mixHex(theme.accent, "#FFFFFF", 0.5) : "#F4F0E8"}
              detail={0}
            />
          ))}
          <Ball s={0.13} p={[0.34, 0.065, 0.14]} c="#F4F0E8" detail={0} />
        </group>
      );
    case "whiteboard":
      return (
        <group>
          {[-1, 1].map((x) => (
            <React.Fragment key={x}>
              <Box s={[0.05, 1.8, 0.05]} p={[x * 0.72, 0.9, 0]} c="#8E95A1" o={metal} />
              <Box s={[0.06, 0.05, 0.5]} p={[x * 0.72, 0.025, 0]} c="#8E95A1" o={metal} />
            </React.Fragment>
          ))}
          <Box s={[1.5, 0.98, 0.04]} p={[0, 1.24, 0]} c="#C9CED6" round={0.01} />
          <Box s={[1.42, 0.9, 0.045]} p={[0, 1.24, 0]} c="#FDFDFB" round={0} />
          {[0, 1, 2].map((i) => (
            <React.Fragment key={i}>
              <Box
                s={[0.09, 0.09, 0.05]}
                p={[-0.54, 1.5 - i * 0.22, 0]}
                c={i < 2 ? theme.accent : "#C9CED6"}
                round={0.01}
              />
              <Box
                s={[0.66 - i * 0.12, 0.035, 0.05]}
                p={[-0.1 - i * 0.06, 1.5 - i * 0.22, 0]}
                c="#3A3E46"
                round={0}
              />
            </React.Fragment>
          ))}
          <Box s={[0.4, 0.03, 0.05]} p={[0.42, 0.92, 0]} r={[0, 0, 0.5]} c={theme.accentAlt} round={0} />
          <Box s={[1.42, 0.04, 0.1]} p={[0, 0.76, 0.04]} c="#C9CED6" />
          <Box s={[0.14, 0.03, 0.03]} p={[0.3, 0.795, 0.05]} c={theme.accent} round={0} />
        </group>
      );
    case "dumbbells":
      return (
        <group>
          {[
            { x: -0.22, z: 0.04, r: 0.3, k: 1 },
            { x: 0.2, z: -0.05, r: -0.2, k: 0.8 },
          ].map((b, i) => (
            <group key={i} position={[b.x, 0.11 * b.k, b.z]} rotation={[0, b.r, 0]} scale={b.k}>
              <Cyl s={[0.05, 0.36, 0.05]} r={[Math.PI / 2, 0, 0]} c="#9AA3AE" o={metal} />
              {[-1, 1].map((k) => (
                <Cyl
                  key={k}
                  s={[0.22, 0.1, 0.22]}
                  r={[Math.PI / 2, 0, 0]}
                  p={[0, 0, k * 0.17]}
                  c={i ? theme.accent : "#2B2E35"}
                  seg={look === "lowpoly" ? 6 : 16}
                />
              ))}
            </group>
          ))}
        </group>
      );
  }
};

/** A cardboard parcel with tape and a label, base centre at `p`. */
const Parcel: React.FC<{ s: V3; p: V3; accent: string }> = ({ s, p, accent }) => (
  <group position={[p[0], p[1] + s[1] / 2, p[2]]}>
    <Box s={s} c="#C99A5B" round={0.012} />
    <Box s={[s[0] * 0.16, s[1] + 0.004, s[2] + 0.004]} c="#E6D3A8" round={0} />
    <Box s={[s[0] + 0.004, s[1] * 0.02 + 0.01, s[2] + 0.004]} p={[0, s[1] * 0.3, 0]} c="#B58548" round={0} />
    <Box
      s={[s[0] * 0.3, s[1] * 0.3, 0.006]}
      p={[s[0] * 0.26, -s[1] * 0.12, s[2] / 2]}
      c="#F8F4E6"
      round={0}
    />
    <Box
      s={[s[0] * 0.2, s[1] * 0.06, 0.008]}
      p={[s[0] * 0.26, -s[1] * 0.06, s[2] / 2]}
      c={accent}
      round={0}
    />
  </group>
);

export const SceneItem: React.FC<{
  kind: SceneProp;
  frame: number;
  fps: number;
  seed: number;
  theme: Theme;
  time: TimeOfDay;
  fill?: number;
}> = ({ kind, frame, fps, seed, theme, time, fill = 1 }) => {
  const night = time === "night" ? 1 : time === "sunset" ? 0.4 : 0;
  return (
    <Item
      kind={kind}
      c={{ frame, fps, seed, theme, night, t: frame / fps, fill: Math.max(0, Math.min(1, fill)) }}
    />
  );
};
