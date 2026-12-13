/**
 * Indoor sets (and the moon). Rooms are wide (back wall spans the 16:9 frame), walls and ceilings are
 * "shell" (they receive shadows but never block the key light). The centre of the back wall carries
 * the place's signature for 9:16.
 */
import { C } from "../palette";
import {
  banner,
  bookshelf,
  chair,
  column,
  crate,
  flame,
  hill,
  mixc,
  mountain,
  pottedPlant,
  rock,
  rug,
  screen,
  shade,
  skyline,
  table,
  wallClock,
} from "../parts";
import type { ShapeKit } from "../builder";
import type { SetCtx, SetRecipe } from "../types";
import { awayFromStage, n2, smooth } from "./common";

/** Back wall at z with optional height, plus side walls and a ceiling (all shell). */
function room(
  k: ShapeKit,
  z: number,
  h: number,
  wall: string,
  o: { ceiling?: string | null; sideX?: number; skirting?: string } = {},
): void {
  const sx = o.sideX ?? 16;
  k.box(0, 0, z - 0.2, sx * 2 + 1, h, 0.4, wall, { shell: true });
  for (const s of [-1, 1]) k.box(s * sx, 0, z + 9, 0.4, h, 18, shade(wall, 0.92), { shell: true });
  if (o.skirting) k.box(0, 0, z + 0.01, sx * 2, 0.14, 0.05, o.skirting, { shell: true });
  if (o.ceiling) k.box(0, h, z + 9, sx * 2 + 1, 0.2, 18.4, o.ceiling, { shell: true, noAo: true });
}

/** Ceiling light panel (glows when lit, pale otherwise). */
function ceilingLight(k: ShapeKit, c: SetCtx, x: number, y: number, z: number, w = 1.2, d = 0.5): void {
  k.box(x, y - 0.06, z, w, 0.06, d, c.lit ? "#FFF4DA" : "#F4F2EC", { glow: true, noAo: true });
  if (c.lit) c.out.halos.push({ x, y: y - 0.15, z, size: 2.2, color: "#FFE8C0", strength: 0.35 });
}

/** Window in a back wall: frame, mullions, the sky colour (or the night) behind. */
function backWindow(
  k: ShapeKit,
  c: SetCtx,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  frame: string,
  arch = false,
): void {
  const sky = c.time === "day" ? "#BFE3F7" : c.time === "sunset" ? "#F4A57A" : "#1E2C58";
  k.quad(x, y + h / 2, z + 0.02, w, h, sky, { glow: true });
  if (c.time === "night")
    c.out.halos.push({
      x: x + w * 0.2,
      y: y + h * 0.7,
      z: z + 0.05,
      size: 0.25,
      color: "#FFFFFF",
      strength: 0.5,
    });
  k.boxC(x, y + h / 2, z + 0.05, 0.08, h, 0.06, frame, { noAo: true, shell: true });
  k.boxC(x, y + h * 0.55, z + 0.05, w, 0.08, 0.06, frame, { noAo: true, shell: true });
  for (const s of [-1, 1])
    k.boxC(x + (s * w) / 2, y + h / 2, z + 0.05, 0.14, h + 0.14, 0.08, frame, { noAo: true, shell: true });
  k.boxC(x, y, z + 0.08, w + 0.3, 0.12, 0.2, frame, { noAo: true, shell: true });
  if (arch) k.arch(x, y + h, z + 0.05, w / 2, 0.16, 0.1, frame, { shell: true });
  else k.boxC(x, y + h, z + 0.05, w + 0.14, 0.14, 0.08, frame, { noAo: true, shell: true });
}

/* ---------------- palace throne hall ---------------- */

