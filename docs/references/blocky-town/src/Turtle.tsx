import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {canvasTex, rng, shade} from './tex';
import {Batch, std, rep, worldUV, lumpGeo, pebble, speckle} from './City';

// VIDEO 5 — the giant turtle with the town "Shellport" on its back (TOWNS.md). Origin = ground under the shell centre, head toward +z.
// The town sits on a flat plateau cut into the top of the shell (y = PLAT_Y, ellipse PLAT_A x PLAT_B). Rich villas ride on the head, shacks on the tail.
export const SHELL = {rx: 200, ry: 90, rz: 260, eqY: 22};
const TH0 = Math.acos(62 / SHELL.ry);
export const PLAT_Y = SHELL.eqY + 62;
export const PLAT_A = Math.sin(TH0) * SHELL.rx, PLAT_B = Math.sin(TH0) * SHELL.rz;          // 145 x 188
export const STADIUM = [0, PLAT_Y, -20];                     // centre of the stadium (pitch at y + 6)
export const STADIUM_R: [number, number] = [44, 58];
export const DOOR = [STADIUM_R[0] + 0.4, PLAT_Y, -20];        // old metal door in the stadium base (faces +x)
export const NECK = [0, 36, 238];                             // head pivot
export const HEAD_TOP = 44;                                   // head-local y of the flat villa deck (head centre at local z 100)
export const TAIL_STEPS = [{z: -285, top: 46, w: 76, l: 60}, {z: -338, top: 34, w: 58, l: 50}, {z: -382, top: 22, w: 40, l: 42}];
export const KAI_HOME = [16, 46, -282];                       // Kai's shack on the first tail step (door faces -x)
export const inPlateau = (x: number, z: number, k = 1) => (x / PLAT_A) ** 2 + (z / PLAT_B) ** 2 < k;
const CORAL = ['#ff7a59', '#e8664a', '#f28d6c', '#d95c42'];
const WALLS = ['#fbf3e4', '#f4e6cf', '#ffffff', '#efe2cc', '#f7ecdc', '#e8f1ef'];
const rb = (w: number, h: number, d: number, r: number, seg = 4) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01));
const layered = (m: THREE.MeshStandardMaterial, k: number) => { m.polygonOffset = true; m.polygonOffsetFactor = -k; m.polygonOffsetUnits = -k * 4; return m; };

