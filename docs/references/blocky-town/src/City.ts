import * as THREE from 'three';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {canvasTex, rng, shade} from './tex';

// World scale: 1 unit = 1 stud, avatar = 5.2 tall. Street runs along z, landmark tower at the far end.
// DO NOT change these numbers without a side-by-side check against reference frames (see QUALITY.md).
export const ROAD = 36, WALK = 12, FRONT = ROAD / 2 + WALK;          // street face of the buildings at |x| = 30
export const TOWER_Z = -440, TOWER_H = 300;
const FLOOR = 11, SHOP = 13, DEPTH = 34, Z0 = 300, Z1 = -360;

const WALLS = ['#f6f8fc', '#d3e6ff', '#ffe9a6', '#ffc7d7', '#c6efd9', '#d0c5fa', '#ffffff', '#bcdaf9', '#ffd7b8'];
const ACCENT = ['#ff5a6e', '#19c3c9', '#8a5cf6', '#ffb020', '#2fbf71', '#ff7ab8', '#3b82f6'];
const SHOPS = ['BAKERY', 'BOOKS', 'TOYS', 'CAFE', 'FLOWERS', 'MARKET', 'PIZZA', 'ICE CREAM', 'MUSIC', 'PETS'];

export class Batch {
  m: THREE.Matrix4[] = []; c: THREE.Color[] = [];
  constructor(public geo: THREE.BufferGeometry, public mat: THREE.Material, public cast = true) {}
  add(x: number, y: number, z: number, sx: number, sy: number, sz: number, col = '#ffffff', rz = 0) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz));
    this.m.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)));
    this.c.push(new THREE.Color(col));
  }
  mesh() {
    const im = new THREE.InstancedMesh(this.geo, this.mat, this.m.length);
    this.m.forEach((mm, i) => { im.setMatrixAt(i, mm); im.setColorAt(i, this.c[i]); });
    im.castShadow = this.cast; im.receiveShadow = true; im.frustumCulled = false;
    return im;
  }
}

export const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({roughness: 0.85, ...o});
export const rep = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(x, y); c.needsUpdate = true; return c; };
// texture laid out in world units (tx x ty per tile), so instanced boxes of any size share one wall texture without stretching
export const worldUV = (m: THREE.MeshStandardMaterial, tx: number, ty: number) => {
  if (m.map) m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
#if defined( USE_MAP ) && defined( USE_INSTANCING )
  { vec4 wuv = modelMatrix * instanceMatrix * vec4( position, 1.0 ); vec3 an = abs( normal );
    vMapUv = ( an.x > 0.5 ? wuv.zy : ( an.y > 0.5 ? wuv.xz : wuv.xy ) ) / vec2( ${tx.toFixed(2)}, ${ty.toFixed(2)} ); }
#endif`);
  };
  return m;
};

