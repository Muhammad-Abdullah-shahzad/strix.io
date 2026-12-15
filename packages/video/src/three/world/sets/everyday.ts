/**
 * Everyday indoor places for product stories: a bedroom, a kitchen, a cafe, a gym and a shop. Built like
 * the other rooms (./indoor.ts): a wide back wall, the stage strip kept clear, the centre of the back wall
 * carrying what says "this is a ...", for the 9:16 frame.
 */
import { C } from "../palette";
import { bookshelf, chair, mixc, pottedPlant, rug, screen, shade, table, wallClock } from "../parts";
import type { ShapeKit } from "../builder";
import type { SetCtx, SetRecipe } from "../types";

function walls(k: ShapeKit, z: number, h: number, wall: string, ceiling: string, skirting: string): void {
  k.box(0, 0, z - 0.2, 33, h, 0.4, wall, { shell: true });
  for (const s of [-1, 1]) k.box(s * 16, 0, z + 9, 0.4, h, 18, shade(wall, 0.92), { shell: true });
  k.box(0, 0, z + 0.01, 32, 0.14, 0.05, skirting, { shell: true });
  k.box(0, h, z + 9, 33, 0.2, 18.4, ceiling, { shell: true, noAo: true });
}

function ceilingPanel(k: ShapeKit, c: SetCtx, x: number, y: number, z: number, w = 1.2, d = 0.5): void {
  k.box(x, y - 0.06, z, w, 0.06, d, c.lit ? "#FFF4DA" : "#F4F2EC", { glow: true, noAo: true });
  if (c.lit) c.out.halos.push({ x, y: y - 0.15, z, size: 2.2, color: "#FFE8C0", strength: 0.35 });
}

/** A window in the back wall with the sky (or the night) behind it. */
function windowAt(
  k: ShapeKit,
  c: SetCtx,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  frame: string,
): void {
  const sky = c.time === "day" ? "#BFE3F7" : c.time === "sunset" ? "#F4A57A" : "#1B2752";
  k.quad(x, y + h / 2, z + 0.02, w, h, sky, { glow: true });
  if (c.time === "night") {
    k.cyl(x + w * 0.22, y + h * 0.68, z + 0.03, 0.14, 0.01, "#FFF6D8", {
      rx: Math.PI / 2,
      glow: true,
      noAo: true,
    });
    c.out.halos.push({
      x: x + w * 0.22,
      y: y + h * 0.68,
      z: z + 0.08,
      size: 1.0,
      color: "#FFF2C8",
      strength: 0.5,
    });
  }
  k.boxC(x, y + h / 2, z + 0.05, 0.07, h, 0.06, frame, { noAo: true, shell: true });
  k.boxC(x, y + h * 0.55, z + 0.05, w, 0.07, 0.06, frame, { noAo: true, shell: true });
  for (const s of [-1, 1])
    k.boxC(x + (s * w) / 2, y + h / 2, z + 0.05, 0.13, h + 0.13, 0.08, frame, { noAo: true, shell: true });
  k.boxC(x, y, z + 0.08, w + 0.3, 0.1, 0.2, frame, { noAo: true, shell: true });
  k.boxC(x, y + h, z + 0.05, w + 0.13, 0.13, 0.08, frame, { noAo: true, shell: true });
}

/** A hanging lamp on a cord. */
function pendant(k: ShapeKit, c: SetCtx, x: number, z: number, top: number, y: number, color: string): void {
  k.rod([x, top, z], [x, y + 0.3, z], 0.012, "#3A3A3E");
  k.cyl(x, y, z, 0.24, 0.3, color, { top: 0.35, noAo: true });
  k.cyl(x, y - 0.02, z, 0.1, 0.04, c.lit ? "#FFE9B0" : "#F6F0DC", { glow: true, noAo: true });
  if (c.lit) {
    c.out.halos.push({ x, y: y - 0.05, z: z + 0.1, size: 1.8, color: "#FFD38A", strength: 0.55 });
  }
}

/* ---------------- bedroom ---------------- */

