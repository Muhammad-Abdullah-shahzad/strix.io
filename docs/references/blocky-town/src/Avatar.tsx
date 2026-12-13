import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries, mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {canvasTex, shade, rng} from './tex';

// Classic blocky avatar, 5.2 units tall (1 unit = 1 stud). Everything is drawn in code.
export type Face = 'smile' | 'neutral' | 'shock' | 'grin' | 'worried' | 'laugh' | 'angry' | 'determined' | 'sleep' | 'cry' | 'scream' | 'creepy';
export type Hair = 'tufts' | 'spiky' | 'volume' | 'swoop' | 'flat' | 'bob' | 'ponytail' | 'bun' | 'cap';
export type Look = {
  id: string; shirt: string; shirt2?: string; pants: string; shoes?: string; skin: string;
  hair: Hair; hairCol: string; top?: 'hoodie' | 'tee' | 'jacket'; logo?: string;
  hat?: 'mail' | 'police' | 'fire' | 'robot'; hatCol?: string; cape?: string; bag?: string;      // accessories
  beard?: string; glasses?: boolean; badge?: string; tie?: string; metal?: boolean;              // beard colour, name badge text, tie colour, shiny robot skin
  wrist?: string; wristRed?: boolean;                                                            // time-left display wrapped round the LEFT wrist (video 4)
};