// ---------- textures ----------
export const speckle = (g: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number, a = 0.035) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(60,70,95,${a})`; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
};
const panelTex = () => canvasTex('wallPanel', 256, 352, (g, w, h) => {          // 8 x 11 units: big plaster panels with seams
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(120,135,165,0.07)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h); speckle(g, w, h, 1400, 5);
  g.fillStyle = '#d6dbe6'; g.fillRect(0, h - 5, w, 5); g.fillRect(0, 0, 4, h); g.fillRect(0, h / 2 - 2, w, 3);
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(0, h - 8, w, 3); g.fillRect(4, 0, 2, h);
});
const sidingTex = () => canvasTex('wallSiding', 64, 352, (g, w, h) => {          // lap boards, 8 per floor
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    const y = i * 44, gr = g.createLinearGradient(0, y, 0, y + 44); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(110,125,155,0.1)');
    g.fillStyle = gr; g.fillRect(0, y, w, 44); g.fillStyle = '#cfd5e1'; g.fillRect(0, y + 41, w, 3);
  }
});
const brickTex = () => canvasTex('wallBrick', 256, 256, (g, w, h) => {           // 8 x 8 units
  g.fillStyle = '#f3e9e2'; g.fillRect(0, 0, w, h); const r = rng(11);
  for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { g.fillStyle = shade('#d0665b', 0.92 + r() * 0.16); g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); }
});
const glassTex = (key: string, a: string, b: string) => canvasTex(key, 128, 128, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.32)'; g.beginPath(); g.moveTo(18, h); g.lineTo(70, 0); g.lineTo(96, 0); g.lineTo(44, h); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(66, h); g.lineTo(112, 0); g.lineTo(122, 0); g.lineTo(76, h); g.fill();
});
// shop window with something inside, behind tinted glass
const displayTex = (k: number) => canvasTex(`disp-${k}`, 512, 480, (g, w, h) => {
  const back = ['#ffe9c7', '#e6f0ff', '#fff2d9', '#e3f7e8', '#ffe3ef'][k], r = rng(40 + k);
  g.fillStyle = back; g.fillRect(0, 0, w, h); g.fillStyle = shade(back, 0.8); g.fillRect(0, h - 70, w, 70);
  const cols = ['#ff5a6e', '#3b82f6', '#ffb020', '#2fbf71', '#8a5cf6', '#19c3c9'];
  if (k === 0) {                                                                 // bakery
    for (let s = 0; s < 3; s++) { const y = 120 + s * 110; g.fillStyle = '#b98557'; g.fillRect(30, y, w - 60, 14);
      for (let i = 0; i < 5; i++) { g.fillStyle = ['#e2a35c', '#d18d47', '#f0c27a'][i % 3]; g.beginPath(); g.ellipse(80 + i * 88, y - 22, 34, 24, 0, 0, Math.PI * 2); g.fill(); } }
  } else if (k === 1) {                                                          // clothes on mannequins
    for (let i = 0; i < 3; i++) { const x = 100 + i * 156;
      g.fillStyle = '#d9c7b4'; g.beginPath(); g.arc(x, 120, 30, 0, Math.PI * 2); g.fill();
      g.fillStyle = cols[i]; g.fillRect(x - 52, 160, 104, 150); g.fillRect(x - 84, 160, 30, 110); g.fillRect(x + 54, 160, 30, 110);
      g.fillStyle = '#8b8f9c'; g.fillRect(x - 5, 310, 10, 100); g.fillRect(x - 36, 404, 72, 10); }
  } else if (k === 2) {                                                          // books
    for (let s = 0; s < 4; s++) { const y = 100 + s * 92; g.fillStyle = '#9b6b43'; g.fillRect(24, y, w - 48, 12);
      let x = 34; while (x < w - 50) { const bw = 14 + r() * 16, bh = 50 + r() * 26; g.fillStyle = cols[Math.floor(r() * 6)]; g.fillRect(x, y - bh, bw, bh); x += bw + 2; } }
  } else if (k === 3) {                                                          // plants
    for (let i = 0; i < 4; i++) { const x = 76 + i * 120, y = 330 - (i % 2) * 90;
      g.fillStyle = '#c96f47'; g.beginPath(); g.moveTo(x - 34, y); g.lineTo(x + 34, y); g.lineTo(x + 24, y + 62); g.lineTo(x - 24, y + 62); g.fill();
      g.fillStyle = '#3fbf52'; for (let j = 0; j < 5; j++) { g.beginPath(); g.ellipse(x + (j - 2) * 20, y - 34 - (j % 2) * 24, 22, 40, (j - 2) * 0.3, 0, Math.PI * 2); g.fill(); } }
  } else {                                                                       // toys
    for (let i = 0; i < 6; i++) { g.fillStyle = cols[i % 5]; g.fillRect(50 + i * 72, 340 - (i % 3) * 60, 60, 60 + (i % 3) * 60); }
    g.fillStyle = '#ff7ab8'; g.beginPath(); g.arc(380, 150, 60, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c98f62'; for (const [x, y, s] of [[150, 170, 46], [112, 128, 20], [188, 128, 20]]) { g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill(); }
  }
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(120,190,255,0.4)'); gr.addColorStop(1, 'rgba(60,130,235,0.48)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.moveTo(60, h); g.lineTo(250, 0); g.lineTo(330, 0); g.lineTo(140, h); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.moveTo(240, h); g.lineTo(400, 0); g.lineTo(430, 0); g.lineTo(270, h); g.fill();
});
const stripeTex = (col: string) => canvasTex(`awn-${col}`, 64, 256, (g, w, h) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : col; g.fillRect(0, i * h / 8, w, h / 8); }
});
const roadTex = () => canvasTex('road4', 768, 512, (g, w, h) => {      // 2026-11-20: worn asphalt (tyre tracks, patches, cracks), crisp paint
  g.fillStyle = '#868c99'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, 3, 0.08); const r = rng(41);
  for (const x of [0.13, 0.37, 0.63, 0.87]) { const gr = g.createLinearGradient(w * x - 40, 0, w * x + 40, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(30,34,42,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(w * x - 40, 0, 80, h); }
  for (let i = 0; i < 7; i++) { g.fillStyle = r() > 0.5 ? 'rgba(40,44,52,0.22)' : 'rgba(170,176,188,0.18)'; g.fillRect(r() * w, r() * h, 40 + r() * 90, 26 + r() * 60); }
  g.strokeStyle = 'rgba(40,42,50,0.5)'; g.lineWidth = 2;
  for (let i = 0; i < 9; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 40; y += 10 + r() * 18; g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = '#f4f4f4';
  g.fillRect(14, 0, 10, h); g.fillRect(w - 24, 0, 10, h);
  for (const x of [w * 0.25, w * 0.75]) g.fillRect(x - 4, 60, 8, 200);
  g.fillStyle = '#f0c23a'; g.fillRect(w / 2 - 12, 0, 8, h); g.fillRect(w / 2 + 4, 0, 8, h);
  g.fillStyle = 'rgba(134,140,153,0.4)'; for (let i = 0; i < 500; i++) g.fillRect(r() * w, r() * h, 2, 2);
});
export const tileTex = (key: string, a: string, grout: string) => canvasTex(key, 128, 128, (g, w, h) => {
  g.fillStyle = a; g.fillRect(0, 0, w, h); speckle(g, w, h, 160, 9, 0.03); g.fillStyle = grout; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
});
const cellTex = () => canvasTex('cell', 64, 88, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e4e9f2'; g.fillRect(0, h - 5, w, 5);
  g.fillStyle = '#f2f5fa'; g.fillRect(12, 16, 40, 52);
  const gr = g.createLinearGradient(0, 16, 0, 68); gr.addColorStop(0, '#a7d8fa'); gr.addColorStop(1, '#74b9ee');
  g.fillStyle = gr; g.fillRect(16, 20, 32, 44);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(20, 20, 8, 44);
});
const towerTex = () => canvasTex('tower2', 64, 64, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#22367a'); gr.addColorStop(0.5, '#2b4594'); gr.addColorStop(1, '#1e3070');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#8fb0fb'; g.fillRect(0, 0, w, 5);
});
const cyanTex = () => canvasTex('cyan', 64, 64, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#9be6fa'); gr.addColorStop(1, '#5cc3ee');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h);
});
const text = (g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, col: string, glow = 0) => {
  g.font = `900 ${px}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = col; g.shadowColor = col; g.shadowBlur = glow; g.fillText(s, x, y); g.shadowBlur = 0;
};
export const screenTex = (red: boolean) => canvasTex(`screen2-${red}`, 1024, 704, (g, w, h) => {
  g.fillStyle = red ? '#2a0610' : '#0b1433'; g.fillRect(0, 0, w, h);
  g.fillStyle = red ? '#ff2743' : '#ff4fa3'; g.fillRect(0, 0, w, 130);
  text(g, red ? 'LIE DETECTED' : 'TRUTH TOWN LIVE', w / 2, 68, 76, '#ffffff');
  text(g, 'SKY STATUS', w / 2, 232, 66, '#ffffff');
  text(g, red ? 'RED' : 'BLUE', w / 2, 414, 250, red ? '#ff5468' : '#62f0ff', 46);
  g.fillStyle = red ? '#ff2743' : '#ffe94a'; g.fillRect(0, h - 104, w, 104);
  text(g, red ? 'SOMEONE JUST LIED' : 'LIES TODAY: 0', w / 2, h - 50, 62, '#141414');
});
// any story text for a giant screen: lines = [text, size px, colour, glow]; header = top bar text; red = alarm theme
export const storyScreen = (key: string, header: string, lines: [string, number, string, number?][], red = false, footer = '', hdr?: string, ftr?: string) =>
  canvasTex(`story-${key}`, 1024, 704, (g, w, h) => {
    g.fillStyle = red ? '#2a0610' : '#0b1433'; g.fillRect(0, 0, w, h);
    g.fillStyle = hdr ?? (red ? '#ff2743' : '#ff4fa3'); g.fillRect(0, 0, w, 130);
    text(g, header, w / 2, 68, 72, '#ffffff');
    const top = 130, bottom = footer ? h - 104 : h, total = lines.reduce((a, l) => a + l[1] * 1.15, 0);
    let y = top + (bottom - top - total) / 2;
    for (const [s, px, col, glow] of lines) { y += px * 0.575; text(g, s, w / 2, y, px, col, glow ?? 0); y += px * 0.575; }
    if (footer) { g.fillStyle = ftr ?? (red ? '#ff2743' : '#ffe94a'); g.fillRect(0, h - 104, w, 104); text(g, footer, w / 2, h - 50, 58, '#141414'); }
  });
