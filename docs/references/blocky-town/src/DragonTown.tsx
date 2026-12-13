import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTex, rng, shade} from './tex';
import {Batch, std, rep, worldUV, lumpGeo, pebble, speckle, skyTex} from './City';

// VIDEO 3 TOWN — "Emberdale": a stone-and-timber valley town where every roof has a dragon perch.
// Own layout, landmark (the Hatchery Tower on the volcano), palette (warm gold + green, terracotta roofs) and sky.
// Grid scale kept from the kit: ROAD 36, WALK 12, street faces at |x| = 30. Main street runs along z.
export const D_ROAD = 36, D_WALK = 12, D_FRONT = 30, D_DEPTH = 24, D_FLOOR = 11;
export const STREET = {z0: 170, z1: -190};
export const PLAZA_Z = -235;                                     // plaza centre (fountain)
export const HALL = [0, 0, -300];                                // town hall front door (faces +z)
export const HALL_ROOF = [0, 47, -322];                          // where the mayor's dragon sleeps (scale 6, rotY π/2, lie 1)
export const BAKERY = [-D_FRONT, 0, 70];                         // street face of the bakery (left side)
export const POST = [D_FRONT, 0, 18];                            // post office (right side)
export const FIRE_ST = [-D_FRONT, 0, -44];                       // fire station (left)
export const SCHOOL = [D_FRONT, 0, -96];                         // school (right)
export const TOWER = [0, 0, -720];                               // Hatchery Tower base (on the hill top)
export const TOWER_TOP = 236;
export const D_SCREEN = [0, 150, -720 + 22.6];                   // giant screen centre, faces +z
export const D_SCREEN_SIZE: [number, number] = [56, 34];
export const MASON_HOME = [-112, 0, 128];                        // Mason's small cottage, door faces +x (lane off the street)
export const RICH_HOME = [150, 0, -40];                          // manor with a giant perch, faces −x
export const POOR_HOME = [-130, 0, 40];                          // tiny shack, faces +x

// PALETTE (user 2026-11-14: too many colours): warm base = terracotta roofs, cream walls, wood; ONE accent = teal. No rainbow.
export const D_ACCENT = '#2f7f86';
const ROOF_COLS = ['#c4573a', '#b24a32', '#cf6a44', '#a8432e', '#b8603e'];
const WALL_COLS = ['#fff1d8', '#ffe3c2', '#f6e6c8', '#ffeede', '#f3dcc0'];
const SHUTTER = [D_ACCENT, '#6b4226', D_ACCENT, '#7a4a2a'];