// ---------------------------------------------------------------- textures
const scuteTex = () => canvasTex('tScute', 1024, 384, (g, w, h) => {          // shell slope: 12 big scutes around x 2 rows, growth rings, dark seams
  g.fillStyle = '#5f7f3e'; g.fillRect(0, 0, w, h); const r = rng(8);
  const cols = 12, cw = w / cols;
  for (let row = 0; row < 2; row++) for (let i = -1; i <= cols; i++) {
    const cx = i * cw + (row % 2) * cw / 2 + cw / 2, cy = row === 0 ? h * 0.3 : h * 0.78, rx = cw * 0.52, ry = row === 0 ? h * 0.3 : h * 0.22;
    const base = shade(['#6f9046', '#678a40', '#76964c', '#628439'][Math.floor(r() * 4)], 1);
    for (let k = 6; k >= 1; k--) { g.fillStyle = shade(base, 0.82 + k * 0.035); g.beginPath();
      for (let a = 0; a < 6; a++) { const t = a / 6 * Math.PI * 2 + Math.PI / 6; g.lineTo(cx + Math.cos(t) * rx * k / 6, cy + Math.sin(t) * ry * k / 6); } g.closePath(); g.fill(); }
    g.strokeStyle = '#2f4520'; g.lineWidth = 7; g.beginPath(); for (let a = 0; a <= 6; a++) { const t = a / 6 * Math.PI * 2 + Math.PI / 6; g.lineTo(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry); } g.stroke();
  }
  speckle(g, w, h, 2500, 4, 0.06);
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(80,110,50,0.35)'; g.beginPath(); g.arc(r() * w, h - r() * 30, 4 + r() * 10, 0, Math.PI * 2); g.fill(); }   // moss near the rim
});
const rimTex = () => canvasTex('tRim', 1024, 64, (g, w, h) => { g.fillStyle = '#7d9a52'; g.fillRect(0, 0, w, h); for (let i = 0; i < 48; i++) { g.fillStyle = i % 2 ? '#6d8b46' : '#86a35a'; g.fillRect(i * w / 48, 0, w / 48 - 3, h); g.fillStyle = '#3a5226'; g.fillRect(i * w / 48 - 3, 0, 3, h); } });
const skinTex = () => canvasTex('tTurtleSkin', 256, 256, (g, w, h) => {
  g.fillStyle = '#8aa560'; g.fillRect(0, 0, w, h); const r = rng(5);
  for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h, s = 6 + r() * 12; g.fillStyle = r() > 0.5 ? 'rgba(70,95,45,0.16)' : 'rgba(180,200,120,0.12)'; g.beginPath(); g.ellipse(x, y, s, s * 0.7, r() * 3, 0, Math.PI * 2); g.fill(); }
  speckle(g, w, h, 900, 3, 0.05);
});
const plateauTex = () => canvasTex('tPlateau', 1024, 1024, (g, w, h) => {      // grass with soft sandy patches (mapped once over the whole plateau)
  g.fillStyle = '#86b25a'; g.fillRect(0, 0, w, h); const r = rng(12);
  for (let i = 0; i < 80; i++) { const x = r() * w, y = r() * h, s = 20 + r() * 60, gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, r() > 0.6 ? 'rgba(232,214,170,0.45)' : 'rgba(70,120,45,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, 2 * s, 2 * s); }
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(50,100,35,0.18)' : 'rgba(190,220,130,0.16)'; g.fillRect(r() * w, r() * h, 2, 5); }
});
const sandTex = () => canvasTex('tSand', 256, 256, (g, w, h) => { g.fillStyle = '#e9d6a8'; g.fillRect(0, 0, w, h); speckle(g, w, h, 3000, 6, 0.08); const r = rng(2); for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(190,160,110,0.25)'; g.lineWidth = 2; g.beginPath(); const y = r() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y - 10, w * 0.6, y + 10, w, y); g.stroke(); } });
const laneTex = () => canvasTex('tLane', 128, 128, (g, w, h) => { g.fillStyle = '#e6d3a6'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 40; i++) { const v = 200 + r() * 30 | 0; g.fillStyle = `rgb(${v},${v - 18},${v - 50})`; g.beginPath(); g.ellipse(r() * w, r() * h, 6 + r() * 6, 4 + r() * 4, 0, 0, Math.PI * 2); g.fill(); } speckle(g, w, h, 400, 5, 0.06); });
const plankTex = () => canvasTex('tShack', 128, 128, (g, w, h) => { g.fillStyle = '#9a7650'; g.fillRect(0, 0, w, h); const r = rng(6); for (let i = 0; i < 8; i++) { g.fillStyle = shade('#9a7650', 0.85 + r() * 0.25); g.fillRect(i * 16 + 1, 0, 14, h); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(i * 16, 0, 1.5, h); g.fillRect(i * 16 + 4, r() * h, 2, 2); } });
const stuccoTex = () => canvasTex('tStucco', 128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); speckle(g, w, h, 600, 7, 0.05); g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(0, h - 10, w, 10); });
const tileRoofTex = () => canvasTex('tTileRoof', 128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let row = 0; row < 8; row++) for (let i = -1; i < 9; i++) { g.fillStyle = 'rgba(0,0,0,0.14)'; g.beginPath(); g.arc(i * 16 + (row % 2) * 8 + 8, row * 16 + 15, 8, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(i * 16 + (row % 2) * 8 + 3, row * 16 + 2, 10, 2); } });
const winTex = () => canvasTex('tsWin', 128, 160, (g, w, h) => { g.fillStyle = '#f7f1e6'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#cdeefa'); gr.addColorStop(1, '#6fb3dc'); g.fillStyle = gr; g.fillRect(14, 14, w - 28, h - 34);
  g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.moveTo(24, 14); g.lineTo(52, 14); g.lineTo(26, h - 20); g.lineTo(14, h - 20); g.fill(); g.fillStyle = '#f7f1e6'; g.fillRect(w / 2 - 4, 14, 8, h - 34); g.fillStyle = '#2f8fa8'; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h); });
const winMask = () => canvasTex('tsWinMask', 128, 160, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(14, 14, w - 28, h - 34); g.fillStyle = '#000'; g.fillRect(w / 2 - 4, 14, 8, h - 34); });
const pitchTex = () => canvasTex('tPitch', 512, 640, (g, w, h) => {
  for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#5fa845' : '#69b34e'; g.fillRect(0, i * h / 10, w, h / 10); }
  g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(40, 40, w - 80, h - 80); g.beginPath(); g.moveTo(40, h / 2); g.lineTo(w - 40, h / 2); g.stroke();
  g.beginPath(); g.arc(w / 2, h / 2, 60, 0, Math.PI * 2); g.stroke(); g.strokeRect(w / 2 - 90, 40, 180, 70); g.strokeRect(w / 2 - 90, h - 110, 180, 70);
});
const seatTex = () => canvasTex('tSeats', 256, 64, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#2f8fa8' : '#e6e8ea'; g.fillRect(0, i * 16, w, 13); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, i * 16 + 13, w, 3); } });
export const doorTex = () => canvasTex('tIronDoor2', 256, 320, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#8a8f99'); gr.addColorStop(1, '#5f646e'); g.fillStyle = gr; g.fillRect(0, 0, w, h); speckle(g, w, h, 1200, 9, 0.08);
  const r = rng(4); for (let i = 0; i < 14; i++) { const x = r() * w, y = r() * h; const rg = g.createRadialGradient(x, y, 0, x, y, 18); rg.addColorStop(0, 'rgba(150,85,45,0.45)'); rg.addColorStop(1, 'rgba(150,85,45,0)'); g.fillStyle = rg; g.fillRect(x - 18, y - 18, 36, 36); }
  g.strokeStyle = '#3a3d44'; g.lineWidth = 12; g.strokeRect(8, 8, w - 16, h - 16); g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, 14); g.lineTo(w / 2, h - 14); g.stroke();
  for (const y of [h * 0.25, h * 0.75]) { g.fillStyle = '#3a3d44'; g.fillRect(14, y - 8, w - 28, 16); }
  g.fillStyle = '#c9ced4'; for (let y = 30; y < h; y += 40) for (const x of [26, w / 2 - 16, w / 2 + 16, w - 26]) { g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(x + 1.5, y + 1.5, 6, 0, Math.PI * 2); g.fill(); g.fillStyle = '#c9ced4'; }
  g.strokeStyle = '#2a2c32'; g.lineWidth = 5; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(w / 2 - 22 + k * 22, h * 0.5, 10, 6, 0, 0, Math.PI * 2); g.stroke(); }   // chain emblem
});

