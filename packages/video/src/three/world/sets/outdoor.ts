/**
 * Outdoor sets. The camera looks toward -z from about z = +7..10, eye height ~1.4 m. The actors' strip
 * (|x| < sw, -1 < z < 1.5) and the space just behind it for back props (z > -3.2 near the centre) stay
 * clear. The centre back (|x| < 4, z -4..-20) carries each place's signature (9:16 sees little else);
 * the sides extend far for 16:9.
 */
import type { ShapeKit } from "../builder";
import { C } from "../palette";
import {
  barrel,
  bush,
  column,
  crate,
  facadeWindows,
  fence,
  flame,
  hill,
  house,
  lampPost,
  lantern,
  mixc,
  mountain,
  rock,
  shade,
  skyline,
  stripedAwning,
  temple,
  torch,
  tree,
} from "../parts";
import type { SetRecipe } from "../types";
import { awayFromStage, n2, natural, rolling, smooth } from "./common";

/* ---------------- ancient city ---------------- */

export const ancientCity: SetRecipe = (k, c) => {
  const sw = c.sw;
  temple(k, c, 0, -19, 11, 7, 6, C.marble, C.terracotta);
  // Receding colonnades on both sides of the plaza.
  for (const s of [-1, 1]) {
    const x = s * (sw + 2.7);
    for (let i = 0; i < 7; i++) column(k, x, -3.6 - i * 2.1, 4.2, 0.24);
    k.box(x, 4.2, -9.9, 0.75, 0.45, 13.6, C.marble, { noAo: true });
    k.box(x, 4.65, -9.9, 0.8, 0.14, 13.7, c.theme.accent, { noAo: true });
    k.box(x + s * 2.6, 0, -9.9, 0.4, 4.7, 13.6, C.plaster, { shell: true });
    k.roof(x + s * 1.3, 4.65, -9.9, 3.4, 1.1, 13.8, C.terracotta, { ry: Math.PI / 2, shell: true });
    // Houses behind.
    for (let i = 0; i < 4; i++) {
      const hx = s * (sw + 9 + i * 3.2);
      house(k, c, hx, -6 - i * 4.5, 3, 3.5, 3.4 + (i % 2) * 1.3, i % 2 ? C.plaster : "#E8D5B0", {
        roof: C.terracotta,
        roofKind: "hip",
        windows: 2,
        trim: C.cream,
      });
    }
    // Banner poles at the plaza.
    k.cyl(s * 3.1, 0, -9, 0.06, 5.2, C.gold, { sides: 8 });
    k.rod([s * 3.1 - 0.55, 5, -9], [s * 3.1 + 0.55, 5, -9], 0.03, C.gold);
    c.out.flags.push({
      x: s * 3.1,
      y: 4.98,
      z: -8.97,
      w: 0.95,
      h: 2.4,
      color: s < 0 ? c.theme.accent : c.theme.accentAlt,
      hang: true,
      phase: s,
    });
    // Cypress trees.
    for (let i = 0; i < 5; i++) tree(k, s * (sw + 6 + i * 2.4), -16 - (i % 2) * 2, 5 + (i % 3), "cypress");
    // Torches by the plaza.
    torch(k, c, s * (sw + 1.1), -3.2, 2.1, s < 0);
  }
  // Statue plinths flanking the temple steps.
  for (const s of [-1, 1]) {
    k.box(s * 4.2, 0, -14.5, 1.1, 1.3, 1.1, C.stone);
    k.box(s * 4.2, 1.3, -14.5, 0.55, 1.4, 0.45, C.marble);
    k.blob(s * 4.2, 2.65, -14.5, 0.42, 0.45, 0.42, C.marble);
    flame(k, c, s * 2.6, 0.95, -13.3, 0.35);
    k.cyl(s * 2.6, 0, -13.3, 0.18, 0.95, "#6B5A48", { top: 1.6 });
  }
  // Aqueduct across the hills.
  const aqZ = -52;
  for (let x = -66; x <= 66; x += 6) {
    k.box(x, 0, aqZ, 1.3, 7, 1.5, C.stoneDark, { shell: true });
    k.arch(x + 3, 7, aqZ, 2.35, 1.3, 1.5, C.stoneDark, { shell: true });
  }
  k.box(0, 9.3, aqZ, 136, 1.1, 1.6, C.stoneDark, { shell: true });
  for (let i = -4; i <= 4; i++)
    hill(k, i * 26 + (i % 2) * 7, -85, 40, 11 + Math.abs(i % 3) * 4, 30, "#9AA86A");
  for (let i = 0; i < 16; i++)
    tree(
      k,
      -60 + i * 8 + k.range(`cy${i}`, -2, 2),
      -66 - k.range(`cz${i}`, 0, 8),
      6 + k.range(`ch${i}`, 0, 3),
      "cypress",
    );
  return {
    ground: {
      tile: [1.25, 1.25],
      mode: "cell",
      color: (x, z, ix, iz) => {
        const inPlaza = Math.abs(x) < 15 && z > -26;
        if (!inPlaza) return natural("#B9B276", "#A8A363", "#8E8A55", 0.06)(x, z);
        const base = (ix + iz) % 2 === 0 ? "#DCD2BE" : "#D0C5AE";
        const v = n2("pv", x, z, 0.4) * 0.04;
        return shade(base, 1 + v - (Math.abs(x) < 1.9 && z < -2 && z > -16 ? 0.04 : 0));
      },
      height: rolling(3, 0.03, 18, 30),
    },
    clouds: { count: 9, y: 22 },
    birds: 5,
  };
};

/* ---------------- battlefield ---------------- */