export const bedroom: SetRecipe = (k, c) => {
  const sw = c.sw;
  const wallZ = -4.6;
  const H = 3.2;
  const wall = c.night ? "#C9C4E4" : "#DAD4EC";
  walls(k, wallZ, H, wall, "#F4F1F6", "#F6F3F8");
  // Window with curtains in the centre of the wall.
  windowAt(k, c, 0.5, 1.15, wallZ, 1.7, 1.6, "#F6F3F8");
  for (const s of [-1, 1])
    k.box(0.5 + s * 1.12, 0.55, wallZ + 0.15, 0.42, 2.4, 0.08, c.theme.accentAlt, { shell: true });
  k.rod([-0.9, 3.0, wallZ + 0.18], [1.9, 3.0, wallZ + 0.18], 0.025, "#6E5A78");
  // String lights along the wall.
  const bulbs = 15;
  for (let i = 0; i < bulbs; i++) {
    const u = i / (bulbs - 1);
    const x = -5.2 + u * 10.4;
    const y = 2.92 - Math.abs(Math.sin(u * Math.PI * 5)) * 0.18;
    k.blob(x, y, wallZ + 0.1, 0.08, 0.08, 0.08, i % 2 ? "#FFE2A0" : mixc(c.theme.accent, "#FFFFFF", 0.4), {
      glow: true,
      noAo: true,
    });
    if (c.lit && i % 3 === 0)
      c.out.halos.push({ x, y, z: wallZ + 0.16, size: 0.7, color: "#FFDFA0", strength: 0.45 });
  }
  // Posters and a shelf to the left of the window.
  for (const [x, y, w, h, col] of [
    [-1.75, 1.55, 0.7, 0.95, c.theme.accent],
    [-2.7, 1.85, 0.55, 0.7, "#4E8AB0"],
  ] as const) {
    k.box(x, y, wallZ + 0.04, w, h, 0.03, col, { shell: true, noAo: true });
    k.box(x, y + h * 0.55, wallZ + 0.06, w * 0.6, h * 0.14, 0.01, "#FFFFFF", { shell: true, noAo: true });
    k.box(x, y + h * 0.2, wallZ + 0.06, w * 0.5, h * 0.22, 0.01, shade(col, 0.7), {
      shell: true,
      noAo: true,
    });
  }
  k.box(-3.9, 1.75, wallZ + 0.16, 1.2, 0.05, 0.26, "#F6F3F8", { noAo: true });
  k.box(-4.2, 1.8, wallZ + 0.16, 0.3, 0.24, 0.2, "#C8402E", { noAo: true });
  k.box(-3.85, 1.8, wallZ + 0.16, 0.1, 0.3, 0.2, "#3A6EA5", { noAo: true });
  k.blob(-3.5, 1.8, wallZ + 0.16, 0.2, 0.22, 0.2, C.leaf, { noAo: true });
  // Bedside table with a lamp, left of centre; a chest of drawers on the right.
  k.box(-1.35, 0, wallZ + 0.42, 0.6, 0.55, 0.5, "#B98A5E");
  k.box(-1.35, 0.3, wallZ + 0.68, 0.5, 0.18, 0.02, "#A0744C", { noAo: true });
  k.cyl(-1.35, 0.55, wallZ + 0.42, 0.07, 0.24, "#8A6A8E");
  k.cyl(-1.35, 0.79, wallZ + 0.42, 0.19, 0.24, c.lit ? "#FFE4B0" : "#F2E6CC", { top: 0.6, glow: c.lit });
  if (c.lit) {
    c.out.halos.push({ x: -1.35, y: 0.9, z: wallZ + 0.6, size: 2.0, color: "#FFC878", strength: 0.65 });
    c.out.lamps.push({ x: -1.2, y: 1.1, z: wallZ + 1.2, color: "#FFC27A", intensity: 8, distance: 8 });
  }
  k.box(2.9, 0, wallZ + 0.45, 1.3, 0.95, 0.55, "#B98A5E");
  for (const y of [0.16, 0.44, 0.72]) {
    k.box(2.9, y, wallZ + 0.73, 1.16, 0.22, 0.02, "#A0744C", { noAo: true });
    k.box(2.9, y + 0.09, wallZ + 0.75, 0.22, 0.04, 0.03, "#F6F3F8", { noAo: true });
  }
  pottedPlant(k, 3.25, wallZ + 0.45, 0.6, "#F6F3F8");
  k.box(2.6, 0.95, wallZ + 0.45, 0.34, 0.4, 0.04, "#6E5A78", { noAo: true, rx: -0.15 });
  // A wardrobe and a study desk out at the sides.
  k.box(-sw - 2.4, 0, wallZ + 0.55, 1.7, 2.4, 0.7, "#EDE7F2");
  k.box(-sw - 2.4, 0.1, wallZ + 0.91, 0.03, 2.2, 0.02, "#B8AEC4", { noAo: true });
  for (const s of [-1, 1])
    k.box(-sw - 2.4 + s * 0.12, 1.1, wallZ + 0.93, 0.04, 0.3, 0.04, "#8A7A96", { noAo: true });
  table(k, sw + 2.3, wallZ + 0.7, 1.5, 0.7, 0.74, "#F6F3F8", "#B8AEC4");
  screen(k, sw + 2.3, 0.78, wallZ + 0.5, 0.7, 0.42, c.lit ? "#9AD0FF" : "#5A8ACA");
  chair(k, sw + 2.3, wallZ + 1.5, c.theme.accent, Math.PI);
  bookshelf(k, sw + 4.4, wallZ + 0.3, 1.3, 2.0, "#B98A5E", "bed");
  rug(k, 0, -0.9, 3.8, 2.4, mixc(c.theme.accent, "#FFFFFF", 0.35), "#F6F3F8");
  return {
    ground: {
      tile: [0.22, 1.8],
      mode: "cell",
      color: (_x, _z, ix, iz) =>
        shade("#C9A27C", 0.92 + ((((ix * 5 + Math.floor(iz + ix * 0.37)) % 4) + 4) % 4) * 0.035),
    },
  };
};

