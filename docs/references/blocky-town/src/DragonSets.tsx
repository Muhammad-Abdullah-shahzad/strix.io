import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {canvasTex, rng, shade} from './tex';
import {speckle} from './City';

// Video 3 interiors + props. Each set sits far from the town and is registered in Rig.tsx SETS.
export const ATTIC = [4000, 0, 0];          // Mason's attic bedroom: x ±12, z ±10, knee walls 5 high, roof ridge 14 at x = 0
export const NURSERY = [4000, 0, -1000];    // hatchery nursery: x ±25, z ±18, 18 high
export const VAULT = [4000, 0, -2000];      // old vault under the town hall: x ±8, z ±20, 13 high
export const SHELF_EGG = [6, 5.75, -9.0];   // attic: egg on the shelf (local)
export const BED = [-8, 0, -2];             // attic: bed centre (local); mattress top at y 2.3
export const DESK = [9, 0, 1];              // attic: desk centre (local); top at y 3.6
const add = (a: number[], b: number[]) => a.map((v, i) => v + b[i]) as [number, number, number];
const rb = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));

const plankTex = (key: string, base: string) => canvasTex(key, 256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(key.length * 7);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = shade(base, 0.9 + r() * 0.2); g.fillRect(0, i * 32 + 2, w, 29);
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, i * 32, w, 2.5);
    const cut = r() * w; g.fillRect(cut, i * 32, 2.5, 32);
  }
  speckle(g, w, h, 200, 4, 0.04);
});
const wallTex = (key: string, base: string) => canvasTex(key, 128, 128, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); speckle(g, w, h, 240, 6, 0.04); });
const stoneWall = () => canvasTex('vaultStone', 256, 256, (g, w, h) => {
  g.fillStyle = '#3e3a44'; g.fillRect(0, 0, w, h); const r = rng(5);
  for (let row = 0; row < 8; row++) { let x = -r() * 50; while (x < w) { const bw = 44 + r() * 30; g.fillStyle = ['#5a5562', '#4f4a58', '#625c6a'][Math.floor(r() * 3)]; g.fillRect(x + 2, row * 32 + 2, bw - 4, 28); x += bw; } }
});
const posterTex = () => canvasTex('dPoster', 256, 360, (g, w, h) => {
  g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff5a1f'; g.fillRect(12, 12, w - 24, h - 24);
  g.fillStyle = '#2b2b3a'; g.beginPath(); g.moveTo(40, 250); g.quadraticCurveTo(128, 60, 216, 250); g.lineTo(170, 220); g.lineTo(128, 290); g.lineTo(86, 220); g.fill();
  g.font = '900 44px "Arial Black", Arial'; g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.fillText('DRAGON', w / 2, 330);
});
const skyDisc = (night: boolean) => canvasTex(`dWin-${night}`, 256, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  if (night) { gr.addColorStop(0, '#1a1446'); gr.addColorStop(1, '#5a3a86'); } else { gr.addColorStop(0, '#6cb8f2'); gr.addColorStop(1, '#ffd9a8'); }
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (night) { g.fillStyle = '#f4f1ff'; g.beginPath(); g.arc(170, 80, 30, 0, Math.PI * 2); g.fill(); for (let i = 0; i < 40; i++) g.fillRect((i * 97) % w, (i * 53) % 150, 2, 2); }
  g.fillStyle = night ? '#2a2050' : '#7d8fa8'; g.beginPath(); g.moveTo(0, 200); g.lineTo(60, 150); g.lineTo(120, 190); g.lineTo(190, 130); g.lineTo(256, 180); g.lineTo(256, 256); g.lineTo(0, 256); g.fill();
});