export const battlefield: SetRecipe = (k, c) => {
  const sw = c.sw;
  // Fortress on the horizon: wall, towers, gate.
  const fz = -38;
  k.box(0, 0, fz, 70, 7, 3, C.stoneDark, { shell: true });
  for (let x = -34; x <= 34; x += 1.6) k.box(x, 7, fz + 1.2, 0.8, 0.8, 0.6, C.stoneDark, { shell: true });
  for (const x of [-30, -15, 0, 15, 30]) {
    const w = x === 0 ? 7 : 4.5;
    k.box(x, 0, fz + 0.5, w, x === 0 ? 11 : 10, w, shade(C.stoneDark, 0.95), { shell: true });
    if (x === 0) {
      k.box(0, 0, fz + 4.05, 3.2, 4.5, 0.2, "#3A2E28", { shell: true });
      k.arch(0, 4.5, fz + 4.05, 1.6, 0.4, 0.3, C.stone, { shell: true });
    }
    k.cone(x, x === 0 ? 11 : 10, fz + 0.5, w * 0.62, 3.5, C.roofRed, { shell: true });
    c.out.flags.push({
      x,
      y: (x === 0 ? 14.5 : 13.5) + 0.4,
      z: fz + 0.5,
      w: 1.6,
      h: 1,
      color: c.theme.accent,
      phase: x,
    });
    k.cyl(x, x === 0 ? 14 : 13, fz + 0.5, 0.05, 2, C.woodDark, { shell: true });
  }
  // Camps: tents left and right, fires.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const tx = s * (sw + 4 + i * 3.6);
      const tz = -9 - (i % 2) * 4;
      k.cone(tx, 0, tz, 1.5, 2.5, i % 2 ? "#E8DCC0" : s < 0 ? shade(c.theme.accent, 0.85) : "#C9B990", {
        sides: 6,
      });
      k.cyl(tx, 2.3, tz, 0.03, 0.9, C.woodDark);
      c.out.flags.push({
        x: tx,
        y: 3.1,
        z: tz,
        w: 0.6,
        h: 0.35,
        color: s < 0 ? c.theme.accent : c.theme.accentAlt,
        phase: i,
      });
    }
    // Stakes (cheval de frise).
    for (let i = 0; i < 4; i++) {
      const x = s * (sw + 1.3 + i * 0.9);
      const z = -3.4 - i * 0.3;
      k.rod([x - 0.5, 0, z - 0.4], [x + 0.5, 1.2, z + 0.4], 0.06, C.woodLight);
      k.rod([x + 0.5, 0, z - 0.4], [x - 0.5, 1.2, z + 0.4], 0.06, C.woodLight);
    }
    // War banners on poles.
    k.cyl(s * (sw + 1.9), 0, -5.5, 0.06, 4.6, C.woodDark, { sides: 6 });
    c.out.flags.push({
      x: s * (sw + 1.9),
      y: 4.1,
      z: -5.5,
      w: 1.5,
      h: 1.0,
      color: s < 0 ? c.theme.accent : c.theme.accentAlt,
      ry: s < 0 ? 0 : Math.PI,
      phase: s * 2,
    });
    // Shields and spears on the ground.
    for (let i = 0; i < 3; i++) {
      const x = s * (sw + 2.8 + i * 1.7);
      k.cyl(x, 0, -2.2 + i * 0.4, 0.38, 0.06, i % 2 ? c.theme.accent : "#8A5A3A", { sides: 12 });
      k.rod([x - 0.8, 0.05, -1.6 - i * 0.3], [x + 0.9, 0.08, -1.2 - i * 0.2], 0.025, C.woodDark);
    }
    // Hills on the sides.
    hill(k, s * 32, -24, 30, 6, 18, "#7E8E52");
    hill(k, s * 58, -40, 40, 10, 24, "#76864C");
  }
  // A broken cart in the middle distance.
  k.box(-2.6, 0.35, -8, 1.8, 0.5, 1.1, C.wood, { rz: 0.25 });
  k.cyl(-3.3, 0, -7.4, 0.42, 0.1, C.woodDark, { rx: Math.PI / 2, sides: 10 });
  k.cyl(-1.9, 0, -8.7, 0.42, 0.1, C.woodDark, { rx: 1.2, rz: 1.4, sides: 10 });
  // Smoke from burning spots.
  c.out.smoke.push(
    { x: 4, y: 0.2, z: -16, size: 1.3, rate: 0.12 },
    { x: -9, y: 0.2, z: -24, size: 1.8, rate: 0.1 },
    { x: 14, y: 0.2, z: -30, size: 2, rate: 0.09 },
  );
  flame(k, c, 4, 0, -16, 0.8);
  flame(k, c, -9, 0, -24, 1.0);
  rock(k, 2.9, -6.5, 0.6);
  rock(k, -sw - 5, -4, 0.8);
  for (let i = 0; i < 10; i++)
    bush(
      k,
      k.range(`bx${i}`, -40, 40),
      -16 - k.range(`bz${i}`, 0, 14),
      k.range(`bs${i}`, 0.6, 1.4),
      "#6E7E44",
    );
  if (c.lit) {
    flame(k, c, sw + 3.2, 0, -6.5, 0.55, true);
    k.cyl(sw + 3.2, 0, -6.5, 0.5, 0.18, C.stoneDark, { sides: 8 });
  }
  return {
    ground: {
      color: (x, z) => {
        const g = natural("#8A9A55", "#A39A5E", "#7A6444", 0.08, "bf")(x, z);
        const mud = n2("mud", x, z, 0.12);
        return mud > 0.35 ? mixc(g, "#7A5E42", Math.min(0.7, (mud - 0.35) * 2)) : g;
      },
      height: rolling(2.5, 0.04, 8, 20),
    },
    clouds: { count: 7, y: 20 },
    birds: 3,
  };
};

/* ---------------- countryside ---------------- */