// news screen with a drawn hero head on the left (hair / skin / jacket colours) and two text lines on the right
export const faceScreen = (key: string, header: string, l1: string, l2: string, footer: string, hero = {skin: '#f3d3b1', hair: '#7b4a30', top: '#19c3c9'}) =>
  canvasTex(`faceScr-${key}`, 1024, 704, (g, w, h) => {
    g.fillStyle = '#2a0610'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff2743'; g.fillRect(0, 0, w, 130); text(g, header, w / 2, 68, 72, '#ffffff');
    const cx = 250, cy = 380;
    g.fillStyle = '#16244f'; g.fillRect(70, 160, 360, 420);
    g.fillStyle = hero.top; g.beginPath(); g.moveTo(100, 580); g.lineTo(130, 500); g.lineTo(370, 500); g.lineTo(400, 580); g.fill();
    g.fillStyle = hero.skin; g.beginPath(); (g as any).roundRect(cx - 110, cy - 130, 220, 220, 40); g.fill();
    g.fillStyle = hero.hair; g.beginPath(); (g as any).roundRect(cx - 124, cy - 160, 248, 90, 34); g.fill();
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(cx - 96 + i * 48, cy - 70, 26, 0, Math.PI); g.fill(); }
    g.fillStyle = '#34343f'; for (const x of [cx - 46, cx + 46]) { g.beginPath(); g.ellipse(x, cy - 10, 13, 20, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#34343f'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy + 30, 34, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    text(g, l1, 720, 300, 110, '#62f0ff', 36); text(g, l2, 720, 440, 70, '#ffffff');
    g.fillStyle = '#ff2743'; g.fillRect(0, h - 104, w, 104); text(g, footer, w / 2, h - 50, 58, '#141414');
  });
// text on the gantry banners over the road. Each video sets its own through <City banner="..."> (max ~18 letters)
export const bannerTex = (s = 'NO LIES SINCE 1987') => canvasTex(`banner-${s}`, 1024, 192, (g, w, h) => {
  g.fillStyle = '#141c3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff4fa3'; g.fillRect(0, 0, w, 16); g.fillRect(0, h - 16, w, 16);
  text(g, s, w / 2, h / 2 + 4, 84, '#ffffff');
});
const signTex = (s: string) => canvasTex(`sign-${s}`, 512, 80, (g, w, h) => { g.clearRect(0, 0, w, h); text(g, s, w / 2, h / 2 + 2, 58, '#ffffff'); });
const poolTex = () => canvasTex('pool', 128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,236,170,1)'); gr.addColorStop(0.5, 'rgba(255,224,150,0.45)'); gr.addColorStop(1, 'rgba(255,220,140,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
export const pebble = () => {
  const t = canvasTex('pebble', 256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); const r = rng(17);
    for (let i = 0; i < 900; i++) {
      const x = r() * w, y = r() * h, s = 5 + r() * 7, gr = g.createRadialGradient(x, y, 0, x, y, s);
      gr.addColorStop(0, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2);
    }
  }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 3); return t;
};
// lumpy sphere for tree crowns and bushes
export const lumpGeo = () => {
  const raw = new THREE.IcosahedronGeometry(1, 5); raw.deleteAttribute('normal');
  const g = mergeVertices(raw); const p = g.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 5 + 1) * Math.sin(v.y * 4.5 + 2) * Math.sin(v.z * 5.2 + 3) * 0.06;
    v.multiplyScalar(1 + n); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
};

