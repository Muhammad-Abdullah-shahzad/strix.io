import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {canvasTex, rng} from './tex';

// A kid's bedroom at night, built in code. Interior: x -13..13, z -11..11, height 14. Window in the back wall (z = -11).
// Placed far from the city so only the night sky shows through the window.
export const ROOM: [number, number, number] = [3000, 0, 0];
export const BED_TOP = 2.95;
export const WINDOW: [number, number, number] = [2, 7.3, -11];

const rep = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(x, y); c.needsUpdate = true; return c; };
const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({roughness: 0.8, ...o});
const woodTex = () => canvasTex('planks', 256, 256, (g, w, h) => {
  const r = rng(31);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = ['#d19a66', '#c98f5c', '#d7a472', '#c48a57'][i]; g.fillRect(0, i * 64, w, 64);
    g.fillStyle = 'rgba(90,55,30,0.35)'; g.fillRect(0, i * 64, w, 3); g.fillRect(40 + r() * 170, i * 64, 3, 64);
    g.strokeStyle = 'rgba(120,75,40,0.18)'; g.lineWidth = 2;
    for (let k = 0; k < 3; k++) { const y = i * 64 + 14 + k * 17; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + 5, 170, y - 5, w, y); g.stroke(); }
  }
});
const paperTex = () => canvasTex('wallpaper', 128, 128, (g, w, h) => {
  g.fillStyle = '#a9c9f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#b9d5f7'; for (let i = 0; i < 4; i++) g.fillRect(i * 32, 0, 14, h);
  g.fillStyle = '#ffffff'; for (const [x, y] of [[24, 30], [88, 94]]) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
});
const rugTex = () => canvasTex('rug', 256, 192, (g, w, h) => {
  g.fillStyle = '#ff7ab8'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = '#ffb020'; g.fillRect(20, 20, w - 40, h - 40);
  g.fillStyle = '#ff5a6e'; for (let i = 0; i < 5; i++) g.fillRect(40 + i * 40, 34, 18, h - 68);
});
const blanketTex = () => canvasTex('blanket', 128, 128, (g, w, h) => {
  g.fillStyle = '#3b82f6'; g.fillRect(0, 0, w, h); g.fillStyle = '#6ea6ff'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 32, w, 10);
  g.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(16 + i * 32, 22 + j * 32, 3, 0, Math.PI * 2); g.fill(); }
});
const posterTex = (k: number) => canvasTex(`poster-${k}`, 192, 256, (g, w, h) => {
  g.fillStyle = k ? '#1b2a6b' : '#ffe9a6'; g.fillRect(0, 0, w, h);
  if (k) { g.fillStyle = '#ffffff'; const r = rng(3); for (let i = 0; i < 40; i++) g.fillRect(r() * w, r() * h, 3, 3);
    g.fillStyle = '#ff5a6e'; g.beginPath(); g.moveTo(96, 50); g.lineTo(128, 150); g.lineTo(64, 150); g.fill(); g.fillStyle = '#f4f4f0'; g.fillRect(72, 110, 48, 80); g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(80, 190); g.lineTo(96, 235); g.lineTo(112, 190); g.fill(); }
  else { g.fillStyle = '#ff8a3d'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 34 : 78; g.lineTo(96 + Math.cos(a) * rr, 128 + Math.sin(a) * rr); } g.fill(); }
});
const blockTex = () => canvasTex('nightBlock', 64, 128, (g, w, h) => {
  g.fillStyle = '#1b2a6b'; g.fillRect(0, 0, w, h); const r = rng(8);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { g.fillStyle = r() < 0.4 ? '#ffd27a' : '#2b3f8f'; g.fillRect(6 + x * 15, 6 + y * 15, 9, 10); }
});

const Box = ({p, s, m, cast = true}: {p: number[]; s: number[]; m: THREE.Material; cast?: boolean}) =>
  <mesh position={p as any} scale={s as any} material={m} castShadow={cast} receiveShadow><boxGeometry /></mesh>;