export const countryside: SetRecipe = (k, c) => {
  const sw = c.sw;
  const pathX = (z: number) => Math.sin(z * 0.09) * 2.2 + (z < -4 ? (z + 4) * -0.12 : 0);
  // Barn and silo (left back), farmhouse (right back).
  const bx = -6.5;
  const bz = -15;
  k.box(bx, 0, bz, 6, 4.2, 5, "#B23A2E");
  k.roof(bx, 4.2, bz, 6.4, 2.4, 5.4, "#5A4A44", { ry: Math.PI / 2 });
  k.box(bx, 0, bz + 2.52, 2.4, 3, 0.06, "#8A2A22");
  k.rod([bx - 1.2, 0.1, bz + 2.56], [bx + 1.2, 3, bz + 2.56], 0.06, C.white);
  k.rod([bx + 1.2, 0.1, bz + 2.56], [bx - 1.2, 3, bz + 2.56], 0.06, C.white);
  k.box(bx, 3.3, bz + 2.55, 1.0, 0.7, 0.06, C.white);
  k.cyl(bx - 4.2, 0, bz - 0.5, 1.3, 7.5, "#C9CCCF", { sides: k.look === "lowpoly" ? 9 : 20 });
  k.dome(bx - 4.2, 7.5, bz - 0.5, 1.3, "#9AA0A6");
  house(k, c, 6.5, -17, 5, 4.5, 3.4, C.white, {
    roof: "#4A5E8A",
    windows: 3,
    chimney: true,
    trim: "#E8E2D0",
    door: "#7A4A2A",
  });
  // Windmill on the hill (centre back): tower + turning sails.
  const wx = 1.8;
  const wz = -30;
  const wy = rollingHill(wx, wz);
  k.cyl(wx, wy - 0.5, wz, 1.6, 8, "#EFE6D2", { top: 0.62, sides: k.look === "lowpoly" ? 8 : 18 });
  k.cone(wx, wy + 7.5, wz, 1.3, 2, "#7A4A3A", { sides: k.look === "lowpoly" ? 8 : 18 });
  c.out.dyn.push({
    key: "windmill",
    build: (kk) => {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const L = 4.6;
        kk.boxC(
          Math.cos(a) * L * 0.5,
          Math.sin(a) * L * 0.5,
          0,
          i % 2 ? 0.12 : L,
          i % 2 ? L : 0.12,
          0.08,
          C.woodDark,
          { noAo: true },
        );
        kk.boxC(
          Math.cos(a) * L * 0.6 + Math.cos(a + Math.PI / 2) * 0.42,
          Math.sin(a) * L * 0.6 + Math.sin(a + Math.PI / 2) * 0.42,
          0.05,
          i % 2 ? 0.72 : L * 0.72,
          i % 2 ? L * 0.72 : 0.72,
          0.04,
          "#F2EBDD",
          { noAo: true },
        );
      }
      kk.cyl(0, -0.3, 0, 0.3, 0.6, C.woodDark, { rx: Math.PI / 2 });
    },
    at: (t) => ({ p: [wx, wy + 7.2, wz + 1.75], r: [0, 0, t * 0.55] }),
  });
  // Fields: striped crops on the hillsides are coloured in the ground; hay bales and fences.
  for (let i = 0; i < 5; i++)
    k.cyl(9 + i * 2.4, 0, -9 - (i % 2) * 1.6, 0.6, 1.1, "#E0C068", { rx: Math.PI / 2, rz: i * 0.4 });
  for (const s of [-1, 1]) fence(k, s * (sw + 1.2), -2.6, s * (sw + 1.2) + s * 0.6, -12, C.woodLight);
  fence(k, sw + 1.2, -2.6, sw + 9, -2.9, C.woodLight);
  fence(k, -sw - 1.2, -2.6, -sw - 9, -3.1, C.woodLight);
  // Trees and bushes.
  const spots: [number, number, number][] = [
    [-sw - 3, -5, 4.2],
    [sw + 4.2, -6.5, 4.6],
    [-12, -9, 5],
    [14, -13, 5.5],
    [-3.2, -22, 4.5],
    [11, -26, 5],
    [-16, -20, 6],
    [20, -8, 5],
    [-22, -12, 6],
  ];
  spots.forEach(([x, z, h], i) => tree(k, x, z, h, i % 4 === 3 ? "birch" : "round", undefined, `ct${i}`));
  for (let i = 0; i < 8; i++)
    bush(k, k.range(`cb${i}`, -20, 20), -4 - k.range(`cbz${i}`, 0, 8), k.range(`cbs${i}`, 0.5, 0.9));
  // Sheep grazing.
  for (let i = 0; i < 4; i++) {
    const x = 4.5 + i * 1.5 + k.range(`sx${i}`, -0.4, 0.4);
    const z = -7.5 - (i % 2) * 1.4;
    k.blob(x, 0.25, z, 0.9, 0.55, 0.6, "#F4F1EA");
    k.box(x + 0.48, 0.45, z, 0.26, 0.3, 0.24, "#3A3438");
    for (const lx of [-0.25, 0.25]) k.box(x + lx, 0, z, 0.08, 0.28, 0.08, "#3A3438");
  }
  for (let i = -3; i <= 3; i++)
    mountain(k, i * 45 + (i % 2) * 10, -150, 70, 26 + Math.abs(i % 3) * 8, "#7E95A8", i % 2 === 0);
  return {
    ground: {
      color: (x, z) => {
        // Crop stripes on the far hills.
        if (z < -22 && Math.abs(x - 2) > 4) {
          const band = Math.floor((x * 0.7 + z * 0.25) / 4);
          const cols = ["#8CBF4E", "#D9C46A", "#6FA544", "#B7A35A", "#9ACB5C"];
          return shade(
            cols[((band % cols.length) + cols.length) % cols.length] as string,
            0.95 + n2("cf", x, z, 0.3) * 0.05,
          );
        }
        const p = Math.abs(x - pathX(z));
        const g = natural(C.grass, C.grassLight, C.grassDark, 0.08, "cg")(x, z);
        return z < 1 && z > -24 && p < 0.9 ? mixc("#C2A574", g, smooth(0.6, 0.9, p)) : g;
      },
      height: (x, z) => rollingHill(x, z),
    },
    clouds: { count: 10, y: 20 },
    birds: 4,
  };
};

const rollingHill = (x: number, z: number): number => {
  const d = awayFromStage(x, z, 7, 10);
  if (d <= 0) return 0;
  return smooth(0, 22, d) * (3 + 2.4 * n2("ch", x, z, 0.03) + 1.2 * n2("ch2", x, z, 0.08));
};

/* ---------------- village ---------------- */

export const village: SetRecipe = (k, c) => {
  const sw = c.sw;
  const cottages: [number, number, number, number][] = [
    [-sw - 3.4, -6, 3.6, 0.35],
    [sw + 3.6, -7.5, 3.8, -0.3],
    [-1.6, -13, 4.2, 0.05],
    [4.6, -15, 3.6, -0.15],
    [-7.5, -15, 3.8, 0.2],
    [11, -12, 3.6, -0.4],
    [-12.5, -9, 3.6, 0.5],
  ];
  cottages.forEach(([x, z, w, ry], i) => {
    house(
      k,
      c,
      x,
      z,
      w,
      3.4,
      2.7 + (i % 2) * 0.4,
      i % 3 === 0 ? "#F1E6CC" : i % 3 === 1 ? "#E9D9B6" : "#F4EEDD",
      {
        roof: C.thatch,
        timber: true,
        windows: 2,
        chimney: i % 2 === 0,
        ry,
        trim: "#7A5A3A",
        door: "#6A4428",
      },
    );
    if (c.lit && i < 4)
      lantern(
        k,
        c,
        x + Math.sin(ry) * 1.85 + Math.cos(ry) * 0.9,
        2.1,
        z + Math.cos(ry) * 1.85 - Math.sin(ry) * 0.9,
      );
  });
  // Well in the square.
  const wx = 2.3;
  const wz = -6.8;
  k.cyl(wx, 0, wz, 0.75, 0.85, C.stone, { sides: k.look === "lowpoly" ? 8 : 20 });
  k.cyl(wx, 0.85, wz, 0.6, 0.02, "#2A4A6A", { sides: k.look === "lowpoly" ? 8 : 20, noAo: true });
  for (const s of [-1, 1]) k.box(wx + s * 0.62, 0.85, wz, 0.1, 1.3, 0.1, C.woodDark);
  k.roof(wx, 2.1, wz, 1.7, 0.6, 1.4, C.thatch);
  k.rod([wx - 0.6, 1.75, wz], [wx + 0.6, 1.75, wz], 0.04, C.woodDark);
  // Fences, hay, cart, barrels.
  fence(k, -sw - 1.3, -2.8, -sw - 6, -3.4);
  fence(k, sw + 1.4, -3.1, sw + 6.5, -3.6);
  k.cyl(-sw - 1.8, 0, -9.5, 0.9, 1.6, C.thatch, { top: 0.4 });
  barrel(k, sw + 1.5, -4.4, 0.55);
  barrel(k, sw + 2.1, -4.9, 0.55);
  crate(k, -sw - 1.4, -4.6, 0.6);
  for (let i = 0; i < 10; i++)
    tree(
      k,
      k.range(`vx${i}`, -30, 30) + (i % 2 ? 6 : -6),
      -19 - k.range(`vz${i}`, 0, 14),
      k.range(`vh${i}`, 4, 6.5),
      i % 3 === 0 ? "pine" : "round",
      undefined,
      `vt${i}`,
    );
  for (let i = 0; i < 6; i++)
    bush(
      k,
      (i % 2 ? 1 : -1) * k.range(`vbx${i}`, sw + 0.8, sw + 6),
      -2.4 - k.range(`vbz${i}`, 0, 2),
      k.range(`vbs${i}`, 0.4, 0.7),
      shade(C.leafDark, 1.05),
    );
  for (let i = -2; i <= 2; i++) hill(k, i * 40, -70, 52, 12 + (i % 2) * 4, 30, "#6E9E55");
  return {
    ground: {
      color: (x, z) => {
        const g = natural(C.grass, C.grassLight, C.grassDark, 0.08, "vg")(x, z);
        // Dirt square and paths between the cottages.
        const sq = Math.hypot((x - 1) * 0.7, (z + 7) * 0.9);
        const path = Math.min(Math.abs(x - 0.6 - z * 0.15), Math.abs(z + 10 + x * 0.1));
        const dirt = Math.min(sq / 7, path / 1.1);
        return dirt < 1 ? mixc(shade("#B89468", 1 + n2("vd", x, z, 0.5) * 0.06), g, smooth(0.7, 1, dirt)) : g;
      },
      height: rolling(2, 0.04, 10, 22),
    },
    clouds: { count: 8, y: 19 },
    birds: 3,
  };
};