// ---------------------------------------------------------------- the town builders (cached; attached to shell / head / tail)
type Built = {group: THREE.Group; setNight: (n: boolean) => void};
const cache: Record<string, Built> = {};
const mk = () => {
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 16), lump = lumpGeo();
  const prism = (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.lineTo(-0.5, 0); const g = new THREE.ExtrudeGeometry(s, {depth: 1, bevelEnabled: false}); g.translate(0, 0, -0.5); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g; })();
  const mWin = std({map: winTex(), roughness: 0.25, emissive: '#ffd9a0', emissiveMap: winMask(), emissiveIntensity: 0});
  const mLamp = std({color: '#fff6e0', emissive: '#ffd89a', emissiveIntensity: 0.2});
  const B = {
    stucco: new Batch(box, worldUV(std({map: stuccoTex(), roughness: 0.9}), 4, 4)),
    roof: new Batch(prism, worldUV(std({map: tileRoofTex(), roughness: 0.75}), 3, 3)),
    plank: new Batch(box, worldUV(std({map: plankTex(), roughness: 0.9}), 4, 4)),
    win: new Batch(box, mWin, false),
    trim: new Batch(box, std({roughness: 0.7})),
    cyl: new Batch(cyl, std({roughness: 0.7})),
    leaf: new Batch(lump, std({roughness: 0.9, bumpMap: pebble(), bumpScale: 6})),
    lamp: new Batch(box, mLamp, false),
  };
  const setNight = (n: boolean) => { mWin.emissiveIntensity = n ? 0.5 : 0; mLamp.emissiveIntensity = n ? 1.6 : 0.2; };
  return {box, B, setNight};
};
const r0 = rng(505);
const pick = <T,>(a: T[]) => a[Math.floor(r0() * a.length)];
// a cottage: stucco walls, coral tile roof, framed windows with teal shutters, a door and a porch light. faces +z unless rot.
const cottage = (B: any, x: number, y: number, z: number, w: number, d: number, floors: number, faceZ: number, rich = false) => {
  const H = floors * 9;
  B.stucco.add(x, y + H / 2, z, w, H, d, pick(WALLS));
  B.roof.add(x, y + H, z, w + 2, 6 + w * 0.12, d + 2, pick(CORAL));
  const fz = z + faceZ * (d / 2 + 0.05);
  B.trim.add(x - w * 0.22, y + 3.2, fz, 3, 6.4, 0.3, '#2f8fa8');
  for (let f = 0; f < floors; f++) for (const dx of f === 0 ? [w * 0.18] : [-w * 0.22, w * 0.22]) B.win.add(x + dx, y + 4.6 + f * 9, fz, 3.2, 3.8, 0.3);
  B.lamp.add(x - w * 0.22 + 2.4, y + 6.8, fz + faceZ * 0.3, 0.6, 0.8, 0.4);
  if (rich) { B.trim.add(x + w / 2 + 5, y + 0.25, z, 8, 0.5, d * 0.7, '#7fd6e6'); B.trim.add(x + w / 2 + 5, y + 0.12, z, 9.4, 0.3, d * 0.7 + 1.4, '#ffffff'); }
};
const palm = (B: any, x: number, y: number, z: number, s = 1) => {
  for (let k = 0; k < 4; k++) B.cyl.add(x + k * 0.25 * s, y + (1.6 + k * 3) * s, z, (0.55 - k * 0.06) * s, 3 * s, (0.55 - k * 0.06) * s, '#8a6a45');
  for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI * 2; B.leaf.add(x + s + Math.sin(a) * 2.6 * s, y + 12.4 * s - 0.6 * s, z + Math.cos(a) * 2.6 * s, 3.2 * s, 0.7 * s, 1.4 * s, j % 2 ? '#4f9a45' : '#5aa84c'); }
};