/* ---------------- kitchen ---------------- */

export const kitchen: SetRecipe = (k, c) => {
  const sw = c.sw;
  const wallZ = -4.4;
  const H = 3.2;
  walls(k, wallZ, H, "#F1EADB", "#F7F4EC", "#FFFFFF");
  // Tiled backsplash.
  for (let i = 0; i < 44; i++) {
    const x = -8.6 + i * 0.4;
    for (let j = 0; j < 3; j++)
      k.box(x, 0.94 + j * 0.3, wallZ + 0.02, 0.38, 0.28, 0.03, (i + j) % 2 ? "#DDEDEA" : "#CFE4E0", {
        shell: true,
        noAo: true,
      });
  }
  // Counters with drawers along the back wall, worktop on top.
  const base = "#5E8A84";
  k.box(0, 0, wallZ + 0.36, 17, 0.86, 0.66, base);
  k.box(0, 0.86, wallZ + 0.38, 17.1, 0.06, 0.74, "#EDE6D8", { noAo: true });
  for (let x = -8; x <= 8; x += 0.8) {
    k.box(x, 0.12, wallZ + 0.7, 0.72, 0.66, 0.02, shade(base, 1.08), { noAo: true });
    k.box(x, 0.62, wallZ + 0.72, 0.2, 0.03, 0.03, "#E8E4DA", { noAo: true });
  }
  // Wall cupboards left and right of the window.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = s * (1.75 + i * 0.82);
      k.box(x, 1.95, wallZ + 0.2, 0.8, 0.9, 0.36, "#F7F4EC");
      k.box(x, 2.0, wallZ + 0.39, 0.7, 0.8, 0.02, "#FFFFFF", { noAo: true });
      k.box(x - s * 0.26, 2.1, wallZ + 0.41, 0.03, 0.18, 0.03, base, { noAo: true });
    }
  }
  // Window over the sink, in the centre.
  windowAt(k, c, 0, 1.75, wallZ, 1.5, 1.05, "#FFFFFF");
  k.box(0, 0.88, wallZ + 0.4, 0.9, 0.05, 0.5, "#C6CCD2", { noAo: true });
  k.rod([0, 0.92, wallZ + 0.14], [0, 1.3, wallZ + 0.14], 0.025, "#B8BEC6");
  k.rod([0, 1.3, wallZ + 0.14], [0, 1.26, wallZ + 0.4], 0.025, "#B8BEC6");
  pottedPlant(k, 0.62, wallZ + 0.3, 0.36, "#F7F4EC");
  // Stove with a hood (left of the sink), pots on it.
  const sx = -2.2;
  k.box(sx, 0, wallZ + 0.38, 0.9, 0.9, 0.72, "#E4E6E8");
  k.box(sx, 0.2, wallZ + 0.75, 0.7, 0.42, 0.02, "#2A2D34", { noAo: true });
  k.box(sx, 0.7, wallZ + 0.76, 0.7, 0.04, 0.03, "#B8BEC6", { noAo: true });
  k.box(sx, 0.9, wallZ + 0.38, 0.86, 0.03, 0.66, "#2A2D34", { noAo: true });
  k.cyl(sx - 0.2, 0.93, wallZ + 0.42, 0.17, 0.2, c.theme.accent);
  k.cyl(sx - 0.2, 1.13, wallZ + 0.42, 0.18, 0.03, shade(c.theme.accent, 0.8), { noAo: true });
  k.cyl(sx + 0.22, 0.93, wallZ + 0.36, 0.14, 0.08, "#3A3E44");
  k.box(sx + 0.5, 0.97, wallZ + 0.36, 0.3, 0.03, 0.04, "#3A3E44", { noAo: true });
  k.box(sx, 2.1, wallZ + 0.36, 1.0, 0.3, 0.6, "#C6CCD2");
  k.box(sx, 2.4, wallZ + 0.22, 0.4, 0.8, 0.3, "#C6CCD2");
  // Hanging utensils rail.
  k.rod([1.3, 1.55, wallZ + 0.08], [-1.2 + 0.2, 1.55, wallZ + 0.08], 0.012, "#8A8E94");
  // Fridge at the left end of the run, shelves with jars on the right.
  k.box(-4.2, 0, wallZ + 0.42, 0.95, 2.05, 0.8, "#E9EDF0");
  k.box(-4.2, 0.02, wallZ + 0.83, 0.9, 1.2, 0.02, "#F4F7F9", { noAo: true });
  k.box(-4.2, 1.26, wallZ + 0.83, 0.9, 0.76, 0.02, "#F4F7F9", { noAo: true });
  k.box(-3.86, 0.7, wallZ + 0.86, 0.04, 0.42, 0.04, "#9AA0A8", { noAo: true });
  k.box(-3.86, 1.42, wallZ + 0.86, 0.04, 0.34, 0.04, "#9AA0A8", { noAo: true });
  // Things on the worktop: toaster, kettle, fruit bowl, jars.
  k.box(2.0, 0.92, wallZ + 0.36, 0.36, 0.22, 0.2, "#D8DCE0");
  k.cyl(2.75, 0.92, wallZ + 0.36, 0.11, 0.26, c.theme.accentAlt, { top: 0.8 });
  k.cyl(3.6, 0.92, wallZ + 0.4, 0.2, 0.08, "#F7F4EC", { top: 1.3 });
  for (const [dx, col] of [
    [-0.07, "#E8743B"],
    [0.06, "#E2C23A"],
    [0, "#C8402E"],
  ] as const)
    k.blob(3.6 + dx, 0.98 + (dx === 0 ? 0.07 : 0), wallZ + 0.4, 0.13, 0.13, 0.13, col, { noAo: true });
  for (let i = 0; i < 3; i++)
    k.cyl(
      -3.0 - i * 0.24,
      0.92,
      wallZ + 0.3,
      0.08,
      0.2 + i * 0.05,
      ["#E8D8B0", "#C98A4B", "#8AA878"][i] as string,
    );
  // A dining table with chairs out at the sides.
  for (const s of [-1, 1]) {
    table(k, s * (sw + 2.6), -2.2, 1.5, 0.9, 0.76, "#C9A27C", "#8A6A48");
    chair(k, s * (sw + 2.6), -1.45, "#F7F4EC", Math.PI);
    chair(k, s * (sw + 2.6), -2.95, "#F7F4EC", 0);
    k.cyl(s * (sw + 2.6), 0.76, -2.2, 0.12, 0.2, c.theme.accent, { top: 1.2 });
  }
  wallClock(k, c, 5.6, 2.55, wallZ + 0.1, 0.26);
  for (const x of [-3.2, 0, 3.2]) ceilingPanel(k, c, x, H, -1.8, 1.2, 0.5);
  return {
    ground: {
      tile: [0.5, 0.5],
      mode: "cell",
      color: (_x, _z, ix, iz) => ((ix + iz) % 2 ? "#E9E3D6" : "#D2CBBB"),
    },
  };
};