/* ---------------- desert ---------------- */

export const desert: SetRecipe = (k, c) => {
  const sw = c.sw;
  const stone = "#E2C489";
  k.pyramid(0, -1, -78, 54, 34, 54, stone, { shell: true });
  k.pyramid(-52, -1, -110, 46, 29, 46, shade(stone, 0.97), { shell: true });
  k.pyramid(34, -1, -60, 22, 14, 22, shade(stone, 1.03), { shell: true });
  // Oasis on the right: pool, palms.
  const ox = sw + 5;
  const oz = -7;
  k.cyl(ox, -0.02, oz, 2.6, 0.05, c.night ? "#2A4A7A" : "#3FA9C9", {
    sides: k.look === "lowpoly" ? 9 : 28,
    noAo: true,
  });
  [
    [ox - 2.2, oz - 1.6, 5.2],
    [ox + 1.4, oz - 2.4, 6],
    [ox + 2.8, oz + 0.6, 4.6],
    [-sw - 2.2, -4.5, 4.8],
    [-sw - 3.6, -6.5, 5.6],
  ].forEach(([x, z, h], i) => tree(k, x as number, z as number, h as number, "palm", undefined, `dp${i}`));
  for (let i = 0; i < 5; i++)
    bush(k, ox + k.range(`ob${i}`, -3, 3), oz + k.range(`obz${i}`, -2.5, 2.5), 0.45, "#6E9A44");
  // Rocks and a ruined column pair.
  rock(k, -sw - 1.5, -3.2, 0.7, "#C4A070");
  rock(k, -4, -10, 1.3, "#C09A6A");
  rock(k, 7, -18, 1.6, "#BC966A");
  column(k, -3.2, -14, 3.2, 0.3, "#E6D2A8");
  k.box(-1.8, 0, -14.6, 0.7, 1.1, 0.6, "#E6D2A8", { rz: 0.1 });
  k.rod([-1.6, 0.3, -12.6], [0.6, 0.3, -13.4], 0.28, "#E0CC9E");
  // Dunes.
  for (let i = -4; i <= 4; i++)
    hill(k, i * 22 + (i % 2) * 9, -34 - (i % 3) * 8, 30, 3.5 + (i % 2) * 2, 14, shade(C.sand, 0.97));
  if (c.lit) torch(k, c, -sw - 1.2, -2.6, 2, true);
  return {
    ground: {
      color: (x, z) => {
        const v = n2("ds", x, z, 0.05);
        const r = n2("dr", x * 4, z, 0.35);
        return shade(mixc(C.sand, C.sandDark, 0.5 + 0.5 * v), 1 + r * 0.025);
      },
      height: (x, z) => {
        const d = awayFromStage(x, z, 5, 5);
        if (d <= 0) return 0;
        const k2 = smooth(0, 16, d);
        return k2 * (1.4 + Math.sin(x * 0.11 + z * 0.05) * 1.2 + n2("dh", x, z, 0.04) * 1.6);
      },
    },
    clouds: c.time === "day" ? { count: 3, y: 26 } : { count: 4, y: 24 },
    birds: 2,
  };
};

/* ---------------- ocean shore ---------------- */

export const ocean: SetRecipe = (k, c) => {
  const sw = c.sw;
  const shore = -3.6;
  // Palms leaning over the beach, rocks in the surf.
  tree(k, -sw - 1.6, -1.8, 5.4, "palm", undefined, "op1");
  tree(k, -sw - 3.6, -3.2, 6.2, "palm", undefined, "op2");
  tree(k, sw + 2.4, -2.4, 5.8, "palm", undefined, "op3");
  rock(k, sw + 1.2, -4.8, 0.9, C.rockDark);
  rock(k, sw + 2.2, -5.6, 1.4, C.rock);
  rock(k, -sw - 2.6, -6.2, 1.2, C.rockDark);
  rock(k, -6, -9, 2.2, C.rock);
  // A starfish and shells on the sand (side).
  k.box(-sw - 0.8, 0, 0.6, 0.18, 0.04, 0.18, "#F07A5A", { ry: 0.6 });
  k.blob(sw + 0.9, 0, 1.1, 0.16, 0.08, 0.12, "#F4E2D0");
  // Island with a palm far away; a lighthouse on a cape on the left.
  hill(k, 16, -62, 18, 3.5, 9, "#D9C38E");
  tree(k, 15, -61, 7, "palm", undefined, "isl");
  hill(k, -40, -70, 40, 9, 22, "#6E8E5A");
  k.cyl(-34, 8, -66, 1.3, 9, C.white, { top: 0.75 });
  k.cyl(-34, 11, -66, 1.36, 1.2, "#C8473A");
  k.box(-34, 17, -66, 1.5, 1.4, 1.5, c.lit ? "#FFE7A0" : "#9EC4D9", { glow: c.lit });
  k.cone(-34, 18.4, -66, 1.1, 1.2, "#C8473A");
  if (c.lit) c.out.halos.push({ x: -34, y: 17.7, z: -65, size: 9, color: "#FFE3A0", strength: 0.9 });
  // Sailing ship far out, bobbing.
  c.out.dyn.push({
    key: "ship",
    build: (kk) => sailingShip(kk, c.theme.accent),
    at: (t) => ({
      p: [-9 + Math.sin(t * 0.05) * 2, -0.25 + Math.sin(t * 1.1) * 0.12, -42],
      r: [Math.sin(t * 0.9) * 0.03, 0.35, Math.sin(t * 1.3) * 0.05],
      s: 1.4,
    }),
    cast: false,
  });
  return {
    ground: {
      color: (x, z) => {
        const wet = smooth(shore + 2.5, shore - 0.2, z);
        const base = natural(C.sand, "#F0DCA8", C.sandDark, 0.12, "os")(x, z);
        return mixc(base, "#C9AE7A", wet * 0.7);
      },
      height: (x, z) =>
        (z > shore ? 0 : -Math.min(3, (shore - z) * 0.35)) + (z > 6 ? 0 : 0) + (z < shore ? 0 : 0),
    },
    water: { level: -0.18, color: "#3DB5C9", deep: "#1C6F9E", zMax: shore + 0.4 },
    clouds: { count: 8, y: 18 },
    birds: 6,
  };
};