export const Room: React.FC<{lamp?: number; red?: number}> = ({lamp = 1, red = 0}) => {
  const M = useMemo(() => ({
    floor: std({map: rep(woodTex(), 4, 3.5)}), wall: std({map: rep(paperTex(), 6, 3.5), roughness: 0.95}), white: std({color: '#f4f5f8'}),
    wood: std({color: '#a9744f'}), woodDark: std({color: '#8a5a3c'}), sheet: std({color: '#fafafa'}), blanket: std({map: rep(blanketTex(), 3, 3)}),
    rug: std({map: rugTex(), roughness: 1}), curtain: std({color: '#19a9b0', roughness: 0.9}), dark: std({color: '#3a4566'}),
    shade: new THREE.MeshBasicMaterial({color: new THREE.Color(1.25, 1.04, 0.74)}),
    posters: [0, 1].map((k) => std({map: posterTex(k)})), block: new THREE.MeshBasicMaterial({map: rep(blockTex(), 2, 2)}),
    screen: new THREE.MeshBasicMaterial({color: new THREE.Color(0.5, 0.9, 1.4)}),
  }), []);
  const G = useMemo(() => ({pillow: new RoundedBoxGeometry(5.6, 0.9, 2.4, 3, 0.4), soft: new RoundedBoxGeometry(1, 1, 1, 3, 0.12)}), []);
  const books = useMemo(() => { const r = rng(12); return Array.from({length: 13}, (_, i) => ({h: 1.5 + r() * 0.7, c: ['#ff5a6e', '#19c3c9', '#8a5cf6', '#ffb020', '#2fbf71', '#3b82f6'][Math.floor(r() * 6)], z: -4.2 + i * 0.52})); }, []);
  const [wx, wy] = WINDOW;
  return (
    <group position={ROOM}>
      {/* shell: floor, ceiling, walls; the back wall is four pieces around the window */}
      <Box p={[0, -0.2, 0]} s={[26, 0.4, 22]} m={M.floor} cast={false} /><Box p={[0, 14.2, 0]} s={[26, 0.4, 22]} m={M.white} cast={false} />
      <Box p={[-13.2, 7, 0]} s={[0.4, 14, 22]} m={M.wall} /><Box p={[13.2, 7, 0]} s={[0.4, 14, 22]} m={M.wall} /><Box p={[0, 7, 11.2]} s={[26, 14, 0.4]} m={M.wall} />
      <Box p={[(-13 + wx - 3.5) / 2, 7, -11.2]} s={[wx - 3.5 + 13, 14, 0.4]} m={M.wall} /><Box p={[(13 + wx + 3.5) / 2, 7, -11.2]} s={[13 - wx - 3.5, 14, 0.4]} m={M.wall} />
      <Box p={[wx, (wy - 3.1) / 2, -11.2]} s={[7, wy - 3.1, 0.4]} m={M.wall} /><Box p={[wx, (14 + wy + 3.1) / 2, -11.2]} s={[7, 14 - wy - 3.1, 0.4]} m={M.wall} />
      {[[-12.95, 0.5, 0, 0.12, 1, 22], [12.95, 0.5, 0, 0.12, 1, 22], [0, 0.5, -10.95, 26, 1, 0.12]].map((a, i) => <Box key={i} p={a.slice(0, 3)} s={a.slice(3)} m={M.white} cast={false} />)}
      {/* window: frame, cross bars, sill, curtains on a rod */}
      {[[wx, wy + 3.25, 7.6, 0.4], [wx, wy - 3.25, 7.6, 0.4], [wx - 3.6, wy, 0.4, 6.9], [wx + 3.6, wy, 0.4, 6.9], [wx, wy, 0.22, 6.5], [wx, wy + 0.6, 7, 0.22]].map(([x, y, w, h], i) =>
        <Box key={i} p={[x, y, -10.95]} s={[w, h, 0.5]} m={M.white} />)}
      <Box p={[wx, wy - 3.6, -10.5]} s={[8.4, 0.3, 1.2]} m={M.white} />
      <mesh position={[wx, wy + 4.3, -10.4]} rotation={[0, 0, Math.PI / 2]} material={M.dark}><cylinderGeometry args={[0.14, 0.14, 12.5, 8]} /></mesh>
      {[-1, 1].map((s) => [0, 1, 2, 3].map((i) => <mesh key={`${s}${i}`} position={[wx + s * (3.9 + i * 0.62), wy - 0.3, -10.35]} material={M.curtain} castShadow>
        <cylinderGeometry args={[0.36, 0.42, 9.2, 10]} /></mesh>))}
      {/* city blocks far outside the window */}
      {[[-30, 20, -150, 26, 60], [4, 14, -170, 30, 44], [34, 26, -160, 24, 72], [60, 12, -140, 28, 40], [-58, 16, -165, 30, 50]].map(([x, y, z, w, h], i) =>
        <mesh key={i} position={[x, y, z]} material={M.block}><boxGeometry args={[w, h, 4]} /></mesh>)}
      {/* bed along the left wall, head at the back */}
      <Box p={[-8.5, 0.8, -3.5]} s={[8, 1.6, 13.4]} m={M.wood} /><Box p={[-8.5, 3.4, -10.4]} s={[8, 6, 0.6]} m={M.woodDark} />
      <mesh position={[-8.5, 2.25, -3.5]} scale={[7.6, 1.3, 13]} geometry={G.soft} material={M.sheet} castShadow receiveShadow />
      <mesh position={[-8.5, 2.5, -1.2]} scale={[7.9, 1.1, 8.6]} geometry={G.soft} material={M.blanket} castShadow receiveShadow />
      <mesh position={[-8.5, 3.3, -8.6]} geometry={G.pillow} material={M.sheet} castShadow />
      {/* nightstand + lamp */}
      <Box p={[-2.7, 1.5, -9.4]} s={[2.8, 3, 2.6]} m={M.wood} /><Box p={[-2.7, 2.1, -8.05]} s={[2.2, 0.8, 0.1]} m={M.woodDark} />
      <mesh position={[-2.7, 3.5, -9.4]} material={M.dark}><cylinderGeometry args={[0.16, 0.5, 1, 10]} /></mesh>
      <mesh position={[-2.7, 4.7, -9.4]} material={lamp > 0.5 ? M.shade : M.white}><cylinderGeometry args={[0.7, 1.1, 1.5, 14]} /></mesh>
      {/* rug, toy blocks */}
      <Box p={[2.5, 0.06, 1.5]} s={[11, 0.12, 8]} m={M.rug} cast={false} />
      {[[6, '#ff5a6e', 0.3], [7.4, '#3b82f6', -0.4], [6.6, '#ffb020', 0.9]].map(([x, c, r], i) =>
        <mesh key={i} position={[x as number, i === 2 ? 1.75 : 0.65, 5.2 + (i === 1 ? 0.9 : 0)]} rotation={[0, r as number, 0]} castShadow><boxGeometry args={[1.1, 1.1, 1.1]} /><meshStandardMaterial color={c as string} roughness={0.6} /></mesh>)}
      {/* desk, chair, screen, shelf with books on the right wall */}
      <Box p={[10.8, 3.5, -3]} s={[4, 0.35, 9]} m={M.wood} />{[[9.2, -7.2], [12.5, -7.2], [9.2, 1.2], [12.5, 1.2]].map(([x, z], i) => <Box key={i} p={[x, 1.75, z]} s={[0.35, 3.5, 0.35]} m={M.woodDark} />)}
      <Box p={[11.9, 5.2, -3]} s={[0.25, 2.4, 3.8]} m={M.dark} /><mesh position={[11.75, 5.2, -3]} rotation={[0, -Math.PI / 2, 0]} material={M.screen}><planeGeometry args={[3.4, 2]} /></mesh>
      <Box p={[11.9, 3.9, -3]} s={[0.8, 0.5, 1.2]} m={M.dark} />
      <Box p={[7.6, 2, -3]} s={[2.4, 0.4, 2.4]} m={M.curtain} /><Box p={[6.5, 3.6, -3]} s={[0.3, 3.6, 2.4]} m={M.curtain} />
      <Box p={[12.3, 9.2, -1.2]} s={[1.6, 0.25, 8]} m={M.wood} />
      {books.map((b, i) => <mesh key={i} position={[12.3, 9.33 + b.h / 2, b.z]} castShadow><boxGeometry args={[1.2, b.h, 0.42]} /><meshStandardMaterial color={b.c} roughness={0.7} /></mesh>)}
      {/* posters above the bed */}
      {[0, 1].map((k) => <group key={k} position={[-12.92, 8.6, -7.6 + k * 5]} rotation={[0, Math.PI / 2, 0]}>
        <mesh material={M.white}><boxGeometry args={[3.6, 4.7, 0.12]} /></mesh><mesh position={[0, 0, 0.08]} material={M.posters[k]}><planeGeometry args={[3.2, 4.3]} /></mesh></group>)}
      {/* practical lights: the bedside lamp and the red glow that comes in through the window */}
      <pointLight position={[-2.7, 5, -9.2]} color="#ffc98a" intensity={150 * lamp} distance={46} decay={2} />
      <pointLight position={[wx, wy, -9.4]} color="#ff2a3c" intensity={260 * red} distance={50} decay={2} />
    </group>
  );
};
