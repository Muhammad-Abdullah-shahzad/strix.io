import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTex, rng, shade} from './tex';
import {Batch, std, rep, worldUV, lumpGeo, pebble, speckle, skyTex} from './City';

// VIDEO 4 TOWN — "Tickford": a modern grid town on a bay, inspired by the common look of popular Roblox town games (TOWNS.md):
// wide asphalt roads with yellow centre lines + crosswalks, white/grey concrete + glass downtown, a fountain plaza, a park, a lawn suburb, a bay with docks.
// Landmark: the TIME TOWER (glass tower, clock faces, giant cyan counter screen) behind the plaza. Rich villas on Clock Hill; poor sell hours at the Time Market.
// Palette: white/grey/glass + green lawns + blue sky; ONE accent = cyan. Grid scale kept: ROAD 36, WALK 12, street faces at |x| = 30.
export const T_ROAD = 36, T_WALK = 12, T_FRONT = 30, T_FLOOR = 11;
export const AVE = {z0: 190, z1: -200};                 // main avenue along z
export const CROSS_Z = 0;                               // cross street along x
export const PLAZA = [0, 0, -250];                      // fountain plaza centre
export const TOWER = [0, 0, -360];                      // Time Tower base centre (60 x 60 footprint)
export const TOWER_H = 230;
export const T_SCREEN = [0, 62, -360 + 30.4];           // giant counter screen on the tower front (faces +z)
export const T_SCREEN_SIZE: [number, number] = [44, 26];
export const CANDY = [-T_FRONT, 0, 120];                // candy shop street face (left side), shopfront faces +x
export const PHONE = [T_FRONT, 0, 120];                 // phone store (right side), faces −x
export const SALE_HOUSE = [-195, 0, 40];                // suburb house with the "40 YEARS" sign, faces +x (toward Maple Lane at x = -140); fence at x = -170
export const LEO_HOUSE = [-195, 0, -40];                // Leo's small house, faces +x; door at x = -184
export const BUS_STOP = [T_FRONT - 4, 0, 60];           // bus stop shelter on the right sidewalk
export const PARK = [-110, 0, -175];                    // park centre (left, behind the downtown block)
export const SCHOOL = [T_FRONT, 0, -110];               // school (right side), faces −x
export const MARKET = [0, 0, 300];                      // Time Market on the docks (south end of the avenue)
export const HILL = [260, 0, -120];                     // Clock Hill (east), villas on top at y ≈ 60
export const HILL_TOP = 58;
export const ICE_CREAM = [-T_FRONT + 6, 0, 0 + 26];     // ice-cream cart on the left sidewalk near the crossing

const CONCRETE = ['#f2f2ee', '#e6e8ea', '#d9dde2', '#f4efe6', '#cfd5dc'];
const ROOFS = ['#5a6270', '#4c5361', '#6b7380'];
export const T_ACCENT = '#20c6dc';