/** A sailing ship around the origin (hull along x). */
export function sailingShip(k: ShapeKit, accent: string, sails = true): void {
  k.box(0, 0, 0, 7, 1.3, 2.2, "#7A4A2A");
  k.box(0, 1.3, 0, 7.2, 0.2, 2.3, "#5A361E", { noAo: true });
  k.box(-2.9, 1.3, 0, 1.6, 0.9, 2.1, "#7A4A2A", { noAo: true });
  k.box(3.2, 1.3, 0, 1.0, 0.6, 1.6, "#7A4A2A", { noAo: true });
  k.rod([3.6, 1.2, 0], [5.2, 2.4, 0], 0.07, "#5A361E");
  for (const [mx, h] of [
    [-0.9, 6.5],
    [1.6, 5.6],
  ] as const) {
    k.cyl(mx, 1.3, 0, 0.1, h, "#5A361E", { sides: 6 });
    if (sails) {
      k.boxC(mx + 0.12, 1.3 + h * 0.55, 0, 0.06, h * 0.42, 2.4, "#F4EEDC", { noAo: true });
      k.boxC(mx + 0.12, 1.3 + h * 0.85, 0, 0.05, h * 0.2, 1.8, "#F4EEDC", { noAo: true });
    }
    k.box(mx, 1.3 + h, 0, 0.6, 0.35, 0.04, accent, { noAo: true });
  }
}

/* ---------------- harbor ---------------- */

export const harbor: SetRecipe = (k, c) => {
  const sw = c.sw;
  const edge = -3.1;
  // Quay wall face and bollards along the edge.
  k.box(0, -2, edge - 0.15, 80, 2, 0.3, C.stoneDark, { shell: true });
  for (const x of [-sw - 1.2, sw + 1.2, -sw - 6, sw + 6, -sw - 11, sw + 11]) {
    k.cyl(x, 0, edge + 0.35, 0.2, 0.45, "#3A3A3E", { top: 0.8 });
    k.cyl(x, 0.42, edge + 0.35, 0.26, 0.1, "#3A3A3E");
  }
  // Moored ships, bobbing.
  c.out.dyn.push({
    key: "ship1",
    build: (kk) => sailingShip(kk, c.theme.accent),
    at: (t) => ({
      p: [-3.2, -1.25 + Math.sin(t * 1.2) * 0.07, -7.2],
      r: [Math.sin(t * 0.8) * 0.02, 0, Math.sin(t * 1.1) * 0.025],
    }),
  });
  c.out.dyn.push({
    key: "ship2",
    build: (kk) => sailingShip(kk, c.theme.accentAlt),
    at: (t) => ({
      p: [8.5, -1.25 + Math.sin(t * 1.05 + 1) * 0.07, -12],
      r: [0, Math.PI, Math.sin(t * 0.9 + 1) * 0.03],
      s: 1.1,
    }),
  });
  c.out.dyn.push({
    key: "boat",
    build: (kk) => {
      kk.box(0, 0, 0, 2.4, 0.5, 0.9, "#3A6E9A");
      kk.box(0, 0.5, 0, 2.5, 0.08, 1.0, C.white, { noAo: true });
    },
    at: (t) => ({ p: [2.8, -0.85 + Math.sin(t * 1.6) * 0.05, -4.6], r: [0, 0.2, Math.sin(t * 1.4) * 0.04] }),
  });
  // Warehouses along the quay sides; crates, barrels, a crane.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (sw + 6 + i * 6);
      house(k, c, x, -0.2 - i * 0.4, 5.2, 5, 4.6 + i, i % 2 ? "#B5603F" : "#8A6A52", {
        roof: "#4A4A50",
        windows: 3,
        floors: 2,
        trim: "#E8DCC0",
        ry: s * 0.15,
      });
    }
    crate(k, s * (sw + 1.8), -1.6, 0.7);
    crate(k, s * (sw + 2.5), -1.9, 0.7);
    crate(k, s * (sw + 2.15), -1.75, 0.6, 0.7);
    barrel(k, s * (sw + 3.3), -2.3, 0.55);
    barrel(k, s * (sw + 3.8), -1.6, 0.55);
    lampPost(k, c, s * (sw + 0.9), -2.6, 3.4, "#2E3440", s < 0);
  }
  // Wooden crane on the left quay.
  const cx = -sw - 4.4;
  k.box(cx, 0, -2.4, 0.4, 5, 0.4, C.wood);
  k.rod([cx, 4.6, -2.4], [cx + 3, 5.4, -3.6], 0.12, C.wood);
  k.rod([cx + 2.9, 5.3, -3.6], [cx + 2.9, 2.6, -3.6], 0.02, "#3A3028");
  crate(k, cx + 2.9, -3.6, 0.6, 2.0);
  // Lighthouse on the far breakwater, town on the hills.
  k.box(14, -1, -40, 40, 1.4, 3, C.stoneDark, { shell: true });
  k.cyl(26, 0.4, -40, 1.4, 10, C.white, { top: 0.72 });
  for (const y of [3, 7]) k.cyl(26, y, -40, 1.38 - y * 0.04, 1.2, "#C8473A");
  k.box(26, 10.4, -40, 1.5, 1.3, 1.5, c.lit ? "#FFE7A0" : "#9EC4D9", { glow: c.lit });
  k.cone(26, 11.7, -40, 1.1, 1.2, "#C8473A");
  if (c.lit) c.out.halos.push({ x: 26, y: 11, z: -39, size: 9, color: "#FFE3A0", strength: 0.95 });
  for (let i = 0; i < 12; i++) {
    const x = -46 + i * 7 + k.range(`hx${i}`, -1, 1);
    house(k, c, x, -60 - (i % 3) * 3, 5, 4, 4 + (i % 4), i % 3 ? "#E8D8BE" : "#D9A88A", {
      roof: C.terracotta,
      roofKind: "hip",
      windows: 2,
    });
  }
  for (let i = -3; i <= 3; i++) hill(k, i * 30, -75, 44, 14 + (i % 2) * 5, 20, "#6E8E5A");
  return {
    ground: {
      tile: [0.35, 2.4],
      mode: "cell",
      color: (x, z, ix, iz) => {
        if (z < edge + 1.4 && z > edge) return shade("#8E8A84", 1 + ((ix % 2) - 0.5) * 0.06);
        // Boardwalk planks near the edge, cobbles further forward.
        const plank = shade(C.woodLight, 0.92 + ((ix * 7 + iz * 3) % 5) * 0.03);
        return z < 4 ? plank : shade("#A8A096", 0.95 + ((ix + iz) % 3) * 0.03);
      },
      height: (x, z) => (z < edge ? -2.5 : 0),
    },
    water: { level: -0.75, color: "#2E8FB0", deep: "#1A5E85", zMax: edge },
    clouds: { count: 8, y: 20 },
    birds: 6,
  };
};

/* ---------------- forest ---------------- */

