import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {canvasTex, rng, shade} from './tex';
import {speckle} from './City';
import {priceTex, tSignTex, T_ACCENT} from './TimeTown';

// Video 4 interiors + props. Each interior sits far from the town and is registered in Rig.tsx SETS. Palette: white/grey + wood + ONE accent (cyan).
export const SHOP = [5000, 0, 0];        // candy shop: x ±14, z ±10, 12 high; counter along z = -3, door side z = +10
export const ROOM = [5000, 0, -1000];    // Leo's room: x ±11, z ±9, 11 high
export const CAFE = [5000, 0, -2000];    // school cafeteria: x ±24, z ±16, 13 high
export const WORK = [5000, 0, -3000];    // mom's sewing workshop: x ±16, z ±10, 12 high
export const LOBBY = [5000, 0, -4000];   // Time Tower lobby: x ±32, z ±32, 30 high; giant screen at the centre
export const LOBBY_SCREEN = [5000, 13, -4000 - 24 + 0.31];   // screen face centre (faces +z), at the back of the hall so cameras can fit it
export const LOBBY_SCREEN_SIZE: [number, number] = [18, 10.2];
export const BASE = [5000, 0, -5000];    // basement machine room: x ±18, z ±14, 12 high; lever console at local (0, 0, 6)
const add = (a: number[], b: number[]) => a.map((v, i) => v + b[i]) as [number, number, number];
const rb = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
const plankTex = (key: string, base: string) => canvasTex(key, 256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(key.length * 7);
  for (let i = 0; i < 8; i++) { g.fillStyle = shade(base, 0.92 + r() * 0.14); g.fillRect(0, i * 32 + 2, w, 29); g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, i * 32, w, 2); g.fillRect(r() * w, i * 32, 2, 32); }
});
const tileTex = (key: string, a: string, b: string) => canvasTex(key, 128, 128, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); speckle(g, w, h, 120, 3, 0.03); g.fillStyle = b; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); });
const wallTex = (key: string, base: string) => canvasTex(key, 128, 128, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); speckle(g, w, h, 220, 6, 0.035); });
const repT = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(x, y); c.needsUpdate = true; return c; };
// a plain box room: floor, 4 walls, ceiling (walls double-sided so the camera can sit close to them)
const Shell: React.FC<{w: number; d: number; h: number; floor: THREE.Texture; wall: string; ceil?: string; fr?: number}> = ({w, d, h, floor, wall, ceil = '#e2dfd9', fr = 4}) => {
  const M = useMemo(() => ({f: new THREE.MeshStandardMaterial({map: repT(floor, w / fr, d / fr), roughness: 0.8}), w: new THREE.MeshStandardMaterial({map: wallTex(`tw-${wall}`, wall), roughness: 0.9, side: THREE.DoubleSide}),
    c: new THREE.MeshStandardMaterial({color: ceil, roughness: 0.9, side: THREE.DoubleSide})}), [w, d, wall]);
  return <group>
    <mesh material={M.f} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[w, d]} /></mesh>
    <mesh material={M.c} position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[w, d]} /></mesh>
    {[[0, h / 2, -d / 2, 0, w], [0, h / 2, d / 2, Math.PI, w], [-w / 2, h / 2, 0, Math.PI / 2, d], [w / 2, h / 2, 0, -Math.PI / 2, d]].map(([x, y, z, ry, len], i) =>
      <mesh key={i} material={M.w} position={[x, y, z]} rotation={[0, ry, 0]} receiveShadow><planeGeometry args={[len, h]} /></mesh>)}
  </group>;
};


// ---------------------------------------------------------------- set dressing (used by every interior)
export const Plant: React.FC<{p: [number, number, number]; s?: number}> = ({p, s = 1}) => <group position={p} scale={s}>
  <mesh position={[0, 0.7, 0]} castShadow><cylinderGeometry args={[0.7, 0.55, 1.4, 14]} /><meshStandardMaterial color="#e6e8ea" roughness={0.6} /></mesh>
  {[[0, 2.2, 0, 1.1], [0.5, 1.8, 0.3, 0.8], [-0.5, 1.9, -0.2, 0.85], [0.1, 2.9, -0.2, 0.7]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} scale={[r, r * 1.1, r]} castShadow><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color={['#4c8e40', '#5a9a48', '#3f8a3c', '#68a050'][i]} roughness={0.85} flatShading /></mesh>)}
</group>;
const posterTex = (title: string, sub: string, bg: string) => canvasTex(`poster-${title}-${bg}`, 192, 256, (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(w / 2, h * 0.42, 60, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
  g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = `900 ${title.length > 6 ? 30 : 40}px "Arial Black", Arial`; g.fillText(title, w / 2, h * 0.45);
  g.font = '900 20px "Arial Black", Arial'; g.fillText(sub, w / 2, h * 0.82);
});
export const Poster: React.FC<{p: [number, number, number]; rot?: number; title: string; sub?: string; bg?: string; s?: number}> = ({p, rot = 0, title, sub = '', bg = '#2f6f8a', s = 1}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({map: posterTex(title, sub, bg), roughness: 0.7}), [title, bg]);
  return <mesh material={m} position={p} rotation={[0, rot, 0]} scale={s}><planeGeometry args={[2.2, 2.9]} /></mesh>;
};
export const CeilingLamp: React.FC<{p: [number, number, number]; glow?: number}> = ({p, glow = 1}) => <group position={p}>
  <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.04, 0.04, 1.6, 6]} /><meshStandardMaterial color="#3a414d" /></mesh>
  <mesh><coneGeometry args={[1.1, 0.9, 20, 1, true]} /><meshStandardMaterial color="#26303d" side={THREE.DoubleSide} roughness={0.5} /></mesh>
  <mesh position={[0, -0.3, 0]}><sphereGeometry args={[0.35, 12, 8]} /><meshBasicMaterial color={new THREE.Color('#fff1d0').multiplyScalar(0.8 + glow * 0.6)} toneMapped={false} /></mesh>