const asphaltTex = () => canvasTex('tAsphalt2', 512, 512, (g, w, h) => {     // 36 x 36 units: worn asphalt, patches, cracks, tyre tracks, yellow double centre line
  g.fillStyle = '#585c63'; g.fillRect(0, 0, w, h); speckle(g, w, h, 2600, 3, 0.07); const r = rng(77), u = w / 36;
  for (const x of [4.5, 13.5, 22.5, 31.5]) { const gr = g.createLinearGradient((x - 1.6) * u, 0, (x + 1.6) * u, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(20,22,26,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect((x - 1.6) * u, 0, 3.2 * u, h); }
  for (let i = 0; i < 6; i++) { g.fillStyle = r() > 0.5 ? 'rgba(30,32,36,0.25)' : 'rgba(120,124,130,0.18)'; g.fillRect(r() * w, r() * h, 30 + r() * 60, 20 + r() * 40); }
  g.strokeStyle = 'rgba(25,27,30,0.55)'; g.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 30; y += 8 + r() * 14; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 5; i++) { const x = r() * w, y = r() * h, s = 6 + r() * 10, gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(15,15,18,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, 2 * s, 2 * s); }
  g.fillStyle = '#e9b92e'; g.fillRect(w / 2 - 0.55 * u, 0, 0.35 * u, h); g.fillRect(w / 2 + 0.2 * u, 0, 0.35 * u, h);
  g.fillStyle = '#ececec'; for (const x of [1.2, 34.5]) g.fillRect(x * u, 0, 0.3 * u, h);
  for (const x of [9, 26.7]) for (let y = 0; y < h; y += 6 * u) g.fillRect(x * u, y, 0.3 * u, 3 * u);
  g.fillStyle = 'rgba(88,92,99,0.35)'; for (let i = 0; i < 300; i++) g.fillRect(r() * w, r() * h, 2, 2);   // wear on the paint
});
const crossTex = () => canvasTex('tCross', 512, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ececec'; for (let i = 0; i < 10; i++) g.fillRect(10 + i * 50, 10, 30, h - 20); g.fillStyle = 'rgba(88,92,99,0.4)'; const r = rng(4); for (let i = 0; i < 400; i++) g.fillRect(r() * w, r() * h, 2, 2); });
const walkTex = () => canvasTex('tWalk2', 128, 128, (g, w, h) => {            // 4 x 4 units: staggered pavers with grout and colour variation
  g.fillStyle = '#a9adb3'; g.fillRect(0, 0, w, h); const r = rng(9);
  for (let row = 0; row < 8; row++) for (let i = -1; i < 5; i++) { const x = i * 32 + (row % 2) * 16, y = row * 16, v = 196 + r() * 22 | 0;
    g.fillStyle = `rgb(${v},${v + 2},${v + 5})`; g.fillRect(x + 1.2, y + 1.2, 29.6, 13.6); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 1.2, y + 1.2, 29.6, 2); }
  speckle(g, w, h, 260, 7, 0.04);
});
const lawnTex = () => canvasTex('tLawn', 256, 256, (g, w, h) => {
  g.fillStyle = '#68a64c'; g.fillRect(0, 0, w, h); const r = rng(4);
  for (let i = 0; i < 1200; i++) { g.fillStyle = r() > 0.5 ? 'rgba(50,120,40,0.22)' : 'rgba(170,220,120,0.2)'; g.fillRect(r() * w, r() * h, 2, 5); }
});
const panelTex = () => canvasTex('tPanel2', 256, 256, (g, w, h) => {         // 8 x 11 units: concrete panel, seams, soft rain streaks, grain
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); speckle(g, w, h, 900, 2, 0.035); const r = rng(31);
  for (let i = 0; i < 9; i++) { const x = r() * w, gr = g.createLinearGradient(0, 0, 0, h * (0.3 + r() * 0.5)); gr.addColorStop(0, 'rgba(70,74,80,0.10)'); gr.addColorStop(1, 'rgba(70,74,80,0)'); g.fillStyle = gr; g.fillRect(x, 0, 3 + r() * 6, h); }
  g.fillStyle = 'rgba(0,0,0,0.13)'; g.fillRect(0, h - 4, w, 4); g.fillRect(w - 3, 0, 3, h);
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, h - 6, w, 2);
});
const glassTex = () => canvasTex('tGlass2', 256, 256, (g, w, h) => {          // 8 x 11 units: curtain wall cell with sky + cloud reflection and mullions
  const gr = g.createLinearGradient(0, 0, w * 0.3, h); gr.addColorStop(0, '#d6f0fb'); gr.addColorStop(0.5, '#93cbea'); gr.addColorStop(1, '#5c9fcf'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(w * 0.62, h * 0.28, 60, 14, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(w * 0.4, h * 0.34, 40, 10, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.moveTo(w * 0.1, 0); g.lineTo(w * 0.32, 0); g.lineTo(w * 0.04, h); g.lineTo(0, h); g.fill();
  g.fillStyle = 'rgba(20,50,80,0.18)'; g.fillRect(0, h * 0.75, w, h * 0.25);
  g.fillStyle = '#eef1f4'; g.fillRect(0, h - 10, w, 10); g.fillRect(0, 0, 8, h); g.fillRect(w / 2 - 3, 0, 6, h);
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(8, h - 12, w - 8, 2);
});
const shopTex = (k: number) => canvasTex(`tShop${k}`, 256, 160, (g, w, h) => {   // shop window with goods silhouettes
  g.fillStyle = '#cfeaf5'; g.fillRect(0, 0, w, h);
  const r = rng(k + 3); for (let i = 0; i < 9; i++) { g.fillStyle = ['#ffffff', '#9fb4c4', '#20c6dc', '#e6e8ea'][Math.floor(r() * 4)]; const x = 12 + i * 26, hh = 20 + r() * 50; g.fillRect(x, h - 18 - hh, 18, hh); }
  g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.moveTo(30, 0); g.lineTo(90, 0); g.lineTo(40, h); g.lineTo(0, h); g.fill();
  g.fillStyle = '#e9edf1'; g.fillRect(0, h - 12, w, 12);
});
export const tSignTex = (s: string, sub = '') => canvasTex(`tSign-${s}-${sub}`, 512, 160, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = T_ACCENT; g.fillRect(0, h - 22, w, 22);
  g.font = `900 ${s.length > 10 ? 60 : 78}px "Arial Black", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#26303d'; g.fillText(s, w / 2, sub ? 58 : h / 2 - 8);
  if (sub) { g.font = '900 34px "Arial Black", Arial'; g.fillStyle = '#1aa2b5'; g.fillText(sub, w / 2, 112); }
});
export const priceTex = (item: string, price: string) => canvasTex(`tPrice-${item}-${price}`, 512, 256, (g, w, h) => {
  g.fillStyle = '#0b1b26'; g.fillRect(0, 0, w, h); g.strokeStyle = T_ACCENT; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 64px "Arial Black", Arial'; g.fillStyle = '#ffffff'; g.fillText(item, w / 2, 78);
  g.font = '900 86px "Arial Black", Arial'; g.shadowColor = T_ACCENT; g.shadowBlur = 20; g.fillStyle = '#5ff0ff'; g.fillText(price, w / 2, 172);
});
const clockFaceTex = () => canvasTex('tClock', 512, 512, (g, w, h) => {
  g.fillStyle = '#f7f9fb'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#26303d'; g.lineWidth = 14; g.stroke();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.lineWidth = i % 3 ? 8 : 16; g.beginPath(); g.moveTo(w / 2 + Math.sin(a) * 200, h / 2 - Math.cos(a) * 200); g.lineTo(w / 2 + Math.sin(a) * 230, h / 2 - Math.cos(a) * 230); g.stroke(); }
  g.fillStyle = T_ACCENT; g.beginPath(); g.arc(w / 2, h / 2, 18, 0, Math.PI * 2); g.fill();
});
const prismGeo = () => {
  const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.lineTo(-0.5, 0);
  const g = new THREE.ExtrudeGeometry(s, {depth: 1, bevelEnabled: false}); g.translate(0, 0, -0.5); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g;
};
const coneGeo = (seg = 8) => { const g = new THREE.ConeGeometry(1, 1, seg); g.translate(0, 0.5, 0); return g; };

// ---------- richer textures (box UV = each face shows the whole texture; worldUV = tiles in world units) ----------
const winTex = (night: boolean) => canvasTex(`tWin-${night}`, 128, 160, (g, w, h) => {          // one framed window, used with box UV
  g.fillStyle = '#f4f5f6'; g.fillRect(0, 0, w, h);
  if (night) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffd99a'); gr.addColorStop(1, '#ffb866'); g.fillStyle = gr; }
  else { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#cdeefa'); gr.addColorStop(1, '#6fb3dc'); g.fillStyle = gr; }
  g.fillRect(12, 12, w - 24, h - 30);
  if (!night) { g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.moveTo(22, 12); g.lineTo(52, 12); g.lineTo(24, h - 18); g.lineTo(12, h - 18); g.fill(); }
  g.fillStyle = '#f4f5f6'; g.fillRect(w / 2 - 4, 12, 8, h - 30); g.fillRect(12, h * 0.45, w - 24, 7);
  g.fillStyle = '#c9ced4'; g.fillRect(4, h - 18, w - 8, 10);                                    // sill
});
const winNightMask = () => canvasTex('tWinMask', 128, 160, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(12, 12, w - 24, h - 30); g.fillStyle = '#000'; g.fillRect(w / 2 - 4, 12, 8, h - 30); g.fillRect(12, h * 0.45, w - 24, 7); });
const brickTex = () => canvasTex('tBrick', 256, 256, (g, w, h) => {                                  // 8 x 8 units
  g.fillStyle = '#d8d2c8'; g.fillRect(0, 0, w, h); const r = rng(13);
  for (let row = 0; row < 16; row++) for (let i = -1; i < 9; i++) { const x = i * 32 + (row % 2) * 16;
    g.fillStyle = `rgb(${200 + r() * 30 | 0},${188 + r() * 26 | 0},${172 + r() * 24 | 0})`; g.fillRect(x + 1.5, row * 16 + 1.5, 29, 13); }
  speckle(g, w, h, 300, 21, 0.05);
});
const sidingTex = () => canvasTex('tSiding', 128, 128, (g, w, h) => {                                // 4 x 4 units: horizontal boards
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(0, i * 16 + 13, w, 3); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(0, i * 16, w, 2); }
});
const shingleTex = () => canvasTex('tShingle', 128, 128, (g, w, h) => {                              // 4 x 4 units
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); const r = rng(6);
  for (let row = 0; row < 8; row++) for (let i = -1; i < 5; i++) { const x = i * 32 + (row % 2) * 16; g.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.1})`; g.fillRect(x + 1, row * 16 + 1, 30, 14); }
});
const stripeTex = (a: string, b: string) => canvasTex(`tStripe-${a}-${b}`, 128, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 16, 0, 16, h); } g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, h - 8, w, 8); });
const lawn2Tex = () => canvasTex('tLawn2', 256, 256, (g, w, h) => {                                   // muted grass with mowing stripes + patches
  g.fillStyle = '#76a052'; g.fillRect(0, 0, w, h); const r = rng(5);
  for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'; g.fillRect(0, i * 64, w, 64); }
  for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, s = 10 + r() * 26, gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, r() > 0.5 ? 'rgba(60,110,40,0.22)' : 'rgba(170,200,110,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, 2 * s, 2 * s); }
  for (let i = 0; i < 1400; i++) { g.fillStyle = r() > 0.5 ? 'rgba(50,100,35,0.2)' : 'rgba(180,215,130,0.18)'; g.fillRect(r() * w, r() * h, 2, 4); }
});
const solarTex = () => canvasTex('tSolar', 64, 64, (g, w, h) => { g.fillStyle = '#1f3550'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8fb2d4'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, h); g.moveTo(0, i * 16); g.lineTo(w, i * 16); g.stroke(); } });
const SHOP_NAMES = ['BAKERY', 'CAFE', 'BOOKS', 'SHOES', 'FLOWERS', 'BANK', 'PIZZA', 'TOYS', 'PHARMACY', 'BURGERS', 'GYM', 'MUSIC', 'SALON', 'DINER', 'TECH', 'MARKET'];
const layered = (m: THREE.MeshStandardMaterial, k: number) => { m.polygonOffset = true; m.polygonOffsetFactor = -k; m.polygonOffsetUnits = -k * 4; return m; };

export type TTown = {group: THREE.Group; screen: THREE.Mesh; hands: THREE.Mesh[]; setNight: (n: boolean) => void};
let handle: TTown | null = null;
export const getTimeTown = () => handle ?? (handle = buildTimeTown());

const buildTimeTown = (): TTown => {
  const G = new THREE.Group(); const r = rng(404);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 16), lump = lumpGeo(), prism = prismGeo(), cone = coneGeo();
  const mGlass = std({map: glassTex(), roughness: 0.15, metalness: 0.1, emissive: '#5aa6e6', emissiveIntensity: 0.12});
  const mLamp = std({color: '#ffffff', emissive: '#e8f7ff', emissiveIntensity: 0.2});
  const mWin = std({map: winTex(false), roughness: 0.25, emissive: '#ffd9a0', emissiveMap: winNightMask(), emissiveIntensity: 0});
  const B = {
    panel: new Batch(box, worldUV(std({map: panelTex(), roughness: 0.85}), 8, 11)),
    brick: new Batch(box, worldUV(std({map: brickTex(), roughness: 0.9}), 8, 8)),
    siding: new Batch(box, worldUV(std({map: sidingTex(), roughness: 0.85}), 4, 4)),
    glass: new Batch(box, worldUV(mGlass, 8, 11), false),
    win: new Batch(box, mWin, false),
    trim: new Batch(box, std({roughness: 0.7})),
    gravel: new Batch(box, std({map: canvasTex('tGravel', 128, 128, (g, w, h) => { g.fillStyle = '#b9bdc3'; g.fillRect(0, 0, w, h); speckle(g, w, h, 2400, 11, 0.12); }), roughness: 0.95})),
    stone: new Batch(box, worldUV(std({map: canvasTex('tStone', 128, 128, (g, w, h) => { g.fillStyle = '#7d848e'; g.fillRect(0, 0, w, h); speckle(g, w, h, 500, 5, 0.08); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h - 3, w, 3); g.fillRect(w - 3, 0, 3, h); }), roughness: 0.8}), 4, 4)),
    dark: new Batch(box, std({roughness: 0.5, color: '#2b313b'})),
    roof: new Batch(prism, worldUV(std({map: shingleTex(), roughness: 0.8}), 4, 4)),
    cyl: new Batch(cyl, std({roughness: 0.7})),
    leaf: new Batch(lump, std({roughness: 0.9, bumpMap: pebble(), bumpScale: 6})),
    rock: new Batch(cone, std({roughness: 0.95, flatShading: true})),
    lamp: new Batch(box, mLamp, false),
    solar: new Batch(box, std({map: solarTex(), roughness: 0.3, metalness: 0.3}), false),
    awnC: new Batch(box, std({map: stripeTex('#20c6dc', '#ffffff'), roughness: 0.7})),
    awnG: new Batch(box, std({map: stripeTex('#7d8794', '#ffffff'), roughness: 0.7})),
    car: new Batch(box, std({roughness: 0.35, metalness: 0.2})),
    carGlass: new Batch(box, std({color: '#1e2a38', roughness: 0.1, metalness: 0.4}), false),
    wheel: new Batch(cyl, std({color: '#1d1f24', roughness: 0.6}), false),
    shops: [0, 1, 2, 3].map((k) => new Batch(box, std({map: shopTex(k), roughness: 0.2, emissive: '#ffffff', emissiveMap: shopTex(k), emissiveIntensity: 0.15}), false)),
  };
  const plane = (w: number, d: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.set(-Math.PI / 2, 0, ry); m.position.set(x, y, z); m.receiveShadow = true; G.add(m); return m;
  };
  // ---------- ground: layered planes are 0.1+ apart AND polygon-offset, so nothing flickers at any distance ----------
  plane(9000, 9000, std({map: rep(lawn2Tex(), 300, 300)}), 0, -0.25, -500);
  plane(3000, 1400, std({color: '#3f97c8', roughness: 0.12, metalness: 0.25}), 0, -0.1, 1060);
  const asphalt = (len: number, x: number, z: number, along: 'z' | 'x', layer: number, w = T_ROAD) => {
    const m = layered(std({map: rep(asphaltTex(), 1, len / 36), roughness: 0.85}), layer);
    plane(w, len, m, x, layer * 0.04, z, along === 'x' ? Math.PI / 2 : 0);
  };
  const aveLen = AVE.z0 - AVE.z1 + 60; asphalt(aveLen, 0, (AVE.z0 + AVE.z1) / 2 + 30, 'z', 3);
  asphalt(560, 0, CROSS_Z, 'x', 1);
  asphalt(380, -140, 40, 'z', 2);                                                   // Maple Lane
  asphalt(380, -240, 40, 'z', 2, 24);                                               // Oak Lane (outer suburb)
  asphalt(300, 0, 205, 'x', 1, 24);                                                 // Harbor Road along the docks
  const xw = layered(std({map: crossTex(), transparent: true, depthWrite: false}), 6);
  for (const z of [CROSS_Z + 22, CROSS_Z - 22]) plane(T_ROAD - 4, 6, xw, 0, 0.3, z, Math.PI / 2);
  for (const x of [22, -22]) plane(T_ROAD - 4, 6, xw, x, 0.3, CROSS_Z);
  const manM = layered(std({color: '#3c4048', roughness: 0.6}), 7);
  for (const z of [150, 95, -60, -150]) plane(2.2, 2.2, manM, 7, 0.32, z);
  const walkM = (len: number) => std({map: rep(walkTex(), T_WALK / 4, len / 4)});
  for (const s of [1, -1]) for (const [z0, z1] of [[AVE.z0, CROSS_Z + 18], [CROSS_Z - 18, AVE.z1]]) {
    const len = z0 - z1, m = new THREE.Mesh(new THREE.BoxGeometry(T_WALK, 0.4, len), walkM(len)); m.position.set(s * (T_ROAD / 2 + T_WALK / 2), 0.2, (z0 + z1) / 2); m.receiveShadow = true; G.add(m);
    B.trim.add(s * (T_ROAD / 2 + 0.25), 0.22, (z0 + z1) / 2, 0.5, 0.46, len, '#f2f2f2');
  }
  const plazaM = layered(std({map: canvasTex('tPlaza', 1024, 1024, (g, w, h) => { g.fillStyle = '#c9ced4'; g.fillRect(0, 0, w, h); const q = rng(3); for (let ring = 1; ring < 40; ring++) { const rr = ring * 12.8, n = Math.floor(rr * 0.5); for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI * 2, a1 = (k + 0.92) / n * Math.PI * 2, v = 214 + q() * 26 | 0; g.fillStyle = ring % 8 === 0 ? '#9fdde8' : `rgb(${v},${v + 2},${v + 4})`; g.beginPath(); g.arc(w / 2, h / 2, rr, a0, a1); g.arc(w / 2, h / 2, rr - 11.4, a1, a0, true); g.fill(); } } speckle(g, w, h, 3000, 4, 0.04); }), roughness: 0.85}), 4);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(80, 48), plazaM); plaza.rotation.x = -Math.PI / 2; plaza.position.set(PLAZA[0], 0.16, PLAZA[2]); plaza.receiveShadow = true; G.add(plaza);
  plane(80, 72, layered(std({map: rep(walkTex(), 20, 18), color: '#e6e8ea'}), 5), 0, 0.2, TOWER[2] + 4);
  // decorative ring of cyan tiles + benches + planters around the plaza
  const ringM = layered(std({color: T_ACCENT, roughness: 0.5}), 6); const ring = new THREE.Mesh(new THREE.RingGeometry(30, 32, 48), ringM); ring.rotation.x = -Math.PI / 2; ring.position.set(PLAZA[0], 0.24, PLAZA[2]); G.add(ring);
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + 0.31, x = PLAZA[0] + Math.sin(a) * 52, z = PLAZA[2] + Math.cos(a) * 52;
    if (Math.abs(x) < 26 && z > PLAZA[2]) continue;                                 // keep the avenue entrance and the crowd area clear
    B.trim.add(x, 1.2, z, 4, 2.4, 4, '#cfd5dc'); B.leaf.add(x, 3.6, z, 2.4, 2.2, 2.4, pick(['#5a9a48', '#4c8e40', '#6aa652'])); }

  // ---------- downtown front row: concrete / brick / glass blocks with shops, awnings, signs, balconies, roof gear ----------
  let shopN = 0; const signs: [string, number, number, number][] = [];
  const block = (side: number, z: number, w: number, floors: number, kind: number, opts: {sign?: boolean} = {}) => {
    const d = 26, xc = side * (T_FRONT + d / 2), H = floors * T_FLOOR, col = pick(CONCRETE), brick = kind % 3 === 1;
    (brick ? B.brick : B.panel).add(xc, H / 2, z, d, H, w, brick ? pick(['#ffffff', '#f2ece4', '#e8e2da']) : col);
    if (kind % 3 === 0 && floors > 1) B.glass.add(side * (T_FRONT - 0.05), T_FLOOR + (H - T_FLOOR) / 2, z, 0.3, H - T_FLOOR - 1, w - 3);
    else for (let f = 1; f < floors; f++) for (let i = 0; i < Math.floor(w / 6); i++) {
      const wz = z - w / 2 + 3 + i * 6; B.win.add(side * (T_FRONT - 0.1), f * T_FLOOR + 5.2, wz, 0.4, 5.2, 3.6);
      if (kind % 3 === 2 && i % 2 === 0) { B.trim.add(side * (T_FRONT - 1.0), f * T_FLOOR + 2.5, wz + 3, 2.0, 0.35, 8.6, '#e6e8ea'); B.dark.add(side * (T_FRONT - 1.95), f * T_FLOOR + 3.4, wz + 3, 0.12, 1.6, 8.6); }   // balcony
    }
    B.shops[kind % 4].add(side * (T_FRONT - 0.1), 4.4, z, 0.3, 7, w - 4);
    B.dark.add(side * (T_FRONT - 0.12), 3.6, z + w / 2 - 3.2, 0.3, 7.2, 3.2);                                    // entrance door
    B.trim.add(side * (T_FRONT + 0.3), T_FLOOR - 0.4, z, 1.2, 1.2, w + 0.6, '#ffffff');
    B.trim.add(xc, H + 0.7, z, d + 0.6, 1.4, w + 0.6, shade(col, 0.9)); B.gravel.add(xc, H + 1.45, z, d - 1.4, 0.12, w - 1.4);
    B.stone.add(side * (T_FRONT + 0.05), 0.75, z, 0.5, 1.5, w + 0.2);                                             // dark stone base
    if (!brick) for (let i = 0; i <= Math.floor(w / 6); i++) B.trim.add(side * (T_FRONT - 0.15), T_FLOOR + (H - T_FLOOR) / 2, z - w / 2 + i * (w / Math.floor(w / 6)), 0.4, H - T_FLOOR, 0.6, shade(col, 0.95));   // pilasters
    (kind % 2 ? B.awnC : B.awnG).add(side * (T_FRONT - 1.6), 8.2, z - 1.5, 3.2, 0.35, w - 7, '#ffffff', side * -0.25);   // awning
    if (opts.sign !== false) signs.push([SHOP_NAMES[shopN++ % SHOP_NAMES.length], side, z, 9.6]);
    // roof gear
    B.dark.add(xc + side * 3, H + 2.4, z + w * 0.2, 4, 2.6, 3);
    if (kind % 2 === 0) { B.cyl.add(xc - side * 5, H + 4, z - w * 0.2, 2.2, 5, 2.2, '#9aa3ad'); for (const dx of [-1.4, 1.4]) B.cyl.add(xc - side * 5 + dx, H + 1.2, z - w * 0.2, 0.2, 2.4, 0.2, '#5a6270'); }
    else for (let k = 0; k < 3; k++) B.solar.add(xc - side * 4, H + 2, z - w / 2 + 4 + k * 4.6, 7, 0.3, 4, '#ffffff', 0);
    if (kind % 4 === 3) B.cyl.add(xc, H + 7, z, 0.15, 12, 0.15, '#9aa3ad');
    return H;
  };
  const spots: [number, number][] = [[-1, CANDY[2]], [1, PHONE[2]], [1, SCHOOL[2]]];
  for (const side of [-1, 1]) for (const [z0, z1] of [[AVE.z0 - 4, CROSS_Z + 20], [CROSS_Z - 20, AVE.z1 + 4]]) {
    let z = z0, k = side > 0 ? 1 : 0;
    while (z - 18 > z1) {
      const w = 18 + Math.floor(r() * 4) * 3;
      const sp = spots.find(([s, sz]) => s === side && z - w < sz + 17 && z > sz - 17);
      if (sp) { z = sp[1] - 17.5; continue; }
      block(side, z - w / 2, w, 2 + Math.floor(r() * 3), k++); z -= w + 1;
    }
  }
  block(-1, CANDY[2], 32, 2, 1, {sign: false}); block(1, PHONE[2], 32, 3, 2, {sign: false});
  // corner buildings at the cross street: taller, with a rounded glass corner
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (T_FRONT + 13), z = sz * 31;
    B.panel.add(x, 27.5, z, 26, 55, 26, '#eef0f2'); B.glass.add(x - sx * 13.1, 30, z, 0.3, 44, 22); B.glass.add(x, 30, z - sz * 13.1, 22, 44, 0.3); B.trim.add(x, 55.8, z, 26.8, 1.6, 26.8, '#d9dde2'); }
  // ---------- second row (east, behind the shops): taller offices / apartments so the skyline is full ----------
  for (let z = 180; z > -200; z -= 34) { if (Math.abs(z) < 20) continue; const H = (5 + Math.floor(r() * 5)) * T_FLOOR, x = 78, kind = Math.floor(r() * 3);
    (kind === 1 ? B.brick : B.panel).add(x, H / 2, z, 30, H, 28, pick(CONCRETE));
    if (kind === 0) { B.glass.add(x - 15.1, H / 2 + 3, z, 0.3, H - 8, 24); B.glass.add(x + 15.1, H / 2 + 3, z, 0.3, H - 8, 24); }
    else for (let f = 1; f < H / T_FLOOR; f++) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) B.win.add(x + s * 15.1, f * T_FLOOR + 4, z - 10.5 + i * 7, 0.4, 5.2, 3.6);
    B.trim.add(x, H + 0.7, z, 30.6, 1.4, 28.6, '#d9dde2'); B.dark.add(x + 4, H + 2.4, z - 6, 5, 3, 4);
  }
  // school: long two-storey block with windows, a flag and a fence
  B.brick.add(T_FRONT + 22, 9, SCHOOL[2], 44, 18, 34, '#ffffff');
  for (let i = 0; i < 4; i++) for (let f = 0; f < 2; f++) B.win.add(T_FRONT - 0.1, 4.8 + f * 9, SCHOOL[2] - 12 + i * 8, 0.4, 5, 4.6);
  B.trim.add(T_FRONT + 22, 18.7, SCHOOL[2], 44.6, 1.4, 34.6, '#e3ddd2');
  B.cyl.add(T_FRONT - 4, 12, SCHOOL[2] + 14, 0.25, 24, 0.25, '#e6e8ea'); B.trim.add(T_FRONT - 4 - 1.6, 22.5, SCHOOL[2] + 14, 3.2, 2, 0.1, T_ACCENT);
  for (const [x, z, s] of [[-T_FRONT, CANDY[2], -1], [T_FRONT, PHONE[2], 1]] as [number, number, number][]) B.awnC.add(x - s * 1.8, 8.4, z, 3.6, 0.35, 26, '#ffffff', s * -0.25);

  // ---------- the Time Tower ----------
  B.panel.add(TOWER[0], 12, TOWER[2], 70, 24, 70, '#f2f2ee');
  B.glass.add(TOWER[0], 24 + (TOWER_H - 24) / 2, TOWER[2], 56, TOWER_H - 24, 56);
  for (let y = 40; y < TOWER_H; y += 22) B.trim.add(TOWER[0], y, TOWER[2], 57, 0.9, 57, '#ffffff');
  for (const [dx, dz] of [[-28.6, -28.6], [28.6, -28.6], [-28.6, 28.6], [28.6, 28.6]]) B.trim.add(TOWER[0] + dx, 24 + (TOWER_H - 24) / 2, TOWER[2] + dz, 1.4, TOWER_H - 24, 1.4, T_ACCENT);   // cyan corner fins
  B.panel.add(TOWER[0], TOWER_H + 14, TOWER[2], 46, 28, 46, '#f7f7f4');
  B.cyl.add(TOWER[0], TOWER_H + 34, TOWER[2], 14, 12, 14, '#f7f7f4');
  B.rock.add(TOWER[0], TOWER_H + 40, TOWER[2], 10, 26, 10, T_ACCENT);
  B.dark.add(TOWER[0], 62, TOWER[2] + 29.8, T_SCREEN_SIZE[0] + 3, T_SCREEN_SIZE[1] + 3, 1);
  B.dark.add(TOWER[0], 12, TOWER[2] + 35.3, 14, 18, 0.6);
  B.trim.add(TOWER[0], 22, TOWER[2] + 35.6, 40, 1.4, 1.2, T_ACCENT);
  for (const dx of [-24, -16, 16, 24]) { B.cyl.add(TOWER[0] + dx, 12, TOWER[2] + 37, 1.4, 24, 1.4, '#ffffff'); }                // entrance columns
  for (let i = 0; i < 6; i++) B.trim.add(TOWER[0], 0.3 + i * 0.5, TOWER[2] + 37 + 2 + (5 - i) * 1.4, 34, 0.5, 1.4, '#e6e8ea');   // steps
  // fountain
  B.cyl.add(PLAZA[0], 1.4, PLAZA[2], 16, 2.8, 16, '#e6e8ea'); B.cyl.add(PLAZA[0], 2.85, PLAZA[2], 14.6, 0.2, 14.6, '#5fc6e8');
  B.cyl.add(PLAZA[0], 5, PLAZA[2], 1.6, 6, 1.6, '#e6e8ea'); B.cyl.add(PLAZA[0], 8.4, PLAZA[2], 5, 0.8, 5, '#e6e8ea'); B.cyl.add(PLAZA[0], 10.2, PLAZA[2], 0.9, 3, 0.9, '#5fc6e8');
  // skyline behind the tower: a business district of high-rises (fills the view north instead of empty lawn)
  for (let i = 0; i < 26; i++) { const x = (i % 13 - 6) * 36 + (r() - 0.5) * 8, z = -470 - Math.floor(i / 13) * 70 - r() * 30; if (Math.abs(x) < 46 && z > -500) continue;
    const H = 60 + r() * 120, w = 22 + r() * 10, glassy = r() > 0.4;
    (glassy ? B.glass : B.panel).add(x, H / 2, z, w, H, w, glassy ? '#ffffff' : pick(CONCRETE)); B.trim.add(x, H + 0.8, z, w + 1, 1.6, w + 1, '#d9dde2');
    if (!glassy) for (let f = 1; f < H / 12; f++) for (let k = -1; k <= 1; k++) B.win.add(x + k * w / 3.2, f * 12, z + w / 2 + 0.15, 4, 6, 0.3);
    if (r() > 0.6) B.cyl.add(x, H + 9, z, 0.3, 16, 0.3, '#9aa3ad'); }

  // ---------- suburb: siding houses with porches, garages, driveways, hedges, mailboxes, trees ----------
  const house = (x: number, z: number, w: number, floors: number, faceX: number, col: string, roofCol = pick(ROOFS)) => {
    const d = 22, H = floors * 10, fx = x + faceX * (d / 2);
    B.siding.add(x, H / 2, z, d, H, w, col);
    B.trim.add(x, 1, z, d + 0.6, 2, w + 0.6, '#cfd5dc');                                                     // foundation
    B.roof.add(x, H, z, d + 2.4, 9, w + 2.4, roofCol);
    B.trim.add(fx + faceX * 0.15, 3.4, z - w / 5, 0.3, 6.8, 3.6, '#4c5361');                                  // door
    B.trim.add(fx + faceX * 1.6, 7.4, z - w / 5, 3.2, 0.4, 6, '#ffffff');                                     // porch roof
    for (const dz of [-w / 5 - 2.6, -w / 5 + 2.6]) B.trim.add(fx + faceX * 3, 3.7, z + dz, 0.4, 7.4, 0.4, '#ffffff');
    for (let f = 0; f < floors; f++) for (const dz of f === 0 ? [w / 4.2] : [-w / 4, w / 4]) B.win.add(fx + faceX * 0.15, 5 + f * 10, z + dz, 0.4, 4.2, 3.6);
    B.dark.add(x - faceX * 1, 4, z + w / 2 + 5.5, d - 6, 8, 9);                                               // garage
    B.trim.add(fx - faceX * 1 + faceX * 0.1 - faceX * 3, 3.2, z + w / 2 + 5.5, 0.3, 6, 7, '#e6e8ea');
    B.trim.add(fx + faceX * 7, 0.08, z + w / 2 + 5.5, 14, 0.12, 7, '#cfd5dc');                                // driveway
    for (let i = -6; i <= 6; i++) if (Math.abs(i) > 1) B.trim.add(fx + faceX * 14, 1.4, z + i * (w / 12), 0.4, 2.8, 0.4, '#ffffff');
    B.trim.add(fx + faceX * 14, 2.2, z, 0.3, 0.3, w, '#ffffff'); B.trim.add(fx + faceX * 14, 1.0, z, 0.3, 0.3, w, '#ffffff');
    B.trim.add(fx + faceX * 7, 0.06, z - w / 5, 14, 0.1, 3, '#d7d9dc');
    for (let k = 0; k < 3; k++) B.leaf.add(fx + faceX * 1.5, 1.2, z + w / 2 - 1.5 - k * 2.2, 1.4, 1.3, 1.2, '#4c8e40');   // hedge
    B.cyl.add(fx + faceX * 13, 1.8, z - w / 5 - 3, 0.12, 3.6, 0.12, '#5a6270'); B.trim.add(fx + faceX * 13, 3.8, z - w / 5 - 3, 1.4, 0.9, 0.8, '#3a4566');   // mailbox
    if (r() > 0.4) { const cx = fx + faceX * 8, cz = z + w / 2 + 5.5; carAt(cx, cz, true, pick(CAR_COLS)); }
  };
  const CAR_COLS = ['#f2f2f2', '#9aa3ad', '#2b313b', '#cfd5dc', '#3a4566', '#20c6dc'];
  const carAt = (x: number, z: number, alongX: boolean, col: string) => {
    const L = 6.2, W = 3.0, sx = alongX ? L : W, sz = alongX ? W : L;
    const cx = alongX ? L * 0.6 : W * 0.9, cz = alongX ? W * 0.9 : L * 0.6;
    B.car.add(x, 1.5, z, sx, 1.4, sz, col); B.car.add(x, 2.75, z, cx, 1.1, cz, col);
    B.carGlass.add(x, 2.8, z, cx + (alongX ? 0.06 : 0.04), 0.7, cz + (alongX ? 0.04 : 0.06));
    for (const a of [-1, 1]) for (const b of [-1, 1]) B.wheel.add(x + (alongX ? a * 2.1 : b * 1.4), 0.75, z + (alongX ? b * 1.4 : a * 2.1), 0.75, 0.5, 0.75, '#1d1f24', Math.PI / 2);
  };
  const HCOLS = ['#f4f1ea', '#e8ecef', '#dfe6ea', '#efe9df', '#e4e8e2', '#d9e2e8'];
  for (let i = 0; i < 8; i++) { const z = 200 - i * 40;
    house(-195, z, 24, z === LEO_HOUSE[2] ? 1 : 2, 1, z === LEO_HOUSE[2] ? '#e9ecef' : pick(HCOLS));
    house(-85, z, 24, 2, -1, pick(HCOLS));
    house(-275, z, 24, 2, 1, pick(HCOLS));
  }
  // ---------- park: paths, pond, benches, playground ----------
  const parkM = layered(std({map: rep(lawn2Tex(), 8, 8), color: '#8fbf6a'}), 1); plane(120, 120, parkM, PARK[0], 0.04, PARK[2]);
  const pathM = layered(std({color: '#e6e2d6', roughness: 0.9}), 2);
  plane(6, 120, pathM, PARK[0], 0.12, PARK[2]); plane(6, 120, pathM, PARK[0], 0.12, PARK[2], Math.PI / 2);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(14, 32), layered(std({color: '#4aa8d8', roughness: 0.1, metalness: 0.2}), 3)); pond.rotation.x = -Math.PI / 2; pond.position.set(PARK[0] + 30, 0.18, PARK[2] - 30); G.add(pond);
  B.cyl.add(PARK[0] - 30, 4, PARK[2] - 30, 0.3, 8, 0.3, '#3a414d'); B.trim.add(PARK[0] - 30, 8, PARK[2] - 30, 12, 0.4, 0.4, '#3a414d');   // swing frame
  for (const dx of [-3, 3]) B.trim.add(PARK[0] - 30 + dx, 2, PARK[2] - 30, 2, 0.3, 1.2, T_ACCENT);
  B.trim.add(PARK[0] - 34, 2.5, PARK[2] - 18, 3, 5, 3, '#e6e8ea'); B.trim.add(PARK[0] - 34, 2.6, PARK[2] - 13, 2, 0.3, 8, T_ACCENT, 0);   // slide
  // ---------- Clock Hill: flat green top with villas, hedges, a white wall, palms, lamps ----------
  const mesa = new THREE.Mesh(new THREE.CylinderGeometry(88, 140, HILL_TOP, 28), std({map: rep(lawn2Tex(), 30, 6), color: '#8ab866'})); mesa.position.set(HILL[0], HILL_TOP / 2, HILL[2]); mesa.receiveShadow = true; G.add(mesa);
  const villa = (x: number, z: number) => {
    B.panel.add(x, HILL_TOP + 7, z, 30, 14, 22, '#fbfbf8'); B.glass.add(x, HILL_TOP + 7, z + 11.1, 26, 10, 0.3);
    B.panel.add(x - 4, HILL_TOP + 17, z - 2, 20, 6, 16, '#f2f2ee'); B.glass.add(x - 4, HILL_TOP + 17, z + 6.1, 18, 4, 0.3);
    B.trim.add(x - 4, HILL_TOP + 20.3, z - 2, 21, 0.6, 17, '#d9dde2');
    B.trim.add(x + 9, HILL_TOP + 0.35, z + 17, 12, 0.6, 8, '#5fc6e8'); B.trim.add(x + 9, HILL_TOP + 0.2, z + 17, 13.6, 0.4, 9.6, '#ffffff');
    for (let k = 0; k < 5; k++) B.leaf.add(x - 15 + k * 3.2, HILL_TOP + 1.3, z + 13, 1.6, 1.4, 1.2, '#4c8e40');
    carAt(x - 10, z + 18, true, pick(['#2b313b', '#f2f2f2', '#20c6dc']));
  };
  for (const [x, z] of [[230, -100], [270, -140], [250, -170], [295, -95], [290, -175], [215, -150]]) villa(x, z);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(86, 86, 2.4, 72, 1, true), std({color: '#f4f4f0', side: THREE.DoubleSide})); wall.position.set(HILL[0], HILL_TOP + 1.2, HILL[2]); wall.castShadow = true; G.add(wall);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + 0.2, x = HILL[0] + Math.sin(a) * 76, z = HILL[2] + Math.cos(a) * 76;
    B.cyl.add(x, HILL_TOP + 3, z, 0.6, 6, 0.6, '#6b4a2e'); B.leaf.add(x, HILL_TOP + 8, z, 3.6, 3.4, 3.6, pick(['#4c8e40', '#5a9a48'])); }
  // ---------- docks: market stalls, warehouses, a pier, boats ----------
  const plankM = layered(std({map: rep(canvasTex('tPlank', 128, 128, (g, w, h) => { g.fillStyle = '#c4a47e'; g.fillRect(0, 0, w, h); const q = rng(2); for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(0,0,0,${0.04 + q() * 0.08})`; g.fillRect(0, i * 16, w, 15); g.fillStyle = 'rgba(60,40,20,0.35)'; g.fillRect(0, i * 16 + 15, w, 1.5); g.fillRect(q() * w, i * 16, 1.5, 16); } }), 50, 15), roughness: 0.9}), 1);
  plane(200, 60, plankM, MARKET[0], 0.1, MARKET[2]);
  for (let i = 0; i < 9; i++) B.trim.add(MARKET[0] - 80 + i * 20, 0.6, MARKET[2] + 29.5, 1, 1.2, 1, '#7a5a3a');                        // bollards on the dock edge
  for (let i = 0; i < 6; i++) { const x = MARKET[0] - 75 + i * 30; B.cyl.add(x, 7, MARKET[2] - 26, 0.15, 14, 0.15, '#e6e8ea'); B.trim.add(x + 1.5, 12.6, MARKET[2] - 26, 3, 2, 0.08, i % 2 ? T_ACCENT : '#ffffff'); }   // flags
  for (let i = 0; i < 8; i++) { const x = MARKET[0] - 70 + i * 20, z = MARKET[2] + (i % 2 ? 12 : -12);
    B.trim.add(x, 1.8, z, 10, 3.6, 4, '#c9b08a'); for (const sx of [-4.6, 4.6]) B.trim.add(x + sx, 4, z, 0.4, 8, 0.4, '#e6e8ea');
    B.roof.add(x, 7.8, z, 11, 1.6, 6, i % 2 ? T_ACCENT : '#f4f4f4');
    for (let c = 0; c < 4; c++) B.trim.add(x - 3 + c * 2, 4, z - 0.6, 1.4, 0.8, 1.4, pick(['#c9a46a', '#e6e8ea', '#9aa3ad', T_ACCENT])); }
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const x = sx * (130 + k * 46), z = 250;
    B.panel.add(x, 11, z, 40, 22, 36, pick(['#dfe3e7', '#cfd5dc', '#e8e2da'])); B.roof.add(x, 22, z, 42, 6, 38, '#5a6270');
    B.dark.add(x, 7, z - 18.2, 14, 14, 0.4); }
  B.trim.add(MARKET[0] + 60, 0.8, MARKET[2] + 70, 8, 1.6, 90, '#a8896a'); for (let k = 0; k < 10; k++) B.cyl.add(MARKET[0] + 60 + (k % 2 ? 4 : -4), 0, MARKET[2] + 30 + k * 9, 0.5, 4, 0.5, '#7a5a3a');
  for (const [x, z, s] of [[40, 380, 1], [-50, 420, 1.3], [110, 460, 0.9], [-120, 370, 1.1]]) {
    B.trim.add(x, 1, z, 6 * s, 2.4 * s, 16 * s, '#ffffff'); B.trim.add(x, 2.6 * s, z - 2 * s, 4 * s, 1.6 * s, 5 * s, '#2b313b');
    B.cyl.add(x, 9 * s, z + 2 * s, 0.2, 14 * s, 0.2, '#e6e8ea'); B.rock.add(x + 0.3, 3 * s, z + 3 * s, 0.1, 12 * s, 5 * s, '#f4f4f0'); }
  // ---------- east district (between the shops and Clock Hill) + outer west row: no empty lawn in the wide shots ----------
  for (const [z0, z1] of [[200, 40], [-290, -440]]) for (let z = z0; z > z1; z -= 32) for (const x of [125, 165]) {
    if (Math.hypot(x - HILL[0], z - HILL[2]) < 150) continue;
    const H = (2 + Math.floor(r() * 6)) * T_FLOOR, kind = Math.floor(r() * 3);
    (kind === 1 ? B.brick : B.panel).add(x, H / 2, z, 30, H, 26, pick(CONCRETE));
    for (let f = 1; f < H / T_FLOOR; f++) for (let i = 0; i < 3; i++) for (const s of [-1, 1]) B.win.add(x + s * 15.1, f * T_FLOOR + 4, z - 8 + i * 8, 0.4, 5.2, 3.6);
    B.trim.add(x, H + 0.7, z, 30.6, 1.4, 26.6, '#d9dde2'); if (kind !== 1) B.dark.add(x - 4, H + 2.4, z + 5, 5, 3, 4); else for (let k = 0; k < 2; k++) B.solar.add(x + 3, H + 2, z - 6 + k * 6, 8, 0.3, 4, '#ffffff', 0);
  }
  for (let i = 0; i < 8; i++) house(-335, 200 - i * 40, 24, 2, -1, pick(HCOLS));
  for (const sx of [-1, 1]) for (const z of [240, 285]) { const x = sx * 72, H = (3 + Math.floor(r() * 3)) * T_FLOOR;      // harbour-front blocks
    B.panel.add(x, H / 2, z, 32, H, 34, pick(CONCRETE)); B.trim.add(x, H + 0.7, z, 32.6, 1.4, 34.6, '#d9dde2');
    for (let f = 1; f < H / T_FLOOR; f++) for (let i = 0; i < 4; i++) B.win.add(x - sx * 16.1, f * T_FLOOR + 4, z - 12 + i * 8, 0.4, 5.2, 3.6);
    B.shops[(z / 5) % 4 | 0].add(x - sx * 16.05, 4.4, z, 0.3, 7, 28); (sx > 0 ? B.awnC : B.awnG).add(x - sx * 17.6, 8.2, z, 3.2, 0.35, 28, '#ffffff', sx * 0.25); }
  // ---------- distant ring: a dense town silhouette instead of empty fields ----------
  for (let i = 0; i < 160; i++) { const a = r() * Math.PI * 2, R = 520 + r() * 520, x = Math.sin(a) * R * 1.2, z = -250 + Math.cos(a) * R;
    if (z > 330) continue;
    const H = 14 + r() * (R < 700 ? 40 : 90), w = 16 + r() * 18;
    (r() > 0.5 ? B.panel : B.brick).add(x, H / 2, z, w, H, w * (0.7 + r() * 0.6), pick(CONCRETE));
    if (r() > 0.5) B.roof.add(x, H, z, w + 1, 6, w + 1, pick(ROOFS)); else B.trim.add(x, H + 0.6, z, w + 0.6, 1.2, w + 0.6, '#d9dde2'); }

  // ---------- street furniture: lamps, trees in grates, benches, bins, hydrants, bike racks, traffic lights, parked cars ----------
  for (let z = AVE.z0 - 10; z > AVE.z1; z -= 28) for (const s of [-1, 1]) {
    if (Math.abs(z - CROSS_Z) < 22) continue;
    const x = s * (T_ROAD / 2 + 1.4);
    B.cyl.add(x, 5, z, 0.28, 10, 0.28, '#3a414d'); B.trim.add(x - s * 1.4, 10, z, 3.2, 0.35, 0.6, '#3a414d'); B.lamp.add(x - s * 2.6, 9.6, z, 1.4, 0.5, 1.0);
    if ((z / 28) % 2 < 1) { const tx = s * (T_ROAD / 2 + 8); B.trim.add(tx, 0.7, z + 14, 3, 1.4, 3, '#cfd5dc'); B.cyl.add(tx, 2.6, z + 14, 0.35, 3.6, 0.35, '#6b4a2e'); B.leaf.add(tx, 6.2, z + 14, 3.2, 3, 3.2, pick(['#4c8e40', '#5a9a48', '#3f8a3c'])); }
  }
  const FREE_L = (z: number) => !(z > 30 && z < 100) && !(z > 105 && z < 150) && !(z > 15 && z < 35);
  const FREE_R = (z: number) => !(z > 45 && z < 75) && !(z > 100 && z < 130) && !(z > -150 && z < -90);
  for (const z of [180, 160, -40, -66, -100, -170, -186]) for (const s of [-1, 1]) {
    if (s < 0 ? !FREE_L(z) : !FREE_R(z)) continue;
    const x = s * (T_FRONT - 1.6);
    if (z % 3 === 0 || z === 180) { B.trim.add(x, 1.7, z, 1.6, 0.3, 5, '#8a5a34'); B.trim.add(x + s * 0.6, 2.6, z, 0.25, 1.6, 5, '#8a5a34'); }   // bench
    else { B.cyl.add(x, 1.4, z, 0.8, 2.8, 0.8, '#5a6270'); B.cyl.add(x, 2.9, z, 0.85, 0.2, 0.85, '#3a414d'); }                                     // bin
  }
  for (const [x, z] of [[-19.4, 170], [19.4, -30], [-19.4, -80], [19.4, 160]]) { B.cyl.add(x, 1.1, z, 0.45, 2.2, 0.45, '#c94a3a'); B.cyl.add(x, 2.3, z, 0.3, 0.4, 0.3, '#c94a3a'); }   // hydrants
  for (const z of [-20.5, 20.5]) for (const x of [-19.6, 19.6]) {                                                                          // traffic lights at the crossing
    B.cyl.add(x, 6, z, 0.3, 12, 0.3, '#2b313b'); B.trim.add(x - Math.sign(x) * 4, 11.6, z, 8, 0.35, 0.35, '#2b313b');
    B.dark.add(x - Math.sign(x) * 7.5, 10.4, z, 1.0, 2.8, 1.0);
    for (const [dy, c] of [[0.9, '#ff4d4d'], [0, '#ffc23a'], [-0.9, '#4dff88']] as [number, string][]) B.lamp.add(x - Math.sign(x) * 7.5, 10.4 + dy, z - Math.sign(z) * 0.52, 0.6, 0.6, 0.1, c);
  }
  for (const [z0, z1] of [[185, 105], [-40, -95], [-150, -195]]) for (const s of [-1, 1]) for (let z = z0; z > z1; z -= 9) if (r() > 0.3) carAt(s * 14.6, z, false, pick(CAR_COLS));   // parked cars
  // trees fill the remaining lawn between neighbourhoods (never on roads, houses, plaza or the hill)
  const tree = (x: number, z: number, s = 1) => { B.cyl.add(x, 3 * s, z, 0.7 * s, 6 * s, 0.7 * s, '#6b4a2e'); B.leaf.add(x, 8.5 * s, z, 4.6 * s, 4.2 * s, 4.6 * s, pick(['#4c8e40', '#5a9a48', '#3f8a3c', '#68a050'])); };
  for (let i = 0; i < 300; i++) {
    const x = (r() - 0.5) * 1000, z = 260 - r() * 900;
    if (Math.abs(x) < 100 && z > -440 && z < 340) continue;
    if (x < -60 && x > -360 && z > -100 && z < 230) continue;
    if (x > 100 && x < 190 && ((z > 25 && z < 215) || (z < -275 && z > -455))) continue;
    if (Math.abs(z - CROSS_Z) < 26 || Math.abs(z - 205) < 20) continue;
    if (Math.hypot(x - HILL[0], z - HILL[2]) < 145) continue;
    if (Math.abs(x - PARK[0]) < 62 && Math.abs(z - PARK[2]) < 62) continue;
    if (z < -440) continue;
    if (Math.abs(x) > 100 && Math.abs(x) < 300 && z > 225 && z < 280) continue;
    tree(x, z, 0.8 + r() * 0.6);
  }
  for (const [x, z] of [[-140, -140], [-80, -200], [-130, -205], [-90, -130], [-150, -200], [-70, -150]]) tree(x, z, 1.1);
  for (const b of Object.values(B)) { if (Array.isArray(b)) b.forEach((x) => G.add(x.mesh())); else G.add((b as Batch).mesh()); }

  // signs
  const sign = (tex: THREE.Texture, x: number, y: number, z: number, ry: number, w = 12, h = 3.75) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({map: tex, roughness: 0.6})); m.position.set(x, y, z); m.rotation.y = ry; G.add(m); };
  for (const [name, side, z, y] of signs) sign(tSignTex(name), side * (T_FRONT - 0.42), y, z, side < 0 ? Math.PI / 2 : -Math.PI / 2, 10, 3.1);
  sign(tSignTex('CANDY', 'SWEETS & TREATS'), -T_FRONT + 0.42, 10.2, CANDY[2], Math.PI / 2, 16, 5);
  sign(tSignTex('PHONES', 'NEWEST MODELS'), T_FRONT - 0.42, 10.2, PHONE[2], -Math.PI / 2, 16, 5);
  sign(tSignTex('SCHOOL', 'TICKFORD HIGH'), T_FRONT - 0.42, 15.5, SCHOOL[2], -Math.PI / 2, 16, 5);
  sign(tSignTex('TIME MARKET', 'BUY · SELL · TRADE'), MARKET[0], 12, MARKET[2] - 22, 0, 40, 12.5);
  sign(tSignTex('TIME TOWER'), TOWER[0], 28, TOWER[2] + 35.5, 0, 30, 9.4);
  sign(tSignTex('MAPLE LN'), -120.8, 9, 18, Math.PI / 2, 6, 1.9);
  sign(tSignTex('TICKFORD AVE'), 19.0, 13.2, -20.9, 0, 7, 2.2);
  // clock faces near the top (4 sides) + their hands (turned per shot)
  const cf = std({map: clockFaceTex(), roughness: 0.5}), hands: THREE.Mesh[] = [];
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, n = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const m = new THREE.Mesh(new THREE.CircleGeometry(16, 48), cf); m.position.set(TOWER[0] + n.x * 23.15, TOWER_H + 14, TOWER[2] + n.z * 23.15); m.rotation.y = a; G.add(m);
    for (const [len, wd] of [[12, 1.2], [8, 1.8]]) { const h = new THREE.Mesh(new THREE.BoxGeometry(wd, len, 0.3), std({color: '#26303d'})); h.geometry.translate(0, len / 2, 0); h.position.set(TOWER[0] + n.x * 23.4, TOWER_H + 14, TOWER[2] + n.z * 23.4); h.rotation.y = a; G.add(h); hands.push(h); }
  }
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(...T_SCREEN_SIZE), new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}));
  screen.position.set(T_SCREEN[0], T_SCREEN[1], T_SCREEN[2]); G.add(screen);
  const setNight = (n: boolean) => { mWin.emissiveIntensity = n ? 0.9 : 0; mLamp.emissiveIntensity = n ? 2.2 : 0.2; mGlass.emissiveIntensity = n ? 0.35 : 0.12; };
  return {group: G, screen, hands, setNight};
};

export const TimeTown: React.FC<{night: boolean; screen?: THREE.Texture; visible?: boolean; clock?: number}> = ({night, screen, visible = true, clock = 10.15}) => {
  const c = getTimeTown();
  const m = c.screen.material as THREE.MeshBasicMaterial;
  if (screen && m.map !== screen) { m.map = screen; m.needsUpdate = true; }
  c.screen.visible = !!screen; c.setNight(night); c.group.visible = visible;
  c.hands.forEach((h, i) => { h.rotation.z = -((i % 2 === 0) ? (clock % 1) * Math.PI * 2 : (clock / 12) * Math.PI * 2); });
  return <primitive object={c.group} />;
};
export const BlueSky: React.FC<{night: boolean}> = ({night}) => {
  const M = useMemo(() => ({d: new THREE.MeshBasicMaterial({map: skyTex('day'), side: THREE.BackSide, fog: false, depthWrite: false}),
    n: new THREE.MeshBasicMaterial({map: skyTex('night'), side: THREE.BackSide, fog: false, depthWrite: false})}), []);
  return <mesh material={night ? M.n : M.d} renderOrder={-2}><sphereGeometry args={[4500, 48, 24]} /></mesh>;
};