export const forest: SetRecipe = (k, c) => {
  const sw = c.sw;
  // Frame: big trunks close at the sides.
  for (const s of [-1, 1]) {
    tree(k, s * (sw + 1.3), -2.8, 8.5, "pine", "#2E6A42", `ff${s}`);
    tree(k, s * (sw + 3.2), -1.2, 9.5, "round", "#3E8A3A", `fr${s}`);
    k.rod([s * (sw + 0.9), 0.15, -1.2], [s * (sw + 3.4), 0.25, -2.2], 0.22, "#6E4E32");
  }
  // Rows of trees receding, leaving a path in the middle.
  for (let i = 0; i < 70; i++) {
    const z = -4.5 - k.range(`fz${i}`, 0, 44);
    const minX = z > -9 ? 2.6 : 1.4;
    const side = i % 2 ? 1 : -1;
    const x = side * (minX + k.range(`fx${i}`, 0, 26));
    const h = k.range(`fh${i}`, 6, 11);
    tree(
      k,
      x,
      z,
      h,
      k.rnd(`fk${i}`) > 0.45 ? "pine" : "round",
      k.rnd(`fc${i}`) > 0.5 ? "#2E6A42" : "#3E7E3C",
      `f${i}`,
    );
  }
  // Far wall of trees beyond the path.
  for (let i = 0; i < 16; i++)
    tree(
      k,
      -24 + i * 3.2 + k.range(`fw${i}`, -0.8, 0.8),
      -52 - k.range(`fwz${i}`, 0, 6),
      k.range(`fwh${i}`, 8, 13),
      "pine",
      "#2A5E3E",
      `fw${i}`,
    );
  // Undergrowth: ferns, mushrooms, logs, rocks.
  for (let i = 0; i < 18; i++) {
    const s = i % 2 ? 1 : -1;
    const x = s * k.range(`ux${i}`, sw + 0.4, sw + 8);
    const z = -k.range(`uz${i}`, 1.6, 12);
    if (i % 3 === 0) k.cone(x, 0, z, 0.55, 0.5, "#4E9A44");
    else if (i % 3 === 1) bush(k, x, z, 0.55, "#3E7A36");
    else {
      k.cyl(x, 0, z, 0.05, 0.25, "#F2E8D8");
      k.dome(x, 0.22, z, 0.17, "#D2423A");
    }
  }
  k.rod([-2.2, 0.28, -6.5], [0.4, 0.3, -7.6], 0.3, "#6E4E32");
  rock(k, 2.6, -5.8, 0.6, "#7A8A6E");
  rock(k, -sw - 1.8, 0.4, 0.5, "#7A8A6E");
  return {
    ground: {
      color: (x, z) => {
        const g = natural("#5E8A3A", "#7A8A44", "#4A6A2E", 0.1, "fg")(x, z);
        const path = Math.abs(x - Math.sin(z * 0.12) * 0.9);
        return z < -1.5 && path < 1.2 ? mixc("#8E7048", g, smooth(0.8, 1.2, path)) : g;
      },
      height: rolling(1.4, 0.06, 6, 16),
    },
    clouds: { count: 5, y: 24 },
    birds: 2,
    fireflies: c.lit ? 26 : 0,
  };
};

/* ---------------- mountains ---------------- */

export const mountains: SetRecipe = (k, c) => {
  const sw = c.sw;
  mountain(k, -6, -120, 95, 62, "#7A8296", true, "m1");
  mountain(k, 48, -140, 100, 70, "#6E7890", true, "m2");
  mountain(k, -70, -135, 90, 55, "#788298", true, "m3");
  mountain(k, 20, -80, 60, 34, "#7E8A82", true, "m4");
  mountain(k, -34, -70, 50, 26, "#83907E", false, "m5");
  mountain(k, 70, -70, 60, 30, "#83907E", true, "m6");
  // Alpine lake in the valley.
  k.box(2, -0.6, -30, 34, 0.62, 9, c.night ? "#22406A" : c.time === "sunset" ? "#C88A8E" : "#5FA6C8", {
    noAo: true,
    shell: true,
  });
  // Pines and boulders.
  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? 1 : -1;
    const z = -3.5 - k.range(`mz${i}`, 0, 34);
    const x = side * (z > -10 ? sw + 2 + k.range(`mx${i}`, 0, 14) : k.range(`mx${i}`, 3, 30));
    tree(
      k,
      x,
      z,
      k.range(`mh${i}`, 4.5, 8.5),
      "pine",
      k.rnd(`mc${i}`) > 0.5 ? "#2F6A48" : "#3A7650",
      `mt${i}`,
    );
  }
  rock(k, -sw - 1.4, -3.2, 1.1, "#8C8A86");
  rock(k, sw + 1.6, -4, 1.4, "#7E7C78");
  rock(k, -3.4, -11, 1.8, "#8C8A86");
  rock(k, 4.5, -14, 2.2, "#7E7C78");
  // Trail sign.
  k.cyl(-sw - 0.6, 0, -2.4, 0.06, 1.6, C.woodDark);
  k.box(-sw - 0.6 + 0.3, 1.25, -2.4, 0.8, 0.26, 0.05, C.woodLight, { rz: -0.06 });
  k.box(-sw - 0.6 - 0.25, 0.9, -2.4, 0.7, 0.24, 0.05, c.theme.accent, { rz: 0.08 });
  if (c.lit) {
    // Campfire.
    flame(k, c, sw + 2.4, 0.05, -2.6, 0.45, true);
    for (let i = 0; i < 6; i++) rock(k, sw + 2.4 + Math.cos(i) * 0.45, -2.6 + Math.sin(i) * 0.45, 0.16);
  }
  return {
    ground: {
      color: (x, z) => {
        const g = natural("#7EA85A", "#94B066", "#5E8A44", 0.08, "mg")(x, z);
        const r = n2("mr", x, z, 0.15);
        return r > 0.45 ? mixc(g, "#9A968E", Math.min(0.8, (r - 0.45) * 2.5)) : g;
      },
      height: (x, z) => {
        const d = awayFromStage(x, z, 6, 6);
        if (d <= 0) return 0;
        const valley = z < -24 && z > -36 && Math.abs(x - 2) < 20 ? -0.6 : 0;
        return smooth(0, 20, d) * (2 + 1.8 * n2("mh", x, z, 0.05)) + valley;
      },
    },
    clouds: { count: 9, y: 16, scale: 1.2 },
    birds: 2,
  };
};

/* ---------------- market ---------------- */