// ---------------------------------------------------------------- the attic
export const Attic: React.FC<{night: boolean; hole?: boolean; claws?: boolean; lamp?: number; t?: number; shatter?: number}> = ({night, hole = false, claws = true, lamp = 1, t = 0, shatter = 0}) => {
  const M = useMemo(() => {
    const floor = plankTex('atFloor', '#b5774a'); floor.wrapS = floor.wrapT = THREE.RepeatWrapping; floor.repeat.set(3, 3);
    const roof = plankTex('atRoof', '#c98e5e'); roof.wrapS = roof.wrapT = THREE.RepeatWrapping; roof.repeat.set(2, 2);
    return {
      floor: new THREE.MeshStandardMaterial({map: floor, roughness: 0.8}),
      wall: new THREE.MeshStandardMaterial({map: wallTex('atWall', '#f4e2c4'), roughness: 0.9, side: THREE.DoubleSide}),
      roof: new THREE.MeshStandardMaterial({map: roof, roughness: 0.85, side: THREE.DoubleSide}),
      beam: new THREE.MeshStandardMaterial({color: '#6b4226', roughness: 0.8}),
      wood: new THREE.MeshStandardMaterial({color: '#8a5a34', roughness: 0.75}),
      mattress: new THREE.MeshStandardMaterial({color: '#f4f4f0', roughness: 0.8}),
      blanket: new THREE.MeshStandardMaterial({color: '#2f7f86', roughness: 0.85}),
      pillow: new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.85}),
      rug: new THREE.MeshStandardMaterial({color: '#b24a32', roughness: 0.95}),
      poster: new THREE.MeshStandardMaterial({map: posterTex(), roughness: 0.7}),
      winN: new THREE.MeshBasicMaterial({map: skyDisc(true)}), winD: new THREE.MeshBasicMaterial({map: skyDisc(false)}),
      night: new THREE.MeshBasicMaterial({color: '#2e2470', side: THREE.DoubleSide}),
      claw: new THREE.MeshStandardMaterial({color: '#efe4c8', roughness: 0.35}),
      clawBase: new THREE.MeshStandardMaterial({color: '#4a3a30', roughness: 0.6}),
      toe: new THREE.MeshStandardMaterial({color: '#6e1f3a', roughness: 0.5}),
      toeDark: new THREE.MeshStandardMaterial({color: '#4e1426', roughness: 0.6}),
      head: new THREE.MeshStandardMaterial({color: '#4a1426', roughness: 0.55}),
      sky: new THREE.MeshBasicMaterial({map: skyDisc(true), side: THREE.DoubleSide}),
      eye: new THREE.MeshBasicMaterial({color: new THREE.Color('#ff3b3b').multiplyScalar(1.5)}),
      glass: new THREE.MeshStandardMaterial({color: '#cfe8ff', roughness: 0.1, transparent: true, opacity: 0.55}),
    };
  }, []);
  const A = ATTIC;
  const slope = Math.atan2(9, 12), sl = Math.hypot(12, 9);
  // left roof in 4 strips along z; strip 1 (z −5..0) is the one the claws rip open
  const strips = [-7.5, -2.5, 2.5, 7.5];
  return <group position={A as any}>
    <mesh material={M.floor} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[24, 20]} /></mesh>
    {/* back wall: rectangle + gable, round window */}
    <mesh material={M.wall} position={[0, 2.5, -10]} receiveShadow><planeGeometry args={[24, 5]} /></mesh>
    <mesh material={M.wall} position={[0, 5, -10]} receiveShadow><shapeGeometry args={[(() => { const s = new THREE.Shape(); s.moveTo(-12, 0); s.lineTo(12, 0); s.lineTo(0, 9); s.lineTo(-12, 0); s.holes.push(Object.assign(new THREE.Path(), {}).absarc(0, 4.3, 2.2, 0, Math.PI * 2, true) as any); return s; })()]} /></mesh>
    <mesh material={night ? M.winN : M.winD} position={[0, 9.3, -10.3]}><circleGeometry args={[2.3, 32]} /></mesh>
    {shatter < 0.05 && <mesh material={M.glass} position={[0, 9.3, -10.05]}><circleGeometry args={[2.2, 32]} /></mesh>}
    <mesh material={M.beam} position={[0, 9.3, -9.95]}><torusGeometry args={[2.25, 0.18, 8, 32]} /></mesh>
    <mesh material={M.beam} position={[0, 9.3, -9.95]}><boxGeometry args={[0.18, 4.4, 0.12]} /></mesh>
    <mesh material={M.beam} position={[0, 9.3, -9.95]}><boxGeometry args={[4.4, 0.18, 0.12]} /></mesh>
    {/* front wall (behind the camera in most shots) */}
    <mesh material={M.wall} position={[0, 2.5, 10]} rotation={[0, Math.PI, 0]}><planeGeometry args={[24, 5]} /></mesh>
    <mesh material={M.wall} position={[0, 5, 10]} rotation={[0, Math.PI, 0]}><shapeGeometry args={[(() => { const s = new THREE.Shape(); s.moveTo(-12, 0); s.lineTo(12, 0); s.lineTo(0, 9); s.lineTo(-12, 0); return s; })()]} /></mesh>
    {/* knee walls */}
    {[-1, 1].map((s) => <mesh key={s} material={M.wall} position={[s * 12, 2.5, 0]} rotation={[0, -s * Math.PI / 2, 0]}><planeGeometry args={[20, 5]} /></mesh>)}
    {/* roof: right slope whole, left slope in strips */}
    <mesh material={M.roof} position={[6, 9.5, 0]} rotation={[0, 0, -slope]}><boxGeometry args={[sl, 0.3, 20]} /></mesh>
    {strips.map((z, i) => (hole && i === 1) ? null : <mesh key={z} material={M.roof} position={[-6, 9.5, z]} rotation={[0, 0, slope]}><boxGeometry args={[sl, 0.3, 5]} /></mesh>)}
    {/* rafters + ridge */}
    {[-9, -6, -3, 0, 3, 6, 9].map((z) => [-1, 1].map((s) => (hole && s < 0 && z > -5 && z < 0) ? null :
      <mesh key={`${z}${s}`} material={M.beam} position={[s * 6, 9.2, z]} rotation={[0, 0, -s * slope]}><boxGeometry args={[sl, 0.6, 0.5]} /></mesh>))}
    <mesh material={M.beam} position={[0, 13.8, 0]}><boxGeometry args={[0.7, 0.7, 20]} /></mesh>
    {hole && <group>
      {/* night sky through the hole, broken planks, the mayor's dragon claws and eyes */}
      <mesh material={M.sky} position={[-26, 22, -2.5]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[90, 60]} /></mesh>
      {[[-9, 7.5, -4.7, 0.6], [-4, 11.2, -0.3, -0.5], [-7.5, 8.6, -0.4, 0.9], [-3.2, 11.8, -4.7, -0.8]].map(([x, y, z, rz], i) =>
        <mesh key={i} material={M.roof} position={[x, y, z]} rotation={[0.3 * (i % 2 ? 1 : -1), 0, slope + rz]}><boxGeometry args={[2.6, 0.3, 1.2]} /></mesh>)}
      {claws && <group position={[-6.6 + Math.sin(t * 31) * 0.04, 10.5, -2.5]} rotation={[0, 0, 0.6435]}>
        <mesh material={M.toe} position={[0, 4.2, 0]} castShadow><primitive object={rb(3.0, 6.5, 3.0, 0.9)} attach="geometry" /></mesh>
        <mesh material={M.toe} position={[0, 0.6, 0]} castShadow><primitive object={rb(4.0, 1.8, 3.8, 0.7)} attach="geometry" /></mesh>
        {[-1.3, 0, 1.3].map((z, i) => <group key={z} position={[0.25, -0.2, z]} rotation={[z * 0.12, 0, -0.18 + Math.sin(t * 6 + i) * 0.05]}>
          <mesh material={M.toe} position={[0, -1.0, 0]} castShadow><primitive object={rb(1.05, 2.4, 1.05, 0.45)} attach="geometry" /></mesh>
          <mesh material={M.toeDark} position={[0.32, -1.0, 0]}><primitive object={rb(0.5, 1.9, 0.8, 0.22)} attach="geometry" /></mesh>
          <mesh material={M.clawBase} position={[0, -2.3, 0]}><cylinderGeometry args={[0.36, 0.42, 0.35, 12]} /></mesh>
          {/* claw = one cone, tip DOWN (ConeGeometry points +y, so flip it), wide end against the toe */}
          <mesh material={M.claw} position={[0.08, -3.4, 0]} rotation={[Math.PI, 0, 0.12]}><coneGeometry args={[0.4, 1.9, 14]} /></mesh>
        </group>)}
      </group>}
    </group>}
    {/* bed */}
    <group position={BED as any}>
      <mesh material={M.wood} position={[0, 0.8, 0]} castShadow><boxGeometry args={[5, 1.6, 9]} /></mesh>
      <mesh material={M.wood} position={[0, 2.2, -4.6]} castShadow><boxGeometry args={[5.2, 4.4, 0.6]} /></mesh>
      <mesh material={M.mattress} position={[0, 1.95, 0.1]}><primitive object={rb(4.6, 0.7, 8.6, 0.25)} attach="geometry" /></mesh>
      <mesh material={M.blanket} position={[0, 2.32, 1.4]}><primitive object={rb(4.8, 0.35, 6.0, 0.15)} attach="geometry" /></mesh>
      <mesh material={M.pillow} position={[0, 2.55, -3.3]}><primitive object={rb(3.0, 0.6, 1.6, 0.28)} attach="geometry" /></mesh>
    </group>
    {/* shelf on the back wall (the egg sits on it) */}
    <mesh material={M.wood} position={[6, 5.5, -9.2]} castShadow><boxGeometry args={[6, 0.4, 1.6]} /></mesh>
    {[-2.4, 2.4].map((x) => <mesh key={x} material={M.beam} position={[6 + x, 5.0, -9.6]}><boxGeometry args={[0.3, 1.0, 0.8]} /></mesh>)}
    {/* desk + chair */}
    <group position={DESK as any}>
      <mesh material={M.wood} position={[0, 3.4, 0]} castShadow><boxGeometry args={[4, 0.4, 6]} /></mesh>
      {[[-1.7, -2.7], [1.7, -2.7], [-1.7, 2.7], [1.7, 2.7]].map(([x, z], i) => <mesh key={i} material={M.beam} position={[x, 1.6, z]}><boxGeometry args={[0.4, 3.2, 0.4]} /></mesh>)}
      <mesh material={M.wood} position={[-3, 1.6, 0]} castShadow><boxGeometry args={[2, 0.3, 2]} /></mesh>
    </group>
    <mesh material={M.rug} position={[1, 0.03, 2]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[4.5, 32]} /></mesh>
    <mesh material={M.poster} position={[-6, 3.2, -9.95]}><planeGeometry args={[2.6, 3.6]} /></mesh>
    {/* light: warm lamp on the desk, cool moon through the window at night, day fill */}
    <mesh position={[DESK[0] + 0.8, 4.4, DESK[2] - 2]}><sphereGeometry args={[0.45, 16, 12]} /><meshBasicMaterial color={new THREE.Color('#ffd28a').multiplyScalar(lamp > 0.1 ? 1.6 : 0.6)} /></mesh>
    {lamp > 0.05 && <pointLight position={[DESK[0] + 0.8, 5.5, DESK[2] - 2]} color="#ffc27a" intensity={70 * lamp} distance={26} decay={1.8} />}
    <pointLight position={[0, 9, 5]} color={night ? '#a9b8ff' : '#fff1dd'} intensity={night ? 210 : 150} distance={34} decay={1.8} />
    {night && <spotLight position={[0, 9.3, -12]} target-position={[-4, 0, 4]} color="#b9c6ff" intensity={220} angle={0.5} penumbra={0.6} distance={40} />}
  </group>;
};