// ---------- face, painted straight onto the front of the head ----------
// FACES v2 (2026-11-20, user: over-exaggerated expressions). Big glossy eyes, thick brows, huge mouths, blush, tears, sweat lines.
const faceTex = (skin: string, face: Face, sweat: boolean, blink = false) => canvasTex(`face2-${skin}-${face}-${sweat}-${blink}`, 512, 512, (g) => {
  g.fillStyle = skin; g.fillRect(0, 0, 512, 512);
  g.translate(0, 26);
  g.translate(256, 300); g.scale(1.32, 1.12); g.translate(-256, -300);   // features fill the face: wider eyes and mouths read from far away
  const ink = '#2b2b36', brow = '#4a3a2e', mouthIn = '#6e2232', tongue = '#f07c93';
  g.lineCap = 'round'; g.lineJoin = 'round';
  const L = 170, R = 342, EY = 222;                                   // eye centres
  const eye = (x: number, rx = 30, ry = 42, px = 0, py = 4, pr = 20) => {      // white eye + big pupil + 2 highlights
    g.fillStyle = '#ffffff'; g.strokeStyle = ink; g.lineWidth = 7; g.beginPath(); g.ellipse(x, EY, rx, ry, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.ellipse(x + px, EY + py, pr, pr * 1.18, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + px + pr * 0.38, EY + py - pr * 0.45, pr * 0.34, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x + px - pr * 0.35, EY + py + pr * 0.42, pr * 0.16, 0, Math.PI * 2); g.fill();
  };
  const dotEye = (x: number) => { g.fillStyle = ink; g.beginPath(); g.ellipse(x, EY, 24, 36, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 8, EY - 13, 8, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(x - 7, EY + 12, 3.5, 0, Math.PI * 2); g.fill(); };
  const arcEye = (x: number, up: boolean, w = 30, lw = 12) => { g.strokeStyle = ink; g.lineWidth = lw; g.beginPath(); if (up) g.arc(x, EY + 18, w, 1.12 * Math.PI, 1.88 * Math.PI); else g.arc(x, EY - 10, w, 0.12 * Math.PI, 0.88 * Math.PI); g.stroke(); };
  const brow2 = (x: number, y: number, tilt: number, w = 40, lw = 15, arch = 10) => { g.strokeStyle = brow; g.lineWidth = lw; g.beginPath(); g.moveTo(x - w, y + tilt); g.quadraticCurveTo(x, y - arch, x + w, y - tilt); g.stroke(); };
  const blush = (a = 0.45) => { g.fillStyle = `rgba(255,110,130,${a})`; for (const x of [118, 394]) { g.beginPath(); g.ellipse(x, 300, 34, 18, 0, 0, Math.PI * 2); g.fill(); } };
  const openMouth = (cx: number, cy: number, w: number, h: number, teeth = true, tg = true) => {
    g.fillStyle = mouthIn; g.strokeStyle = ink; g.lineWidth = 7; g.beginPath(); g.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.save(); g.beginPath(); g.ellipse(cx, cy, w - 3, h - 3, 0, 0, Math.PI * 2); g.clip();
    if (teeth) { g.fillStyle = '#ffffff'; g.fillRect(cx - w, cy - h, w * 2, h * 0.32); }
    if (tg) { g.fillStyle = tongue; g.beginPath(); g.ellipse(cx, cy + h * 0.75, w * 0.62, h * 0.45, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
  };
  const dMouth = (cx: number, top: number, w: number, depth: number) => {   // big D-shaped open smile
    g.fillStyle = mouthIn; g.strokeStyle = ink; g.lineWidth = 7;
    g.beginPath(); g.moveTo(cx - w, top); g.quadraticCurveTo(cx, top + depth * 2, cx + w, top); g.closePath(); g.fill(); g.stroke();
    g.save(); g.clip(); g.fillStyle = '#ffffff'; g.fillRect(cx - w, top, w * 2, depth * 0.34);
    g.fillStyle = tongue; g.beginPath(); g.ellipse(cx, top + depth * 1.05, w * 0.5, depth * 0.38, 0, 0, Math.PI * 2); g.fill(); g.restore();
  };
  const shockLines = () => { g.strokeStyle = 'rgba(70,90,170,0.55)'; g.lineWidth = 7; for (const x of [210, 256, 302]) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x, 120); g.stroke(); } };
  const tears = (wide = 22, len = 230) => { g.fillStyle = 'rgba(110,190,255,0.9)'; g.strokeStyle = '#4a9be0'; g.lineWidth = 4;
    for (const x of [L, R]) { g.beginPath(); g.moveTo(x - wide / 2, EY + 22); g.quadraticCurveTo(x - wide, EY + len * 0.6, x - wide * 0.8, EY + len); g.lineTo(x + wide * 0.8, EY + len); g.quadraticCurveTo(x + wide, EY + len * 0.6, x + wide / 2, EY + 22); g.closePath(); g.fill(); g.stroke(); } };
  if (blink && !['shock', 'laugh', 'scream', 'sleep', 'cry', 'creepy'].includes(face)) {
    arcEye(L, false, 26, 10); arcEye(R, false, 26, 10); brow2(L, 150, 4); brow2(R, 150, -4);
    g.strokeStyle = ink; g.lineWidth = 8; g.beginPath(); g.arc(256, 300, 34, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  } else switch (face) {
    case 'shock':
      shockLines(); eye(L, 46, 54, 0, 0, 13); eye(R, 46, 54, 0, 0, 13);
      brow2(L, 120, 14, 42, 15, 22); brow2(R, 120, -14, 42, 15, 22);
      openMouth(256, 352, 36, 50, false, true); break;
    case 'scream':
      shockLines(); eye(L, 50, 58, 0, -2, 11); eye(R, 50, 58, 0, -2, 11);
      brow2(L, 116, 22, 44, 16, 14); brow2(R, 116, -22, 44, 16, 14);
      openMouth(256, 372, 66, 86, true, true); break;
    case 'laugh':
      arcEye(L, true, 34, 14); arcEye(R, true, 34, 14); brow2(L, 140, 6, 40, 14, 14); brow2(R, 140, -6, 40, 14, 14);
      dMouth(256, 292, 92, 70); blush(0.55);
      g.fillStyle = 'rgba(110,190,255,0.85)'; for (const x of [118, 394]) { g.beginPath(); g.ellipse(x, 246, 10, 16, 0, 0, Math.PI * 2); g.fill(); } break;   // tears of joy
    case 'angry': {
      eye(L, 32, 30, 4, 6, 15); eye(R, 32, 30, -4, 6, 15);
      g.fillStyle = skin; g.beginPath(); g.moveTo(120, 150); g.lineTo(212, 150); g.lineTo(212, 228); g.lineTo(120, 196); g.fill();
      g.beginPath(); g.moveTo(392, 150); g.lineTo(300, 150); g.lineTo(300, 228); g.lineTo(392, 196); g.fill();
      g.strokeStyle = brow; g.lineWidth = 20; g.beginPath(); g.moveTo(120, 164); g.lineTo(222, 206); g.moveTo(392, 164); g.lineTo(290, 206); g.stroke();
      g.fillStyle = '#ffffff'; g.strokeStyle = ink; g.lineWidth = 8;                           // wide gritted teeth
      g.beginPath(); g.moveTo(182, 318); g.lineTo(330, 318); g.lineTo(322, 368); g.lineTo(190, 368); g.closePath(); g.fill(); g.stroke();
      g.lineWidth = 5; g.beginPath(); g.moveTo(186, 343); g.lineTo(326, 343); g.stroke(); for (const x of [216, 246, 276, 302]) { g.beginPath(); g.moveTo(x, 320); g.lineTo(x, 366); g.stroke(); }
      g.strokeStyle = '#d9384b'; g.lineWidth = 9; g.beginPath(); g.moveTo(392, 70); g.lineTo(412, 92); g.moveTo(426, 70); g.lineTo(406, 92); g.moveTo(392, 108); g.lineTo(412, 86); g.moveTo(426, 108); g.lineTo(406, 86); g.stroke();   // anger mark
      break; }
    case 'determined':
      eye(L, 30, 32, 2, 4, 17); eye(R, 30, 32, -2, 4, 17);
      g.fillStyle = skin; g.fillRect(130, 150, 90, 50); g.fillRect(292, 150, 90, 50);
      brow2(L, 186, -14, 40, 16, 4); brow2(R, 186, 14, 40, 16, 4);
      g.strokeStyle = ink; g.lineWidth = 10; g.beginPath(); g.moveTo(210, 332); g.quadraticCurveTo(262, 322, 306, 304); g.stroke(); break;
    case 'worried':
      eye(L, 34, 46, 0, 8, 19); eye(R, 34, 46, 0, 8, 19);
      brow2(L, 150, -18, 40, 14, -6); brow2(R, 150, 18, 40, 14, -6);
      g.strokeStyle = ink; g.lineWidth = 9; g.beginPath(); g.moveTo(206, 354); g.quadraticCurveTo(231, 334, 256, 350); g.quadraticCurveTo(281, 366, 306, 344); g.stroke();   // wavy mouth
      g.fillStyle = '#a9dcff'; g.beginPath(); g.moveTo(108, 160); g.quadraticCurveTo(124, 196, 108, 204); g.quadraticCurveTo(92, 196, 108, 160); g.fill(); break;
    case 'cry':
      arcEye(L, false, 34, 13); arcEye(R, false, 34, 13); brow2(L, 156, -16, 40, 14, -6); brow2(R, 156, 16, 40, 14, -6);
      tears(26, 250); openMouth(256, 358, 52, 40, false, true); break;
    case 'sleep':
      arcEye(L, false, 30, 11); arcEye(R, false, 30, 11); brow2(L, 160, 2, 36, 12, 6); brow2(R, 160, -2, 36, 12, 6);
      openMouth(256, 336, 14, 18, false, false); blush(0.25); break;
    case 'grin':
      eye(L, 30, 40, 6, 2, 20); eye(R, 30, 40, 6, 2, 20); brow2(L, 140, 10, 38, 14, 18); brow2(R, 152, -2, 38, 14, 6);
      g.fillStyle = '#ffffff'; g.strokeStyle = ink; g.lineWidth = 7;
      g.beginPath(); g.moveTo(176, 300); g.quadraticCurveTo(256, 360, 336, 300); g.quadraticCurveTo(256, 338, 176, 300); g.fill(); g.stroke(); blush(0.35); break;
    case 'creepy': {                                                                         // mirror double: heavy lids, tiny pupils, too-wide toothy grin, no blush
      eye(L, 34, 34, 0, 6, 9); eye(R, 34, 34, 0, 6, 9);
      g.fillStyle = skin; g.fillRect(126, 170, 92, 40); g.fillRect(294, 170, 92, 40);
      g.strokeStyle = ink; g.lineWidth = 9; g.beginPath(); g.moveTo(132, 210); g.lineTo(212, 212); g.moveTo(300, 212); g.lineTo(380, 210); g.stroke();
      brow2(L, 176, -12, 42, 15, 2); brow2(R, 176, 12, 42, 15, 2);
      g.fillStyle = '#ffffff'; g.strokeStyle = ink; g.lineWidth = 7;
      g.beginPath(); g.moveTo(120, 286); g.quadraticCurveTo(256, 392, 392, 286); g.quadraticCurveTo(256, 334, 120, 286); g.closePath(); g.fill(); g.stroke();
      g.lineWidth = 4; for (const x of [168, 204, 238, 274, 308, 344]) { g.beginPath(); g.moveTo(x, 296 + Math.abs(x - 256) * -0.05); g.lineTo(x, 336 - Math.abs(x - 256) * 0.22); g.stroke(); }
      break; }
    case 'neutral':
      dotEye(L); dotEye(R); brow2(L, 158, 2, 34, 12, 6); brow2(R, 158, -2, 34, 12, 6);
      g.strokeStyle = ink; g.lineWidth = 9; g.beginPath(); g.moveTo(222, 330); g.lineTo(290, 330); g.stroke(); break;
    default:                                                                                  // smile: big open happy smile
      eye(L, 30, 42, 0, 4, 21); eye(R, 30, 42, 0, 4, 21); brow2(L, 146, 6, 38, 14, 14); brow2(R, 146, -6, 38, 14, 14);
      dMouth(256, 300, 66, 44); blush(0.38);
  }
  if (sweat) {
    g.fillStyle = '#a9dcff'; g.strokeStyle = '#5ea6df'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(424, 104); g.quadraticCurveTo(458, 168, 424, 182); g.quadraticCurveTo(390, 168, 424, 104); g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(416, 158, 6, 0, Math.PI * 2); g.fill();
  }
});

// ---------- clothes ----------
const R = 0.72; // matte plastic
const mat = (map?: THREE.Texture, color = '#ffffff') => new THREE.MeshStandardMaterial({map, color, roughness: R});
const fabric = (g: CanvasRenderingContext2D, w: number, h: number, c: string) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, shade(c, 1.04)); gr.addColorStop(1, shade(c, 0.9));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
};
const stitch = (g: CanvasRenderingContext2D, c: string, pts: number[]) => {
  g.strokeStyle = shade(c, 0.8); g.lineWidth = 4; g.setLineDash([10, 7]);
  g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); g.setLineDash([]);
};