</group>;
const viewTex = () => canvasTex('winView', 256, 192, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7cc6f4'); gr.addColorStop(1, '#d9f1fd'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.ellipse(70, 50, 40, 10, 0, 0, Math.PI * 2); g.fill();
  const r = rng(3); for (let i = 0; i < 9; i++) { const x = i * 30 - 6, hh = 50 + r() * 70; g.fillStyle = ['#e6e8ea', '#cfd5dc', '#a9d4ef'][i % 3]; g.fillRect(x, h - hh, 26, hh); g.fillStyle = 'rgba(80,140,190,0.5)'; for (let y = h - hh + 8; y < h - 8; y += 12) g.fillRect(x + 4, y, 18, 5); }
  g.fillStyle = '#6aa652'; g.fillRect(0, h - 14, w, 14);
});
// a window in a wall: frame + sky/city view (place it ON the wall, facing into the room)
export const WallWindow: React.FC<{p: [number, number, number]; rot?: number; w?: number; h?: number}> = ({p, rot = 0, w = 5, h = 4}) => {
  const m = useMemo(() => new THREE.MeshBasicMaterial({map: viewTex()}), []);
  return <group position={p} rotation={[0, rot, 0]}>
    <mesh material={m} position={[0, 0, 0.02]}><planeGeometry args={[w, h]} /></mesh>
    {[[0, h / 2, w + 0.4, 0.3], [0, -h / 2, w + 0.6, 0.45], [0, 0, w, 0.18]].map(([x, y, ww, hh], i) => <mesh key={i} position={[x, y, 0.08]}><boxGeometry args={[ww, hh, 0.16]} /><meshStandardMaterial color="#ffffff" /></mesh>)}
    {[-w / 2, 0, w / 2].map((x) => <mesh key={x} position={[x, 0, 0.08]}><boxGeometry args={[0.24, h, 0.16]} /><meshStandardMaterial color="#ffffff" /></mesh>)}
  </group>;
};
export const Books: React.FC<{p: [number, number, number]; w?: number; rows?: number; rot?: number}> = ({p, w = 5, rows = 4, rot = 0}) => {
  const items = useMemo(() => { const r = rng(w * 10 + rows); const out: [number, number, number, string][] = [];
    for (let row = 0; row < rows; row++) { let x = -w / 2 + 0.2; while (x < w / 2 - 0.4) { const bw = 0.22 + r() * 0.2, bh = 0.8 + r() * 0.35; out.push([x + bw / 2, row * 1.4 + 0.2 + bh / 2, bw, ['#2f6f8a', '#e6e8ea', '#9aa3ad', '#c94a3a', '#20c6dc', '#3a4566', '#c9a46a'][Math.floor(r() * 7)]]); x += bw + 0.03; } }
    return out; }, [w, rows]);
  return <group position={p} rotation={[0, rot, 0]}>
    {Array.from({length: rows + 1}, (_, i) => <mesh key={i} position={[0, i * 1.4 + 0.1, 0]} castShadow><boxGeometry args={[w, 0.2, 1.1]} /><meshStandardMaterial color="#8a5a34" roughness={0.8} /></mesh>)}
    {[-w / 2, w / 2].map((x) => <mesh key={x} position={[x, rows * 0.7 + 0.1, 0]}><boxGeometry args={[0.2, rows * 1.4 + 0.2, 1.1]} /><meshStandardMaterial color="#8a5a34" /></mesh>)}
    {items.map(([x, y, bw, c], i) => <mesh key={i} position={[x, y, 0.05]}><boxGeometry args={[bw, 0.8 + (i % 4) * 0.08, 0.85]} /><meshStandardMaterial color={c} roughness={0.7} /></mesh>)}
  </group>;
};
const Rug: React.FC<{p: [number, number, number]; w: number; d: number; col?: string}> = ({p, w, d, col = '#2f6f8a'}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({map: canvasTex(`rug-${col}`, 128, 128, (g, cw, ch) => { g.fillStyle = col; g.fillRect(0, 0, cw, ch); g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(10, 10, cw - 20, ch - 20); g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 3; g.strokeRect(22, 22, cw - 44, ch - 44); }), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8}), [col]);
  return <mesh material={m} position={p} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[w, d]} /></mesh>;
};
const Baseboard: React.FC<{w: number; d: number}> = ({w, d}) => <group>
  {[[0, -d / 2 + 0.08, w, 0.16], [0, d / 2 - 0.08, w, 0.16]].map(([x, z, ww, dd], i) => <mesh key={i} position={[x, 0.3, z]}><boxGeometry args={[ww, 0.6, dd]} /><meshStandardMaterial color="#ffffff" /></mesh>)}
  {[[-w / 2 + 0.08, 0], [w / 2 - 0.08, 0]].map(([x, z], i) => <mesh key={i} position={[x, 0.3, z]}><boxGeometry args={[0.16, 0.6, d]} /><meshStandardMaterial color="#ffffff" /></mesh>)}
</group>;

// ---------------------------------------------------------------- props
export const CandyBar: React.FC<{p: [number, number, number]; rot?: number; s?: number}> = ({p, rot = 0, s = 1}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({map: canvasTex('candyBar', 256, 96, (g, w, h) => {
    g.fillStyle = '#e8473c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(0, 30, w, 36); g.font = '900 30px "Arial Black", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e8473c'; g.fillText('CHOCO', w / 2, 49);
  }), roughness: 0.4}), []);
  return <mesh material={m} position={p} rotation={[0, rot, 0]} scale={s} castShadow><boxGeometry args={[1.1, 0.16, 0.42]} /></mesh>;
};
export const Phone: React.FC<{p: [number, number, number]; rot?: number}> = ({p, rot = 0}) => <group position={p} rotation={[0, rot, 0]}>
  <mesh castShadow><boxGeometry args={[0.7, 1.3, 0.1]} /><meshStandardMaterial color="#26303d" roughness={0.3} /></mesh>
  <mesh position={[0, 0, 0.051]}><planeGeometry args={[0.6, 1.15]} /><meshBasicMaterial color={new THREE.Color('#5ff0ff').multiplyScalar(0.9)} toneMapped={false} /></mesh>