// ---------------------------------------------------------------- hatchery nursery
const eggColTex = (c: string) => canvasTex(`nEgg-${c}`, 128, 128, (g, w, h) => {
  g.fillStyle = c; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc((i * 37) % w, (i * 59) % h, 3 + (i % 4) * 2, 0, Math.PI * 2); g.fill(); }
});
export const EGG_COLS = ['#e8c48a', '#2f9e94', '#cf6a44'];
export const ColorEgg: React.FC<{p: [number, number, number]; col: string; s?: number; rot?: number}> = ({p, col, s = 1, rot = 0}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({map: eggColTex(col), roughness: 0.35}), [col]);
  return <mesh material={m} position={add(p, [0, 1.0 * s, 0])} scale={[0.75 * s, 1.0 * s, 0.75 * s]} rotation={[0, 0, rot]} castShadow><sphereGeometry args={[1, 24, 18]} /></mesh>;
};
const Nest: React.FC<{p: [number, number, number]; s?: number}> = ({p, s = 1}) => <group position={p} scale={s}>
  <mesh position={[0, 0.35, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[1.0, 0.42, 10, 20]} /><meshStandardMaterial color="#a8763e" roughness={0.95} /></mesh>
  <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[1.0, 0.8, 0.3, 20]} /><meshStandardMaterial color="#d9b25e" roughness={0.95} /></mesh>