const gridBox = (w: number, h: number, d: number, col: string, tex: THREE.Texture, cw = 8, ch = FLOOR, extra: THREE.MeshStandardMaterialParameters = {}) => {
  const fx = std({map: rep(tex, Math.max(1, Math.round(d / cw)), Math.max(1, Math.round(h / ch))), color: col, ...extra});
  const fz = std({map: rep(tex, Math.max(1, Math.round(w / cw)), Math.max(1, Math.round(h / ch))), color: col, ...extra});
  const top = std({color: shade(col, 0.9)});
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [fx, fx, top, top, fz, fz]);
  m.castShadow = true; m.receiveShadow = true; return m;
};

// buildings = every street building: side (+1 right / -1 left), centre z, width w, height H (roof top at H + 1.2), street face at |x| = FRONT
export type Building = {side: number; zc: number; w: number; H: number; floors: number};
export type CityHandle = {group: THREE.Group; screens: THREE.Mesh[]; custom: THREE.Mesh; banner: THREE.MeshBasicMaterial; home: THREE.Vector3; homeGlow: THREE.Mesh; setNight: (night: boolean) => void; buildings: Building[]};

export const buildCity = (): CityHandle => {
  const G = new THREE.Group(); const r = rng(21);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 14), lump = lumpGeo();
  const disc = new THREE.CircleGeometry(1, 28); disc.rotateX(-Math.PI / 2);
  const mGlass = std({map: glassTex('gl', '#aadcfc', '#72b8ee'), roughness: 0.2, emissive: '#5aa6e6', emissiveIntensity: 0.22});
  const mLit = mGlass.clone();
  const mShops = [0, 1, 2, 3, 4].map((k) => { const t = displayTex(k); return std({map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.2, roughness: 0.2}); });
  const mLamp = std({color: '#eef1f6', emissive: '#ffe7ad', emissiveIntensity: 0});
  const mPool = new THREE.MeshBasicMaterial({map: poolTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55, fog: false});
  const B = {
    panel: new Batch(box, worldUV(std({map: panelTex(), roughness: 0.92}), 8, 11)),
    siding: new Batch(box, worldUV(std({map: sidingTex(), roughness: 0.9}), 8, 11)),
    brick: new Batch(box, worldUV(std({map: brickTex(), roughness: 0.92}), 8, 8)),
    trim: new Batch(box, std({roughness: 0.8})),
    dark: new Batch(box, std({roughness: 0.6}), false),
    glass: new Batch(box, mGlass, false), lit: new Batch(box, mLit, false),
    shops: mShops.map((m) => new Batch(box, m, false)),
    leaf: new Batch(lump, std({roughness: 0.9, bumpMap: pebble(), bumpScale: 6})),
    cyl: new Batch(cyl, std({roughness: 0.75})),
    lamp: new Batch(box, mLamp, false), pool: new Batch(disc, mPool, false),
    awn: Object.fromEntries(ACCENT.slice(0, 5).map((c) => [c, new Batch(box, std({map: stripeTex(c), roughness: 0.8}))])) as Record<string, Batch>,
  };
  const dk = '#3a4566';
  const home = new THREE.Vector3(); let homeBest = 1e9;
  const buildings: Building[] = [];

  // ---------- ground ----------
  const zEnd = -374, len = Z0 - zEnd, zc0 = (Z0 + zEnd) / 2;
  const plane = (w: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; G.add(m); return m;
  };
  plane(6000, 6000, std({color: '#d6e0ec'}), 0, -0.05, -400);
  plane(ROAD, len, std({map: rep(roadTex(), 1, len / 24)}), 0, 0, zc0);
  const walkT = tileTex('walk4', '#e3e8f0', '#b9c2d1');
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(WALK, 0.4, len), std({map: rep(walkT, WALK / 4, len / 4)}));
    m.position.set(s * (ROAD / 2 + WALK / 2), 0.2, zc0); m.receiveShadow = true; G.add(m);
    B.trim.add(s * (ROAD / 2 + 0.3), 0.22, zc0, 0.6, 0.46, len, '#ffffff');
  }
  plane(400, 150, std({map: rep(tileTex('plaza3', '#e0e6ef', '#b9c2d1'), 50, 19)}), 0, 0.02, TOWER_Z + 30);
  const zebra = canvasTex('zebra', 512, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) g.fillRect(14 + i * 56, 8, 36, h - 16); });
  for (const z of [196, 96, -60, -230]) plane(ROAD - 3, 9, new THREE.MeshStandardMaterial({map: zebra, transparent: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2}), 0, 0.02, z);

  // ---------- street buildings ----------
  const signMat = (s: string) => new THREE.MeshBasicMaterial({map: signTex(s), transparent: true});
  for (const side of [1, -1]) {
    let z = Z0, n = 0;
    while (z > Z1) {
      const w = 30 + Math.floor(r() * 3) * 6, floors = 4 + Math.floor(r() * 5), H = SHOP + (floors - 1) * FLOOR;
      const zc = z - w / 2, col = pick(WALLS), acc = pick(ACCENT), xc = side * (FRONT + DEPTH / 2), kind = r();
      const at = (t: number) => side * (FRONT - t / 2);                // x of a part that sticks out t toward the street
      buildings.push({side, zc, w, H, floors});
      if (kind < 0.2) B.brick.add(xc, H / 2, zc, DEPTH, H, w - 0.5, '#ffffff');
      else (kind < 0.5 ? B.siding : B.panel).add(xc, H / 2, zc, DEPTH, H, w - 0.5, col);
      B.trim.add(xc, H + 0.6, zc, DEPTH + 1.4, 1.2, w + 0.3, '#ffffff');                      // cornice
      for (let f = 1; f < floors; f++) B.trim.add(at(0.5), SHOP + (f - 1) * FLOOR, zc, 0.5, 0.6, w - 0.5, '#ffffff');
      // shopfront: frame, display windows, door, sign, awning
      B.dark.add(at(0.3), 5.5, zc, 0.3, 10.2, w - 2, dk);
      const bays = Math.round((w - 2) / 9.5), bw = (w - 2) / bays, door = Math.floor(r() * bays), shop = B.shops[(n + (side > 0 ? 0 : 2)) % 5];
      for (let b = 0; b < bays; b++) {
        const bz = zc - (w - 2) / 2 + bw * (b + 0.5);
        if (b === door) { B.trim.add(at(0.5), 4.6, bz, 0.5, 8.4, 4.4, acc); B.glass.add(at(0.6), 5.6, bz, 0.6, 4.6, 3); B.trim.add(at(0.9), 4.2, bz + 1.6, 0.5, 0.9, 0.25, '#f3f3f3'); }
        else shop.add(at(0.5), 5.4, bz, 0.5, 7.6, bw - 1.3);
      }
      B.trim.add(at(0.7), 11.6, zc, 0.7, 1.9, w - 2, acc);                                    // sign band + name
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.72), signMat(SHOPS[(n * 3 + (side > 0 ? 0 : 5)) % SHOPS.length]));
      sm.position.set(side * (FRONT - 0.85), 11.6, zc); sm.rotation.y = -side * Math.PI / 2; G.add(sm);
      const stripe = B.awn[ACCENT[Math.floor(r() * 5)]];
      if (r() < 0.75) for (let b = 0; b < bays; b++)
        stripe.add(side * (FRONT - 2.5), 9.9, zc - (w - 2) / 2 + bw * (b + 0.5), 5.2, 0.25, bw - 0.5, '#ffffff', side * 0.3);
      // windows (some lit at night), sills, balconies
      const cols = Math.floor((w - 3) / 7.4), cw = (w - 3) / cols;
      for (let f = 1; f < floors; f++) for (let c = 0; c < cols; c++) {
        const yb = SHOP + (f - 1) * FLOOR, y = yb + 5.7, wz = zc - (w - 3) / 2 + cw * (c + 0.5);
        B.trim.add(at(0.4), y, wz, 0.4, 6.8, 5.2, '#ffffff');
        (r() < 0.42 ? B.lit : B.glass).add(at(0.5), y, wz, 0.5, 6, 4.4);
        B.trim.add(at(0.62), y, wz, 0.62, 6, 0.22, '#ffffff'); B.trim.add(at(0.62), y + 0.7, wz, 0.62, 0.22, 4.4, '#ffffff');
        if (side < 0 && f === 2) { const d = Math.abs(wz - 22); if (d < homeBest) { homeBest = d; home.set(at(0.5), y, wz); } }   // the hero's window
        if (r() < 0.3) {                                                                       // balcony
          B.trim.add(at(3.4), yb + 1.9, wz, 3.4, 0.45, 6.6, '#f1f4f9');
          B.dark.add(side * (FRONT - 3.3), yb + 4.3, wz, 0.2, 0.2, 6.6, dk);
          for (let i = 0; i < 7; i++) B.dark.add(side * (FRONT - 3.3), yb + 3.2, wz - 3.2 + i * 1.07, 0.13, 2.2, 0.13, dk);
          for (const e of [-3.25, 3.25]) B.dark.add(at(3.4), yb + 4.3, wz + e, 3.4, 0.2, 0.2, dk);
          if (r() < 0.6) { B.trim.add(side * (FRONT - 2.4), yb + 2.7, wz + 2, 1.3, 1.2, 1.3, '#b9673f'); B.leaf.add(side * (FRONT - 2.4), yb + 3.9, wz + 2, 1.1, 1, 1.1, '#58e04e'); }
        } else B.trim.add(at(1.1), y - 3.6, wz, 1.1, 0.4, 5.8, shade(col, 0.93));
      }
      // roof clutter
      if (r() < 0.55) { B.cyl.add(xc + 4, H + 5.2, zc + 3, 3.4, 5.5, 3.4, '#a97146'); for (const [a, b] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) B.dark.add(xc + 4 + a, H + 1.7, zc + 3 + b, 0.4, 2.2, 0.4, dk); }
      for (let i = 0; i < 2; i++) if (r() < 0.6) B.trim.add(xc - 6 + i * 5, H + 2.2, zc - 6 + r() * 6, 3.4, 2.2, 3, '#cfd5e0');
      z -= w; n++;
    }
  }
  const homeGlow = new THREE.Mesh(box, new THREE.MeshBasicMaterial({color: new THREE.Color(0.96, 0.02, 0.05)}));
  homeGlow.scale.set(0.56, 6, 4.4); homeGlow.position.copy(home); homeGlow.position.x += 0.04; homeGlow.visible = false; G.add(homeGlow);
  // soft red halo around it (kept saturated: values above 1 would wash out to pink in the tone map)
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(22, 24), new THREE.MeshBasicMaterial({map: canvasTex('halo', 128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64); gr.addColorStop(0, 'rgba(255,20,40,0.85)'); gr.addColorStop(0.45, 'rgba(255,20,40,0.28)'); gr.addColorStop(1, 'rgba(255,20,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}));
  halo.rotation.y = Math.PI / 2; halo.position.set(0.5 / 0.56, 0, 0); halo.scale.set(1 / 4.4, 1 / 6, 1); halo.renderOrder = 3; homeGlow.add(halo);

  // ---------- back rows and skyline (pale, to fade into haze) ----------
  const cell = cellTex();
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? 1 : -1, w = 34 + r() * 30, h = 50 + r() * 110;
    const m = gridBox(w, h, w, pick(WALLS), cell); m.position.set(side * (FRONT + DEPTH + 30 + r() * 320), h / 2, Z0 - r() * (Z0 - Z1 + 60)); G.add(m);
  }
  for (let i = 0; i < 60; i++) {
    const w = 46 + r() * 50, h = 150 + r() * 260, a = (r() - 0.5) * 2.2, d = 700 + r() * 900;
    const m = gridBox(w, h, w, pick(['#eef5ff', '#dcecfb', '#f6f9ff', '#cfe3f7']), cell, 9, 12); m.castShadow = false;
    m.position.set(Math.sin(a) * d, h / 2, TOWER_Z + 250 - Math.cos(a) * d); G.add(m);
  }

  // ---------- landmark tower ----------
  const T = new THREE.Group(); T.position.set(0, 0, TOWER_Z); G.add(T);
  const body = gridBox(104, TOWER_H, 80, '#ffffff', towerTex(), 104, 6.5, {roughness: 0.7, emissive: '#2a4aa0', emissiveIntensity: 0.4}); body.position.y = TOWER_H / 2; T.add(body);
  const neon = new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 0.45, 1.25)});
  const nb = (w: number, h: number, d: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(box, neon); m.scale.set(w, h, d); m.position.set(x, y, z); T.add(m); };
  for (const x of [-52.6, 52.6]) nb(1.6, TOWER_H, 1.6, x, TOWER_H / 2, 40.6);
  nb(107, 1.8, 82, 0, TOWER_H + 0.9, 0); nb(94, 62, 0.6, 0, 110, 40.4);
  nb(1.2, 46, 1.2, 0, TOWER_H + 23, 0);
  for (const s of [1, -1]) { const m = gridBox(74, 230, 70, '#ffffff', cyanTex(), 7.4, 7.7, {roughness: 0.25, emissive: '#3aa8d8', emissiveIntensity: 0.25}); m.position.set(s * 108, 115, TOWER_Z - 30); G.add(m); }
  const screens = [false, true].map((red) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(90, 58), new THREE.MeshBasicMaterial({map: screenTex(red), color: new THREE.Color(1.35, 1.35, 1.35)}));
    m.position.set(0, 110, 41.4); T.add(m); return m;               // 0.7 in front of the neon panel: closer layers flicker (z-fighting) from far away
  });
  const custom = new THREE.Mesh(new THREE.PlaneGeometry(90, 58), new THREE.MeshBasicMaterial({color: new THREE.Color(1.1, 1.1, 1.1)}));
  custom.position.set(0, 110, 41.4); custom.visible = false; T.add(custom);

  // ---------- street furniture ----------
  const leafCols = ['#58e04e', '#6be85c', '#4ad646'];
  for (const s of [1, -1]) for (let z = Z0 - 20 - (s > 0 ? 0 : 22); z > Z1; z -= 44) {
    if (s < 0 && z > -30 && z < 44) continue;                                                 // keep the hero's spot clear
    const x = s * 20.6;
    B.trim.add(x, 0.75, z, 3.2, 0.7, 3.2, '#d9dee8'); B.cyl.add(x, 4.6, z, 0.6, 8, 0.6, '#8a5a3c');
    for (const [dx, dy, dz, rr] of [[0, 11.5, 0, 4.4], [2.6, 10, 1, 3.2], [-2.6, 10.2, -1, 3.3], [0.4, 14.2, 0.4, 3], [-0.6, 10.4, 2.4, 2.8]])
      B.leaf.add(x + dx, dy, z + dz, rr, rr * 0.92, rr, pick(leafCols));
    const lz = z - 22;                                                                         // lamp between trees
    B.cyl.add(s * 19.3, 8.5, lz, 0.22, 17, 0.22, dk); B.dark.add(s * 17.4, 16.9, lz, 4, 0.26, 0.26, dk);
    B.lamp.add(s * 15.8, 16.7, lz, 1.7, 0.3, 0.9); B.pool.add(s * 16.5, 0.46, lz, 13, 1, 13);
    if (r() < 0.5) { B.cyl.add(s * 20.4, 1.5, lz + 8, 0.55, 2.2, 0.55, '#ff3d4d'); B.cyl.add(s * 20.4, 2.7, lz + 8, 0.42, 0.5, 0.42, '#ff3d4d'); B.trim.add(s * 20.4, 1.9, lz + 8, 1.5, 0.45, 0.45, '#ff3d4d'); }
    if (r() < 0.5) { B.cyl.add(s * 28.6, 1.9, lz - 9, 0.9, 3, 0.9, '#19c3c9'); B.cyl.add(s * 28.6, 3.5, lz - 9, 1, 0.3, 1, '#12999e'); }
    if (r() < 0.45) { B.trim.add(s * 28.3, 1.9, z + 9, 1.6, 0.3, 6, '#b7774a'); B.trim.add(s * 28.95, 3, z + 9, 0.3, 1.9, 6, '#b7774a'); for (const e of [-2.6, 2.6]) B.dark.add(s * 28.3, 1.1, z + 9 + e, 1.5, 1.4, 0.3, dk); }
    if (r() < 0.6) { B.trim.add(s * 28.6, 1.1, z - 8, 2, 1.4, 5, '#b9673f'); for (const e of [-1.4, 0, 1.4]) B.leaf.add(s * 28.6, 2.5, z - 8 + e, 1.2, 1.1, 1.2, pick(leafCols)); }
  }
  const banner = new THREE.MeshBasicMaterial({map: bannerTex(), color: new THREE.Color(1.15, 1.15, 1.15)});
  for (const z of [115, -150]) {
    for (const s of [1, -1]) B.cyl.add(s * 19, 13.5, z, 0.35, 26, 0.35, dk);
    B.dark.add(0, 26.5, z, 38.6, 0.7, 0.7, dk); B.dark.add(0, 24.9, z, 38.6, 0.3, 0.3, dk);
    for (const back of [0, 1]) {                                        // two faces, so the text reads the right way from both directions
      const m = new THREE.Mesh(new THREE.PlaneGeometry(30, 5.6), banner); m.position.set(0, 21.6, z); m.rotation.y = back * Math.PI; G.add(m);
    }
    for (const e of [-13, 13]) B.dark.add(e, 24.6, z, 0.15, 1, 0.15, dk);
  }

  const pools = B.pool.mesh(); pools.visible = false; pools.renderOrder = 2; G.add(pools);
  for (const b of [B.panel, B.siding, B.brick, B.trim, B.dark, B.glass, B.lit, ...B.shops, B.leaf, B.cyl, B.lamp, ...Object.values(B.awn)]) if (b.m.length) G.add(b.mesh());

  // night = dark glass, warm lit windows, glowing shops and lamps with light pools on the ground
  const setNight = (night: boolean) => {
    mGlass.color.set(night ? '#3c5290' : '#ffffff'); mGlass.emissive.set(night ? '#16245a' : '#5aa6e6'); mGlass.emissiveIntensity = night ? 0.6 : 0.22;
    mLit.color.set(night ? '#ffe2a6' : '#ffffff'); mLit.emissive.set(night ? '#ffc864' : '#5aa6e6'); mLit.emissiveIntensity = night ? 0.95 : 0.22;
    for (const m of mShops) m.emissiveIntensity = night ? 1.0 : 0.2;
    mLamp.emissiveIntensity = night ? 5 : 0; pools.visible = night;
  };
  return {group: G, screens, custom, banner, home, homeGlow, setNight, buildings};
};