const torsoMats = (L: Look) => {
  const c = L.shirt, c2 = L.shirt2 ?? '#f7f5ef', acc = L.logo ?? '#ffb347';
  const front = canvasTex(`tF-${L.id}`, 512, 512, (g, w, h) => {
    fabric(g, w, h, c);
    if (L.top === 'jacket') {
      fabric(g, w, h, c);
      g.fillStyle = c2; g.fillRect(196, 0, 120, h);                                        // tee under the open jacket
      g.fillStyle = acc; g.beginPath(); g.arc(256, 210, 34, 0, Math.PI * 2); g.fill();
      g.fillStyle = c2; g.beginPath(); g.arc(256, 210, 17, 0, Math.PI * 2); g.fill();
      g.fillStyle = shade(c, 0.86);                                                         // collar wings
      g.beginPath(); g.moveTo(120, 0); g.lineTo(200, 0); g.lineTo(196, 110); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(392, 0); g.lineTo(312, 0); g.lineTo(316, 110); g.closePath(); g.fill();
      g.fillStyle = shade(c, 0.78); g.fillRect(188, 0, 9, h); g.fillRect(315, 0, 9, h);     // zip edges
      for (const x of [46, 356]) { g.fillStyle = shade(c, 0.9); g.fillRect(x, 150, 110, 84); stitch(g, c, [x, 150, x + 110, 150, x + 110, 234, x, 234, x, 150]); }
    } else if (L.top === 'tee') {
      g.fillStyle = L.skin; g.beginPath(); g.ellipse(256, -8, 88, 60, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = shade(c, 0.8); g.lineWidth = 14; g.beginPath(); g.ellipse(256, -8, 94, 66, 0, 0, Math.PI); g.stroke();
      g.fillStyle = acc; g.beginPath(); g.moveTo(256, 170); g.lineTo(330, 300); g.lineTo(182, 300); g.closePath(); g.fill();
      g.fillStyle = c2; g.beginPath(); g.arc(256, 262, 26, 0, Math.PI * 2); g.fill();
    } else { // hoodie
      g.fillStyle = shade(c, 0.88); g.beginPath(); g.ellipse(256, -6, 150, 86, 0, 0, Math.PI * 2); g.fill();   // hood lying on the chest
      g.fillStyle = L.skin; g.beginPath(); g.ellipse(256, -14, 76, 52, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 11; g.lineCap = 'round';
      g.beginPath(); g.moveTo(214, 70); g.lineTo(206, 196); g.moveTo(298, 70); g.lineTo(306, 196); g.stroke();
      g.fillStyle = '#dcdcdc'; g.fillRect(198, 190, 16, 20); g.fillRect(298, 190, 16, 20);
      g.fillStyle = shade(c, 0.9); g.beginPath();
      g.moveTo(126, 300); g.lineTo(386, 300); g.lineTo(420, 448); g.lineTo(92, 448); g.closePath(); g.fill();   // pouch
      stitch(g, c, [126, 300, 386, 300, 420, 448, 92, 448, 126, 300]);
    }
    g.fillStyle = shade(c, 0.8); g.fillRect(0, h - 40, w, 40);                              // ribbed hem
    g.strokeStyle = shade(c, 0.7); g.lineWidth = 3;
    for (let x = 8; x < w; x += 16) { g.beginPath(); g.moveTo(x, h - 38); g.lineTo(x, h); g.stroke(); }
  });
  const plain = canvasTex(`tP-${L.id}`, 256, 256, (g, w, h) => {
    fabric(g, w, h, c); g.fillStyle = shade(c, 0.8); g.fillRect(0, h - 20, w, 20);
  });
  const p = mat(plain);
  return [p, p, mat(undefined, shade(c, 0.96)), mat(undefined, shade(c, 0.8)), mat(front), p];
};
const armMats = (L: Look) => {
  const sleeve = L.top === 'tee' ? 0.38 : 0.84;
  const t = canvasTex(`arm-${L.id}`, 256, 512, (g, w, h) => {
    g.fillStyle = L.skin; g.fillRect(0, 0, w, h);
    g.save(); g.beginPath(); g.rect(0, 0, w, h * sleeve); g.clip(); fabric(g, w, h, L.shirt); g.restore();
    g.fillStyle = shade(L.shirt, 0.8); g.fillRect(0, h * sleeve - 36, w, 36);               // cuff
    g.strokeStyle = shade(L.shirt, 0.7); g.lineWidth = 3;
    for (let x = 8; x < w; x += 16) { g.beginPath(); g.moveTo(x, h * sleeve - 34); g.lineTo(x, h * sleeve); g.stroke(); }
  });
  const s = mat(t);
  return [s, s, mat(undefined, L.shirt), mat(undefined, L.skin), s, s];
};
const legMats = (L: Look) => {
  const shoe = L.shoes ?? '#f7f7f5';
  const side = (front: boolean) => canvasTex(`leg-${L.id}-${front}`, 256, 512, (g, w, h) => {
    fabric(g, w, h, L.pants);
    if (front) { stitch(g, L.pants, [20, 40, 80, 90, 200, 96]); stitch(g, L.pants, [w / 2, 110, w / 2, h * 0.8]); }
    g.fillStyle = shade(L.pants, 0.84); g.fillRect(0, h * 0.8, w, 14);                      // trouser hem
    g.fillStyle = shoe; g.fillRect(0, h * 0.83, w, h * 0.17);
    g.fillStyle = shade(shoe, 0.82); g.fillRect(0, h * 0.955, w, h * 0.045);                // sole
    if (front) { g.strokeStyle = shade(shoe, 0.7); g.lineWidth = 5; for (const y of [0.87, 0.9]) { g.beginPath(); g.moveTo(80, h * y); g.lineTo(176, h * y); g.stroke(); } }
  });
  const s = mat(side(false));
  return [s, s, mat(undefined, L.pants), mat(undefined, shade(shoe, 0.8)), mat(side(true)), s];
};

const rbox = (w: number, h: number, d: number, r: number, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, r);

// ---------- hair ----------
// ONE sculpted shell per style (like the reference hair meshes), never a pile of spheres:
//  - a rounded-box shell a little bigger than the head, covering top, sides and back
//  - its lower edge is cut along a line: a fringe of wide lobes that end in soft points above the brows,
//    down to the temples at the sides, lower at the back
//  - shallow grooves between the lobes run up over the front of the head; small peaks on top for some styles
//  - vertex colours darken the grooves and the lower edge (painted shading)
// Head = rounded box, half-size (0.65, 0.625, 0.625), corner radius 0.2. Brows sit at y ≈ 0.16, eyes at y ≈ 0.02.
type HairSpec = {
  lobes: number; tipY: number; drop: number;     // fringe: number of lobes, lowest tip height, how far tips hang below the lobe tops
  sideY: number; backY: number;                  // lower edge height at the temples and at the nape
  crown: number; peaks: [number, number, number][]; // extra height of the crown; top peaks (x, z, height)
  skew?: number;                                  // swoop: lobes slant to one side
};
const PEAKS_FRONT: [number, number, number][] = [[-0.46, 0.36, 0.15], [-0.17, 0.44, 0.19], [0.13, 0.42, 0.17], [0.43, 0.34, 0.15]];   // only along the front edge (more = egg-carton top)
const SPEC: Record<Exclude<Hair, 'cap'>, HairSpec> = {
  tufts:    {lobes: 5, tipY: 0.27, drop: 0.06, sideY: 0.02, backY: -0.22, crown: 0.0, peaks: PEAKS_FRONT},
  spiky:    {lobes: 5, tipY: 0.28, drop: 0.06, sideY: 0.05, backY: -0.15, crown: 0.02, peaks: PEAKS_FRONT.map(([x, z, h]) => [x, z, h * 2.1] as [number, number, number])},
  volume:   {lobes: 5, tipY: 0.27, drop: 0.07, sideY: 0.0, backY: -0.25, crown: 0.13, peaks: []},
  swoop:    {lobes: 3, tipY: 0.22, drop: 0.16, sideY: 0.02, backY: -0.22, crown: 0.06, peaks: [], skew: 1.2},
  flat:     {lobes: 5, tipY: 0.3, drop: 0.04, sideY: 0.05, backY: -0.18, crown: -0.02, peaks: []},
  bob:      {lobes: 5, tipY: 0.24, drop: 0.06, sideY: -0.42, backY: -0.5, crown: 0.04, peaks: []},
  ponytail: {lobes: 5, tipY: 0.25, drop: 0.06, sideY: -0.1, backY: -0.3, crown: 0.02, peaks: []},
  bun:      {lobes: 5, tipY: 0.26, drop: 0.06, sideY: -0.05, backY: -0.28, crown: 0.0, peaks: []},
};
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HX = 0.72, HY = 0.64, HZ = 0.7, CY = 0.06, PW = 6;            // shell half-size, centre height, roundness

const shellGeo = (S: HairSpec, seed: number) => {
  const r = rng(seed);
  const jit = Array.from({length: 8}, () => (r() - 0.5));
  const raw = new THREE.IcosahedronGeometry(1, 6); raw.deleteAttribute('normal'); raw.deleteAttribute('uv');
  const g = mergeVertices(raw); const P = g.attributes.position; const n = P.count;
  const col = new Float32Array(n * 3); const v = new THREE.Vector3();
  const lw = 1.3 / S.lobes;                                           // lobe width across the forehead
  // lower edge of the hair at a point on the shell
  const edge = (x: number, z: number) => {
    const th = Math.atan2(x, z);                                      // 0 = straight ahead
    const xs = x + (S.skew ?? 0) * (0.62 - Math.max(0, z)) * 0;       // (kept simple: skew acts on the lobe shape below)
    let u = ((xs + 0.65) / lw) % 1; if (u < 0) u += 1;                // 0..1 across one lobe
    const k = Math.floor((xs + 0.65) / lw);
    if (S.skew) u = Math.pow(u, 1 + S.skew);                          // tips slide to one side = swept fringe
    const tip = Math.sqrt(Math.max(0, 1 - Math.pow(u * 2 - 1, 2)));   // rounded roll bottom: 1 mid-roll, 0 at the notch between rolls
    const front = S.tipY + S.drop * (1 - tip) + (jit[(k + 8) % 8] * 0.025);
    const side = S.sideY + (S.backY - S.sideY) * sstep(1.45, 2.7, Math.abs(th));
    return front + (side - front) * sstep(0.62, 1.05, Math.abs(th));
  };
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i).normalize();
    const d = v.clone();
    // rounded-box shell (superellipsoid)
    const s = Math.pow(Math.pow(Math.abs(d.x / HX), PW) + Math.pow(Math.abs(d.y / (HY + Math.max(0, d.y) * S.crown)), PW) + Math.pow(Math.abs(d.z / HZ), PW), -1 / PW);
    v.multiplyScalar(s); v.y += CY;
    // sculpt: lobes bulge, grooves between them, fading back over the top
    const frontness = sstep(-0.5, 0.4, v.z) * sstep(0.05, 0.3, v.y);
    let u = ((v.x + 0.65) / lw) % 1; if (u < 0) u += 1;
    if (S.skew) u = Math.pow(u, 1 + S.skew);
    const groove = Math.exp(-Math.pow((Math.min(u, 1 - u) * lw) / 0.034, 2)); // 1 at a crease (width in head units: must stay > mesh spacing ≈ 0.02)
    const bulge = Math.sin(u * Math.PI);
    let off = frontness * (0.05 * Math.pow(bulge, 0.6) - 0.045 * groove);
    // peaks on top
    let peak = 0;
    for (const [px, pz, ph] of S.peaks) {
      const dd = Math.hypot(v.x - px, v.z - pz) / 0.17;
      if (dd < 1 && v.y > 0.45) peak = Math.max(peak, ph * Math.pow(1 - dd, 1.7));
    }
    // push along the outward direction of the shell
    const nrm = new THREE.Vector3(v.x / HX, (v.y - CY) / HY, v.z / HZ).normalize();
    v.addScaledVector(nrm, off); v.y += peak; v.z += peak * 0.25;
    // cut the lower edge: tuck what is below it in against the head (a rounded lip, no flat floor)
    const yb = edge(v.x, v.z);
    let shade = (0.86 + 0.22 * sstep(0.3, 0.72, v.y)) * (1 - 0.58 * groove * frontness) + 0.1 * Math.min(1, peak * 8);
    if (v.y < yb) {
      const below = yb - v.y;
      v.y = yb - 0.06 * Math.min(1, below / 0.25);
      const k = 1 - 0.13 * Math.min(1, below / 0.06);
      v.x *= k; v.z *= k;
      shade *= 0.72;
    } else shade *= 1 - 0.28 * Math.max(0, 1 - (v.y - yb) / 0.07);              // darker just above the edge
    // never let the head poke through
    for (let it = 0; it < 6; it++) {
      const qx = Math.abs(v.x) - 0.45, qy = Math.abs(v.y) - 0.425, qz = Math.abs(v.z) - 0.425;
      const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 0.2;
      if (out > 0.022) break; v.multiplyScalar(1.015);
    }
    P.setXYZ(i, v.x, v.y, v.z);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = Math.min(1.08, shade);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g.toNonIndexed();
};
const withColor = (geo: THREE.BufferGeometry, shade = 1) => {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone()); if (g.attributes.uv) g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(shade), 3)); return g;
};
const placed = (geo: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0) => {
  const g = geo.clone(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(sx, sy, sz))); return g;
};
const hairCache = new Map<string, THREE.BufferGeometry>();
const hairGeo = (style: Hair, seed: number) => {
  const key = style + seed; const hit = hairCache.get(key); if (hit) return hit;
  let out: THREE.BufferGeometry;
  if (style === 'cap') {
    const unit = rbox(1, 1, 1, 0.22, 4);
    out = mergeGeometries([withColor(placed(unit, 0, 0.5, -0.02, 1.46, 0.52, 1.42)), withColor(placed(unit, 0, 0.33, 0.84, 1.2, 0.09, 0.62), 0.85)])!;
  } else {
    const parts = [shellGeo(SPEC[style], seed)];
    const ball = new THREE.SphereGeometry(1, 28, 20);
    if (style === 'bun') parts.push(withColor(placed(ball, 0, 0.98, -0.32, 0.34, 0.32, 0.34)));
    if (style === 'ponytail') { parts.push(withColor(placed(ball, 0, 0.42, -0.78, 0.17, 0.17, 0.17), 0.85)); parts.push(withColor(placed(ball, 0, -0.05, -0.86, 0.22, 0.5, 0.2))); }
    out = mergeGeometries(parts)!;
  }
  hairCache.set(key, out); return out;
};