export const palace: SetRecipe = (k, c) => {
  const sw = c.sw;
  const wallZ = -7.2;
  const gold = C.gold;
  room(k, wallZ, 9, "#E9DCC4", { skirting: "#B8A078" });
  // Throne niche: arch in the back wall with a curtain in theme colour.
  k.box(0, 0, wallZ + 0.05, 2.8, 4.6, 0.2, "#5B2C83", { shell: true });
  k.arch(0, 4.6, wallZ + 0.15, 1.4, 0.28, 0.3, gold, { shell: true });
  for (const s of [-1, 1]) k.box(s * 1.52, 0, wallZ + 0.2, 0.24, 4.6, 0.3, gold, { shell: true });
  // Dais steps.
  for (let i = 0; i < 3; i++)
    k.box(
      0,
      i * 0.22,
      wallZ + 1.9 - i * 0.45,
      6.4 - i * 0.9,
      0.22,
      2.6 - i * 0.6,
      i % 2 ? "#D9CBB0" : "#E6D8BE",
    );
  // Banners either side of the niche, then tall arched windows.
  for (const s of [-1, 1]) {
    banner(k, c, s * 3.4, 6.6, wallZ, 1.1, 3.8, c.theme.accent, true);
    backWindow(k, c, s * 6, 2.2, wallZ, 1.8, 4.6, gold, true);
    banner(k, c, s * 8.6, 6.6, wallZ, 1.1, 3.8, c.theme.accentAlt, true);
    backWindow(k, c, s * 11.4, 2.2, wallZ, 1.8, 4.6, gold, true);
    // Two rows of columns framing the hall.
    for (const [x, z] of [
      [s * (sw + 1.6), -2.6],
      [s * (sw + 1.6), -5.6],
      [s * (sw + 4.8), -1.2],
      [s * (sw + 4.8), -4.6],
    ] as const) {
      column(k, x, z, 7, 0.36, C.marble);
      k.box(x, 6.45, z, 0.95, 0.12, 0.95, gold, { noAo: true });
    }
    // Braziers by the dais.
    k.cyl(s * 2.9, 0, wallZ + 2.4, 0.22, 0.9, "#6E5A3A", { top: 0.6 });
    k.cyl(s * 2.9, 0.9, wallZ + 2.4, 0.38, 0.22, gold, { top: 1.3 });
    flame(k, c, s * 2.9, 1.12, wallZ + 2.4, 0.42, s < 0);
  }
  // Chandeliers.
  for (const x of [-3.4, 3.4]) {
    k.rod([x, 9, -3.6], [x, 5.4, -3.6], 0.02, "#5A4A3A");
    k.cyl(x, 5.0, -3.6, 0.9, 0.12, gold, { noAo: true, top: 1 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.box(
        x + Math.cos(a) * 0.8,
        5.12,
        -3.6 + Math.sin(a) * 0.8,
        0.06,
        0.18,
        0.06,
        c.lit ? "#FFE9B0" : "#F2EEE0",
        { glow: c.lit, noAo: true },
      );
      if (c.lit)
        c.out.halos.push({
          x: x + Math.cos(a) * 0.8,
          y: 5.34,
          z: -3.6 + Math.sin(a) * 0.8,
          size: 0.8,
          color: "#FFC870",
          strength: 0.6,
        });
    }
  }
  return {
    ground: {
      tile: [1.2, 1.2],
      mode: "cell",
      color: (x, z, ix, iz) => {
        // Red carpet down the middle with gold edges, marble checker elsewhere.
        if (Math.abs(x) < 0.75 && z > wallZ && z < 1.2)
          return Math.abs(x) > 0.62 ? gold : shade("#A8242E", 1 + n2("cp", x, z, 0.8) * 0.03);
        return (ix + iz) % 2 ? "#F1ECE2" : "#CFC3AE";
      },
    },
  };
};

/* ---------------- office ---------------- */

export const office: SetRecipe = (k, c) => {
  const sw = c.sw;
  const wallZ = -6.4;
  const H = 3.9;
  // Glass curtain wall: mullions only, the city outside.
  k.box(0, 0, wallZ, 33, 0.5, 0.3, "#5A6070", { shell: true });
  k.box(0, H - 0.35, wallZ, 33, 0.35, 0.3, "#5A6070", { shell: true });
  for (let x = -16; x <= 16; x += 2.2)
    k.box(x, 0.5, wallZ, 0.1, H - 0.85, 0.12, "#6A7080", { shell: true, noAo: true });
  k.box(0, 1.1, wallZ + 0.02, 33, 0.06, 0.08, "#6A7080", { shell: true, noAo: true });
  for (const s of [-1, 1]) k.box(s * 16, 0, wallZ + 9, 0.4, H, 18, "#E8E6E2", { shell: true });
  k.box(0, H, wallZ + 9, 33, 0.2, 18.4, "#ECEBE8", { shell: true, noAo: true });
  for (const x of [-4.8, -1.6, 1.6, 4.8]) for (const z of [-1, -4]) ceilingLight(k, c, x, H, z, 1.2, 0.6);
  // City outside.
  skyline(k, c, -70, 70, -26, 14, 48, ["#8C9AB0", "#A0AEC0", "#7A889E", "#B0B8C6"], "off");
  // A pillar with a presentation screen, centre-left of the back.
  k.box(-2.6, 0, wallZ + 0.6, 1.0, H, 0.8, "#D8D6D2", { shell: true });
  screen(k, -2.6, 1.2, wallZ + 1.02, 0.86, 0.55, c.theme.accent);
  // Desks with monitors and chairs (sides), plants, cooler.
  for (const s of [-1, 1]) {
    for (const [dx, dz] of [
      [sw + 1.4, -2.8],
      [sw + 4.4, -2.8],
      [sw + 1.4, -5],
      [sw + 4.4, -5],
      [sw + 7.4, -3.6],
    ] as const) {
      const x = s * dx;
      table(k, x, dz, 1.6, 0.8, 0.74, "#F2F0EC", "#8A8E94");
      screen(k, x - 0.2, 0.76, dz - 0.15, 0.62, 0.38, c.lit ? "#9AD0FF" : "#5A8ACA");
      k.box(x + 0.45, 0.74, dz + 0.1, 0.42, 0.02, 0.16, "#3A3E44", { noAo: true });
      chair(k, x, dz + 0.75, "#3A4458", Math.PI);
    }
    pottedPlant(k, s * (sw + 0.8), -5.6, 1.5, "#E8E4DC");
  }
  pottedPlant(k, 1.9, -5.7, 1.7, "#3A3E44");
  k.box(3.1, 0, -5.9, 0.36, 1.05, 0.36, "#E8EAEC");
  k.cyl(3.1, 1.05, -5.9, 0.15, 0.4, "#8CC8F0", { top: 0.9 });
  return {
    ground: {
      tile: [0.6, 0.6],
      mode: "cell",
      color: (_x, _z, ix, iz) =>
        shade((ix + iz) % 2 ? "#6E7A8A" : "#667282", 1 + ((ix * 13 + iz * 7) % 5) * 0.01),
    },
  };
};

/* ---------------- classroom ---------------- */

export const classroom: SetRecipe = (k, c) => {
  const sw = c.sw;
  const wallZ = -5.6;
  const H = 4;
  room(k, wallZ, H, "#F1E7C9", { ceiling: "#F4F0E6", skirting: "#8A6A48" });
  k.box(0, 0, wallZ + 0.03, 33, 1.0, 0.06, "#6E9A7A", { shell: true });
  for (const x of [-3.6, 0, 3.6]) ceilingLight(k, c, x, H, -2.8, 1.4, 0.5);
  // Chalkboard with chalk writing.
  const bw = 5.2;
  k.box(0, 0.95, wallZ + 0.08, bw + 0.3, 2.0, 0.08, "#8A6A48", { shell: true });
  k.box(0, 1.05, wallZ + 0.13, bw, 1.8, 0.04, "#2F5A44", { shell: true, noAo: true });
  k.box(0, 0.98, wallZ + 0.25, bw, 0.05, 0.2, "#8A6A48", { noAo: true });
  const chalk = "#EDEFE6";
  const lines: [number, number, number][] = [
    [-2.2, 2.45, 1.4],
    [-2.2, 2.2, 1.0],
    [-2.2, 1.95, 1.6],
    [0.6, 2.4, 1.0],
    [0.6, 1.6, 1.6],
  ];
  lines.forEach(([x, y, w]) =>
    k.box(x + w / 2, y, wallZ + 0.16, w, 0.035, 0.01, chalk, { noAo: true, shell: true }),
  );
  // A chalk diagram: triangle and a circle.
  k.rod([0.7, 1.85, wallZ + 0.16], [1.5, 2.3, wallZ + 0.16], 0.015, chalk);
  k.rod([1.5, 2.3, wallZ + 0.16], [2.1, 1.85, wallZ + 0.16], 0.015, chalk);
  k.rod([0.7, 1.85, wallZ + 0.16], [2.1, 1.85, wallZ + 0.16], 0.015, chalk);
  k.arch(-1.4, 1.5, wallZ + 0.16, 0.22, 0.03, 0.01, chalk, { shell: true });
  wallClock(k, c, 0, 3.35, wallZ + 0.1, 0.28);
  // Teacher's desk, globe, books.
  table(k, 0.4, wallZ + 1.4, 1.8, 0.8, 0.8, "#9A6A3E", "#6E4A2B");
  k.box(0.4, 0, wallZ + 1.4, 1.7, 0.7, 0.05, "#8A5A34");
  k.cyl(-0.1, 0.8, wallZ + 1.3, 0.08, 0.15, "#6E4A2B");
  k.blob(-0.1, 0.94, wallZ + 1.3, 0.34, 0.34, 0.34, "#4A8AC8", { noAo: true });
  k.box(0.9, 0.8, wallZ + 1.4, 0.4, 0.12, 0.28, "#C8402E", { noAo: true });
  k.box(0.9, 0.92, wallZ + 1.4, 0.36, 0.08, 0.26, "#3A6EA5", { noAo: true });
  // Windows on both sides of the board, posters, map.
  for (const s of [-1, 1]) {
    backWindow(k, c, s * 5.8, 1.15, wallZ, 1.8, 2.2, "#F4F0E6");
    backWindow(k, c, s * 8.6, 1.15, wallZ, 1.8, 2.2, "#F4F0E6");
    k.box(s * 3.6, 1.6, wallZ + 0.05, 0.8, 1.0, 0.03, s < 0 ? c.theme.accent : c.theme.accentAlt, {
      shell: true,
      noAo: true,
    });
    k.box(s * 3.6, 1.75, wallZ + 0.07, 0.56, 0.08, 0.01, C.white, { shell: true, noAo: true });
    // Student desks in rows at the sides.
    for (let r = 0; r < 3; r++)
      for (let q = 0; q < 2; q++) {
        const x = s * (sw + 1.2 + q * 1.6);
        const z = -1.6 - r * 1.4;
        table(k, x, z, 1.1, 0.6, 0.7, "#C49A64", "#5A5E66");
        chair(k, x, z + 0.55, "#4A7AB0", 0);
      }
    bookshelf(k, s * 11.8, wallZ + 0.3, 2.4, 2.2, C.wood, `cb${s}`);
  }
  // Alphabet strip.
  for (let i = 0; i < 14; i++)
    k.box(
      -6.5 + i * 1.0,
      3.3,
      wallZ + 0.04,
      0.8,
      0.3,
      0.02,
      ["#E05A4A", "#E8B040", "#4E9A4A", "#3A7AC8"][i % 4] as string,
      { shell: true, noAo: true },
    );
  return {
    ground: {
      tile: [0.22, 2.2],
      mode: "cell",
      color: (_x, _z, ix, iz) =>
        shade("#B98A58", 0.9 + ((((ix * 7 + Math.floor(iz + ix * 0.5)) % 5) + 5) % 5) * 0.035),
    },
  };
};

/* ---------------- lab ---------------- */

export const lab: SetRecipe = (k, c) => {
  const sw = c.sw;
  const wallZ = -6;
  const H = 4.2;
  room(k, wallZ, H, "#E6EEF0", { ceiling: "#F2F4F4", skirting: "#7A8A90" });
  k.box(0, 1.25, wallZ + 0.03, 33, 0.16, 0.05, c.theme.accentAlt, { shell: true, noAo: true });
  for (const x of [-4, 0, 4]) ceilingLight(k, c, x, H, -3, 1.4, 0.5);
  // Reactor tube at the back centre: glowing liquid, bubbles, rings.
  const liquid = c.theme.accentAlt;
  k.cyl(0, 0, wallZ + 1.4, 0.9, 0.5, "#5A6470");
  k.cyl(0, 0.5, wallZ + 1.4, 0.62, 2.4, mixc(liquid, "#FFFFFF", 0.25), { glow: true });
  for (const y of [0.5, 1.7, 2.9]) k.cyl(0, y - 0.06, wallZ + 1.4, 0.7, 0.12, "#8A96A2", { noAo: true });
  k.cyl(0, 2.9, wallZ + 1.4, 0.9, 0.4, "#5A6470");
  k.rod([0, 3.3, wallZ + 1.4], [0, H, wallZ + 1.4], 0.18, "#7A8690");
  c.out.halos.push({ x: 0, y: 1.7, z: wallZ + 2.1, size: 3.6, color: liquid, strength: c.lit ? 0.55 : 0.3 });
  c.out.dyn.push({
    key: "bubbles",
    build: (kk) => {
      for (let i = 0; i < 6; i++)
        kk.blob(Math.sin(i * 2.3) * 0.3, i * 0.4, Math.cos(i * 1.7) * 0.3, 0.1, 0.1, 0.1, "#FFFFFF", {
          glow: true,
        });
    },
    at: (t) => ({ p: [0, 0.55 + ((t * 0.5) % 0.4), wallZ + 1.4] }),
    cast: false,
  });
  // Pipes along the wall.
  for (const s of [-1, 1]) {
    k.rod([s * 0.9, 3.0, wallZ + 1.4], [s * 2.2, 3.0, wallZ + 0.3], 0.08, "#8A96A2");
    k.rod([s * 2.2, 3.0, wallZ + 0.3], [s * 14, 3.0, wallZ + 0.3], 0.08, "#8A96A2");
    k.rod([s * 2.2, 0, wallZ + 0.45], [s * 2.2, 3.0, wallZ + 0.45], 0.06, "#B05A3A");
  }
  // Benches with glassware (glowing liquids), monitors, shelves.
  const colors = ["#5AE0A0", "#F06AB0", "#6AB0F0", "#F0C05A"];
  for (const s of [-1, 1]) {
    for (const [bx, bz] of [
      [sw + 1.7, -2.9],
      [sw + 5.2, -2.9],
      [sw + 3.4, -5],
    ] as const) {
      const x = s * bx;
      k.box(x, 0, bz, 2.4, 0.86, 0.9, "#D8DEE2");
      k.box(x, 0.86, bz, 2.5, 0.06, 1.0, "#2E3438", { noAo: true });
      for (let i = 0; i < 4; i++) {
        const fx = x - 0.9 + i * 0.55;
        const col = colors[(i + (s > 0 ? 1 : 0)) % colors.length] as string;
        if (i % 2) {
          k.blob(fx, 0.92, bz, 0.26, 0.26, 0.26, col, { glow: true });
          k.cyl(fx, 1.14, bz, 0.05, 0.22, "#DDEEF2", { noAo: true });
        } else {
          k.cyl(fx, 0.92, bz, 0.07, 0.34, col, { glow: true });
          k.cyl(fx, 1.24, bz, 0.075, 0.08, "#DDEEF2", { noAo: true });
        }
      }
      screen(k, x + 1.0, 0.92, bz - 0.3, 0.5, 0.34, "#7AE0C8");
    }
    // Shelves with bottles on the back wall.
    for (let r = 0; r < 3; r++) {
      const y = 1.6 + r * 0.6;
      k.box(s * 4.6, y, wallZ + 0.2, 3.2, 0.05, 0.36, "#9AA6AE", { noAo: true });
      for (let i = 0; i < 6; i++)
        k.cyl(
          s * 4.6 - 1.3 + i * 0.52,
          y + 0.05,
          wallZ + 0.2,
          0.08,
          0.26 + (i % 3) * 0.06,
          colors[(i + r) % colors.length] as string,
          { glow: i % 2 === 0, noAo: true },
        );
    }
    // Blinking warning light.
    const bx = s * 2.3;
    c.out.dyn.push({
      key: `blink${s}`,
      build: (kk) => kk.dome(0, 0, 0, 0.12, "#FF5A3A", { glow: true }),
      at: (t) => ({ p: [bx, 3.6, wallZ + 0.25], visible: Math.floor(t * 1.6 + (s > 0 ? 0.5 : 0)) % 2 === 0 }),
      cast: false,
    });
  }
  return {
    ground: {
      tile: [0.7, 0.7],
      mode: "cell",
      color: (_x, _z, ix, iz) => ((ix + iz) % 2 ? "#E4E8EA" : "#D2D8DC"),
    },
  };
};

/* ---------------- factory ---------------- */

export const factory: SetRecipe = (k, c) => {
  const sw = c.sw;
  const wallZ = -9;
  const H = 10;
  room(k, wallZ, H, "#A8604A", { sideX: 18 });
  // Brick courses.
  for (let y = 0.4; y < H; y += 0.9)
    k.box(0, y, wallZ + 0.02, 37, 0.05, 0.04, "#8E4E3C", { shell: true, noAo: true });
  // High windows.
  for (let x = -15; x <= 15; x += 3.6) backWindow(k, c, x, 6.2, wallZ, 2.4, 2.6, "#4A5058");
  // Roof trusses.
  for (const z of [-2, -6]) k.box(0, 8.8, z, 37, 0.4, 0.3, "#5A626C", { shell: true, noAo: true });
  // Conveyor belt across the back with moving crates.
  const cz = -4.6;
  k.box(0, 0.75, cz, 40, 0.22, 1.2, "#3A3E44", { noAo: true });
  for (let x = -19; x <= 19; x += 2.5) {
    k.box(x, 0, cz - 0.5, 0.12, 0.75, 0.12, "#5A626C");
    k.box(x, 0, cz + 0.5, 0.12, 0.75, 0.12, "#5A626C");
  }
  for (let i = 0; i < 9; i++) {
    c.out.dyn.push({
      key: `box${i}`,
      build: (kk) => {
        kk.box(0, 0, 0, 0.7, 0.55, 0.7, i % 3 ? "#C89A5A" : c.theme.accent);
        kk.box(0, 0.25, 0.351, 0.68, 0.08, 0.01, "#8E6A3A", { noAo: true });
      },
      at: (t) => {
        const span = 40;
        const x = ((((i * 4.4 + t * 1.1) % span) + span) % span) - span / 2;
        return { p: [x, 0.97, cz] };
      },
    });
  }
  // Press machine with a moving piston (left), boiler tanks (right), gears on the wall.
  const px = -3.2;
  k.box(px, 0, -6.8, 2.2, 0.8, 1.6, "#E0A93A");
  for (const s of [-1, 1]) k.box(px + s * 0.95, 0.8, -6.8, 0.3, 3.4, 1.4, "#E0A93A");
  k.box(px, 4.2, -6.8, 2.2, 0.8, 1.6, "#E0A93A");
  for (let i = 0; i < 6; i++)
    k.box(px - 1.1 + i * 0.44, 0.8, -6.0, 0.22, 0.12, 0.02, i % 2 ? "#2A2A2A" : "#F2C43A", { noAo: true });
  c.out.dyn.push({
    key: "piston",
    build: (kk) => {
      kk.box(0, 0, 0, 1.3, 0.4, 1.0, "#8A96A2");
      kk.box(0, 0.4, 0, 0.3, 2.4, 0.3, "#B0BAC4");
    },
    at: (t) => {
      const ph = (t * 0.6) % 1;
      const y = ph < 0.2 ? 1.6 - (ph / 0.2) * 0.7 : 0.9 + ((ph - 0.2) / 0.8) * 0.7;
      return { p: [px, y, -6.8] };
    },
  });
  for (const [x, r, h] of [
    [3.2, 1.1, 4.5],
    [5.6, 0.9, 3.8],
  ] as const) {
    k.cyl(x, 0, -6.9, r, h, "#7A8A96", { sides: k.look === "lowpoly" ? 9 : 22 });
    k.dome(x, h, -6.9, r, "#6A7A86");
    for (const y of [0.8, h - 0.6]) k.cyl(x, y, -6.9, r + 0.04, 0.1, "#5A6670", { noAo: true });
  }
  k.rod([3.2, 4.8, -6.9], [3.2, 7, -6.9], 0.16, "#7A8A96");
  k.rod([3.2, 7, -6.9], [-12, 7, -6.9], 0.16, "#7A8A96");
  for (const [gx, gy, r, sp] of [
    [0.4, 3.6, 1.1, 0.5],
    [1.95, 4.75, 0.7, -0.78],
  ] as const) {
    c.out.dyn.push({
      key: `gear${gx}`,
      build: (kk) => gear(kk, r, "#6E7A86"),
      at: (t) => ({ p: [gx, gy, wallZ + 0.3], r: [0, 0, t * sp] }),
      cast: false,
    });
  }
  // Steel I-beams framing the stage; hazard stripes; industrial lamps.
  for (const s of [-1, 1]) {
    for (const x of [s * (sw + 1.4), s * (sw + 7)]) {
      k.box(x, 0, -2.2, 0.3, 8.8, 0.3, "#3E6E9A");
      k.box(x, 0, -2.2, 0.6, 0.12, 0.5, "#3E6E9A", { noAo: true });
    }
    crate(k, s * (sw + 2.6), -2.2, 0.8);
    crate(k, s * (sw + 3.5), -2.6, 0.8);
    crate(k, s * (sw + 3.0), -2.4, 0.7, 0.8);
    k.cyl(s * (sw + 4.8), 0, -1.6, 0.35, 0.95, s < 0 ? "#3A6EA0" : "#C8402E");
  }
  for (const x of [-3, 3]) {
    k.rod([x, 8.8, -3], [x, 5.6, -3], 0.02, "#3A3E44");
    k.cone(x, 5.0, -3, 0.5, 0.6, "#3E6E9A", { noAo: true });
    k.box(x, 4.98, -3, 0.3, 0.08, 0.3, c.lit ? "#FFE6B0" : "#F2EEE0", { glow: true, noAo: true });
    c.out.halos.push({
      x,
      y: 4.9,
      z: -3,
      size: c.lit ? 3 : 1.6,
      color: "#FFE0A8",
      strength: c.lit ? 0.5 : 0.25,
    });
  }
  return {
    ground: {
      tile: [2, 2],
      mode: "cell",
      color: (x, z, ix, iz) => {
        if (z < -3.0 && z > -3.3) return Math.floor(x * 1.6) % 2 === 0 ? "#F2C43A" : "#2A2A2A";
        return shade("#9A9894", 0.95 + ((ix * 5 + iz * 3) % 4) * 0.025 + n2("cf", x, z, 0.4) * 0.02);
      },
    },
  };
};

/** A gear in the xy plane around the origin. */
function gear(k: ShapeKit, r: number, color: string): void {
  k.cyl(0, -0.08, 0, r * 0.82, 0.16, color, { rx: Math.PI / 2, sides: k.look === "lowpoly" ? 10 : 24 });
  k.cyl(0, -0.1, 0, r * 0.25, 0.2, shade(color, 0.7), { rx: Math.PI / 2, sides: 10 });
  const n = Math.max(8, Math.round(r * 10));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    k.boxC(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, 0, r * 0.22, r * 0.22, 0.16, color, {
      rz: a,
      noAo: true,
    });
  }
}