export const market: SetRecipe = (k, c) => {
  const sw = c.sw;
  const awn = [c.theme.accent, "#D9483A", c.theme.accentAlt, "#3A8A6A", "#E8A93A"];
  const goods = ["#F08A2A", "#D93A32", "#8CC04A", "#F2D04A", "#7A4AA0", "#E86A8A"];
  const stall = (x: number, z: number, w: number, i: number, ry = 0) => {
    for (const s of [-1, 1])
      for (const d of [-1, 1])
        k.box(
          x + Math.cos(ry) * s * (w / 2 - 0.08) + Math.sin(ry) * d * 0.55,
          0,
          z - Math.sin(ry) * s * (w / 2 - 0.08) + Math.cos(ry) * d * 0.55,
          0.08,
          2.3,
          0.08,
          C.woodDark,
          { ry },
        );
    k.box(x, 0, z, w, 0.9, 1.1, C.woodLight, { ry });
    stripedAwning(
      k,
      x + Math.sin(ry) * 0.75,
      2.35,
      z + Math.cos(ry) * 0.75,
      w + 0.2,
      1.6,
      awn[i % awn.length] as string,
      C.white,
      ry,
    );
    // Goods: crates of fruit on the counter.
    const n = Math.max(2, Math.round(w / 0.55));
    for (let j = 0; j < n; j++) {
      const lx = -w / 2 + (w / n) * (j + 0.5);
      const gx = x + Math.cos(ry) * lx;
      const gz = z - Math.sin(ry) * lx;
      k.box(gx, 0.9, gz, (w / n) * 0.85, 0.16, 0.6, shade(C.woodLight, 0.85), { ry });
      const col = goods[(i * 3 + j) % goods.length] as string;
      for (let q = 0; q < 3; q++)
        k.blob(
          gx + Math.cos(ry) * (q - 1) * 0.12,
          1.02,
          gz - Math.sin(ry) * (q - 1) * 0.12,
          0.16,
          0.15,
          0.16,
          col,
          { noAo: true },
        );
    }
    if (c.lit) lantern(k, c, x, 1.95, z + 0.9);
  };
  stall(-2.9, -4.8, 2.4, 0);
  stall(2.9, -5.2, 2.4, 1);
  stall(0, -9.5, 2.8, 2);
  stall(-sw - 5.2, -3.6, 2.6, 3, 0.25);
  stall(sw + 5.2, -3.8, 2.6, 4, -0.25);
  stall(-sw - 8.6, -5.5, 2.6, 1, 0.35);
  stall(sw + 8.8, -6, 2.6, 2, -0.35);
  // Baskets, sacks, pots at the sides.
  for (const s of [-1, 1]) {
    k.cyl(s * (sw + 1.3), 0, -2.6, 0.3, 0.4, "#C89A5A", { top: 1.2 });
    k.blob(s * (sw + 1.3), 0.3, -2.6, 0.45, 0.2, 0.45, s < 0 ? "#F08A2A" : "#8CC04A");
    k.blob(s * (sw + 2.0), 0, -3.1, 0.5, 0.7, 0.45, "#D9C49A");
    k.cyl(s * (sw + 2.6), 0, -2.4, 0.25, 0.55, "#B5603F", { top: 0.6 });
  }
  // Buildings around the square.
  for (let i = -5; i <= 5; i++) {
    const x = i * 4.6;
    const z = -15 - Math.abs(i) * 0.6;
    house(
      k,
      c,
      x,
      z,
      4.2,
      4,
      5 + ((i + 5) % 3) * 1.4,
      ["#EBD9B5", "#E3C49A", "#F0E2C8", "#D9B08A"][(i + 5) % 4] as string,
      {
        roof: C.terracotta,
        roofKind: (i + 5) % 3 === 0 ? "flat" : "gable",
        windows: 2,
        floors: 2,
        trim: C.cream,
        awning: Math.abs(i) < 3 ? (awn[(i + 5) % awn.length] as string) : undefined,
      },
    );
  }
  // Bunting across the square.
  const bunting = (z: number, y: number, x0: number, x1: number) => {
    const n = Math.round((x1 - x0) / 0.5);
    k.rod([x0, y, z], [x1, y, z], 0.012, "#3A3028");
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = x0 + (x1 - x0) * t;
      const sag = Math.sin(t * Math.PI) * 0.5;
      k.cone(x, y - sag - 0.32, z, 0.16, 0.32, awn[i % awn.length] as string, {
        rx: Math.PI,
        sides: 3,
        noAo: true,
      });
    }
  };
  bunting(-6.8, 4.4, -12, 12);
  bunting(-11, 5.2, -14, 14);
  for (const s of [-1, 1]) k.cyl(s * 12.2, 0, -6.8, 0.08, 4.5, C.woodDark);
  return {
    ground: {
      tile: [0.7, 0.7],
      mode: "cell",
      color: (x, z, ix, iz) => {
        const v = ((ix * 31 + iz * 17) % 7) / 7;
        const base = mixc("#C9B08A", "#B89A74", v);
        return shade(base, 1 + n2("mk", x, z, 0.2) * 0.05);
      },
      height: rolling(2, 0.04, 16, 20),
    },
    clouds: { count: 7, y: 20 },
    birds: 3,
  };
};

/* ---------------- modern city street ---------------- */