</group>;
export const Board: React.FC<{p: [number, number, number]; item: string; price: string; rot?: number; w?: number}> = ({p, item, price, rot = 0, w = 4}) => {
  const m = useMemo(() => new THREE.MeshBasicMaterial({map: priceTex(item, price), toneMapped: false}), [item, price]);
  return <group position={p} rotation={[0, rot, 0]}>
    <mesh position={[0, 0, -0.06]}><boxGeometry args={[w + 0.3, w / 2 + 0.3, 0.1]} /><meshStandardMaterial color="#2b313b" /></mesh>
    <mesh material={m}><planeGeometry args={[w, w / 2]} /></mesh>
  </group>;
};
export const SaleSign: React.FC<{p: [number, number, number]; rot?: number}> = ({p, rot = 0}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({map: canvasTex('saleSign', 256, 192, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = T_ACCENT; g.fillRect(0, 0, w, 52); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 38px "Arial Black", Arial'; g.fillStyle = '#ffffff'; g.fillText('FOR SALE', w / 2, 28); g.font = '900 66px "Arial Black", Arial'; g.fillStyle = '#26303d'; g.fillText('40', w / 2, 102); g.font = '900 34px "Arial Black", Arial'; g.fillText('YEARS', w / 2, 158);
  }), roughness: 0.6}), []);
  return <group position={p} rotation={[0, rot, 0]}>
    <mesh position={[0, 2, 0]}><boxGeometry args={[0.2, 4, 0.2]} /><meshStandardMaterial color="#f2f2f2" /></mesh>
    <mesh position={[0, 3.6, 0.12]} material={m}><boxGeometry args={[2.6, 1.95, 0.08]} /></mesh>
  </group>;
};
// wrist scanner kiosk: you pay by touching your wrist to the cyan ring
export const Scanner: React.FC<{p: [number, number, number]; rot?: number; glow?: number}> = ({p, rot = 0, glow = 1}) => <group position={p} rotation={[0, rot, 0]}>
  <mesh position={[0, 1.6, 0]} castShadow><boxGeometry args={[0.5, 3.2, 0.5]} /><meshStandardMaterial color="#e6e8ea" roughness={0.5} /></mesh>
  <mesh position={[0, 3.45, 0.05]} rotation={[-0.5, 0, 0]} castShadow><boxGeometry args={[1.3, 0.3, 1.0]} /><meshStandardMaterial color="#2b313b" roughness={0.4} /></mesh>
  <mesh position={[0, 3.62, 0.0]} rotation={[-0.5 - Math.PI / 2, 0, 0]}><ringGeometry args={[0.22, 0.36, 32]} /><meshBasicMaterial color={new THREE.Color('#5ff0ff').multiplyScalar(0.6 + glow * 0.6)} toneMapped={false} /></mesh>
</group>;
export const Bench: React.FC<{p: [number, number, number]; rot?: number}> = ({p, rot = 0}) => <group position={p} rotation={[0, rot, 0]}>
  <mesh position={[0, 1.75, 0]} castShadow><boxGeometry args={[6, 0.3, 1.6]} /><meshStandardMaterial color="#8a5a34" roughness={0.8} /></mesh>
  <mesh position={[0, 3.0, -0.75]} castShadow><boxGeometry args={[6, 1.6, 0.2]} /><meshStandardMaterial color="#8a5a34" roughness={0.8} /></mesh>
  {[-2.6, 2.6].map((x) => <mesh key={x} position={[x, 0.85, 0]}><boxGeometry args={[0.25, 1.7, 1.4]} /><meshStandardMaterial color="#3a414d" /></mesh>)}
</group>;
export const BusShelter: React.FC<{p: [number, number, number]; rot?: number}> = ({p, rot = 0}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({map: tSignTex('BUS', 'ROUTE 12'), roughness: 0.6}), []);
  return <group position={p} rotation={[0, rot, 0]}>
    <mesh position={[0, 4.2, -1.6]}><boxGeometry args={[9, 8.4, 0.2]} /><meshStandardMaterial color="#cfeaf5" transparent opacity={0.45} roughness={0.1} /></mesh>
    <mesh position={[0, 8.5, 0]} castShadow><boxGeometry args={[9.6, 0.4, 4]} /><meshStandardMaterial color="#e6e8ea" roughness={0.5} /></mesh>
    {[-4.6, 4.6].map((x) => <mesh key={x} position={[x, 4.2, -1.6]}><boxGeometry args={[0.3, 8.4, 0.3]} /><meshStandardMaterial color="#3a414d" /></mesh>)}
    <mesh position={[5.4, 7, -1.6]} material={m}><boxGeometry args={[1.4, 3.6, 0.15]} /></mesh>
    <Bench p={[0, 0, -0.6]} />
  </group>;
};
export const IceCreamCart: React.FC<{p: [number, number, number]; rot?: number}> = ({p, rot = 0}) => <group position={p} rotation={[0, rot, 0]}>
  <mesh position={[0, 2.2, 0]} castShadow><boxGeometry args={[5, 2.6, 2.6]} /><meshStandardMaterial color="#ffffff" roughness={0.5} /></mesh>
  <mesh position={[0, 2.2, 1.31]}><planeGeometry args={[4.6, 0.6]} /><meshStandardMaterial color={T_ACCENT} /></mesh>
  {[-1.8, 1.8].map((x) => <mesh key={x} position={[x, 0.6, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.6, 0.6, 2.8, 16]} /><meshStandardMaterial color="#2b313b" /></mesh>)}
  <mesh position={[0, 6.2, 0]}><coneGeometry args={[3.4, 1.6, 12]} /><meshStandardMaterial color={T_ACCENT} roughness={0.6} /></mesh>
  <mesh position={[0, 4.3, 0]}><cylinderGeometry args={[0.1, 0.1, 3.4, 8]} /><meshStandardMaterial color="#e6e8ea" /></mesh>
  <Board p={[0, 3.9, 1.4]} item="ICE CREAM" price="20 MIN" w={2.6} />