</group>;
export const NEST_ROWS = [-8, 0, 8].flatMap((z, row) => [-16, -8, 0, 8, 16].map((x, i) => ({x, z, col: EGG_COLS[(row * 5 + i) % EGG_COLS.length]})));
export const Nursery: React.FC = () => {
  const M = useMemo(() => {
    const fl = plankTex('nFloor', '#e6c08e'); fl.wrapS = fl.wrapT = THREE.RepeatWrapping; fl.repeat.set(5, 4);
    return {floor: new THREE.MeshStandardMaterial({map: fl, roughness: 0.8}), wall: new THREE.MeshStandardMaterial({map: wallTex('nWall2', '#eed6b8'), roughness: 0.9, side: THREE.DoubleSide}),
      ped: new THREE.MeshStandardMaterial({color: '#e8d5b8', roughness: 0.7}), win: new THREE.MeshBasicMaterial({color: new THREE.Color('#fff2d0').multiplyScalar(0.8)}),
      trim: new THREE.MeshStandardMaterial({color: '#b24a32', roughness: 0.6}), banner: new THREE.MeshStandardMaterial({color: '#2f7f86', roughness: 0.7})};
  }, []);
  const N = NURSERY;
  return <group position={N as any}>
    <mesh material={M.floor} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[50, 36]} /></mesh>
    <mesh material={M.wall} position={[0, 9, -18]}><planeGeometry args={[50, 18]} /></mesh>
    <mesh material={M.wall} position={[0, 9, 18]} rotation={[0, Math.PI, 0]}><planeGeometry args={[50, 18]} /></mesh>
    {[-1, 1].map((s) => <mesh key={s} material={M.wall} position={[s * 25, 9, 0]} rotation={[0, -s * Math.PI / 2, 0]}><planeGeometry args={[36, 18]} /></mesh>)}
    <mesh material={M.wall} position={[0, 18, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[50, 36]} /></mesh>
    {[-15, -5, 5, 15].map((x) => <group key={x}>
      <mesh material={M.win} position={[x, 10, -17.9]}><planeGeometry args={[5, 8]} /></mesh>
      <mesh material={M.win} position={[x, 14, -17.9]}><circleGeometry args={[2.5, 24, 0, Math.PI]} /></mesh>
      <mesh material={M.trim} position={[x, 5.8, -17.8]}><boxGeometry args={[6, 0.5, 0.4]} /></mesh>
    </group>)}
    {[-20, -10, 0, 10, 20].map((x, i) => <mesh key={x} material={M.banner} position={[x, 16.2, -17.7]}><coneGeometry args={[1.4, 3, 3]} /></mesh>)}
    {NEST_ROWS.map(({x, z}, i) => <group key={i}>
      <mesh material={M.ped} position={[x, 1.2, z]} castShadow><cylinderGeometry args={[1.6, 1.9, 2.4, 20]} /></mesh>
      <Nest p={[x, 2.4, z]} />
    </group>)}
    <pointLight position={[0, 15, 6]} color="#fff1dd" intensity={70} distance={60} decay={1.6} />
    <pointLight position={[0, 10, -12]} color="#ffe2b0" intensity={35} distance={40} decay={1.6} />
  </group>;
};