// ---------- sky (equirect canvas). day/red: pale gradient + thin flat cloud streaks. night: deep blue, stars, moon ----------
export const skyTex = (kind: 'day' | 'red' | 'night' | 'valley' | 'valleyNight') => canvasTex(`sky3-${kind}`, 2048, 1024, (g, w, h) => {
  const stops = {day: ['#3aa3ee', '#72c6f6', '#addffa', '#d9f1fd'], red: ['#a80f2c', '#f2364c', '#ff7a6b', '#ffc2a8'], night: ['#151c4e', '#25357a', '#40569f', '#7388c6'],
    valley: ['#2f8fe6', '#6cb8f2', '#ffd9a8', '#ffc58a'], valleyNight: ['#1a1446', '#33256e', '#6a3f86', '#c0708a']}[kind];
  const gr = g.createLinearGradient(0, 0, 0, h / 2);
  [0, 0.55, 0.85, 1].forEach((s, i) => gr.addColorStop(s, stops[i]));
  g.fillStyle = gr; g.fillRect(0, 0, w, h / 2); g.fillStyle = stops[3]; g.fillRect(0, h / 2, w, h / 2);
  const r = rng(kind === 'red' ? 5 : kind.startsWith('valley') ? 9 : 4);
  if (kind === 'night' || kind === 'valleyNight') {
    for (let i = 0; i < 520; i++) { g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.65})`; const s = 1 + r() * 2.2; g.fillRect(r() * w, r() * h * 0.46, s, s); }
    const mx = w * 0.715, my = h * 0.33, glow = g.createRadialGradient(mx, my, 0, mx, my, 120);
    glow.addColorStop(0, 'rgba(210,225,255,0.55)'); glow.addColorStop(1, 'rgba(210,225,255,0)'); g.fillStyle = glow; g.fillRect(mx - 120, my - 120, 240, 240);
    g.fillStyle = '#f4f7ff'; g.beginPath(); g.arc(mx, my, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(190,205,240,0.7)'; for (const [x, y, s] of [[-10, -8, 8], [12, 6, 6], [-4, 14, 4]]) { g.beginPath(); g.arc(mx + x, my + y, s, 0, Math.PI * 2); g.fill(); }
  }
  for (let i = 0; i < (kind.toLowerCase().includes('night') ? 14 : 46); i++) {
    const cx = r() * w, cy = h * (0.2 + r() * 0.27), n = 2 + Math.floor(r() * 4), big = 40 + r() * 90;
    for (let k = 0; k < n; k++) {
      g.fillStyle = kind === 'red' ? `rgba(255,214,206,${0.35 + r() * 0.3})` : kind === 'valley' ? `rgba(255,244,230,${0.6 + r() * 0.35})` : kind.toLowerCase().includes('night') ? `rgba(120,145,225,${0.25 + r() * 0.2})` : `rgba(255,255,255,${0.55 + r() * 0.4})`;
      g.beginPath(); g.ellipse(cx + (r() - 0.5) * big, cy + k * 5, big * (0.5 + r() * 0.6), 3.5 + r() * 3, 0, 0, Math.PI * 2); g.fill();
    }
  }
});