const buildShellTown = (): Built => {
  const G = new THREE.Group(); const {box, B, setNight} = mk(); const r = rng(77);
  const Y = PLAT_Y;
  // ground layers: plateau grass (base) -> lanes -> plaza; all layered so nothing flickers
  const top = new THREE.Mesh(new THREE.CircleGeometry(1, 128), std({map: plateauTex(), roughness: 0.9})); top.rotation.x = -Math.PI / 2; top.scale.set(PLAT_A, PLAT_B, 1); top.position.y = Y; top.receiveShadow = true; G.add(top);
  const laneM = layered(std({map: rep(laneTex(), 1, 1), roughness: 0.9}), 2);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.68, 128), laneM); ring.rotation.x = -Math.PI / 2; ring.scale.set(PLAT_A, PLAT_B, 1); ring.position.y = Y + 0.06; ring.receiveShadow = true; G.add(ring);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8, len = 0.95; const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 1), laneM);
    const ex = Math.sin(a) * PLAT_A * 0.94, ez = Math.cos(a) * PLAT_B * 0.94, sx = Math.sin(a) * STADIUM_R[0] * 1.2, sz = Math.cos(a) * STADIUM_R[1] * 1.2 + STADIUM[2];
    const L = Math.hypot(ex - sx, ez - sz) * len; m.scale.set(1, L, 1); m.rotation.set(-Math.PI / 2, 0, Math.atan2(ex - sx, ez - sz)); m.position.set((ex + sx) / 2, Y + 0.08, (ez + sz) / 2); m.receiveShadow = true; G.add(m); }
  const ave = new THREE.Mesh(new THREE.PlaneGeometry(14, 150), laneM); ave.rotation.x = -Math.PI / 2; ave.position.set(0, Y + 0.09, 112); ave.receiveShadow = true; G.add(ave);
  const plazaM = layered(std({color: '#efe3c8', roughness: 0.85}), 3);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(1, 96), plazaM); plaza.rotation.x = -Math.PI / 2; plaza.scale.set(STADIUM_R[0] + 14, STADIUM_R[1] + 14, 1); plaza.position.set(STADIUM[0], Y + 0.1, STADIUM[2]); G.add(plaza);
  // the stadium: stone base with the old door, tiered stands, pitch, floodlights
  const st = new THREE.Group(); st.position.set(STADIUM[0], Y, STADIUM[2]); G.add(st);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 6, 96), std({color: '#d9cdb4', roughness: 0.9})); base.scale.set(STADIUM_R[0], 1, STADIUM_R[1]); base.position.y = 3; base.castShadow = true; base.receiveShadow = true; st.add(base);
  const seatM = std({map: rep(seatTex(), 24, 1), roughness: 0.7, side: THREE.DoubleSide});
  for (let k = 0; k < 4; k++) { const tier = new THREE.Mesh(new THREE.CylinderGeometry(1 + 0.06 * (k + 1), 1 + 0.06 * k, 3.4, 96, 1, true), seatM); tier.scale.set(STADIUM_R[0] - 6, 1, STADIUM_R[1] - 6); tier.position.y = 6 + 1.7 + k * 3.4; st.add(tier); }
  const wallM = std({color: '#f2ece0', roughness: 0.8, side: THREE.DoubleSide}); const outer = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.24, 14, 96, 1, true), wallM); outer.scale.set(STADIUM_R[0] - 6, 1, STADIUM_R[1] - 6); outer.position.y = 13; st.add(outer);
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), std({map: pitchTex(), roughness: 0.9})); pitch.rotation.x = -Math.PI / 2; pitch.scale.set((STADIUM_R[0] - 6) * 1.25, (STADIUM_R[1] - 6) * 1.25, 1); pitch.position.y = 6.05; st.add(pitch);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { B.cyl.add(sx * 40, Y + 18, STADIUM[2] + sz * 52, 0.6, 36, 0.6, '#9aa3ad'); B.lamp.add(sx * 40, Y + 37, STADIUM[2] + sz * 52, 6, 3, 1.2); }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(5, 6.2), std({map: doorTex(), roughness: 0.6, metalness: 0.4})); door.position.set(DOOR[0], Y + 3.1, DOOR[2]); door.rotation.y = Math.PI / 2; G.add(door);
  B.trim.add(DOOR[0] - 0.1, Y + 6.5, DOOR[2], 0.6, 0.8, 6.4, '#6b6e76');
  // schools (4): long two-storey blocks with a flag, a yard
  for (const [x, z, ry] of [[-92, 60, 0], [92, 60, 0], [-86, -96, 1], [86, -96, 1]] as [number, number, number][]) {
    const w = ry ? 22 : 40, d = ry ? 40 : 22;
    B.stucco.add(x, Y + 9, z, w, 18, d, '#fff6e6'); B.trim.add(x, Y + 18.6, z, w + 0.8, 1.2, d + 0.8, '#2f8fa8');
    for (let i = 0; i < 4; i++) for (let f = 0; f < 2; f++) { if (ry) B.win.add(x + (x > 0 ? -1 : 1) * (w / 2 + 0.05), Y + 4.6 + f * 9, z - 14 + i * 9.3, 0.3, 4, 3.6); else B.win.add(x - 14 + i * 9.3, Y + 4.6 + f * 9, z + d / 2 + 0.05, 3.6, 4, 0.3); }
    B.cyl.add(x + (ry ? 0 : 24), Y + 10, z + (ry ? 24 : 0), 0.22, 20, 0.22, '#e6e8ea'); B.trim.add(x + (ry ? 0 : 24) + 1.6, Y + 18.6, z + (ry ? 24 : 0), 3.2, 2, 0.1, '#ff7a59');
  }
  // cottages filling the plateau: bigger + pools toward the head (rich), small + plain toward the tail (poor)
  const taken: [number, number, number][] = [[0, STADIUM[2], 74], [-92, 60, 30], [92, 60, 30], [-86, -96, 30], [86, -96, 30]];
  for (let gz = -170; gz <= 175; gz += 21) for (let gx = -135; gx <= 135; gx += 21) {
    const x = gx + (r() - 0.5) * 6, z = gz + (r() - 0.5) * 6;
    if (!inPlateau(x, z, 0.8)) continue;
    const ringD = (x / PLAT_A) ** 2 + (z / PLAT_B) ** 2; if (ringD > 0.36 && ringD < 0.5) continue;            // keep the ring lane clear
    if (taken.some(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) < tr)) continue;
    if (Math.abs(x) < 17 && z > 30) continue;                                                                    // main avenue to the head (cameras + crowd)
    const rich = z > 70, poor = z < -110, w = rich ? 15 : poor ? 9 : 12, d = rich ? 13 : poor ? 8 : 10;
    if (poor && r() > 0.5) { B.plank.add(x, Y + 3.5, z, w, 7, d, '#ffffff'); B.roof.add(x, Y + 7, z, w + 1.6, 3, d + 1.6, '#8f7a64'); B.win.add(x + w * 0.2, Y + 4, z + d / 2 + 0.05, 2.6, 2.6, 0.3); }
    else cottage(B, x, Y, z, w, d, rich ? 2 : (r() > 0.6 ? 2 : 1), z > STADIUM[2] ? 1 : -1, rich && r() > 0.4);
    if (r() > 0.75) palm(B, x + w / 2 + 3, Y, z + 4, 0.8 + r() * 0.3);
  }
  // lamps along the ring lane, laundry lines in the poor quarter, a water tower, benches
  for (let k = 0; k < 36; k++) { const a = k / 36 * Math.PI * 2, x = Math.sin(a) * PLAT_A * 0.6, z = Math.cos(a) * PLAT_B * 0.6;
    B.cyl.add(x, Y + 4.5, z, 0.22, 9, 0.22, '#3a414d'); B.lamp.add(x, Y + 9.2, z, 1.2, 1.2, 1.2); }
  for (let k = 0; k < 6; k++) { const x = -60 + k * 24, z = -150 + (k % 2) * 8; if (!inPlateau(x, z, 0.85)) continue;
    B.cyl.add(x - 6, Y + 3.5, z, 0.15, 7, 0.15, '#7a5a3a'); B.cyl.add(x + 6, Y + 3.5, z, 0.15, 7, 0.15, '#7a5a3a'); B.trim.add(x, Y + 6.6, z, 12, 0.06, 0.06, '#e6e8ea');
    for (let j = 0; j < 4; j++) B.trim.add(x - 4.5 + j * 3, Y + 5.6, z, 1.8, 1.8, 0.1, pick(['#ff7a59', '#ffffff', '#2f8fa8', '#f4e6cf'])); }
  B.cyl.add(110, Y + 14, -40, 0.6, 28, 0.6, '#9aa3ad'); B.cyl.add(110, Y + 30, -40, 6, 8, 6, '#2f8fa8'); B.roof.add(110, Y + 34, -40, 13, 4, 13, '#ff7a59');
  for (const b of Object.values(B)) G.add((b as Batch).mesh());
  return {group: G, setNight};
};
const buildHeadTown = (): Built => {                                                  // villas on the flat head deck (head-local coords)
  const G = new THREE.Group(); const {B, setNight} = mk();
  const Y = HEAD_TOP;
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(84, 96), std({map: plateauTex(), roughness: 0.9})); deck.rotation.x = -Math.PI / 2; deck.position.set(0, Y + 0.05, 100); deck.receiveShadow = true; G.add(deck);
  for (const [x, z] of [[-24, 72], [22, 74], [-24, 108], [26, 110]]) cottage(B, x, Y, z, 18, 14, 2, 1, true);   // the front of the deck stays open (the view over the sea)
  for (const [x, z] of [[-36, 92], [36, 92], [8, 90], [-10, 124], [34, 132]]) palm(B, x, Y, z, 1);
  for (let k = 0; k < 16; k++) B.trim.add(-41 + k * 5.5, Y + 1, 148.5, 5, 2, 0.6, '#ffffff');               // white wall at the front
  B.trim.add(0, Y + 0.08, 100, 6, 0.12, 96, '#efe3c8');
  for (const b of Object.values(B)) G.add((b as Batch).mesh());
  return {group: G, setNight};
};
const buildTailTown = (): Built => {                                                  // shacks, laundry and seaweed on the tail steps
  const G = new THREE.Group(); const {B, setNight} = mk(); const r = rng(9);
  TAIL_STEPS.forEach((s, i) => {
    const n = i === 0 ? 4 : i === 1 ? 3 : 2;
    for (let k = 0; k < n; k++) { const x = -s.w / 2 + 10 + k * ((s.w - 20) / Math.max(1, n - 1)), z = s.z + (k % 2 ? 8 : -8);
      if (i === 0 && x > -12) continue;                                                                           // Kai's shack + party corner (x > -12) stay clear
      B.plank.add(x, s.top + 3.6, z, 9, 7.2, 8, '#ffffff'); B.roof.add(x, s.top + 7.2, z, 10.6, 2.6, 9.6, pick(['#8f7a64', '#7a6a58', '#ff7a59']));
      B.win.add(x + 2, s.top + 4, z + 4.05, 2.4, 2.4, 0.3); B.trim.add(x - 2.4, s.top + 2.6, z + 4.05, 2.2, 5.2, 0.3, '#5a4636'); }
    for (let k = 0; k < 14; k++) { const side = k % 2 ? 1 : -1, z = s.z - s.l / 2 + 3 + Math.floor(k / 2) * (s.l / 7), col = pick(['#3f7a3a', '#2f6a34', '#4c8a40']), L = 6 + r() * 6;
      for (let j = 0; j < 4; j++) B.trim.add(side * (s.w / 2 + 0.5 + Math.sin(j * 1.3 + k) * 0.4), s.top - 1.5 - j * (L / 4), z + Math.sin(j * 1.7 + k) * 1.2, 0.4, L / 4 + 0.4, 1.1 - j * 0.15, col); }   // seaweed strands draped over the sides
    B.cyl.add(-s.w / 2 + 4, s.top + 3, s.z, 0.15, 6, 0.15, '#7a5a3a'); B.cyl.add(s.w / 2 - 4, s.top + 3, s.z, 0.15, 6, 0.15, '#7a5a3a'); B.trim.add(0, s.top + 5.8, s.z, s.w - 8, 0.06, 0.06, '#e6e8ea');
    for (let j = 0; j < 5; j++) B.trim.add(-s.w / 2 + 10 + j * ((s.w - 20) / 4), s.top + 4.9, s.z, 2, 1.8, 0.1, pick(['#ff7a59', '#ffffff', '#2f8fa8', '#f4e6cf']));
    B.cyl.add(s.w / 2 - 6, s.top + 0.8, s.z + s.l / 2 - 5, 1.2, 1.6, 1.2, '#7a5a3a');                            // barrels
  });
  for (const b of Object.values(B)) G.add((b as Batch).mesh());
  return {group: G, setNight};
};
const getT = (k: string, f: () => Built) => cache[k] ?? (cache[k] = f());
// flipper outline in the x-z plane (x = out from the shoulder, z = forward), extruded 12 thick with a soft bevel
const paddleGeo = (L: number, W: number) => {
  const s = new THREE.Shape(); s.moveTo(0, -W * 0.22); s.bezierCurveTo(L * 0.35, -W * 0.5, L * 0.8, -W * 0.55, L, -W * 0.15); s.quadraticCurveTo(L * 1.04, W * 0.12, L * 0.86, W * 0.32);
  s.bezierCurveTo(L * 0.6, W * 0.42, L * 0.3, W * 0.36, 0, W * 0.22); s.lineTo(0, -W * 0.22);
  const g = new THREE.ExtrudeGeometry(s, {depth: 8, bevelEnabled: true, bevelThickness: 3, bevelSize: 3, bevelSegments: 3, curveSegments: 24}); g.translate(0, 0, -4); g.rotateX(Math.PI / 2); g.computeVertexNormals(); return g;
};