/* ---------------- cafe ---------------- */

export const cafe: SetRecipe = (k, c) => {
  const sw = c.sw;
  const wallZ = -5;
  const H = 3.6;
  walls(k, wallZ, H, "#E7D3B4", "#F2E9DA", "#6E4A2B");
  k.box(0, 0, wallZ + 0.03, 33, 1.15, 0.05, "#7A4E32", { shell: true });
  // Menu board in the centre of the wall, with chalk lines.
  k.box(0, 1.75, wallZ + 0.06, 3.0, 1.35, 0.06, "#6E4A2B", { shell: true });
  k.box(0, 1.82, wallZ + 0.1, 2.84, 1.2, 0.03, "#2B2F33", { shell: true, noAo: true });
  for (let col = 0; col < 3; col++) {
    const x0 = -1.2 + col * 0.92;
    k.box(x0 + 0.3, 2.8, wallZ + 0.13, 0.6, 0.06, 0.01, col === 1 ? c.theme.accent : "#F2EEE0", {
      shell: true,
      noAo: true,
    });
    for (let r = 0; r < 4; r++) {
      k.box(x0 + 0.22, 2.58 - r * 0.17, wallZ + 0.13, 0.44, 0.03, 0.01, "#DAD6C8", {
        shell: true,
        noAo: true,
      });
      k.box(x0 + 0.66, 2.58 - r * 0.17, wallZ + 0.13, 0.12, 0.03, 0.01, "#DAD6C8", {
        shell: true,
        noAo: true,
      });
    }
  }
  // Serving counter under the board: espresso machine, pastry case, till, cups.
  k.box(0, 0, wallZ + 1.25, 5.4, 1.0, 0.8, "#7A4E32");
  k.box(0, 1.0, wallZ + 1.25, 5.6, 0.07, 0.95, "#EFE6D6", { noAo: true });
  for (let x = -2.4; x <= 2.4; x += 0.6)
    k.box(x, 0.1, wallZ + 1.66, 0.52, 0.8, 0.02, "#8E5C3C", { noAo: true });
  k.box(-1.5, 1.07, wallZ + 1.2, 0.8, 0.5, 0.5, "#C6CCD2");
  k.box(-1.5, 1.57, wallZ + 1.2, 0.84, 0.06, 0.54, c.theme.accent, { noAo: true });
  for (const dx of [-0.18, 0.18]) k.cyl(-1.5 + dx, 1.2, wallZ + 1.48, 0.035, 0.14, "#3A3E44", { noAo: true });
  for (const dx of [-0.18, 0.18]) k.cyl(-1.5 + dx, 1.07, wallZ + 1.5, 0.05, 0.08, "#FFFFFF");
  k.box(0.6, 1.07, wallZ + 1.2, 1.3, 0.5, 0.55, "#DDEFF5", { noAo: true });
  k.box(0.6, 1.07, wallZ + 1.2, 1.34, 0.04, 0.59, "#6E4A2B", { noAo: true });
  k.box(0.6, 1.57, wallZ + 1.2, 1.34, 0.04, 0.59, "#6E4A2B", { noAo: true });
  for (let i = 0; i < 4; i++)
    k.blob(0.15 + i * 0.3, 1.13, wallZ + 1.3, 0.2, 0.12, 0.18, i % 2 ? "#D9A05A" : "#B8703A", { noAo: true });
  k.box(2.1, 1.07, wallZ + 1.25, 0.42, 0.3, 0.36, "#3A3E44");
  k.box(2.1, 1.37, wallZ + 1.2, 0.36, 0.22, 0.03, c.lit ? "#9AD0FF" : "#6A9ACA", {
    glow: true,
    noAo: true,
    rx: -0.3,
  });
  // Shelves with cups and bags either side of the board.
  for (const s of [-1, 1]) {
    for (const y of [1.7, 2.3]) {
      k.box(s * 2.75, y, wallZ + 0.18, 1.6, 0.05, 0.3, "#8E5C3C", { noAo: true });
      for (let i = 0; i < 5; i++) {
        const x = s * 2.75 - 0.6 + i * 0.3;
        if ((i + (y > 2 ? 1 : 0)) % 3 === 0)
          k.box(x, y + 0.05, wallZ + 0.18, 0.18, 0.28, 0.12, c.theme.accentAlt, { noAo: true });
        else k.cyl(x, y + 0.05, wallZ + 0.18, 0.065, 0.13, "#F7F4EC", { top: 1.15 });
      }
    }
    windowAt(k, c, s * 6.2, 1.2, wallZ, 2.4, 1.8, "#6E4A2B");
    pottedPlant(k, s * 4.3, wallZ + 0.5, 1.5, "#3A3E44");
    // Round tables with chairs out at the sides.
    for (const [tx, tz] of [
      [sw + 1.8, -1.9],
      [sw + 4.2, -3.2],
    ] as const) {
      const x = s * tx;
      k.cyl(x, 0, tz, 0.22, 0.03, "#3A3E44");
      k.cyl(x, 0, tz, 0.04, 0.72, "#3A3E44");
      k.cyl(x, 0.72, tz, 0.42, 0.04, "#EFE6D6", { noAo: true });
      k.cyl(x + 0.1, 0.76, tz, 0.05, 0.09, "#FFFFFF");
      chair(k, x - 0.7, tz, "#8E5C3C", Math.PI / 2);
      chair(k, x + 0.7, tz, "#8E5C3C", -Math.PI / 2);
    }
  }
  for (const x of [-1.6, 0, 1.6])
    pendant(k, c, x, wallZ + 1.4, H, 2.55, x === 0 ? c.theme.accent : "#3A3E44");
  for (const x of [-4.5, 4.5]) pendant(k, c, x, -1.6, H, 2.7, "#3A3E44");
  if (c.lit) c.out.lamps.push({ x: 0, y: 2.4, z: wallZ + 2.2, color: "#FFC98A", intensity: 9, distance: 10 });
  return {
    ground: {
      tile: [0.24, 1.6],
      mode: "cell",
      color: (_x, _z, ix, iz) =>
        shade("#9A6E48", 0.9 + ((((ix * 3 + Math.floor(iz + ix * 0.41)) % 4) + 4) % 4) * 0.04),
    },
  };
};