// ---------------------------------------------------------------- the old vault (the mayor's family locked the last black dragon away)
export const Vault: React.FC<{t: number}> = ({t}) => {
  const M = useMemo(() => {
    const s = stoneWall(); s.wrapS = s.wrapT = THREE.RepeatWrapping; s.repeat.set(4, 2);
    return {wall: new THREE.MeshStandardMaterial({map: s, roughness: 0.9, side: THREE.DoubleSide}), iron: new THREE.MeshStandardMaterial({color: '#4a4a55', roughness: 0.4, metalness: 0.6}),
      chain: new THREE.MeshStandardMaterial({color: '#8a8a95', roughness: 0.35, metalness: 0.7}), gold: new THREE.MeshStandardMaterial({color: '#ffc845', roughness: 0.3, metalness: 0.5}),
      crest: new THREE.MeshStandardMaterial({color: '#a8304f', roughness: 0.5}), flame: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffb04a').multiplyScalar(1.6)})};
  }, []);
  const V = VAULT;
  return <group position={V as any}>
    <mesh material={M.wall} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[16, 40]} /></mesh>
    {[-1, 1].map((s) => <mesh key={s} material={M.wall} position={[s * 8, 6.5, 0]} rotation={[0, -s * Math.PI / 2, 0]}><planeGeometry args={[40, 13]} /></mesh>)}
    <mesh material={M.wall} position={[0, 13, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[16, 40]} /></mesh>
    <mesh material={M.wall} position={[0, 6.5, -20]}><planeGeometry args={[16, 13]} /></mesh>
    <pointLight position={[0, 9, 4]} color="#ffcf9a" intensity={160} distance={34} decay={1.5} />
    {/* the door: iron, rivets, red crest, crossed chains, giant padlock */}
    <mesh material={M.iron} position={[0, 5, -19.6]} castShadow><boxGeometry args={[9, 10, 0.6]} /></mesh>
    {Array.from({length: 18}, (_, i) => <mesh key={i} material={M.chain} position={[-4 + (i % 6) * 1.6, 1 + Math.floor(i / 6) * 4, -19.2]}><sphereGeometry args={[0.18, 8, 6]} /></mesh>)}
    <mesh material={M.crest} position={[0, 7.2, -19.25]}><cylinderGeometry args={[1.3, 1.3, 0.2, 6]} /></mesh>
    {[-1, 1].map((s) => Array.from({length: 14}, (_, i) => <mesh key={`${s}${i}`} material={M.chain} position={[s * (-4.2 + i * 0.6), 9 - i * 0.62, -19.0]} rotation={[i % 2 ? Math.PI / 2 : 0, 0, s * 0.8]}><torusGeometry args={[0.32, 0.1, 6, 12]} /></mesh>))}
    <mesh material={M.gold} position={[0, 4.6, -18.7]} castShadow><boxGeometry args={[1.8, 1.6, 0.6]} /></mesh>
    <mesh material={M.gold} position={[0, 5.7, -18.7]}><torusGeometry args={[0.6, 0.16, 8, 16, Math.PI]} /></mesh>
    {[-1, 1].map((s) => [-14, -4, 6].map((z) => <group key={`${s}${z}`} position={[s * 7.6, 6.5, z]}>
      <mesh material={M.iron}><boxGeometry args={[0.6, 1.2, 0.6]} /></mesh>
      <mesh material={M.flame} position={[0, 1.1 + Math.sin(t * 9 + z) * 0.08, 0]} scale={[0.35, 0.7 + Math.sin(t * 13 + z) * 0.1, 0.35]}><sphereGeometry args={[1, 10, 8]} /></mesh>
      <pointLight color="#ff9a4a" intensity={75} distance={18} decay={1.6} position={[-s * 0.8, 1.4, 0]} />
    </group>))}
  </group>;
};

// ---------------------------------------------------------------- props
// bread: crusty bâtards with three diagonal score cuts + flour dust, round boules with a cross cut, thin baguettes on top
const crustTex = (kind: 'batard' | 'boule' | 'baguette') => canvasTex(`crust-${kind}`, 256, 128, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9a5422'); gr.addColorStop(0.5, '#c8803a'); gr.addColorStop(1, '#9a5422');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = rng(kind.length * 11);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,236,200' : '110,58,20'},${0.08 + r() * 0.12})`; g.fillRect(r() * w, r() * h, 2 + r() * 3, 1 + r() * 2); }
  g.strokeStyle = '#f2d39a'; g.lineCap = 'round';
  if (kind === 'boule') { g.lineWidth = 10; g.beginPath(); g.moveTo(w * 0.3, h * 0.2); g.lineTo(w * 0.7, h * 0.8); g.moveTo(w * 0.7, h * 0.2); g.lineTo(w * 0.3, h * 0.8); g.stroke(); }
  else { g.lineWidth = kind === 'baguette' ? 7 : 11; for (let k = 0; k < (kind === 'baguette' ? 5 : 3); k++) { const x = w * (0.2 + k * (kind === 'baguette' ? 0.15 : 0.28)); g.beginPath(); g.moveTo(x - 14, h * 0.72); g.lineTo(x + 16, h * 0.28); g.stroke(); } }
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,250,240,0.35)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 1.5, 0, Math.PI * 2); g.fill(); }
});
export const Loaves: React.FC<{p: [number, number, number]; n?: number; rows?: number; done?: number; rotY?: number}> = ({p, n = 6, rows = 4, done = 1, rotY = 0}) => {
  const G = useMemo(() => ({batard: rb(1.5, 0.62, 0.78, 0.3), baguette: rb(1.62, 0.34, 0.34, 0.16)}), []);
  const M = useMemo(() => ({
    batard: new THREE.MeshStandardMaterial({map: crustTex('batard'), roughness: 0.75}), boule: new THREE.MeshStandardMaterial({map: crustTex('boule'), roughness: 0.75}),
    baguette: new THREE.MeshStandardMaterial({map: crustTex('baguette'), roughness: 0.75}), raw: new THREE.MeshStandardMaterial({color: '#efe2c6', roughness: 0.9}),
    wood: new THREE.MeshStandardMaterial({color: '#8a5a34', roughness: 0.8}),
  }), []);
  return <group position={p} rotation={[0, rotY, 0]}>
    {Array.from({length: rows}, (_, r) => <group key={r}>
      <mesh material={M.wood} position={[0, r * 1.3 + 0.1, 0]}><boxGeometry args={[n * 1.7, 0.2, 1.2]} /></mesh>
      {Array.from({length: n}, (_, i) => { const raw = (r * n + i) / (rows * n) >= done, x = (i - (n - 1) / 2) * 1.7, y = r * 1.3 + 0.2;
        if (r === rows - 1) return <group key={i}>{[-0.22, 0.22].map((dz) => <mesh key={dz} geometry={G.baguette} material={raw ? M.raw : M.baguette} position={[x, y + 0.17, dz]} rotation={[0, 0.06 * (i % 2 ? 1 : -1), 0]} castShadow />)}</group>;
        if ((i + r) % 3 === 1) return <mesh key={i} material={raw ? M.raw : M.boule} position={[x, y + 0.26, 0]} scale={[0.62, 0.36, 0.5]} rotation={[-Math.PI / 2, 0, 0]} castShadow><sphereGeometry args={[1, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>;
        return <mesh key={i} geometry={G.batard} material={raw ? M.raw : M.batard} position={[x, y + 0.31, 0]} rotation={[0, 0.08 * (i % 2 ? 1 : -1), 0]} castShadow />; })}
    </group>)}
    {[-1, 1].map((s) => <mesh key={s} material={M.wood} position={[s * n * 0.87, rows * 0.65, 0]}><boxGeometry args={[0.25, rows * 1.3 + 0.2, 1.2]} /></mesh>)}
  </group>;
};
export const Cake: React.FC<{p: [number, number, number]; candles: number; lit?: boolean; t?: number; s?: number}> = ({p, candles, lit = true, t = 0, s = 1}) => {
  const flame = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color('#ffc04a').multiplyScalar(1.6)}), []);
  return <group position={p} scale={s}>
    <mesh position={[0, 0.5, 0]} castShadow><cylinderGeometry args={[1.3, 1.3, 1.0, 28]} /><meshStandardMaterial color="#f4e2c4" roughness={0.6} /></mesh>
    <mesh position={[0, 1.02, 0]}><cylinderGeometry args={[1.32, 1.32, 0.08, 28]} /><meshStandardMaterial color="#c4573a" roughness={0.5} /></mesh>
    {Array.from({length: candles}, (_, i) => { const a = (i / candles) * Math.PI * 2, r = candles > 1 ? 0.9 : 0;
      return <group key={i} position={[Math.sin(a) * r, 1.05, Math.cos(a) * r]}>
        <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.06, 0.06, 0.6, 8]} /><meshStandardMaterial color={['#f4ecd8', '#2f7f86'][i % 2]} /></mesh>
        {lit && <mesh material={flame} position={[0, 0.72 + Math.sin(t * 12 + i) * 0.02, 0]} scale={[0.07, 0.14, 0.07]}><sphereGeometry args={[1, 8, 6]} /></mesh>}
      </group>; })}
    {lit && <pointLight color="#ffb35a" intensity={2} distance={5} position={[0, 2, 0]} />}
  </group>;
};
// glass shards flying out from p along +z (local), starting at t0
export const Shards: React.FC<{p: [number, number, number]; t: number; t0: number; n?: number; rotY?: number; spread?: number}> = ({p, t, t0, n = 26, rotY = 0, spread = 3}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({color: '#dff2ff', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.85, side: THREE.DoubleSide}), []);
  const u = t - t0; if (u < 0) return null;
  return <group position={p} rotation={[0, rotY, 0]}>
    {Array.from({length: n}, (_, i) => { const a = Math.sin(i * 12.9) * 0.5, b = Math.sin(i * 7.7) * 0.5, sp = 6 + (i % 5) * 2;
      return <mesh key={i} material={m} position={[a * spread + a * sp * u, b * spread * 0.6 + sp * 0.3 * u - 9 * u * u, sp * u]} rotation={[u * (4 + i), u * (3 + i % 3), i]} scale={0.25 + (i % 4) * 0.12}>
        <circleGeometry args={[1, 3]} /></mesh>; })}
  </group>;
};
// the thing behind the mountains: one giant slit eye that opens (open 0..1)
export const GiantEye: React.FC<{p: [number, number, number]; s: number; open: number; rotY?: number; rotX?: number; col?: string}> = ({p, s, open, rotY = 0, rotX = 0, col = '#ffb02a'}) => {
  const M = useMemo(() => ({iris: new THREE.MeshBasicMaterial({color: new THREE.Color(col).multiplyScalar(1.5), fog: false}), pupil: new THREE.MeshBasicMaterial({color: '#120a10', fog: false}),
    glow: new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: 0.25, depthWrite: false, fog: false})}), [col]);
  return <group position={p} rotation={[rotX, rotY, 0]} scale={s}>
    <mesh material={M.glow} scale={[2.6, 1.6 * Math.max(0.05, open), 1]}><circleGeometry args={[1, 32]} /></mesh>
    <mesh material={M.iris} position={[0, 0, 0.01]} scale={[1.6, 1.0 * Math.max(0.03, open), 1]}><circleGeometry args={[1, 40]} /></mesh>
    <mesh material={M.pupil} position={[0, 0, 0.02]} scale={[0.22, 0.95 * Math.max(0.03, open), 1]}><circleGeometry args={[1, 24]} /></mesh>
  </group>;
};
// sepia "100 years ago" painting for the tower screen
export const oldPaintingTex = () => canvasTex('dOldPaint', 1024, 704, (g, w, h) => {
  g.fillStyle = '#d9b77a'; g.fillRect(0, 0, w, h);
  const gr = g.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, 620); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(70,40,10,0.55)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#a88450'; g.beginPath(); g.moveTo(0, 520); for (let x = 0; x <= w; x += 64) g.lineTo(x, 470 + Math.sin(x * 0.02) * 40); g.lineTo(w, h); g.lineTo(0, h); g.fill();
  g.fillStyle = '#7a5a30'; for (let i = 0; i < 12; i++) { const x = 80 + i * 75, hh = 40 + (i % 3) * 18; g.fillRect(x, 560 - hh, 46, hh); g.beginPath(); g.moveTo(x - 6, 560 - hh); g.lineTo(x + 23, 530 - hh); g.lineTo(x + 52, 560 - hh); g.fill(); }
  // the black dragon over the town, wings spread
  g.fillStyle = '#1c140e'; g.beginPath();
  g.moveTo(512, 300); g.quadraticCurveTo(300, 120, 120, 200); g.quadraticCurveTo(250, 240, 300, 330); g.quadraticCurveTo(420, 330, 470, 380);
  g.lineTo(512, 470); g.lineTo(554, 380); g.quadraticCurveTo(604, 330, 724, 330); g.quadraticCurveTo(774, 240, 904, 200); g.quadraticCurveTo(724, 120, 512, 300); g.fill();
  g.beginPath(); g.arc(512, 270, 46, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffcf3a'; for (const x of [494, 530]) { g.beginPath(); g.ellipse(x, 266, 9, 6, 0, 0, Math.PI * 2); g.fill(); }
  g.font = '900 78px Georgia, serif'; g.textAlign = 'center'; g.fillStyle = '#3a2410'; g.fillText('100 YEARS AGO', w / 2, 120);
  g.strokeStyle = '#5a3a18'; g.lineWidth = 22; g.strokeRect(11, 11, w - 22, h - 22);
});