// ---------------------------------------------------------------- the turtle
export const EYE_ANG = 0.95;
export const eyeAim = (side: number, yaw = 0, pitch = 0, d = 50, up = 2) => { const e = headPoint([side * 54, 10, 124], yaw, pitch); const f = new THREE.Vector3(Math.sin(side * EYE_ANG), 0, Math.cos(side * EYE_ANG)).applyEuler(new THREE.Euler(pitch, yaw, 0, 'XYZ')); return {eye: e, cam: [e[0] + f.x * d, e[1] + f.y * d + up, e[2] + f.z * d]}; };
export const headPoint = (local: number[], yaw = 0, pitch = 0) => { const v = new THREE.Vector3(...local).applyEuler(new THREE.Euler(pitch, yaw, 0, 'XYZ')); return [v.x + NECK[0], v.y + NECK[1], v.z + NECK[2]]; };
export type TurtlePose = {walk?: number; eyeL?: number; eyeR?: number; smile?: number; headYaw?: number; headPitch?: number; night?: boolean; chained?: boolean;
  town?: boolean; rattle?: number; paddle?: number; townCopy?: boolean};
const Flipper: React.FC<{p: number[]; side: number; front: boolean; swing: number; lift: number; M: any; G: any}> = ({p, side, front, swing, lift, M, G}) =>
  <group position={p as any} rotation={[0, side * (front ? -0.25 : 0.35) + swing, side * (-0.12 - lift)]}>
    <mesh geometry={front ? G.flipF : G.flipB} material={M.skin} scale={[side, 1, 1]} castShadow receiveShadow />
    {[0, 1, 2].map((k) => <mesh key={k} geometry={G.claw} material={M.claw} position={[side * (front ? 64 : 44), -1, (front ? 30 : 20) - k * 9]} rotation={[0.2, 0, -side * Math.PI / 2]} scale={front ? 1.1 : 0.8} />)}
  </group>;