/* ---------------- home living room ---------------- */

export const home: SetRecipe = (k, c) => {
  const sw = c.sw;
  const wallZ = -4.8;
  const H = 3.3;
  room(k, wallZ, H, "#E8C9A0", { ceiling: "#F4EEE4", skirting: "#F4F0E8" });
  k.box(0, 0, wallZ + 0.03, 33, 1.0, 0.05, "#C9A27A", { shell: true });
  k.box(0, 1.0, wallZ + 0.05, 33, 0.06, 0.06, "#F4F0E8", { shell: true, noAo: true });
  // Window with curtains, right of centre.
  backWindow(k, c, 2.3, 1.1, wallZ, 1.6, 1.6, "#F4F0E8");
  for (const s of [-1, 1])
    k.box(2.3 + s * 1.05, 0.6, wallZ + 0.15, 0.4, 2.3, 0.08, c.theme.accentAlt, { shell: true });
  k.rod([1.0, 2.95, wallZ + 0.18], [3.6, 2.95, wallZ + 0.18], 0.025, "#6E4A2B");
  // Pictures in frames.
  for (const [x, y, w, h, col] of [
    [-1.6, 1.7, 0.9, 0.7, c.theme.accent],
    [-0.45, 1.9, 0.5, 0.6, "#4E8AB0"],
    [-2.6, 2.05, 0.5, 0.4, "#E0B040"],
  ] as const) {
    k.box(x, y, wallZ + 0.04, w + 0.1, h + 0.1, 0.04, "#6E4A2B", { shell: true, noAo: true });
    k.box(x, y + 0.05, wallZ + 0.07, w - 0.06, h - 0.06, 0.01, col, { shell: true, noAo: true });
    k.box(x - w * 0.1, y + h * 0.45, wallZ + 0.08, w * 0.4, h * 0.25, 0.01, "#F4EEE0", {
      shell: true,
      noAo: true,
    });
  }
  // Sofa against the back wall, coffee table, side table and lamps.
  const sofa = "#5A7AA8";
  k.box(-0.9, 0, -3.95, 2.8, 0.45, 0.95, sofa);
  k.box(-0.9, 0.45, -4.3, 2.8, 0.6, 0.28, shade(sofa, 0.95));
  for (const s of [-1, 1]) k.box(-0.9 + s * 1.3, 0.45, -3.95, 0.24, 0.32, 0.95, shade(sofa, 0.92));
  for (const s of [-1, 1])
    k.box(-0.9 + s * 0.65, 0.45, -3.8, 1.2, 0.14, 0.7, shade(sofa, 1.06), { noAo: true });
  k.box(-0.3, 0.6, -3.98, 0.4, 0.36, 0.14, c.theme.accent, { rz: 0.15, noAo: true });
  table(k, -0.9, -2.95, 1.1, 0.55, 0.42, "#8A5A34", "#6E4A2B");
  k.cyl(-0.7, 0.42, -2.95, 0.07, 0.1, "#F4F0E8");
  k.box(-1.15, 0.42, -2.95, 0.3, 0.05, 0.22, "#C8402E", { noAo: true });
  // Floor lamp (left) and table lamp (right).
  const lampOn = c.lit;
  k.cyl(-2.8, 0, -4.2, 0.18, 0.04, "#3A3A3E");
  k.cyl(-2.8, 0, -4.2, 0.025, 1.55, "#3A3A3E");
  k.cyl(-2.8, 1.5, -4.2, 0.26, 0.34, lampOn ? "#FFE4B0" : "#F2E6CC", { top: 0.65, glow: lampOn });
  table(k, 0.9, -4.3, 0.5, 0.45, 0.55, "#8A5A34", "#6E4A2B");
  k.cyl(0.9, 0.55, -4.3, 0.08, 0.28, "#C86E4A");
  k.cyl(0.9, 0.83, -4.3, 0.18, 0.22, lampOn ? "#FFE4B0" : "#F2E6CC", { top: 0.6, glow: lampOn });
  if (lampOn) {
    c.out.halos.push(
      { x: -2.8, y: 1.67, z: -4.0, size: 2.4, color: "#FFC878", strength: 0.6 },
      { x: 0.9, y: 0.94, z: -4.1, size: 1.6, color: "#FFC878", strength: 0.55 },
    );
    c.out.lamps.push({ x: -2.6, y: 1.6, z: -3.6, color: "#FFC27A", intensity: 9, distance: 9 });
  }
  pottedPlant(k, 3.6, -4.2, 1.4);
  // TV wall on the left side, bookshelf on the right side.
  const tvx = -sw - 2.6;
  k.box(tvx, 0, -2.4, 2.0, 0.5, 0.5, "#6E4A2B", { ry: 0.5 });
  k.box(tvx, 0.5, -2.45, 1.7, 0.95, 0.06, "#1E2228", { ry: 0.5 });
  k.quad(tvx + 0.03 * Math.sin(0.5) * 8, 0.98, -2.45 + 0.04, 1.55, 0.82, c.lit ? "#7AB0E8" : "#2A3240", {
    ry: 0.5,
    glow: c.lit,
  });
  bookshelf(k, sw + 2.6, -3.9, 1.6, 2.2, "#8A5A34", "hb");
  k.box(sw + 2.6, 0, -2.0, 0.9, 0.45, 0.5, "#8A5A34");
  ceilingLight(k, c, -0.9, H, -2.4, 0.8, 0.8);
  rug(k, -0.4, -1.2, 4.2, 2.6, c.theme.accent, "#F4EEE0");
  return {
    ground: {
      tile: [0.2, 1.8],
      mode: "cell",
      color: (_x, _z, ix, iz) =>
        shade("#B4865A", 0.9 + ((((ix * 5 + Math.floor(iz + ix * 0.37)) % 4) + 4) % 4) * 0.04),
    },
  };
};