/* ---------------- gym ---------------- */

export const gym: SetRecipe = (k, c) => {
  const sw = c.sw;
  const wallZ = -5.4;
  const H = 4;
  walls(k, wallZ, H, "#3C4452", "#2C323C", "#1F242C");
  // An accent stripe and a mirror wall.
  k.box(0, 2.9, wallZ + 0.03, 33, 0.22, 0.04, c.theme.accent, { shell: true, noAo: true });
  for (let i = -3; i <= 3; i++) {
    k.box(i * 2.2, 0.35, wallZ + 0.04, 2.1, 2.3, 0.03, "#A9C4D6", { shell: true, noAo: true });
    k.box(i * 2.2 - 0.5, 1.2, wallZ + 0.06, 0.16, 1.3, 0.01, "#C4DAE8", {
      shell: true,
      noAo: true,
      rz: -0.3,
    });
  }
  // Dumbbell rack in the centre, under the mirror.
  k.box(0, 0, wallZ + 0.55, 3.2, 0.1, 0.5, "#1F242C");
  for (const y of [0.38, 0.78]) {
    k.box(0, y, wallZ + 0.55, 3.2, 0.05, 0.42, "#1F242C", { noAo: true, rx: 0.2 });
    for (let i = 0; i < 6; i++) {
      const x = -1.3 + i * 0.52;
      const r = 0.08 + (y > 0.5 ? 0 : 0.02) + (i % 3) * 0.012;
      k.cyl(x - 0.13, y + 0.06, wallZ + 0.6, r, 0.1, i % 2 ? c.theme.accent : "#111418", {
        rz: Math.PI / 2,
        noAo: true,
      });
      k.cyl(x + 0.13, y + 0.06, wallZ + 0.6, r, 0.1, i % 2 ? c.theme.accent : "#111418", {
        rz: Math.PI / 2,
        noAo: true,
      });
      k.cyl(x, y + 0.06, wallZ + 0.6, 0.025, 0.24, "#B8BEC6", { rz: Math.PI / 2, noAo: true });
    }
  }
  for (const s of [-1, 1]) {
    k.box(s * 1.58, 0, wallZ + 0.55, 0.06, 1.0, 0.44, "#1F242C");
    // A punching bag and a bench near the middle.
    const bx = s * 2.9;
    if (s < 0) {
      k.rod([bx, H, wallZ + 1.3], [bx, 2.5, wallZ + 1.3], 0.015, "#8A8E94");
      k.cyl(bx, 1.1, wallZ + 1.3, 0.24, 1.4, c.theme.accentAlt);
      k.cyl(bx, 1.7, wallZ + 1.3, 0.245, 0.12, "#1F242C", { noAo: true });
    } else {
      k.box(bx, 0.4, wallZ + 1.4, 1.3, 0.1, 0.36, "#1F242C");
      for (const dx of [-0.5, 0.5]) k.box(bx + dx, 0, wallZ + 1.4, 0.06, 0.4, 0.3, "#8A8E94");
      // Barbell on a stand behind the bench.
      for (const dx of [-0.7, 0.7]) k.box(bx + dx, 0, wallZ + 0.9, 0.06, 1.15, 0.06, "#8A8E94");
      k.cyl(bx, 1.12, wallZ + 0.9, 0.022, 2.0, "#C6CCD2", { rz: Math.PI / 2, noAo: true });
      for (const dx of [-0.88, 0.88])
        k.cyl(bx + dx, 1.12, wallZ + 0.9, 0.24, 0.07, "#111418", { rz: Math.PI / 2, noAo: true });
    }
    // Treadmills out at the sides, facing the mirror.
    for (const tx of [sw + 1.7, sw + 3.5]) {
      const x = s * tx;
      k.box(x, 0, -2.6, 0.8, 0.18, 1.8, "#1F242C");
      k.box(x, 0.18, -2.6, 0.62, 0.02, 1.6, "#3A3E44", { noAo: true });
      for (const dx of [-0.36, 0.36]) k.box(x + dx, 0.18, -3.35, 0.05, 1.05, 0.05, "#8A8E94", { rx: -0.15 });
      k.box(x, 1.18, -3.45, 0.82, 0.3, 0.06, "#111418", { noAo: true, rx: -0.4 });
      k.box(x, 1.2, -3.42, 0.5, 0.2, 0.02, c.lit ? "#9AD0FF" : "#5A8ACA", {
        glow: true,
        noAo: true,
        rx: -0.4,
      });
    }
    // Exercise balls and a kettlebell.
    k.blob(s * 4.4, 0, wallZ + 0.7, 0.65, 0.65, 0.65, s < 0 ? c.theme.accent : c.theme.accentAlt);
  }
  k.cyl(1.9, 0, wallZ + 1.0, 0.12, 0.16, "#111418");
  for (const x of [-4.4, -1.5, 1.5, 4.4]) for (const z of [-1, -3.6]) ceilingPanel(k, c, x, H, z, 1.6, 0.3);
  // Floor: rubber tiles with a coloured lane.
  return {
    ground: {
      tile: [1, 1],
      mode: "cell",
      color: (_x, z, ix, iz) =>
        z < -3.9 && z > -4.6 ? c.theme.accent : shade((ix + iz) % 2 ? "#4A5260" : "#444C5A", 1),
    },
  };
};