</group>;
// thin glowing line a -> b (time flowing from people's wrists to Leo)
export const Beam: React.FC<{a: number[]; b: number[]; k?: number}> = ({a, b, k = 1}) => {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), len = d.length() * k;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const mid = A.clone().add(d.clone().normalize().multiplyScalar(len / 2));
  return <mesh position={mid} quaternion={q}><cylinderGeometry args={[0.07, 0.07, len, 6]} /><meshBasicMaterial color={new THREE.Color('#5ff0ff').multiplyScalar(1.3)} transparent opacity={0.85} toneMapped={false} /></mesh>;
};

// ---------------------------------------------------------------- interiors
export const CandyShop: React.FC = () => {
  const jarCols = ['#e8473c', '#f4f4f4', T_ACCENT];
  return <group position={SHOP as any}>
    <Shell w={28} d={20} h={12} floor={canvasTex('shopChecker', 128, 128, (g, cw, ch) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#d9dde2' : '#f0eee9'; g.fillRect(i * 64, j * 64, 64, 64); } speckle(g, cw, ch, 200, 3, 0.03); })} wall="#e9dcc8" />
    {/* shelves on the back wall with jars of sweets */}
    {[2.5, 5.0, 7.5].map((y) => <group key={y}>
      <mesh position={[0, y, -9.4]} castShadow><boxGeometry args={[24, 0.3, 1.2]} /><meshStandardMaterial color="#8a5a34" roughness={0.8} /></mesh>
      {Array.from({length: 11}, (_, i) => <group key={i} position={[-10 + i * 2, y + 0.75, -9.4]}>
        <mesh><cylinderGeometry args={[0.55, 0.55, 1.2, 14]} /><meshStandardMaterial color="#e9f6fb" transparent opacity={0.5} roughness={0.1} /></mesh>
        <mesh position={[0, -0.2, 0]}><cylinderGeometry args={[0.48, 0.48, 0.7, 12]} /><meshStandardMaterial color={jarCols[(i + Math.round(y)) % 3]} roughness={0.5} /></mesh>
        <mesh position={[0, 0.65, 0]}><cylinderGeometry args={[0.5, 0.5, 0.15, 12]} /><meshStandardMaterial color="#e6e8ea" /></mesh>
      </group>)}
    </group>)}
    {/* the counter, a till scanner, the price board */}
    <mesh position={[0, 1.8, -3]} castShadow receiveShadow><boxGeometry args={[16, 3.6, 2.4]} /><meshStandardMaterial color="#ffffff" roughness={0.5} /></mesh>
    <mesh position={[0, 3.65, -3]}><boxGeometry args={[16.2, 0.15, 2.6]} /><meshStandardMaterial color="#8a5a34" roughness={0.7} /></mesh>
    <Scanner p={[3.5, 1.3, -2.2]} />
    <Board p={[-4, 9.6, -9.85]} item="CANDY BAR" price="10 MIN" w={5} />
    <Baseboard w={28} d={20} />
    <Rug p={[2, 0.02, 3.5]} w={10} d={6} col="#2f6f8a" />
    {/* display tables with candy piles + lollipop stands */}
    {[-8, 8].map((x) => <group key={x} position={[x, 0, 4]}>
      <mesh position={[0, 1.6, 0]} castShadow><boxGeometry args={[5, 0.3, 3]} /><meshStandardMaterial color="#ffffff" /></mesh>
      <mesh position={[0, 0.8, 0]}><boxGeometry args={[4.4, 1.6, 2.4]} /><meshStandardMaterial color="#8a5a34" /></mesh>
      {Array.from({length: 12}, (_, i) => <mesh key={i} position={[-1.8 + (i % 4) * 1.2, 1.95 + Math.floor(i / 4) * 0.02, -0.9 + Math.floor(i / 4) * 0.9]} castShadow><sphereGeometry args={[0.38, 12, 10]} /><meshStandardMaterial color={['#e8473c', '#ffffff', '#20c6dc'][i % 3]} roughness={0.3} /></mesh>)}
    </group>)}
    {[[-12.6, -6], [12.6, -6]].map(([x, z], k) => <group key={k} position={[x, 0, z]}>
      <mesh position={[0, 2.5, 0]}><cylinderGeometry args={[0.12, 0.12, 5, 8]} /><meshStandardMaterial color="#e6e8ea" /></mesh>
      {Array.from({length: 8}, (_, i) => { const a = i / 8 * Math.PI * 2; return <group key={i} position={[Math.sin(a) * 0.6, 4.6 + (i % 2) * 0.5, Math.cos(a) * 0.6]}>
        <mesh><cylinderGeometry args={[0.45, 0.45, 0.12, 16]} /><meshStandardMaterial color={['#e8473c', '#20c6dc', '#ffffff'][i % 3]} roughness={0.35} /></mesh></group>; })}
    </group>)}
    <WallWindow p={[13.95, 6, 4]} rot={-Math.PI / 2} w={6} h={4.6} />
    <Poster p={[-13.95, 6.5, 2]} rot={Math.PI / 2} title="SWEET" sub="DEALS" bg="#e8473c" />
    <Poster p={[8, 10, -9.95]} title="NEW!" sub="10 MIN" bg="#2f6f8a" s={0.9} />
    {[-7, 0, 7].map((x) => <CeilingLamp key={x} p={[x, 10.4, 0]} />)}
    <Plant p={[-12.5, 0, 8]} /><Plant p={[12.5, 0, 8]} s={0.9} />
    <pointLight position={[0, 10, 4]} color="#fff3e2" intensity={55} distance={40} decay={1.6} />
    <pointLight position={[0, 6, -6]} color="#ffffff" intensity={18} distance={24} decay={1.6} />
  </group>;
};
export const LeoRoom: React.FC<{night?: boolean}> = ({night = false}) => {
  const winM = useMemo(() => new THREE.MeshBasicMaterial({color: night ? '#1f2a5a' : '#bfe6f6'}), [night]);
  return <group position={ROOM as any}>
    <Shell w={22} d={18} h={11} floor={plankTex('leoFloor', '#a87d52')} wall="#c9d8e2" />
    <mesh position={[0, 6.5, -8.95]} material={winM}><planeGeometry args={[6, 4.4]} /></mesh>
    <mesh position={[0, 6.5, -8.9]}><boxGeometry args={[6.4, 0.3, 0.2]} /><meshStandardMaterial color="#ffffff" /></mesh>
    <mesh position={[0, 6.5, -8.9]}><boxGeometry args={[0.3, 4.8, 0.2]} /><meshStandardMaterial color="#ffffff" /></mesh>
    {/* bed in the left corner, desk on the right */}
    <group position={[-7, 0, -4]}>
      <mesh position={[0, 0.8, 0]} castShadow><boxGeometry args={[5, 1.6, 8.6]} /><meshStandardMaterial color="#8a5a34" /></mesh>
      <mesh position={[0, 1.95, 0]}><primitive object={rb(4.6, 0.7, 8.2, 0.25)} attach="geometry" /><meshStandardMaterial color="#f4f4f0" /></mesh>
      <mesh position={[0, 2.32, 1.4]}><primitive object={rb(4.8, 0.35, 5.6, 0.15)} attach="geometry" /><meshStandardMaterial color={T_ACCENT} /></mesh>
      <mesh position={[0, 2.55, -3.1]}><primitive object={rb(3, 0.6, 1.5, 0.28)} attach="geometry" /><meshStandardMaterial color="#ffffff" /></mesh>
    </group>
    <mesh position={[7, 3.4, -6]} castShadow><boxGeometry args={[6, 0.4, 3]} /><meshStandardMaterial color="#8a5a34" /></mesh>
    {[[4.4, -7.2], [9.6, -7.2], [4.4, -4.8], [9.6, -4.8]].map(([x, z], i) => <mesh key={i} position={[x, 1.6, z]}><boxGeometry args={[0.35, 3.2, 0.35]} /><meshStandardMaterial color="#6b4226" /></mesh>)}
    <Baseboard w={22} d={18} />
    <Rug p={[1, 0.02, 1.5]} w={8} d={6} col="#3a4566" />
    <Books p={[10.4, 0, 1]} w={5} rows={4} rot={-Math.PI / 2} />
    <mesh position={[7, 4.4, -7.1]} castShadow><boxGeometry args={[2.8, 1.8, 0.2]} /><meshStandardMaterial color="#26303d" /></mesh>
    <mesh position={[7, 4.4, -6.99]}><planeGeometry args={[2.5, 1.5]} /><meshBasicMaterial color={new THREE.Color('#5ff0ff').multiplyScalar(0.7)} toneMapped={false} /></mesh>
    <mesh position={[7, 2.0, -3.6]} castShadow><boxGeometry args={[2, 0.3, 2]} /><meshStandardMaterial color={T_ACCENT} /></mesh>
    <mesh position={[7, 3.4, -2.7]} castShadow><boxGeometry args={[2, 2.6, 0.3]} /><meshStandardMaterial color={T_ACCENT} /></mesh>
    <mesh position={[-1.5, 5, -8.6]} castShadow><boxGeometry args={[4, 10, 1.6]} /><meshStandardMaterial color="#ffffff" roughness={0.6} /></mesh>
    <Poster p={[-10.95, 6.5, -1]} rot={Math.PI / 2} title="SPACE" sub="MISSION" bg="#3a4566" />
    <Poster p={[-10.95, 6.5, 3]} rot={Math.PI / 2} title="GAME" sub="LEVEL 99" bg="#2f6f8a" />
    <Plant p={[9.5, 0, 7]} s={0.9} />
    {Array.from({length: 14}, (_, i) => <mesh key={i} position={[-10.6, 9.6 - Math.sin(i / 13 * Math.PI) * 0.6, -8 + i * 1.2]}><sphereGeometry args={[0.13, 8, 6]} /><meshBasicMaterial color={new THREE.Color(i % 2 ? '#fff1c0' : '#9ff4ff').multiplyScalar(1.2)} toneMapped={false} /></mesh>)}
    <CeilingLamp p={[0, 9.8, 0]} />
    <pointLight position={[0, 9, 5]} color={night ? '#b9c6ff' : '#fff4e6'} intensity={night ? 90 : 95} distance={34} decay={1.7} />
  </group>;
};
export const Cafeteria: React.FC = () => <group position={CAFE as any}>
  <Shell w={48} d={32} h={13} floor={tileTex('cafeFloor', '#dfe3e7', '#b9c0c8')} wall="#e2d6c4" fr={5} />
  {[-10, 0, 10].map((z) => [-12, 12].map((x) => <group key={`${x}${z}`} position={[x, 0, z]}>
    <mesh position={[0, 2.8, 0]} castShadow><boxGeometry args={[16, 0.35, 3.4]} /><meshStandardMaterial color="#ffffff" roughness={0.5} /></mesh>
    {[-6, 6].map((lx) => <mesh key={lx} position={[lx, 1.4, 0]}><boxGeometry args={[0.4, 2.8, 2.6]} /><meshStandardMaterial color="#9aa3ad" /></mesh>)}
    {[-2.6, 2.6].map((bz) => <mesh key={bz} position={[0, 1.5, bz]}><boxGeometry args={[15, 0.3, 1.2]} /><meshStandardMaterial color={T_ACCENT} roughness={0.6} /></mesh>)}
  </group>))}
  <mesh position={[0, 2, -14.5]} castShadow><boxGeometry args={[30, 4, 2.4]} /><meshStandardMaterial color="#e6e8ea" /></mesh>
  <Board p={[0, 8.5, -15.9]} item="LUNCH" price="30 MIN" w={6} />
  <Baseboard w={48} d={32} />
  {[-16, -6, 6, 16].map((z) => <WallWindow key={z} p={[23.95, 6.5, z]} rot={-Math.PI / 2} w={6} h={5} />)}
  {[-16, -6, 6, 16].map((z) => <WallWindow key={z} p={[-23.95, 6.5, z]} rot={Math.PI / 2} w={6} h={5} />)}
  {[-10, 0, 10].map((z) => [-12, 12].map((x) => [-4.5, 0, 4.5].map((dx) => <group key={`${x}${z}${dx}`} position={[x + dx, 3.0, z + (dx === 0 ? 0.9 : -0.9)]}>
    <mesh><boxGeometry args={[1.8, 0.1, 1.2]} /><meshStandardMaterial color="#cfd5dc" /></mesh>
    <mesh position={[-0.4, 0.15, 0]}><sphereGeometry args={[0.28, 10, 8]} /><meshStandardMaterial color="#e3c27a" /></mesh>
    <mesh position={[0.45, 0.12, 0.1]}><boxGeometry args={[0.6, 0.2, 0.5]} /><meshStandardMaterial color="#8fbf6a" /></mesh>
  </group>)))}
  <mesh position={[21.5, 4, -14.5]} castShadow><boxGeometry args={[4, 8, 2]} /><meshStandardMaterial color="#2b313b" /></mesh>
  <mesh position={[21.5, 4.6, -13.48]}><planeGeometry args={[3, 5]} /><meshBasicMaterial color={new THREE.Color('#5ff0ff').multiplyScalar(0.6)} toneMapped={false} /></mesh>
  <Poster p={[-12, 8, -15.95]} title="EAT" sub="WELL" bg="#2f6f8a" /><Poster p={[12, 8, -15.95]} title="GO" sub="TICKFORD" bg="#3a4566" />
  {[-12, 0, 12].map((x) => [-8, 8].map((z) => <mesh key={`${x}${z}`} position={[x, 12.9, z]}><boxGeometry args={[6, 0.15, 1.6]} /><meshBasicMaterial color={new THREE.Color('#ffffff').multiplyScalar(0.85)} toneMapped={false} /></mesh>))}
  <Plant p={[-22, 0, -14]} /><Plant p={[-22, 0, 14]} s={0.9} />
  <pointLight position={[0, 11, 4]} color="#fff6ea" intensity={105} distance={60} decay={1.6} />
</group>;
// mom's job: sewing tables, a big wall clock (hands set per shot)
export const Workshop: React.FC<{clock: number}> = ({clock}) => {
  const face = useMemo(() => new THREE.MeshStandardMaterial({map: canvasTex('wClock', 256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#26303d'; g.lineWidth = 10; g.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.lineWidth = 6; g.beginPath(); g.moveTo(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100); g.lineTo(128 + Math.sin(a) * 116, 128 - Math.cos(a) * 116); g.stroke(); }
  }), roughness: 0.5}), []);
  return <group position={WORK as any}>
    <Shell w={32} d={20} h={12} floor={plankTex('workFloor', '#9a7c5c')} wall="#d6cab8" />
    {[-7, 0, 7].map((x) => [-3, 4].map((z) => <group key={`${x}${z}`} position={[x, 0, z]}>
      <mesh position={[0, 3.2, 0]} castShadow><boxGeometry args={[5, 0.3, 2.6]} /><meshStandardMaterial color="#8a5a34" /></mesh>
      {[-2.2, 2.2].map((lx) => <mesh key={lx} position={[lx, 1.6, 0]}><boxGeometry args={[0.3, 3.2, 2.2]} /><meshStandardMaterial color="#3a414d" /></mesh>)}
      <mesh position={[-1.7, 3.9, -0.6]} castShadow><boxGeometry args={[1.4, 0.9, 0.7]} /><meshStandardMaterial color="#f2f2f2" /></mesh>
      <mesh position={[-1, 3.4, 0.2]}><boxGeometry args={[1.6, 0.12, 1.4]} /><meshStandardMaterial color={T_ACCENT} /></mesh>
    </group>))}
    <Baseboard w={32} d={20} />
    {[-10, 10].map((x) => <WallWindow key={x} p={[x, 7, -9.95]} w={6} h={4.4} />)}
    {/* fabric rolls on a wall rack, a mannequin, boxes, hanging lamps */}
    <group position={[15.4, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
      {[2, 4.4, 6.8].map((y) => <mesh key={y} position={[0, y, 0]}><boxGeometry args={[12, 0.25, 1.6]} /><meshStandardMaterial color="#8a5a34" /></mesh>)}
      {Array.from({length: 18}, (_, i) => <mesh key={i} position={[-5.2 + (i % 6) * 2.1, 2.7 + Math.floor(i / 6) * 2.4, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.55, 0.55, 1.4, 14]} /><meshStandardMaterial color={['#2f6f8a', '#e6e8ea', '#c9a46a', '#20c6dc', '#9aa3ad', '#3a4566'][i % 6]} roughness={0.8} /></mesh>)}
    </group>
    <group position={[-13, 0, 6]}>
      <mesh position={[0, 2.2, 0]}><cylinderGeometry args={[0.1, 0.1, 4.4, 8]} /><meshStandardMaterial color="#3a414d" /></mesh>
      <mesh position={[0, 5.2, 0]} castShadow><boxGeometry args={[2, 2.6, 1.2]} /><meshStandardMaterial color="#f4efe6" /></mesh>
      <mesh position={[0, 6.8, 0]}><sphereGeometry args={[0.4, 12, 8]} /><meshStandardMaterial color="#3a414d" /></mesh>
    </group>
    {[[12, 8], [13.5, 8.4], [12.6, 6.8]].map(([x, z], i) => <mesh key={i} position={[x, 0.9 + (i === 2 ? 1.8 : 0), z]} castShadow><boxGeometry args={[1.8, 1.8, 1.8]} /><meshStandardMaterial color="#c9a46a" /></mesh>)}
    {[-7, 0, 7].map((x) => <CeilingLamp key={x} p={[x, 10.4, 0.5]} />)}
    <mesh material={face} position={[0, 8, -9.9]}><circleGeometry args={[2.2, 40]} /></mesh>
    {[[1.7, 0.16, clock % 1], [1.2, 0.22, clock / 12]].map(([len, wd, turn], i) => <mesh key={i} position={[0, 8, -9.8]} rotation={[0, 0, -turn * Math.PI * 2]}>
      <boxGeometry args={[wd, len, 0.05]} /><meshStandardMaterial color="#26303d" /></mesh>)}
    <pointLight position={[0, 10, 3]} color="#fff1dd" intensity={105} distance={40} decay={1.6} />
  </group>;
};
// the Time Tower lobby: dark hall, cyan floor lines, columns, the giant screen on a pedestal in the middle
export const Lobby: React.FC<{screen?: THREE.Texture}> = ({screen}) => {
  const scr = useMemo(() => new THREE.MeshBasicMaterial({toneMapped: false}), []);
  if (screen && scr.map !== screen) { scr.map = screen; scr.needsUpdate = true; }
  const floor = useMemo(() => canvasTex('lobbyFloor', 256, 256, (g, w, h) => { g.fillStyle = '#1b2230'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(32,198,220,0.55)'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); }), []);
  return <group position={LOBBY as any}>
    <Shell w={64} d={64} h={30} floor={floor} wall="#2a3140" ceil="#1b2230" fr={8} />
    {[-20, 20].map((x) => [-20, 0, 20].map((z) => <mesh key={`${x}${z}`} position={[x, 15, z]}><boxGeometry args={[3, 30, 3]} /><meshStandardMaterial color="#3a4253" roughness={0.4} /></mesh>))}
    <mesh position={[0, 13, -24.3]} castShadow><boxGeometry args={[LOBBY_SCREEN_SIZE[0] + 1.2, LOBBY_SCREEN_SIZE[1] + 1.2, 1.0]} /><meshStandardMaterial color="#141a24" roughness={0.3} /></mesh>
    <mesh position={[0, 3.6, -24.3]}><boxGeometry args={[5, 7.2, 2.4]} /><meshStandardMaterial color="#141a24" /></mesh>
    {screen && <mesh material={scr} position={[0, 13, -23.69]}><planeGeometry args={LOBBY_SCREEN_SIZE} /></mesh>}
    {/* reception desk, plants, cyan light strips, floor emblem, a giant wall clock, banners */}
    <mesh position={[-18, 1.8, 6]} castShadow><boxGeometry args={[14, 3.6, 3]} /><meshStandardMaterial color="#e6e8ea" roughness={0.4} /></mesh>
    <mesh position={[-18, 3.2, 7.52]}><boxGeometry args={[14, 0.25, 0.05]} /><meshBasicMaterial color={new THREE.Color('#5ff0ff').multiplyScalar(1.1)} toneMapped={false} /></mesh>
    {[-20, 20].map((x) => [-20, 0, 20].map((z) => <mesh key={`${x}${z}`} position={[x + (x < 0 ? 1.55 : -1.55), 15, z]}><boxGeometry args={[0.1, 28, 0.6]} /><meshBasicMaterial color={new THREE.Color('#5ff0ff').multiplyScalar(0.9)} toneMapped={false} /></mesh>))}
    <mesh position={[0, 0.06, -6]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[7, 7.6, 64]} /><meshBasicMaterial color={new THREE.Color('#5ff0ff').multiplyScalar(0.8)} toneMapped={false} /></mesh>
    {[[-26, 26], [26, 26], [-26, -16], [26, -16]].map(([x, z], i) => <Plant key={i} p={[x, 0, z]} s={1.6} />)}
    {[-12, 12].map((x) => <group key={x} position={[x, 22, -31.8]}>
      <mesh><planeGeometry args={[5, 12]} /><meshStandardMaterial color="#20c6dc" roughness={0.7} /></mesh>
      <mesh position={[0, -6.5, 0]}><coneGeometry args={[2.5, 1.5, 3]} /><meshStandardMaterial color="#20c6dc" /></mesh>
    </group>)}
    <mesh position={[0, 25.5, -31.7]}><circleGeometry args={[3.2, 40]} /><meshStandardMaterial color="#f7f9fb" roughness={0.5} /></mesh>
    <mesh position={[0, 25.5, -31.6]} rotation={[0, 0, -0.9]}><boxGeometry args={[0.25, 2.4, 0.05]} /><meshStandardMaterial color="#26303d" /></mesh>
    <pointLight position={[0, 10, -10]} color="#7fe9ff" intensity={140} distance={50} decay={1.6} />
    <pointLight position={[0, 24, 20]} color="#dfe6ff" intensity={170} distance={60} decay={1.6} />
  </group>;
};
// the basement: a machine core with thousands of glowing wires, a console with ONE red lever
export const Basement: React.FC<{t: number; lever: number; flash?: number}> = ({t, lever, flash = 0}) => {
  const wires = useMemo(() => Array.from({length: 72}, (_, i) => ({a: (i / 36) * Math.PI * 2 + (i % 2) * 0.05, up: i >= 36})), []);
  const wireM = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color('#5ff0ff'), toneMapped: false}), []);
  wireM.color.setRGB(0.37 + 0.2 * Math.sin(t * 6), 0.94, 1).multiplyScalar(1 + flash * 1.5);
  return <group position={BASE as any}>
    <Shell w={36} d={28} h={12} floor={tileTex('baseFloor', '#3a414d', '#2b313b')} wall="#4a5160" ceil="#2b313b" />
    <mesh position={[0, 6, -6]} castShadow><cylinderGeometry args={[3.2, 3.6, 12, 24]} /><meshStandardMaterial color="#2b313b" roughness={0.3} metalness={0.5} /></mesh>
    {[2, 5, 8, 11].map((y) => <mesh key={y} position={[0, y, -6]}><torusGeometry args={[3.45, 0.18, 8, 32]} /><meshBasicMaterial color={new THREE.Color('#5ff0ff').multiplyScalar(1.2 + flash)} toneMapped={false} /></mesh>)}
    {wires.map((wv, i) => { const y = wv.up ? 11.85 : 0.12, dir = [Math.sin(wv.a), Math.cos(wv.a)];
      const reach = Math.min(17.8 / Math.max(Math.abs(dir[0]), 1e-3), 13.8 / Math.max(Math.abs(dir[1] + (dir[1] > 0 ? 0 : 0)), 1e-3)) * 0.98;
      const end = [dir[0] * reach, y, -6 + Math.max(-7.8, Math.min(19.8, dir[1] * reach))];
      if (!wv.up && end[2] > 3 && Math.abs(end[0]) < 4) return null;                                       // keep the floor clear in front of the console
      return <Beam key={i} a={[dir[0] * 3.5, y, -6 + dir[1] * 3.5]} b={end} />; })}
    <group position={[0, 0, 6]}>
      <mesh position={[0, 1.8, 0]} castShadow><boxGeometry args={[5, 3.6, 2]} /><meshStandardMaterial color="#e6e8ea" roughness={0.5} /></mesh>
      <mesh position={[0, 3.62, 0.2]}><boxGeometry args={[4.4, 0.1, 1.4]} /><meshStandardMaterial color="#2b313b" /></mesh>
      <group position={[0, 3.7, 0.2]} rotation={[0.35 - lever * 1.4, 0, 0]}>
        <mesh position={[0, 1.1, 0]}><cylinderGeometry args={[0.12, 0.12, 2.2, 10]} /><meshStandardMaterial color="#9aa3ad" metalness={0.5} roughness={0.3} /></mesh>
        <mesh position={[0, 2.3, 0]} castShadow><sphereGeometry args={[0.4, 16, 12]} /><meshStandardMaterial color="#e23b3b" roughness={0.3} emissive="#e23b3b" emissiveIntensity={0.4} /></mesh>
      </group>
    </group>
    {/* pipes along the walls, gauges, warning stripes, caged lights, crates */}
    {[-17.6, 17.6].map((x) => [3, 5, 9].map((y) => <mesh key={`${x}${y}`} position={[x, y, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.32, 0.32, 28, 12]} /><meshStandardMaterial color={y === 5 ? '#9aa3ad' : '#5a6270'} metalness={0.5} roughness={0.35} /></mesh>))}
    {[-8, 0, 8].map((z) => [-17.3, 17.3].map((x) => <group key={`${x}${z}`} position={[x, 6.8, z]} rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
      <mesh><cylinderGeometry args={[0.7, 0.7, 0.2, 20]} /><meshStandardMaterial color="#e6e8ea" /></mesh>
      <mesh position={[0, 0.11, 0]} rotation={[0, 0, 0.6]}><boxGeometry args={[0.08, 0.02, 0.55]} /><meshStandardMaterial color="#c94a3a" /></mesh>
    </group>))}
    <mesh position={[0, 0.03, 9.5]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[8, 1]} /><meshStandardMaterial map={canvasTex('hazard', 128, 16, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#2b313b' : '#ffc23a'; g.beginPath(); g.moveTo(i * 8, h); g.lineTo(i * 8 + 8, 0); g.lineTo(i * 8 + 16, 0); g.lineTo(i * 8 + 8, h); g.fill(); } })} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-8} /></mesh>
    {[-10, 10].map((x) => [-8, 8].map((z) => <mesh key={`${x}${z}`} position={[x, 11.6, z]}><boxGeometry args={[1.6, 0.4, 1.6]} /><meshBasicMaterial color={new THREE.Color('#e9fbff')} toneMapped={false} /></mesh>))}
    {[[13, 10], [14.6, 11.2], [13.6, 10.6]].map(([x, z], i) => <mesh key={i} position={[x, 1 + (i === 2 ? 2 : 0), z]} castShadow><boxGeometry args={[2, 2, 2]} /><meshStandardMaterial color="#7a5a3a" roughness={0.9} /></mesh>)}
    <pointLight position={[0, 8, 6]} color="#7fe9ff" intensity={120 + flash * 400} distance={40} decay={1.6} />
    <pointLight position={[0, 6, 12]} color="#ffffff" intensity={110} distance={28} decay={1.6} />
  </group>;
};