export const Turtle: React.FC<{t: number; pose?: TurtlePose; position?: [number, number, number]; rotY?: number; tilt?: [number, number]; scale?: number;
  children?: React.ReactNode; headChildren?: React.ReactNode}> = ({t, pose = {}, position = [0, 0, 0], rotY = 0, tilt = [0, 0], scale = 1, children, headChildren}) => {
  const M = useMemo(() => ({
    shell: new THREE.MeshStandardMaterial({map: scuteTex(), roughness: 0.6}),
    rim: new THREE.MeshStandardMaterial({map: rimTex(), roughness: 0.6}),
    plastron: new THREE.MeshStandardMaterial({color: '#d9cf8f', roughness: 0.7}),
    lip: new THREE.MeshStandardMaterial({color: '#6d8b46', roughness: 0.6}),
    skin: new THREE.MeshStandardMaterial({map: skinTex(), roughness: 0.65}),
    belly: new THREE.MeshStandardMaterial({color: '#d6cf96', roughness: 0.7}),
    claw: new THREE.MeshStandardMaterial({color: '#e9dfc4', roughness: 0.4}),
    white: new THREE.MeshStandardMaterial({color: '#f4f2ea', roughness: 0.2}),
    iris: new THREE.MeshStandardMaterial({color: '#c98a2a', roughness: 0.3}),
    pupil: new THREE.MeshBasicMaterial({color: '#151515'}),
    shine: new THREE.MeshBasicMaterial({color: '#ffffff'}),
    mouth: new THREE.MeshStandardMaterial({color: '#24301a', roughness: 0.6}),
    beak: new THREE.MeshStandardMaterial({color: '#7a9450', roughness: 0.5}),
    chain: new THREE.MeshStandardMaterial({color: '#6b6e76', roughness: 0.35, metalness: 0.7}),
  }), []);
  const G = useMemo(() => {
    const band = new THREE.SphereGeometry(1, 128, 40, 0, Math.PI * 2, TH0, Math.PI / 2 - TH0);
    return {band, plastron: new THREE.SphereGeometry(1, 96, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      rim: new THREE.CylinderGeometry(1, 1.035, 12, 128, 1, true), lip: new THREE.CylinderGeometry(1, 1, 2.6, 128, 1, true),
      flipF: paddleGeo(150, 64), flipB: paddleGeo(100, 46), claw: new THREE.ConeGeometry(2.6, 9, 8), brow: rb(30, 7, 22, 3.4),
      neck: rb(66, 54, 80, 22), head: rb(104, 64, 118, 24, 5), jaw: rb(96, 18, 100, 9), tail: TAIL_STEPS.map((s, i) => rb(s.w, s.top - (i ? 6 : 10), s.l, 9)),
      link: (() => { const g = new THREE.TorusGeometry(5, 1.6, 8, 16); g.scale(1, 1.6, 1); return g; })()};
  }, []);
  const town = pose.town !== false && !pose.townCopy;
  const shellTown = town ? getT('shell', buildShellTown) : null, headTown = town ? getT('head', buildHeadTown) : null, tailTown = town ? getT('tail', buildTailTown) : null;
  for (const b of [shellTown, headTown, tailTown]) b?.setNight(!!pose.night);
  // a second turtle shares the same town models through clones (an Object3D can only have one parent)
  const copy = useMemo(() => pose.townCopy ? {s: getT('shell', buildShellTown).group.clone(), h: getT('head', buildHeadTown).group.clone(), t: getT('tail', buildTailTown).group.clone()} : null, [pose.townCopy]);
  const ph = (pose.walk ?? 0) * Math.PI * 2, walking = pose.walk !== undefined, paddle = pose.paddle ?? 0;
  const sw = (o: number) => walking ? Math.sin(ph + o) * 0.32 : paddle ? Math.sin(t * 2.2 + o) * 0.45 * paddle : 0;
  const lf = (o: number) => walking ? Math.max(0, Math.sin(ph + o)) * 0.22 : paddle ? Math.sin(t * 2.2 + o + 1) * 0.25 * paddle : 0;
  const bob = walking ? Math.abs(Math.sin(ph)) * 0.8 : 0;
  const rat = pose.rattle ?? 0, rx = tilt[0] + Math.sin(t * 37) * 0.004 * rat, rz = tilt[1] + Math.sin(t * 43) * 0.004 * rat;
  // eye: sits half inside the head side, looks out sideways-forward. Lids are skin caps hinged on the eye's x axis: open 0 = shut, 1 = wide open.
  const eye = (side: number, open: number) => <group position={[side * 54, 10, 124]} rotation={[0, side * EYE_ANG, 0]}>
    <mesh material={M.white} scale={[13, 14, 10]}><sphereGeometry args={[1, 32, 24]} /></mesh>
    <mesh material={M.iris} position={[0, -0.5, 9.6]}><circleGeometry args={[8, 32]} /></mesh>
    <mesh material={M.pupil} position={[0, -0.5, 9.8]} scale={[1, 1.15, 1]}><circleGeometry args={[4.2, 24]} /></mesh>
    <mesh material={M.shine} position={[2.6, 2.4, 10.0]}><circleGeometry args={[1.1, 16]} /></mesh>
    <mesh material={M.skin} rotation={[(1 - open) * 2.4 - 0.85, 0, 0]} scale={[13.9, 14.9, 10.9]}><sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
    <mesh material={M.skin} rotation={[-(1 - open) * 1.1 + 0.95, 0, 0]} scale={[13.9, 14.9, 10.9]}><sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /></mesh>
    <mesh geometry={G.brow} material={M.skin} position={[0, 15.5 - (1 - open) * 2, 2]} rotation={[0.25, 0, side * 0.08]} castShadow />
  </group>;
  const smile = pose.smile ?? 0;
  return <group position={position} rotation={[0, rotY, 0]} scale={scale}>
    <group rotation={[rx, 0, rz]} position={[0, bob, 0]}>
      {/* shell: scute band, rim of marginal scutes, plateau lip, plastron underneath */}
      <mesh geometry={G.band} material={M.shell} position={[0, SHELL.eqY, 0]} scale={[SHELL.rx, SHELL.ry, SHELL.rz]} castShadow receiveShadow />
      <mesh geometry={G.rim} material={M.rim} position={[0, SHELL.eqY - 5, 0]} scale={[SHELL.rx, 1, SHELL.rz]} castShadow receiveShadow />
      <mesh geometry={G.lip} material={M.lip} position={[0, PLAT_Y + 0.6, 0]} scale={[PLAT_A + 0.6, 1, PLAT_B + 0.6]} />
      <mesh geometry={G.plastron} material={M.plastron} position={[0, SHELL.eqY - 11, 0]} scale={[SHELL.rx * 0.97, 14, SHELL.rz * 0.97]} />
      {shellTown && <primitive object={shellTown.group} />}{copy && <primitive object={copy.s} />}
      {/* flippers: diagonal pairs move together */}
      <Flipper p={[176, 14, 150]} side={1} front swing={sw(0)} lift={lf(0)} M={M} G={G} />
      <Flipper p={[-176, 14, 150]} side={-1} front swing={-sw(Math.PI)} lift={lf(Math.PI)} M={M} G={G} />
      <Flipper p={[160, 12, -168]} side={1} front={false} swing={sw(Math.PI)} lift={lf(Math.PI)} M={M} G={G} />
      <Flipper p={[-160, 12, -168]} side={-1} front={false} swing={-sw(0)} lift={lf(0)} M={M} G={G} />
      {/* tail steps with the shack quarter */}
      {TAIL_STEPS.map((s, i) => <mesh key={i} geometry={G.tail[i]} material={M.skin} position={[0, s.top - (s.top - (i ? 6 : 10)) / 2, s.z]} castShadow receiveShadow />)}
      {tailTown && <primitive object={tailTown.group} />}{copy && <primitive object={copy.t} />}
      {/* neck + head (turns as one, villas ride on top) */}
      <group position={NECK as any} rotation={[pose.headPitch ?? 0, pose.headYaw ?? 0, 0]}>
        <mesh geometry={G.neck} material={M.skin} position={[0, 2, 30]} castShadow />
        <mesh geometry={G.head} material={M.skin} position={[0, 12, 100]} castShadow receiveShadow />
        <mesh geometry={G.jaw} material={M.belly} position={[0, -15, 104]} castShadow />
        <mesh material={M.skin} position={[0, 4, 150]} scale={[44, 30, 18]} castShadow><sphereGeometry args={[1, 32, 20]} /></mesh>
        <mesh material={M.beak} position={[0, 12, 165]} scale={[14, 8, 6]} castShadow><sphereGeometry args={[1, 24, 16]} /></mesh>
        {[0, 1, 2].map((k) => <mesh key={k} material={M.lip} position={[0, 2, 4 + k * 18]} rotation={[Math.PI / 2, 0, 0]} scale={[34 - k, 28 - k, 1]}><torusGeometry args={[1, 0.08, 8, 32]} /></mesh>)}
        {[-1, 1].map((s) => <mesh key={s} material={M.pupil} position={[s * 5, 17, 169.8]} rotation={[-0.4, 0, 0]} scale={[2.2, 1.5, 1]}><circleGeometry args={[1, 12]} /></mesh>)}
        {/* mouth line: straight when calm, curves up into a smile */}
        {Array.from({length: 15}, (_, i) => { const u = (i - 7) / 7, x = u * 36, y = -5 + smile * 8 * u * u, zz = 150 + 18 * Math.sqrt(Math.max(0.02, 1 - (x / 44) ** 2 - ((y - 4) / 30) ** 2)), a = smile * 0.55 * u;
          return <mesh key={i} material={M.mouth} position={[x, y, zz + 0.4]} rotation={[0, Math.atan2(x / 44, 1) * 0.9, a]}><boxGeometry args={[5.6, 3.2, 2]} /></mesh>; })}
        {eye(1, pose.eyeR ?? 0)}{eye(-1, pose.eyeL ?? 0)}
        {headTown && <primitive object={headTown.group} />}{copy && <primitive object={copy.h} />}
        {headChildren}
      </group>
      {pose.chained && <group>
        {[0.2, 0.5, 0.8].map((v, k) => Array.from({length: 46}, (_, i) => { const a = i / 46 * Math.PI * 2, y = SHELL.eqY + 8 + v * 50, sc = Math.sqrt(1 - ((y - SHELL.eqY) / SHELL.ry) ** 2) + 0.02;
          return <mesh key={`${k}-${i}`} geometry={G.link} material={M.chain} position={[Math.sin(a + k) * SHELL.rx * sc * (1 - v * 0.0), y, Math.cos(a + k) * SHELL.rz * sc]} rotation={[0, a + k + (i % 2) * Math.PI / 2, Math.PI / 2]} scale={1.6} />; }))}
      </group>}
      {children}
    </group>
  </group>;
};