export const modernCity: SetRecipe = (k, c) => {
  const sw = c.sw;
  const roadNear = -3.2;
  const roadFar = -10;
  // Curbs.
  k.box(0, 0, roadNear + 0.1, 120, 0.16, 0.2, "#9A9A96", { noAo: true });
  k.box(0, 0, roadFar - 0.1, 120, 0.16, 0.2, "#9A9A96", { noAo: true });
  // Street lamps, traffic light, planters, bench, hydrant.
  for (const s of [-1, 1]) {
    lampPost(k, c, s * (sw + 1.1), roadNear + 0.5, 4.2, "#2E3440", s > 0);
    lampPost(k, c, s * (sw + 9), roadNear + 0.5, 4.2, "#2E3440");
    lampPost(k, c, s * 5.5, roadFar - 0.5, 4.2, "#2E3440");
    k.box(s * (sw + 4.2), 0, roadNear + 0.9, 1.2, 0.5, 1.2, "#8A8E94");
    tree(k, s * (sw + 4.2), roadNear + 0.9, 3.8, "round", "#4E9A44", `ct${s}`);
  }
  // Traffic light.
  const tx = sw + 2.4;
  k.cyl(tx, 0, roadNear + 0.4, 0.07, 3.6, "#2E3440", { sides: 8 });
  k.box(tx, 2.9, roadNear + 0.4, 0.34, 0.9, 0.3, "#2E3440");
  const phase = 0;
  ["#E0403A", "#F2C43A", "#3AC46A"].forEach((col, i) => {
    const on = i === (phase === 0 ? 2 : 0);
    k.box(tx, 3.55 - i * 0.28, roadNear + 0.56, 0.18, 0.18, 0.04, on ? col : shade(col, 0.35), {
      glow: on,
      noAo: true,
    });
    if (on && c.lit)
      c.out.halos.push({
        x: tx,
        y: 3.62 - i * 0.28,
        z: roadNear + 0.6,
        size: 0.8,
        color: col,
        strength: 0.6,
      });
  });
  k.box(-sw - 3, 0.42, roadNear + 1.1, 1.6, 0.08, 0.45, C.wood);
  k.box(-sw - 3, 0.42, roadNear + 0.9, 1.6, 0.45, 0.06, C.wood);
  for (const sx of [-0.7, 0.7]) k.box(-sw - 3 + sx, 0, roadNear + 1.1, 0.06, 0.42, 0.4, "#3A3A3E");
  k.cyl(-sw - 1.2, 0, roadNear + 1.4, 0.13, 0.55, "#D23A32", { top: 0.8 });
  // Buildings: pastel shop fronts across the street (awnings, glowing signs), towers behind.
  const FACADES = ["#F4A6B8", "#9FD9C4", "#8DC3EE", "#FFDC7A", "#C6B2F0", "#FFBE94", "#A8E07E"];
  const SHOPS = [
    "CAFE",
    "BOOKS",
    "PIZZA",
    "TOYS",
    "BAKERY",
    "ARCADE",
    "FLOWERS",
    "CINEMA",
    "GAMES",
    "SWEETS",
  ];
  const NEON = ["#FF4FA3", "#3EE6FF", "#FFE14D", "#7CFF6B", "#FF8A3D", "#B78CFF"];
  let x = -40;
  let i = 0;
  const bz = -14.5;
  while (x < 40) {
    const w = k.range(`bw${i}`, 5, 7.5);
    const h = k.range(`bh${i}`, 8, 17);
    const col = FACADES[i % FACADES.length] as string;
    const cx = x + w / 2;
    k.box(cx, 0, bz, w, h, 6, col);
    // Ground-floor band: white frame, glass shop window, door, striped awning, sign.
    k.box(cx, 0, bz + 3.0, w * 0.94, 3.3, 0.06, "#F6F4EE", { noAo: true });
    k.box(cx - w * 0.12, 0.25, bz + 3.05, w * 0.56, 2.2, 0.05, c.lit ? "#FFE2A8" : "#A9D8F2", {
      glow: c.lit,
      noAo: true,
    });
    k.box(cx + w * 0.3, 0, bz + 3.05, 0.95, 2.3, 0.05, shade(col, 0.55), { noAo: true });
    const aw = NEON[(i + 2) % NEON.length] as string;
    stripedAwning(k, cx - w * 0.12, 2.55, bz + 3.08, w * 0.62, 0.9, aw, "#FFFFFF");
    const glow = c.lit;
    const neon = NEON[i % NEON.length] as string;
    if (Math.abs(cx) < 26) {
      c.out.signs.push({
        x: cx,
        y: 3.75,
        z: bz + 3.12,
        w: w * 0.62,
        h: 0.85,
        text: SHOPS[(i * 3 + 1) % SHOPS.length] as string,
        bg: glow ? "#1C1838" : "#FFFFFF",
        fg: glow ? neon : shade(neon, 0.8),
        glow,
        bright: glow ? 1 : 0.95,
      });
      if (glow)
        c.out.halos.push({
          x: cx,
          y: 3.75,
          z: bz + 3.4,
          size: w * 0.7,
          color: neon,
          strength: c.night ? 0.4 : 0.25,
        });
    }
    facadeWindows(
      k,
      c,
      cx,
      4.5,
      bz + 3.02,
      w * 0.86,
      h - 5.5,
      Math.max(2, Math.round(w / 1.6)),
      Math.max(2, Math.round((h - 5.5) / 2.8)),
      { frame: "#FFFFFF", litChance: 0.55 },
    );
    k.box(cx, h, bz, w + 0.2, 0.35, 6.2, shade(col, 0.85), { noAo: true });
    x += w + 0.25;
    i++;
  }
  // Double yellow centre line.
  for (const dz of [-0.13, 0.13])
    k.box(0, 0, (roadNear + roadFar) / 2 + dz, 160, 0.025, 0.12, "#F2C230", { noAo: true });
  // Sidewalk trees in front of the shops.
  for (let j = -5; j <= 5; j++) {
    const xx = j * 8 + 4;
    k.box(xx, 0, roadFar - 1.3, 0.9, 0.3, 0.9, "#E9E6DE");
    tree(k, xx, roadFar - 1.3, 3.3, "round", "#5DB84E", `st${j}`);
  }
  // A tower with a big glowing billboard screen.
  k.box(-sw - 9, 0, -26, 9, 34, 8, "#7FB2E6");
  k.box(-sw - 9, 14, -21.9, 7.6, 9, 0.3, "#1A1D2E", { noAo: true });
  c.out.signs.push({
    x: -sw - 9,
    y: 18.5,
    z: -21.7,
    w: 7,
    h: 8.2,
    text: "BIG NEWS",
    sub: "TONIGHT 8PM",
    bg: "#16163A",
    fg: c.theme.accent,
    glow: true,
  });
  c.out.halos.push({
    x: -sw - 9,
    y: 18.5,
    z: -21.2,
    size: 10,
    color: c.theme.accent,
    strength: c.night ? 0.35 : 0.18,
  });
  skyline(k, c, -90, 90, -34, 24, 60, ["#8FB8E8", "#A9C8F0", "#B8A8E8", "#9CD0E0"], "city");
  // Cars driving along the road (two lanes).
  const cars: [number, number, number, string][] = [
    [-4.6, 6.5, 0, "#F2C43A"],
    [-4.6, 5.8, 55, "#D23A32"],
    [-8.2, -5.5, 20, "#3A6EC8"],
    [-8.2, -7, 70, "#EDEDED"],
  ];
  cars.forEach(([lane, speed, off, col], j) => {
    c.out.dyn.push({
      key: `car${j}`,
      build: (kk) => car(kk, col, c.lit),
      at: (t) => {
        const span = 110;
        const xx = ((((off + t * speed) % span) + span) % span) - span / 2;
        return { p: [xx, 0, lane], r: [0, speed > 0 ? 0 : Math.PI, 0] };
      },
    });
  });
  return {
    ground: {
      tile: [1, 1],
      mode: "cell",
      color: (x, z, ix, iz) => {
        if (z < roadNear && z > roadFar) {
          const cross = x > sw + 4 && x < sw + 8 && ((ix % 2) + 2) % 2 === 0;
          return cross ? "#F4F2EA" : shade("#4A4E58", 1 + n2("as", x, z, 0.5) * 0.04);
        }
        return shade((ix + iz) % 2 ? "#F2F0EA" : "#E4E2DC", 1 + n2("sw", x, z, 0.3) * 0.02);
      },
    },
    clouds: { count: 6, y: 30 },
    birds: 2,
  };
};

/** A small car around the origin, facing +x. */
export function car(k: ShapeKit, color: string, lit: boolean): void {
  k.box(0, 0.25, 0, 3.4, 0.6, 1.6, color);
  k.box(-0.2, 0.85, 0, 1.9, 0.55, 1.45, color, { noAo: true });
  k.box(-0.2, 0.9, 0, 1.95, 0.42, 1.48, "#2A3A4A", { noAo: true });
  for (const wx of [-1.05, 1.1])
    for (const wz of [-0.8, 0.8])
      k.cyl(wx, 0, wz, 0.32, 0.25, "#222226", { rx: Math.PI / 2, sides: 10, noAo: true });
  k.box(1.71, 0.5, 0.5, 0.04, 0.16, 0.3, lit ? "#FFF2C8" : "#E8E8E8", { glow: lit, noAo: true });
  k.box(1.71, 0.5, -0.5, 0.04, 0.16, 0.3, lit ? "#FFF2C8" : "#E8E8E8", { glow: lit, noAo: true });
  k.box(-1.71, 0.5, 0.55, 0.04, 0.14, 0.24, "#C8302A", { glow: lit, noAo: true });
  k.box(-1.71, 0.5, -0.55, 0.04, 0.14, 0.24, "#C8302A", { glow: lit, noAo: true });
}