const stoneTex = () => canvasTex('dStone', 256, 256, (g, w, h) => {           // 8 x 8 units, irregular blocks
  g.fillStyle = '#b9a58a'; g.fillRect(0, 0, w, h); const r = rng(31);
  for (let row = 0; row < 8; row++) {
    let x = -r() * 40; const y = row * 32;
    while (x < w) { const bw = 40 + r() * 34; g.fillStyle = shade(['#cdb89a', '#bfa889', '#d6c3a5', '#b49d80'][Math.floor(r() * 4)], 1); g.fillRect(x + 2, y + 2, bw - 4, 28);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 2, y + 2, bw - 4, 4); x += bw; }
  }
  speckle(g, w, h, 300, 3, 0.05);
});
const plasterTex = () => canvasTex('dPlaster', 128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); speckle(g, w, h, 220, 5, 0.035); });
const roofTex = () => canvasTex('dRoof', 128, 128, (g, w, h) => {              // 4 x 4 units: scalloped tiles
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let row = 0; row < 4; row++) for (let i = -1; i < 5; i++) {
    const x = i * 32 + (row % 2) * 16, y = row * 32;
    g.fillStyle = 'rgba(0,0,0,0.16)'; g.beginPath(); g.arc(x + 16, y + 28, 16, 0, Math.PI); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 4, y + 2, 24, 4);
  }
});
const cobbleTex = () => canvasTex('dCobble', 256, 256, (g, w, h) => {
  g.fillStyle = '#8f8576'; g.fillRect(0, 0, w, h); const r = rng(12);
  for (let row = 0; row < 10; row++) for (let i = 0; i < 10; i++) {
    const x = i * 26 + (row % 2) * 13 + (r() - 0.5) * 4, y = row * 26 + (r() - 0.5) * 4;
    g.fillStyle = ['#b8ad9a', '#a89d8a', '#c4b9a5', '#9f9480'][Math.floor(r() * 4)];
    g.beginPath(); g.ellipse(x + 12, y + 12, 11, 10, r(), 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.ellipse(x + 10, y + 9, 6, 4, 0, 0, Math.PI * 2); g.fill();
  }
});
const grassTex = () => canvasTex('dGrass', 256, 256, (g, w, h) => {
  g.fillStyle = '#74ad4c'; g.fillRect(0, 0, w, h); const r = rng(8);
  for (let i = 0; i < 1400; i++) { g.fillStyle = r() > 0.5 ? 'rgba(60,140,40,0.25)' : 'rgba(190,240,120,0.25)'; g.fillRect(r() * w, r() * h, 2, 5); }
});
export const signTex = (s: string, bg = '#6b3f22', fg = '#ffe6b0') => canvasTex(`dSign-${s}-${bg}`, 512, 160, (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a2210'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
  g.font = `900 ${s.length > 9 ? 64 : 80}px "Arial Black", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillText(s, w / 2 + 4, h / 2 + 6); g.fillStyle = fg; g.fillText(s, w / 2, h / 2 + 2);
});
// unit prism, gable triangle in the z-y plane, ridge along x (0..1 high)
const prismGeo = () => {
  const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.lineTo(-0.5, 0);
  const g = new THREE.ExtrudeGeometry(s, {depth: 1, bevelEnabled: false}); g.translate(0, 0, -0.5); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g;
};
const coneGeo = (seg = 7) => { const g = new THREE.ConeGeometry(1, 1, seg); g.translate(0, 0.5, 0); return g; };

export type DTown = {group: THREE.Group; screen: THREE.Mesh; setNight: (n: boolean) => void};
let handle: DTown | null = null;
export const getDragonTown = () => handle ?? (handle = buildDragonTown());

const buildDragonTown = (): DTown => {
  const G = new THREE.Group(); const r = rng(77);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 16), lump = lumpGeo(), prism = prismGeo(), cone = coneGeo(), cone4 = coneGeo(4);
  const mWin = std({color: '#ffffff', emissive: '#ffcf7a', emissiveIntensity: 0.06, roughness: 0.25});
  const mLamp = std({color: '#fff3d0', emissive: '#ffc062', emissiveIntensity: 0.3});
  const B = {
    stone: new Batch(box, worldUV(std({map: stoneTex(), roughness: 0.9}), 8, 8)),
    plaster: new Batch(box, worldUV(std({map: plasterTex(), roughness: 0.92}), 6, 6)),
    roof: new Batch(prism, worldUV(std({map: roofTex(), roughness: 0.75}), 4, 4)),
    wood: new Batch(box, std({color: '#6b4226', roughness: 0.8})),
    trim: new Batch(box, std({roughness: 0.75})),
    win: new Batch(box, mWin, false), lamp: new Batch(box, mLamp, false),
    cyl: new Batch(cyl, std({roughness: 0.8})),
    leaf: new Batch(lump, std({roughness: 0.9, bumpMap: pebble(), bumpScale: 6})),
    rock: new Batch(cone, std({roughness: 0.95, flatShading: true})),
    flag: new Batch(cone4, std({roughness: 0.8, side: THREE.DoubleSide}), false),
  };
  const dk = '#4a2e1c';
  // ---------- ground ----------
  const plane = (w: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; G.add(m); return m;
  };
  plane(8000, 8000, std({map: rep(grassTex(), 400, 400)}), 0, -0.05, -500);
  const len = STREET.z0 - STREET.z1, zc = (STREET.z0 + STREET.z1) / 2;
  plane(D_ROAD, len + 40, std({map: rep(cobbleTex(), D_ROAD / 4.5, (len + 40) / 4.5), roughness: 0.9}), 0, 0.01, zc - 20);
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(D_WALK, 0.4, len), std({map: rep(stoneTex(), D_WALK / 8, len / 8), color: '#e6dccb'}));
    m.position.set(s * (D_ROAD / 2 + D_WALK / 2), 0.2, zc); m.receiveShadow = true; G.add(m);
  }
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(78, 48), std({map: rep(cobbleTex(), 16, 16), color: '#e8dfcf'})); plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.03, PLAZA_Z); plaza.receiveShadow = true; G.add(plaza);
  // lanes to the cottages
  plane(110, 14, std({map: rep(cobbleTex(), 12, 1.5), color: '#d9cdb8'}), -D_FRONT - 55, 0.02, MASON_HOME[2]);
  plane(110, 14, std({map: rep(cobbleTex(), 12, 1.5), color: '#d9cdb8'}), D_FRONT + 55, 0.02, RICH_HOME[2]);

  // ---------- houses ----------
  // a house: street face at x = side * face, centre z, width w (along z), floors, depth d. Gable faces the street.
  const house = (side: number, face: number, z: number, w: number, floors: number, d = D_DEPTH, opts: {roof?: string; wall?: string; perch?: boolean; door?: string; noWin?: boolean} = {}) => {
    const roofC = opts.roof ?? pick(ROOF_COLS), wallC = opts.wall ?? pick(WALL_COLS), sh = pick(SHUTTER);
    const xc = side * (face + d / 2), H = floors * D_FLOOR;
    B.stone.add(xc, D_FLOOR / 2, z, d, D_FLOOR, w);
    if (floors > 1) B.plaster.add(xc - side * 0.6, D_FLOOR + (H - D_FLOOR) / 2, z, d + 1.2, H - D_FLOOR, w + 1.2, wallC);
    // timber frame on the street face
    const fx = side * (face - 1.25);
    if (floors > 1) {
      for (let k = 0; k <= 3; k++) B.wood.add(fx, D_FLOOR + (H - D_FLOOR) / 2, z - w / 2 + 0.4 + k * (w - 0.8) / 3, 0.5, H - D_FLOOR, 0.7, dk);
      for (let f = 1; f <= floors; f++) B.wood.add(fx, f * D_FLOOR, z, 0.6, 0.7, w + 1.2, dk);
    }
    // windows with shutters and flower boxes
    if (!opts.noWin) for (let f = 0; f < floors; f++) {
      const n = Math.max(1, Math.floor(w / 8)), y = f * D_FLOOR + (f === 0 ? 6.2 : 5.8);
      for (let i = 0; i < n; i++) {
        const wz = z - w / 2 + (i + 0.5) * (w / n);
        if (f === 0 && Math.abs(wz - z) < w / n / 2 + 0.1) continue;          // door goes here
        const wx = side * (face - 0.15) - side * (f > 0 ? 1.2 : 0);
        B.trim.add(wx, y, wz, 0.4, 4.4, 3.4, '#f7ecd8');
        B.win.add(wx - side * 0.12, y, wz, 0.3, 3.6, 2.6);
        B.trim.add(wx - side * 0.1, y, wz, 0.32, 0.25, 2.6, '#f7ecd8');
        for (const s2 of [-1, 1]) B.trim.add(wx - side * 0.1, y, wz + s2 * 2.15, 0.3, 3.8, 1.1, sh);
        if (f > 0) { B.wood.add(wx - side * 0.7, y - 2.5, wz, 1.1, 0.8, 3.4, '#8a5a34'); for (let k = -1; k <= 1; k++) B.leaf.add(wx - side * 0.8, y - 1.9, wz + k * 1.05, 0.55, 0.45, 0.55, ['#c4473a', '#f4ecd8', '#c4473a'][(k + 1 + i) % 3]); }
      }
    }
    // door (arched look: door + round top)
    const dx = side * (face - 0.2);
    B.wood.add(dx, 3.4, z, 0.5, 6.8, 3.8, opts.door ?? '#7a4a2a');
    B.cyl.add(dx + side * 0.06, 6.8, z, 1.9, 0.38, 1.9, opts.door ?? '#7a4a2a', Math.PI / 2);   // thinner + set back: no coplanar faces with the door box
    B.trim.add(dx - side * 0.1, 3.4, z + 1.2, 0.3, 0.5, 0.5, '#ffc845');
    // roof
    const rh = Math.min(16, w * 0.55);
    B.roof.add(xc - side * 0.6, H, z, d + 4, rh, w + 3.4, roofC);
    B.stone.add(xc + side * d * 0.2, H + rh * 0.55, z + w * 0.22, 2.6, rh * 0.9, 2.6, '#a8957a');     // chimney
    // dragon perch: a beam out of the gable with a round wooden pad
    if (opts.perch !== false) {
      const py = H + rh * 0.42;
      B.wood.add(side * (face - 3.2), py, z, 7, 0.9, 1.2, dk);
      B.cyl.add(side * (face - 6.2), py + 0.55, z, 3.0, 0.5, 3.0, '#8a5a34');
    }
    return {H, rh, roofTop: H + rh};
  };

  const special: {z: number; side: number}[] = [{z: BAKERY[2], side: -1}, {z: POST[2], side: 1}, {z: FIRE_ST[2], side: -1}, {z: SCHOOL[2], side: 1}];
  for (const side of [-1, 1]) {
    let z = STREET.z0 - 6;
    while (z > STREET.z1 + 10) {
      const w = 16 + Math.floor(r() * 4) * 2;
      const sp = special.find((s) => s.side === side && z - w < s.z + 15 && z > s.z - 15);
      if (sp) { z = sp.z - 15.5; continue; }                                      // leave room for the special building (28 wide)
      house(side, D_FRONT, z - w / 2, w, 2 + Math.floor(r() * 2));
      z -= w + 1.5;
    }
  }
  // special buildings: wider, own colours and signs (signs are separate meshes, see below)
  const bakery = house(-1, D_FRONT, BAKERY[2], 28, 2, D_DEPTH, {roof: '#b24a32', wall: '#ffe7c4'});
  const post = house(1, D_FRONT, POST[2], 28, 3, D_DEPTH, {roof: '#a8432e', wall: '#fff1d8'});
  house(-1, D_FRONT, FIRE_ST[2], 28, 2, D_DEPTH + 6, {roof: '#b24a32', wall: '#ffeede', door: '#b8402e', noWin: true});
  house(1, D_FRONT, SCHOOL[2], 28, 3, D_DEPTH, {roof: '#c4573a', wall: '#fff6e0'});
  // fire station: two big red arched doors
  for (const dz of [-6.5, 6.5]) { B.wood.add(-D_FRONT + 0.2, 4.8, FIRE_ST[2] + dz, 0.6, 9.6, 10.5, '#b8402e'); B.trim.add(-D_FRONT + 0.4, 4.8, FIRE_ST[2] + dz, 0.4, 9.6, 0.4, '#ffffff'); }
  // bakery: brick oven bulging out of the front with a glowing mouth
  B.stone.add(-D_FRONT + 3, 3.2, BAKERY[2] + 8, 6, 6.4, 8, '#c4704a');
  B.lamp.add(-D_FRONT + 6.05, 2.6, BAKERY[2] + 8, 0.2, 2.6, 4);
  // town hall: wide, tall, clock tower, broad roof the mayor's dragon sleeps on
  B.stone.add(HALL[0], 14, HALL[2] - 22, 76, 28, 44, '#d8c8aa');
  B.plaster.add(HALL[0], 34, HALL[2] - 22, 70, 12, 40, '#fff4e0');
  for (let i = -3; i <= 3; i++) { B.stone.add(HALL[0] + i * 10, 14, HALL[2] + 1.5, 3, 28, 3, '#efe4cf'); }
  B.roof.add(HALL[0], 40, HALL[2] - 22, 76, 14, 48, '#5b4a45', 0);
  B.stone.add(HALL[0] - 46, 34, HALL[2] - 22, 14, 68, 14, '#d8c8aa');
  B.roof.add(HALL[0] - 46, 68, HALL[2] - 22, 16, 12, 16, '#5b4a45');
  B.trim.add(HALL[0] - 46, 56, HALL[2] - 14.9, 9, 9, 0.4, '#fff8e8');
  B.wood.add(HALL[0], 6, HALL[2] + 0.2, 10, 12, 0.6, '#7a4a2a');
  for (let i = 0; i < 9; i++) B.stone.add(HALL[0], 0.25 + i * 0.0, HALL[2] + 4 + i * 1.2, 40 - i * 0.6, 0.5 + (8 - i) * 0.0, 1.2, '#e8dcc6');
  // fountain with a dragon-egg statue
  B.cyl.add(0, 1.4, PLAZA_Z, 14, 2.8, 14, '#d8c8aa'); B.cyl.add(0, 2.85, PLAZA_Z, 12.6, 0.2, 12.6, '#5fc6e8');
  B.cyl.add(0, 6, PLAZA_Z, 2, 8, 2, '#d8c8aa'); B.leaf.add(0, 12, PLAZA_Z, 3.2, 4.2, 3.2, '#e0b04a');

  // cottages off the street
  const cottage = (x: number, z: number, faceX: number, w: number, floors: number, roof: string) => house(faceX > 0 ? -1 : 1, -x * Math.sign(faceX) - 0 + 0, z, w, floors, 18, {roof});
  // Mason's cottage: small, one floor + attic, faces +x (toward the street) at MASON_HOME
  house(-1, -MASON_HOME[0], MASON_HOME[2], 18, 2, 18, {roof: D_ACCENT, wall: '#fff1d8'});
  house(-1, -POOR_HOME[0], POOR_HOME[2], 12, 1, 12, {roof: '#8f7a64', wall: '#e6d6bc', perch: false});
  house(1, RICH_HOME[0], RICH_HOME[2], 40, 4, 34, {roof: '#a8432e', wall: '#fffaf0'});
  void cottage;
  // giant perch on the manor
  B.wood.add(RICH_HOME[0] - 2, 64, RICH_HOME[2] + 26, 2.4, 22, 2.4, dk); B.cyl.add(RICH_HOME[0] - 2, 75.5, RICH_HOME[2] + 26, 12, 1, 12, '#8a5a34');

  // ---------- street furniture ----------
  for (let z = STREET.z0 - 14; z > STREET.z1; z -= 32) for (const s of [-1, 1]) {
    const x = s * (D_ROAD / 2 + 1.4);
    B.cyl.add(x, 4.5, z, 0.32, 9, 0.32, '#2a2a30'); B.trim.add(x, 9.2, z, 1.6, 0.4, 1.6, '#2a2a30');
    B.lamp.add(x, 8.2, z, 1.2, 1.6, 1.2); B.trim.add(x, 7.3, z, 1.5, 0.3, 1.5, '#2a2a30');
  }
  // bunting across the street
  const FLAGS = ['#c4473a', '#f4ecd8', '#c4473a', D_ACCENT];
  for (let z = STREET.z0 - 30; z > STREET.z1 + 20; z -= 44) {
    const y0 = 20;
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, x = -D_FRONT + 2 + u * (2 * D_FRONT - 4), y = y0 - Math.sin(u * Math.PI) * 4;
      if (i < 24) B.trim.add(x + (2 * D_FRONT - 4) / 48, y + 0.1, z, (2 * D_FRONT - 4) / 24, 0.12, 0.12, '#f4ecd8');
      B.flag.add(x, y - 1.6, z, 0.9, -1.6, 0.06, FLAGS[i % FLAGS.length]);
    }
  }
  // market stalls around the plaza
  for (let k = 0; k < 6; k++) {
    const a = Math.PI * 0.15 + k * Math.PI * 0.14, x = Math.cos(a) * 62 * (k % 2 ? 1 : -1), z = PLAZA_Z + Math.sin(a) * 40;
    B.wood.add(x, 2, z, 8, 4, 5, '#8a5a34'); for (const sx of [-3.6, 3.6]) B.wood.add(x + sx, 4, z, 0.4, 8, 0.4, dk);
    B.roof.add(x, 7.6, z, 9, 2.2, 6, k % 2 ? '#f4ecd8' : '#c4473a');
  }
  // trees
  const tree = (x: number, z: number, s = 1) => { B.cyl.add(x, 3 * s, z, 0.7 * s, 6 * s, 0.7 * s, '#7a4f2e'); B.leaf.add(x, 8.5 * s, z, 4.6 * s, 4.2 * s, 4.6 * s, pick(['#4cae4a', '#5cbf55', '#3f9a44', '#79c95a'])); };
  for (let i = 0; i < 220; i++) {
    const x = (r() - 0.5) * 900, z = 260 - r() * 1000;
    if (Math.abs(x) < D_FRONT + D_DEPTH + 18 && z > STREET.z1 - 30 && z < STREET.z0 + 10) continue;
    if (Math.hypot(x, z - PLAZA_Z) < 95 || Math.hypot(x - HALL[0], z - HALL[2] + 22) < 60) continue;
    if (Math.hypot(x - MASON_HOME[0] + 9, z - MASON_HOME[2]) < 26 || Math.hypot(x - RICH_HOME[0] - 17, z - RICH_HOME[2]) < 40 || Math.hypot(x - POOR_HOME[0] + 6, z - POOR_HOME[2]) < 18) continue;
    if (Math.abs(x) < 70 && z < -380 && z > -800) continue;                    // the hill path
    tree(x, z, 0.8 + r() * 0.7);
  }
  for (const [x, z] of [[-60, -200], [60, -200], [-70, -270], [70, -270]]) tree(x, z, 1.1);

  // ---------- hill, Hatchery Tower, volcano, mountains ----------
  B.rock.add(TOWER[0], -2, TOWER[2], 210, 62, 190, '#6a9c48');                    // grassy hill under the tower
  const volcano = new THREE.Mesh(new THREE.CylinderGeometry(85, 400, 320, 13, 1, true), std({color: '#7a5a4a', flatShading: true, roughness: 0.95})); volcano.position.set(0, 158, -1250); volcano.receiveShadow = true; G.add(volcano);
  const lava = new THREE.Mesh(new THREE.CircleGeometry(84, 13), new THREE.MeshBasicMaterial({color: new THREE.Color('#ff7a2a').multiplyScalar(1.4)})); lava.rotation.x = -Math.PI / 2; lava.position.set(0, 312, -1250); G.add(lava);
  // tower: stone drum, gold egg dome, screen on the front, glowing rings
  B.cyl.add(TOWER[0], 60 + 70, TOWER[2], 22, 140, 22, '#d8c8aa');
  for (const y of [90, 130, 175]) B.cyl.add(TOWER[0], y, TOWER[2], 23.5, 2.5, 23.5, '#c4473a');
  // arched windows around the drum + hanging banners
  for (let k = 0; k < 12; k++) for (const y of [108, 186]) { const a = k / 12 * Math.PI * 2; if (y === 186 || Math.abs(Math.sin(a / 2)) > 0.5 || Math.cos(a) < 0.3)
    { B.win.add(TOWER[0] + Math.sin(a) * 22, y, TOWER[2] + Math.cos(a) * 22, 3.2, 8, 3.2); B.cyl.add(TOWER[0] + Math.sin(a) * 22, y + 4, TOWER[2] + Math.cos(a) * 22, 1.6, 3.4, 1.6, '#fff1d0'); } }
  for (const s of [-1, 1]) { B.trim.add(TOWER[0] + s * 34, 112, TOWER[2] + 20, 7, 30, 0.4, '#c4473a'); B.trim.add(TOWER[0] + s * 34, 98, TOWER[2] + 20.1, 7, 3, 0.45, '#ffc845'); }
  B.leaf.add(TOWER[0], 214, TOWER[2], 20, 30, 20, '#ffc845');
  B.cyl.add(TOWER[0], 196, TOWER[2], 25, 4, 25, '#c4473a');
  B.wood.add(TOWER[0], 150, TOWER[2] + 21.5, D_SCREEN_SIZE[0] + 4, D_SCREEN_SIZE[1] + 4, 1.6, '#2a2a30');
  // mountains: two rings, snow caps
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + r() * 0.1, R = 1500 + r() * 500, x = Math.sin(a) * R * 1.3, z = -400 + Math.cos(a) * R;
    if (Math.abs(x) < 300 && z < -1000 && z > -1500) continue;
    const h = 380 + r() * 420, w = 300 + r() * 260;
    B.rock.add(x, -5, z, w, h, w * 0.9, pick(['#7d8fa8', '#8a9ab0', '#6f8299']));
    B.rock.add(x, h * 0.72 - 5, z, w * 0.29, h * 0.29, w * 0.29 * 0.9, '#ffffff');
  }
  for (const b of Object.values(B)) G.add((b as Batch).mesh());

  // giant screen (texture set per shot)
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(...D_SCREEN_SIZE), new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}));
  screen.position.set(D_SCREEN[0], D_SCREEN[1], D_SCREEN[2]); G.add(screen);
  // shop signs
  const sign = (text: string, x: number, y: number, z: number, side: number, bg?: string) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.1), std({map: signTex(text, bg), roughness: 0.7}));
    m.position.set(x, y, z); m.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; G.add(m);
  };
  sign('BAKERY', -D_FRONT + 0.35, 9.0, BAKERY[2], -1);
  sign('POST', D_FRONT - 0.35, 9.0, POST[2], 1);
  sign('FIRE', -D_FRONT + 0.35, 11.6, FIRE_ST[2], -1);
  sign('SCHOOL', D_FRONT - 0.35, 9.0, SCHOOL[2], 1);
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(30, 7), std({map: signTex('TOWN HALL'), roughness: 0.7})); hall.position.set(HALL[0], 22, HALL[2] + 3.2); G.add(hall);
  void bakery; void post;
  const setNight = (n: boolean) => { mWin.emissiveIntensity = n ? 0.7 : 0.06; mLamp.emissiveIntensity = n ? 2.4 : 0.3; lava.visible = true; };
  return {group: G, screen, setNight};
};

export const DragonTown: React.FC<{night: boolean; screen?: THREE.Texture; visible?: boolean}> = ({night, screen, visible = true}) => {
  const c = getDragonTown();
  const m = c.screen.material as THREE.MeshBasicMaterial;
  if (screen && m.map !== screen) { m.map = screen; m.needsUpdate = true; }
  c.screen.visible = !!screen; c.setNight(night); c.group.visible = visible;
  return <primitive object={c.group} />;
};
export const ValleySky: React.FC<{night: boolean}> = ({night}) => {
  const M = useMemo(() => ({
    d: new THREE.MeshBasicMaterial({map: skyTex('valley'), side: THREE.BackSide, fog: false, depthWrite: false}),
    n: new THREE.MeshBasicMaterial({map: skyTex('valleyNight'), side: THREE.BackSide, fog: false, depthWrite: false}),
  }), []);
  return <mesh material={night ? M.n : M.d} renderOrder={-2}><sphereGeometry args={[4500, 48, 24]} /></mesh>;
};