// ---------- avatar ----------
// Pose: every value is optional; 0..1 blends for the big gestures, radians for the rest.
//  walk = cycle phase (strides) · stride = stride size (0.6 walk, 1.0 run) · wave · lift (both arms straight up, holding something)
//  cheer (arms up in a V) · point (right arm forward) · fly (arms forward-up, legs back, body leans forward)
//  armL / armR = [forward, out] radians, overrides everything for that arm · lean = body tilt forward (+) / back (−)
export type Pose = {wave?: number; walk?: number; stride?: number; headTilt?: number; headTurn?: number; lookUp?: number; sit?: boolean;
  lift?: number; cheer?: number; point?: number; fly?: number; armL?: [number, number]; armR?: [number, number]; lean?: number};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
// Give avatars life: wrap a scene in <AvatarClock.Provider value={t}> and every avatar blinks, breathes and sways a little.
// Without it (value undefined) avatars are perfectly still. `phase` de-syncs avatars that share a look.
export const AvatarClock = React.createContext<number | undefined>(undefined);
const hashId = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997; return h * 0.37; };
const auraTex = () => canvasTex('aura', 128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const Hat: React.FC<{kind: Look['hat']; col: string}> = ({kind, col}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({color: col, roughness: 0.6}), [col]);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({color: '#1f2433', roughness: 0.5}), []);
  const gold = useMemo(() => new THREE.MeshStandardMaterial({color: '#ffc845', roughness: 0.35, metalness: 0.3}), []);
  const g = useMemo(() => ({crown: rbox(1.5, 0.5, 1.46, 0.16, 3), brim: rbox(1.3, 0.08, 0.6, 0.03, 2)}), []);
  if (!kind) return null;
  if (kind === 'fire') return <group position={[0, 0.66, 0]}>
    <mesh position={[0, 0.16, 0]} scale={[0.82, 0.55, 0.85]} material={m} castShadow><sphereGeometry args={[1, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
    <mesh position={[0, 0.16, -0.08]} material={m} castShadow><cylinderGeometry args={[1.0, 1.05, 0.08, 28]} /></mesh>
    <mesh position={[0, 0.5, 0.62]} material={gold}><boxGeometry args={[0.36, 0.42, 0.06]} /></mesh>
    <mesh position={[0, 0.55, 0]} material={m}><boxGeometry args={[0.16, 0.18, 1.5]} /></mesh>
  </group>;
  if (kind === 'robot') return <group position={[0, 0.62, 0]}>
    <mesh position={[0, 0.5, 0]} material={dark}><cylinderGeometry args={[0.06, 0.06, 0.9, 8]} /></mesh>
    <mesh position={[0, 1.0, 0]}><sphereGeometry args={[0.16, 14, 10]} /><meshBasicMaterial color={new THREE.Color(1.6, 0.3, 0.3)} /></mesh>
    {[-1, 1].map((s) => <mesh key={s} position={[s * 0.68, -0.6, 0]} rotation={[0, 0, Math.PI / 2]} material={gold}><cylinderGeometry args={[0.2, 0.2, 0.12, 16]} /></mesh>)}
  </group>;
  return <group position={[0, 0.62, 0]}>
    <mesh geometry={g.crown} material={m} position={[0, 0.2, 0]} castShadow />
    <mesh geometry={g.brim} material={kind === 'police' ? dark : m} position={[0, -0.02, 0.85]} castShadow />
    <mesh position={[0, 0.06, 0.74]} material={dark}><boxGeometry args={[1.52, 0.12, 0.04]} /></mesh>
    {kind === 'police' && <mesh position={[0, 0.3, 0.74]} material={gold}><boxGeometry args={[0.32, 0.32, 0.05]} /></mesh>}
  </group>;
};
// head and chest extras (beard, glasses, name badge)
const BeardMesh: React.FC<{col: string}> = ({col}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({color: col, roughness: 0.75}), [col]);
  const g = useMemo(() => rbox(1.36, 0.95, 0.5, 0.2, 3), []);
  return <group position={[0, -0.6, 0.52]}>
    <mesh geometry={g} material={m} castShadow scale={[1, 0.8, 1]} />
    <mesh position={[0, -0.5, 0.05]} scale={[0.55, 0.5, 0.35]} material={m} castShadow><sphereGeometry args={[1, 16, 12]} /></mesh>
    <mesh position={[0, 0.38, 0.2]} scale={[0.5, 0.12, 0.12]} material={m}><boxGeometry /></mesh>
  </group>;
};
const GlassesMesh: React.FC = () => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({color: '#2b3246', roughness: 0.4}), []);
  return <group position={[0, 0.0, 0.64]}>
    {[-0.3, 0.3].map((x) => <mesh key={x} position={[x, 0, 0]} material={m}><torusGeometry args={[0.2, 0.04, 8, 24]} /></mesh>)}
    <mesh material={m}><boxGeometry args={[0.2, 0.05, 0.05]} /></mesh>
  </group>;
};
const badgeTex = (s: string) => canvasTex(`badge-${s}`, 256, 128, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e23b4e'; g.fillRect(0, 0, w, 34);
  g.font = '900 22px "Arial Black", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.fillText('HELLO I AM', w / 2, 18);
  g.font = `900 ${s.length > 6 ? 46 : 58}px "Arial Black", Arial`; g.fillStyle = '#1f2433'; g.fillText(s, w / 2, 84);
});
// TIME ON YOUR HAND (video 4): a band that fits the arm block exactly (arm = 1 x 2 x 1, band 1.04 wide, flush), sits at the wrist end,
// with the glowing number on the back of the hand (+z when the arm hangs) AND on the outer side, so it reads from the front, the side and in POV.
const wristTex = (s: string, red: boolean) => canvasTex(`wrist-${s}-${red}`, 256, 160, (g, w, h) => {
  g.fillStyle = red ? '#2a0610' : '#071a24'; g.fillRect(0, 0, w, h);
  const col = red ? '#ff3b4e' : '#3fe6ff';
  g.strokeStyle = col; g.globalAlpha = 0.5; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.globalAlpha = 1;
  const big = s === '∞';
  g.font = `900 ${big ? 150 : s.length > 6 ? 54 : s.length > 4 ? 70 : 92}px "Arial Black", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = col; g.shadowBlur = 22; g.fillStyle = col; g.fillText(s, w / 2, h / 2 + (big ? 6 : 4));
  g.shadowBlur = 0; g.fillStyle = '#ffffff'; g.globalAlpha = 0.85; g.fillText(s, w / 2, h / 2 + (big ? 6 : 4));
});
const WristMesh: React.FC<{text: string; red?: boolean}> = ({text, red = false}) => {
  const band = useMemo(() => new THREE.MeshStandardMaterial({color: '#1d2230', roughness: 0.35, metalness: 0.4}), []);
  const scr = useMemo(() => new THREE.MeshBasicMaterial({toneMapped: false}), []);
  const tex = wristTex(text, red); if (scr.map !== tex) { scr.map = tex; scr.needsUpdate = true; }
  const g = useMemo(() => rbox(1.04, 0.62, 1.04, 0.06, 2), []);
  return <group position={[0, -1.42, 0]}>
    <mesh geometry={g} material={band} castShadow />
    <mesh material={scr} position={[0, 0, 0.523]}><planeGeometry args={[0.9, 0.52]} /></mesh>
    <mesh material={scr} position={[-0.523, 0, 0]} rotation={[0, -Math.PI / 2, -Math.PI / 2]}><planeGeometry args={[0.58, 0.34]} /></mesh>
  </group>;
};
const BadgeMesh: React.FC<{text: string}> = ({text}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({map: badgeTex(text), roughness: 0.6}), [text]);
  return <mesh position={[-0.45, 3.35, 0.53]} rotation={[0, 0, 0.06]} material={m}><planeGeometry args={[0.95, 0.48]} /></mesh>;
};
export const Avatar: React.FC<{
  L: Look; face?: Face; sweat?: boolean; pose?: Pose;
  position?: [number, number, number]; rotY?: number; rotX?: number; rotZ?: number; scale?: number;
  opacity?: number; aura?: string; children?: React.ReactNode; phase?: number;
}> = ({L, face = 'smile', sweat = false, pose = {}, position = [0, 0, 0], rotY = 0, rotX = 0, rotZ = 0, scale = 1, opacity = 1, aura, children, phase}) => {
  const clock = React.useContext(AvatarClock);
  const ph = (phase ?? 0) * 1.37 + hashId(L.id);
  const live = clock !== undefined;
  const blink = live && !['shock', 'laugh', 'scream', 'sleep'].includes(face) && ((clock! + ph) % 3.3) < 0.11;
  const idle = live ? {sway: Math.sin(clock! * 1.6 + ph) * 0.014, bob: Math.sin(clock! * 2.3 + ph) * 0.025, head: Math.sin(clock! * 1.2 + ph * 2) * 0.03, arm: Math.sin(clock! * 1.9 + ph) * 0.045} : {sway: 0, bob: 0, head: 0, arm: 0};
  const M = useMemo(() => ({
    torso: torsoMats(L), arm: armMats(L), leg: legMats(L),
    skin: new THREE.MeshStandardMaterial({color: L.skin, roughness: L.metal ? 0.25 : R, metalness: L.metal ? 0.6 : 0}),
    hair: new THREE.MeshStandardMaterial({color: L.hairCol, roughness: 0.42, vertexColors: true}),
    cape: new THREE.MeshStandardMaterial({color: L.cape ?? '#e23b4e', roughness: 0.6, side: THREE.DoubleSide}),
    bag: new THREE.MeshStandardMaterial({color: L.bag ?? '#8a5a3c', roughness: 0.7}),
  }), [L.id]);
  const faceM = useMemo(() => new THREE.MeshStandardMaterial({map: faceTex(L.skin, 'smile', false), roughness: R}), [L.id]);
  faceM.map = faceTex(L.skin, face, sweat, blink);
  const head = useMemo(() => [M.skin, M.skin, M.skin, M.skin, faceM, M.skin], [L.id]);
  const G = useMemo(() => ({
    torso: rbox(2, 2, 1, 0.07), limb: rbox(1, 2, 1, 0.07), head: rbox(1.3, 1.25, 1.25, 0.2, 5),
    hair: hairGeo(L.hair, L.id.length * 131 + L.id.charCodeAt(0)), cape: rbox(1.9, 3.4, 0.08, 0.03, 2),
  }), [L.id]);
  const auraMat = useMemo(() => aura ? new THREE.SpriteMaterial({map: auraTex(), color: new THREE.Color(aura), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending}) : null, [aura]);
  // fade (invisibility): all of this look's materials together
  const all = [...M.torso, ...M.arm, ...M.leg, M.skin, M.hair, M.cape, M.bag, faceM] as THREE.MeshStandardMaterial[];
  for (const m of all) { const tr = opacity < 0.999; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = opacity; m.depthWrite = !tr; }
  const walking = pose.walk !== undefined, fly = pose.fly ?? 0;
  const s = walking ? Math.sin(pose.walk! * Math.PI * 2) * (pose.stride ?? 0.6) : 0;
  const bob = walking ? Math.abs(Math.cos(pose.walk! * Math.PI * 2)) * 0.1 * (pose.stride ?? 0.6) / 0.6 : 0;
  const wave = pose.wave ?? 0, lift = pose.lift ?? 0, cheer = pose.cheer ?? 0, point = pose.point ?? 0;
  // arm angles [forward (−x rotation), out]
  let aL: [number, number] = [s + idle.arm, -0.05], aR: [number, number] = [-s - idle.arm - wave * 0.25, 0.05 + wave * (2.45 + Math.sin(wave * 20) * 0.22)];
  const blend = (a: [number, number], b: [number, number], k: number): [number, number] => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
  aL = blend(aL, [-3.05, -0.08], lift); aR = blend(aR, [-3.05, 0.08], lift);
  aL = blend(aL, [-2.7, -0.45], cheer); aR = blend(aR, [-2.7, 0.45], cheer);
  aR = blend(aR, [-1.55, 0.05], point);
  aL = blend(aL, [-0.35, -0.3], fly); aR = blend(aR, [-2.75, 0.12], fly);     // superhero: right fist forward, left arm back
  if (pose.armL) aL = pose.armL; if (pose.armR) aR = pose.armR;
  const legL = pose.sit ? -Math.PI / 2 : mix(-s, 0.12, fly), legR = pose.sit ? -Math.PI / 2 : mix(s, 0.28, fly);
  const lean = (pose.lean ?? 0) + fly * 1.1;                                      // body tips forward toward horizontal
  return (
    <group position={position} rotation={[rotX, rotY, rotZ]} scale={scale}>
      {auraMat && <sprite material={auraMat} position={[0, 3, -1.4]} scale={[8, 8, 1]} />}
      <group position={[0, bob + idle.bob + 2, 0]} rotation={[lean, 0, idle.sway]}>
        <group position={[0, -2, 0]}>
          {[[-0.5, legL], [0.5, legR]].map(([x, rx]) => (
            <group key={x} position={[x, 2, 0]} rotation={[rx, 0, 0]}>
              <mesh position={[0, -1, 0]} geometry={G.limb} material={M.leg} castShadow receiveShadow />
            </group>))}
          <mesh position={[0, 3, 0]} geometry={G.torso} material={M.torso} castShadow receiveShadow />
          {L.badge && <BadgeMesh text={L.badge} />}
          {L.tie && <mesh position={[0, 3.25, 0.52]} rotation={[0, 0, 0]} castShadow><boxGeometry args={[0.32, 1.25, 0.08]} /><meshStandardMaterial color={L.tie} roughness={0.5} /></mesh>}
          {L.cape && <mesh position={[0, 2.4, -0.62]} rotation={[0.12 + fly * 0.9 + Math.abs(s) * 0.15, 0, 0]} geometry={G.cape} material={M.cape} castShadow />}
          {L.bag && <group>
            <mesh position={[0, 3.1, 0.52]} rotation={[0, 0, -0.78]} material={M.bag}><boxGeometry args={[2.8, 0.22, 0.06]} /></mesh>
            <mesh position={[1.12, 2.15, 0.3]} material={M.bag} castShadow><boxGeometry args={[0.36, 1.1, 1.3]} /></mesh>
          </group>}
          <group position={[-1.5, 3.9, 0]} rotation={[aL[0], 0, aL[1]]}>
            <mesh position={[0, -0.9, 0]} geometry={G.limb} material={M.arm} castShadow receiveShadow />
            {L.wrist && <WristMesh text={L.wrist} red={L.wristRed} />}
          </group>
          <group position={[1.5, 3.9, 0]} rotation={[aR[0], 0, aR[1]]}>
            <mesh position={[0, -0.9, 0]} geometry={G.limb} material={M.arm} castShadow receiveShadow />
          </group>
          <group position={[0, 4.63, 0]} rotation={[-(pose.lookUp ?? 0) - fly * 0.75, pose.headTurn ?? 0, (pose.headTilt ?? 0) + idle.head]}>
            <mesh geometry={G.head} material={head} castShadow receiveShadow />
            {L.hat === 'robot' ? null : L.hat ? <Hat kind={L.hat} col={L.hatCol ?? L.shirt} /> : <mesh geometry={G.hair} material={M.hair} castShadow />}
            {L.hat === 'robot' && <Hat kind="robot" col={L.hatCol ?? '#9aa3b5'} />}
            {L.beard && <BeardMesh col={L.beard} />}
            {L.glasses && <GlassesMesh />}
          </group>
          {children}
        </group>
      </group>
    </group>
  );
};

// THE HERO BASE: same face, skin, hair style and hair colour in every video. Only outfit (shirt, pants, top) and name change.
export const HERO = {skin: '#f3d3b1', hair: 'tufts' as Hair, hairCol: '#7b4a30'};

// a varied crowd, made from palettes
const SKIN = ['#f6dfc4', '#f3d3b1', '#e9bd94', '#c98f62', '#9a6641', '#f8e6d2'];
const SHIRT = ['#3b82f6', '#ff5a6e', '#19c3c9', '#8a5cf6', '#ffb020', '#2fbf71', '#ff7ab8', '#f4f4f0', '#2b3246', '#ff8a3d'];
const PANTS = ['#2f4a7a', '#3c3f4a', '#5b6f9c', '#7a5a43', '#e9e4d8', '#1f2937'];
const HAIRC = ['#2a2423', '#c8963f', '#e0b055', '#b5583a', '#3d2a22', '#8d8d96'];   // never the hero's brown (#7b4a30)
const STYLES: Hair[] = ['flat', 'spiky', 'volume', 'swoop', 'flat', 'bob', 'ponytail', 'bun', 'cap', 'swoop', 'bob'];   // 'tufts' is the hero's alone
// noShirts: shirt colours the crowd must not wear in this video (the hero's outfit colour and anything close to it)
export const crowdLooks = (n: number, seed = 5, noShirts: string[] = []): Look[] => {
  const r = rng(seed); const p = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const shirts = SHIRT.filter((c) => !noShirts.includes(c));
  return Array.from({length: n}, (_, i) => ({
    id: `p${seed}-${i}`, shirt: p(shirts), shirt2: '#f7f5ef', pants: p(PANTS), skin: p(SKIN), hair: p(STYLES), hairCol: p(HAIRC),
    top: p(['hoodie', 'tee', 'jacket'] as const), logo: p(SHIRT),
  }));
};