/* ---------------- space: the moon ---------------- */

export const space: SetRecipe = (k, c) => {
  const sw = c.sw;
  // Lander (left back): gold foil body, legs, dish.
  const lx = -4.4;
  const lz = -9;
  k.box(lx, 1.2, lz, 2.4, 1.6, 2.4, "#D9A83A");
  k.box(lx, 2.8, lz, 1.8, 1.2, 1.8, "#C8CCD2");
  k.box(lx - 0.3, 3.05, lz + 0.91, 0.5, 0.4, 0.02, c.lit ? "#FFE2A0" : "#3A4A5A", {
    glow: c.lit,
    noAo: true,
  });
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    k.rod([lx + sx * 1.0, 1.4, lz + sz * 1.0], [lx + sx * 1.9, 0.05, lz + sz * 1.9], 0.06, "#A8ACB2");
    k.cyl(lx + sx * 1.9, 0, lz + sz * 1.9, 0.3, 0.06, "#A8ACB2");
  }
  k.rod([lx + 0.6, 3.4, lz], [lx + 1.2, 4.4, lz], 0.03, "#A8ACB2");
  k.dome(lx + 1.25, 4.4, lz, 0.5, "#E8ECF0", { h: 0.25 });
  // Flag planted on the right (no wind: a stiff banner).
  const fx = 3.6;
  const fz = -6.2;
  k.cyl(fx, 0, fz, 0.035, 2.6, "#D8DCE2");
  k.rod([fx, 2.55, fz], [fx + 1.3, 2.55, fz], 0.025, "#D8DCE2");
  k.box(fx + 0.65, 1.75, fz, 1.3, 0.8, 0.02, c.theme.accent, { noAo: true });
  k.box(fx + 0.35, 2.05, fz + 0.015, 0.4, 0.3, 0.01, C.white, { noAo: true });
  // Antenna with a blinking light.
  k.cyl(sw + 4, 0, -3.6, 0.05, 2.4, "#C8CCD2");
  k.dome(sw + 4, 2.4, -3.6, 0.4, "#E8ECF0", { h: 0.2 });
  c.out.dyn.push({
    key: "beacon",
    build: (kk) => kk.blob(0, 0, 0, 0.12, 0.12, 0.12, "#FF4A3A", { glow: true }),
    at: (t) => ({ p: [sw + 4, 2.62, -3.6], visible: (t * 1.2) % 1 < 0.5 }),
    cast: false,
  });
  // Boulders and ridges.
  rock(k, -sw - 1.4, -3, 0.7, "#8E8E92");
  rock(k, sw + 1.7, -4.6, 1.0, "#7E7E84");
  rock(k, 1.2, -12, 1.6, "#86868C");
  rock(k, -9, -6, 1.3, "#86868C");
  for (let i = -4; i <= 4; i++)
    mountain(k, i * 30 + (i % 2) * 8, -110, 50, 10 + Math.abs(i % 3) * 5, "#6E6E76", false, `sp${i}`);
  for (let i = -3; i <= 3; i++) hill(k, i * 24, -40, 26, 2.5 + (i % 2), 12, "#7A7A80");
  return {
    ground: {
      color: (x, z) => {
        const g = mixc("#A6A6AA", "#8E8E94", 0.5 + 0.5 * n2("mo", x, z, 0.09));
        const cr = crater(x, z);
        return cr.floor > 0
          ? mixc(g, "#76767C", cr.floor * 0.7)
          : cr.rim > 0
            ? mixc(g, "#BEBEC2", cr.rim * 0.6)
            : g;
      },
      height: (x, z) => {
        const d = awayFromStage(x, z, 5, 4);
        const cr = crater(x, z);
        return smooth(0, 6, d) * (cr.h + 0.4 * n2("mh", x, z, 0.07));
      },
    },
    planet: true,
  };
};

const CRATERS: [number, number, number][] = [
  [-7, -14, 3],
  [6, -20, 4.5],
  [-2, -28, 5],
  [14, -10, 3],
  [-16, -22, 6],
  [20, -32, 7],
  [-26, -12, 4],
  [2, -45, 8],
];
function crater(x: number, z: number): { h: number; floor: number; rim: number } {
  let h = 0;
  let floor = 0;
  let rim = 0;
  for (const [cx, cz, r] of CRATERS) {
    const d = Math.hypot(x - cx, z - cz) / r;
    if (d < 1.4) {
      if (d < 1) {
        h += -0.35 * r * 0.25 * (1 - d * d) + 0.2 * r * 0.25 * smooth(0.75, 1, d);
        floor = Math.max(floor, 1 - smooth(0.5, 0.9, d));
      } else h += 0.2 * r * 0.25 * (1 - smooth(1, 1.4, d));
      rim = Math.max(rim, 1 - Math.abs(d - 1) / 0.25);
    }
  }
  return { h, floor, rim: Math.max(0, rim) };
}