/* ---------------- shop ---------------- */

export const shop: SetRecipe = (k, c) => {
  const sw = c.sw;
  const wallZ = -5;
  const H = 3.6;
  walls(k, wallZ, H, "#F2EEE6", "#F8F6F0", "#D8D2C6");
  k.box(0, 2.85, wallZ + 0.03, 33, 0.5, 0.05, c.theme.accent, { shell: true, noAo: true });
  k.box(0, 3.02, wallZ + 0.06, 2.4, 0.16, 0.02, "#FFFFFF", { shell: true, noAo: true });
  // Shelving along the whole back wall, full of products.
  const colors = [
    c.theme.accent,
    c.theme.accentAlt,
    "#E2C23A",
    "#4E8A4A",
    "#C8402E",
    "#3A6EA5",
    "#F4F0E8",
    "#7A4A8A",
  ];
  for (let bay = -4; bay <= 4; bay++) {
    const bx = bay * 1.9;
    k.box(bx, 0, wallZ + 0.24, 1.84, 2.6, 0.44, "#E4DED2");
    for (let s = 0; s < 4; s++) {
      const y = 0.25 + s * 0.6;
      k.box(bx, y - 0.04, wallZ + 0.28, 1.78, 0.04, 0.42, "#FFFFFF", { noAo: true });
      let x = bx - 0.8;
      let i = 0;
      while (x < bx + 0.72) {
        const w = 0.13 + k.rnd(`sw:${bay}:${s}:${i}`) * 0.14;
        const h = 0.2 + k.rnd(`sh:${bay}:${s}:${i}`) * 0.26;
        const col = colors[Math.floor(k.rnd(`sc:${bay}:${s}:${i}`) * colors.length)] as string;
        if (k.rnd(`sr:${bay}:${s}:${i}`) > 0.6) k.cyl(x + w / 2, y, wallZ + 0.32, w * 0.42, h, col);
        else k.box(x + w / 2, y, wallZ + 0.32, w, h, 0.2, col, { noAo: true });
        x += w + 0.035;
        i++;
      }
      k.box(bx, y - 0.075, wallZ + 0.5, 1.78, 0.045, 0.01, s === 1 ? c.theme.accent : "#D8D2C6", {
        noAo: true,
      });
    }
  }
  for (const s of [-1, 1]) {
    // Checkout on the right, a display table on the left.
    if (s > 0) {
      const x = sw + 2.2;
      k.box(x, 0, -2.2, 1.7, 0.95, 0.7, "#F8F6F0");
      k.box(x, 0.1, -1.84, 1.6, 0.75, 0.02, c.theme.accent, { noAo: true });
      k.box(x, 0.95, -2.2, 1.8, 0.05, 0.8, "#3A3E44", { noAo: true });
      k.box(x - 0.35, 1.0, -2.25, 0.4, 0.18, 0.36, "#3A3E44");
      k.box(x - 0.35, 1.18, -2.3, 0.36, 0.26, 0.03, c.lit ? "#9AD0FF" : "#6A9ACA", {
        glow: true,
        noAo: true,
        rx: -0.3,
      });
      k.box(x + 0.45, 1.0, -2.1, 0.3, 0.3, 0.14, c.theme.accentAlt, { noAo: true });
    } else {
      const x = -sw - 2.2;
      table(k, x, -2.2, 1.6, 0.9, 0.8, "#F8F6F0", "#B8B2A6");
      for (let i = 0; i < 4; i++)
        k.box(
          x - 0.5 + i * 0.34,
          0.8,
          -2.2 + (i % 2 ? 0.14 : -0.12),
          0.24,
          0.24 + (i % 3) * 0.08,
          0.22,
          colors[(i * 3) % colors.length] as string,
          { noAo: true },
        );
    }
    // Clothes rails further out.
    const rx = s * (sw + 4.6);
    for (const dz of [-0.45, 0.45]) k.box(rx, 0, -3.2 + dz, 0.05, 1.5, 0.05, "#8A8E94");
    k.rod([rx, 1.5, -3.7], [rx, 1.5, -2.7], 0.02, "#8A8E94");
    for (let i = 0; i < 6; i++)
      k.box(
        rx,
        0.75,
        -3.6 + i * 0.16,
        0.5,
        0.72,
        0.05,
        colors[(i + (s > 0 ? 2 : 5)) % colors.length] as string,
        { noAo: true },
      );
    pottedPlant(k, s * (sw + 0.9), wallZ + 1.0, 1.3, "#F8F6F0");
  }
  for (const x of [-4.8, -1.6, 1.6, 4.8]) for (const z of [-1, -3.4]) ceilingPanel(k, c, x, H, z, 1.2, 0.5);
  return {
    ground: {
      tile: [0.8, 0.8],
      mode: "cell",
      color: (_x, _z, ix, iz) =>
        shade((ix + iz) % 2 ? "#E6E0D4" : "#DCD6CA", 1 + ((ix * 13 + iz * 7) % 5) * 0.008),
    },
  };
};
