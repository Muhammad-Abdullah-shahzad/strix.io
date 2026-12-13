import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {canvasTex, rng, shade} from './tex';
import {Avatar, Look} from './Avatar';

// Props and sets for video 2 ("a new body every birthday"). All built in code, world scale (avatar 5.2 tall).
const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({roughness: 0.6, ...o});
const rb = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r);
const label = (g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, col: string) => {
  g.font = `900 ${px}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y);
};
const rep = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(x, y); c.needsUpdate = true; return c; };
const Box = ({p, s, m, cast = true, r}: {p: number[]; s: number[]; m: THREE.Material | THREE.Material[]; cast?: boolean; r?: number[]}) =>
  <mesh position={p as any} scale={s as any} rotation={(r ?? [0, 0, 0]) as any} material={m} castShadow={cast} receiveShadow><boxGeometry /></mesh>;

// =====================================================================================================
// DOG (dad): blocky golden retriever, ~3.4 tall at the head. Faces +z. walk = gait phase, bark 0..1 opens the jaw, wag = tail.
// =====================================================================================================
const dogFace = (mood: 'happy' | 'sad' | 'bark') => canvasTex(`dogFace-${mood}`, 256, 256, (g, w, h) => {
  g.fillStyle = '#e0a458'; g.fillRect(0, 0, w, h);
  for (const x of [70, 186]) { g.fillStyle = '#2a2423'; g.beginPath(); g.ellipse(x, 100, 18, 24, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 5, 92, 6, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = '#7a4a26'; g.lineWidth = 8; g.lineCap = 'round';
  const tilt = mood === 'sad' ? 10 : 0;
  g.beginPath(); g.moveTo(48, 60 - tilt); g.lineTo(92, 56 + tilt); g.stroke(); g.beginPath(); g.moveTo(164, 56 + tilt); g.lineTo(208, 60 - tilt); g.stroke();
});
export const Dog: React.FC<{p: [number, number, number]; rotY?: number; walk?: number; bark?: number; wag?: number; mood?: 'happy' | 'sad' | 'bark'; tie?: string; badge?: string; brief?: boolean; paw?: number}> =
  ({p, rotY = 0, walk, bark = 0, wag = 0, mood = 'happy', tie = '#3b82f6', badge, brief = false, paw = 0}) => {
    const M = useMemo(() => ({
      fur: std({color: '#e0a458', roughness: 0.8}), dark: std({color: '#c98a43', roughness: 0.8}), nose: std({color: '#2a2423', roughness: 0.3}),
      tongue: std({color: '#ee7f93'}), mouth: std({color: '#5a2a2a'}), tie: std({color: tie}), brief: std({color: '#6b3f22', roughness: 0.5}), gold: std({color: '#ffc845', metalness: 0.4, roughness: 0.3}),
    }), [tie]);
    const faceM = useMemo(() => std({map: dogFace(mood), roughness: 0.8}), [mood]);
    const G = useMemo(() => ({body: rb(1.7, 1.6, 3.2, 0.35), head: rb(1.5, 1.4, 1.35, 0.3), snout: rb(0.85, 0.55, 0.8, 0.15), jaw: rb(0.75, 0.25, 0.7, 0.1), leg: rb(0.5, 1.5, 0.5, 0.15), ear: rb(0.36, 0.9, 0.18, 0.1)}), []);
    const s = walk !== undefined ? Math.sin(walk * Math.PI * 2) * 0.5 : 0;
    const badgeM = useMemo(() => badge ? std({map: canvasTex(`dogBadge-${badge}`, 256, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e23b4e'; g.fillRect(0, 0, w, 34); label(g, 'HELLO I AM', w / 2, 18, 22, '#fff'); label(g, badge, w / 2, 84, 58, '#1f2433'); })}) : null, [badge]);
    return <group position={p} rotation={[0, rotY, 0]}>
      <group position={[0, Math.abs(Math.cos((walk ?? 0) * Math.PI * 2)) * 0.06, 0]}>
        <mesh position={[0, 2.0, 0]} geometry={G.body} material={M.fur} castShadow receiveShadow />
        {[[-0.55, 1.2, 1], [0.55, 1.2, -1], [-0.55, -1.2, -1], [0.55, -1.2, 1]].map(([x, z, k], i) =>
          <group key={i} position={[x, 1.45, z]} rotation={[i === 0 && paw ? -paw * 1.2 : s * k, 0, 0]}><mesh position={[0, -0.7, 0]} geometry={G.leg} material={M.fur} castShadow /></group>)}
        <group position={[0, 2.5, -1.55]} rotation={[0.7 + Math.sin(wag * 30) * 0.05, Math.sin(wag * 18) * 0.6, 0]}><mesh position={[0, 0.55, 0]} material={M.dark} castShadow><cylinderGeometry args={[0.14, 0.22, 1.3, 8]} /></mesh></group>
        {/* head */}
        <group position={[0, 3.15, 1.75]} rotation={[-bark * 0.25, 0, 0]}>
          <mesh geometry={G.head} material={[M.fur, M.fur, M.fur, M.fur, faceM, M.fur]} castShadow />
          <mesh position={[0, -0.25, 0.9]} geometry={G.snout} material={M.fur} castShadow />
          <mesh position={[0, -0.16, 1.32]} material={M.nose}><boxGeometry args={[0.3, 0.2, 0.1]} /></mesh>
          <group position={[0, -0.5, 0.6]} rotation={[bark * 0.7, 0, 0]}>
            <mesh position={[0, -0.05, 0.35]} geometry={G.jaw} material={M.fur} />
            {bark > 0.2 && <><mesh position={[0, 0.08, 0.35]} material={M.mouth}><boxGeometry args={[0.6, 0.06, 0.6]} /></mesh><mesh position={[0, 0.12, 0.45]} material={M.tongue}><boxGeometry args={[0.32, 0.06, 0.4]} /></mesh></>}
          </group>
          {[-1, 1].map((k) => <mesh key={k} position={[k * 0.82, 0.05, -0.1]} rotation={[0, 0, k * (0.25 + Math.sin(wag * 12) * 0.05)]} geometry={G.ear} material={M.dark} castShadow />)}
          {brief && <group position={[0, -0.55, 1.15]}><mesh position={[0, -0.9, 0.1]} material={M.brief} castShadow><boxGeometry args={[1.5, 1.1, 0.4]} /></mesh><mesh position={[0, -0.25, 0.1]} material={M.gold}><boxGeometry args={[0.5, 0.12, 0.18]} /></mesh></group>}
        </group>
        {/* collar, tie and badge */}
        <mesh position={[0, 2.75, 1.38]} rotation={[0.3, 0, 0]} material={M.tie}><boxGeometry args={[1.6, 0.25, 0.25]} /></mesh>
        <mesh position={[0, 2.1, 1.62]} rotation={[0.18, 0, 0]} material={M.tie} castShadow><boxGeometry args={[0.36, 1.1, 0.08]} /></mesh>
        {badgeM && <mesh position={[0.86, 2.3, 0.6]} rotation={[0, Math.PI / 2, 0]} material={badgeM}><planeGeometry args={[1.0, 0.5]} /></mesh>}
      </group>
    </group>;
  };

// =====================================================================================================
// HAMSTER MAYOR: ~1.6 tall, top hat and a red sash. Faces +z.
// =====================================================================================================
export const Hamster: React.FC<{p: [number, number, number]; rotY?: number; t: number; scale?: number}> = ({p, rotY = 0, t, scale = 1}) => {
  const M = useMemo(() => ({fur: std({color: '#e8b27a', roughness: 0.85}), belly: std({color: '#f7e2c4', roughness: 0.85}), pink: std({color: '#f2a1a8'}), eye: std({color: '#1f1b1a', roughness: 0.2}),
    hat: std({color: '#1f2433', roughness: 0.4}), sash: std({color: '#e23b4e'}), gold: std({color: '#ffc845', metalness: 0.4, roughness: 0.3})}), []);
  return <group position={p} rotation={[0, rotY, 0]} scale={scale}>
    <group position={[0, Math.abs(Math.sin(t * 6)) * 0.08, 0]}>
      <mesh position={[0, 0.75, 0]} scale={[0.8, 0.78, 0.72]} material={M.fur} castShadow><sphereGeometry args={[1, 24, 18]} /></mesh>
      <mesh position={[0, 0.62, 0.34]} scale={[0.55, 0.55, 0.42]} material={M.belly}><sphereGeometry args={[1, 20, 14]} /></mesh>
      {[-1, 1].map((k) => <React.Fragment key={k}>
        <mesh position={[k * 0.45, 1.42, 0.05]} scale={[0.2, 0.22, 0.1]} material={M.pink}><sphereGeometry args={[1, 12, 8]} /></mesh>
        <mesh position={[k * 0.27, 1.02, 0.6]} material={M.eye}><sphereGeometry args={[0.08, 12, 8]} /></mesh>
        <mesh position={[k * 0.42, 0.82, 0.5]} scale={[0.2, 0.15, 0.1]} material={M.pink}><sphereGeometry args={[1, 10, 8]} /></mesh>
      </React.Fragment>)}
      <mesh position={[0, 0.88, 0.72]} material={M.pink}><sphereGeometry args={[0.07, 10, 8]} /></mesh>
      <mesh position={[0, 0.7, 0.05]} rotation={[0, 0, -0.75]} scale={[1, 1, 1]} material={M.sash}><torusGeometry args={[0.7, 0.07, 6, 24]} /></mesh>
      <mesh position={[0.22, 0.45, 0.62]} material={M.gold}><cylinderGeometry args={[0.1, 0.1, 0.05, 12]} /></mesh>
      <mesh position={[0, 1.58, 0]} material={M.hat} castShadow><cylinderGeometry args={[0.28, 0.3, 0.55, 18]} /></mesh>
      <mesh position={[0, 1.31, 0]} material={M.hat}><cylinderGeometry args={[0.48, 0.48, 0.05, 20]} /></mesh>
      <mesh position={[0, 1.4, 0]} material={M.sash}><cylinderGeometry args={[0.305, 0.305, 0.1, 18]} /></mesh>
    </group>
  </group>;
};

// =====================================================================================================
// SMALL PROPS
// =====================================================================================================
export const Teacup: React.FC<{p: [number, number, number]; s?: number}> = ({p, s = 1}) => {
  const M = useMemo(() => ({c: std({color: '#ffffff', roughness: 0.3}), t: std({color: '#a8643a'}), pink: std({color: '#ff7ab8'})}), []);
  return <group position={p} scale={s}>
    <mesh position={[0, 0.2, 0]} material={M.c}><cylinderGeometry args={[0.28, 0.2, 0.4, 16]} /></mesh>
    <mesh position={[0, 0.38, 0]} material={M.t}><cylinderGeometry args={[0.25, 0.25, 0.02, 16]} /></mesh>
    <mesh position={[0.3, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.c}><torusGeometry args={[0.1, 0.03, 6, 12]} /></mesh>
    <mesh position={[0, 0.02, 0]} material={M.pink}><cylinderGeometry args={[0.4, 0.4, 0.04, 18]} /></mesh>
  </group>;
};
export const Teddy: React.FC<{p: [number, number, number]; rot?: [number, number, number]; s?: number}> = ({p, rot = [0, 0, 0], s = 1}) => {
  const M = useMemo(() => ({f: std({color: '#b5793f', roughness: 0.9}), l: std({color: '#e2b07c', roughness: 0.9}), e: std({color: '#1f1b1a'}), bow: std({color: '#ff5a8a'})}), []);
  return <group position={p} rotation={rot} scale={s}>
    <mesh position={[0, 0.5, 0]} scale={[0.42, 0.5, 0.36]} material={M.f}><sphereGeometry args={[1, 16, 12]} /></mesh>
    <mesh position={[0, 1.18, 0]} scale={[0.36, 0.34, 0.32]} material={M.f}><sphereGeometry args={[1, 16, 12]} /></mesh>
    <mesh position={[0, 1.1, 0.27]} scale={[0.14, 0.11, 0.1]} material={M.l}><sphereGeometry args={[1, 12, 8]} /></mesh>
    {[-1, 1].map((k) => <React.Fragment key={k}>
      <mesh position={[k * 0.26, 1.46, 0]} material={M.f}><sphereGeometry args={[0.12, 10, 8]} /></mesh>
      <mesh position={[k * 0.12, 1.24, 0.28]} material={M.e}><sphereGeometry args={[0.04, 8, 6]} /></mesh>
      <mesh position={[k * 0.4, 0.62, 0.05]} scale={[0.14, 0.26, 0.14]} material={M.f}><sphereGeometry args={[1, 10, 8]} /></mesh>
      <mesh position={[k * 0.2, 0.1, 0.1]} scale={[0.15, 0.12, 0.2]} material={M.f}><sphereGeometry args={[1, 10, 8]} /></mesh>
    </React.Fragment>)}
    <mesh position={[0, 0.88, 0.25]} rotation={[0, 0, Math.PI / 4]} material={M.bow}><boxGeometry args={[0.16, 0.16, 0.06]} /></mesh>
  </group>;
};
export const Mic: React.FC<{p: [number, number, number]; rot?: [number, number, number]; col?: string}> = ({p, rot = [0, 0, 0], col = '#e23b4e'}) => {
  const M = useMemo(() => ({b: std({color: '#22242b', roughness: 0.4}), h: std({color: '#9aa3b5', metalness: 0.5, roughness: 0.3}), c: std({color: col})}), [col]);
  return <group position={p} rotation={rot}>
    <mesh position={[0, 0.5, 0]} material={M.b}><cylinderGeometry args={[0.08, 0.1, 1, 10]} /></mesh>
    <mesh position={[0, 1.1, 0]} material={M.h}><sphereGeometry args={[0.2, 14, 10]} /></mesh>
    <mesh position={[0, 0.78, 0]} material={M.c}><boxGeometry args={[0.3, 0.26, 0.3]} /></mesh>
  </group>;
};
export const TVCamera: React.FC<{p: [number, number, number]; rot?: [number, number, number]}> = ({p, rot = [0, 0, 0]}) => {
  const M = useMemo(() => ({b: std({color: '#2b3246', roughness: 0.4}), l: std({color: '#111318', roughness: 0.1}), r: new THREE.MeshBasicMaterial({color: new THREE.Color(1.4, 0.15, 0.15)})}), []);
  return <group position={p} rotation={rot}>
    <mesh material={M.b} castShadow><boxGeometry args={[0.9, 0.9, 1.9]} /></mesh>
    <mesh position={[0, 0, 1.15]} rotation={[Math.PI / 2, 0, 0]} material={M.l}><cylinderGeometry args={[0.32, 0.36, 0.5, 18]} /></mesh>
    <mesh position={[0, 0.6, 0.2]} material={M.b}><boxGeometry args={[0.2, 0.3, 1.2]} /></mesh>
    <mesh position={[0.35, 0.3, 0.9]} material={M.r}><sphereGeometry args={[0.07, 8, 6]} /></mesh>
  </group>;
};
// sign on a stick, held up (text drawn big)
export const Sign: React.FC<{p: [number, number, number]; text: string; col?: string; rot?: [number, number, number]}> = ({p, text, col = '#ffe94a', rot = [0, 0, 0]}) => {
  const m = useMemo(() => std({map: canvasTex(`sign-${text}-${col}`, 512, 320, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.strokeStyle = '#1f2433'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14); label(g, text, w / 2, h / 2 + 6, text.length > 6 ? 84 : 110, '#1f2433'); })}), [text, col]);
  const wood = useMemo(() => std({color: '#a9744f'}), []);
  return <group position={p} rotation={rot}>
    <mesh position={[0, 1.2, 0]} material={wood}><boxGeometry args={[0.16, 2.4, 0.16]} /></mesh>
    <mesh position={[0, 2.9, 0.1]} material={[wood, wood, wood, wood, m, wood]} castShadow><boxGeometry args={[2.6, 1.6, 0.08]} /></mesh>
  </group>;
};
export const Cupcake: React.FC<{p: [number, number, number]; t: number; text?: string}> = ({p, t, text}) => {
  const flag = useMemo(() => text ? new THREE.MeshBasicMaterial({map: canvasTex(`cakeFlag-${text}`, 256, 160, (g, w, h) => { g.fillStyle = '#ffe94a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e23b4e'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12); label(g, text, w / 2, h / 2 + 6, 120, '#e23b4e'); }), side: THREE.DoubleSide}) : null, [text]);
  const M = useMemo(() => ({cup: std({color: '#ff7ab8'}), icing: std({color: '#fff1f6', roughness: 0.4}), cherry: std({color: '#e23b4e', roughness: 0.3}), candle: std({color: '#3b82f6'}),
    flame: new THREE.SpriteMaterial({map: canvasTex('candleFlame', 64, 96, (g, w, h) => { const gr = g.createRadialGradient(32, 60, 2, 32, 52, 32); gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.5, 'rgba(255,180,60,0.8)'); gr.addColorStop(1, 'rgba(255,120,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})}), []);
  return <group position={p}>
    <mesh position={[0, 0.3, 0]} material={M.cup}><cylinderGeometry args={[0.5, 0.38, 0.6, 18]} /></mesh>
    <mesh position={[0, 0.72, 0]} scale={[1, 0.65, 1]} material={M.icing}><sphereGeometry args={[0.55, 18, 12]} /></mesh>
    <mesh position={[0, 1.2, 0]} material={M.candle}><cylinderGeometry args={[0.06, 0.06, 0.6, 8]} /></mesh>
    <sprite material={M.flame} position={[0, 1.65 + Math.sin(t * 20) * 0.02, 0]} scale={[0.35, 0.5, 1]} />
    <pointLight position={[0, 1.7, 0.3]} color="#ffb060" intensity={6} distance={6} decay={2} />
    {flag && <><mesh position={[0.45, 1.25, 0]} material={M.candle}><cylinderGeometry args={[0.025, 0.025, 1.1, 6]} /></mesh>
      <mesh position={[0.82, 1.6, 0.05]} material={flag}><planeGeometry args={[0.72, 0.45]} /></mesh></>}
  </group>;
};
export const BusStop: React.FC<{p: [number, number, number]; rotY?: number}> = ({p, rotY = 0}) => {
  const M = useMemo(() => ({f: std({color: '#2b3246', roughness: 0.4}), g: std({color: '#bfe6ff', transparent: true, opacity: 0.35, roughness: 0.1}), r: std({color: '#19c3c9'}),
    sign: std({map: canvasTex('busStopSign', 256, 256, (g, w, h) => { g.fillStyle = '#19c3c9'; g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill(); label(g, 'BUS', 128, 132, 86, '#ffffff'); })})}), []);
  return <group position={p} rotation={[0, rotY, 0]}>
    {[[-4, -1.4], [4, -1.4]].map(([x, z], i) => <Box key={i} p={[x, 4, z]} s={[0.25, 8, 0.25]} m={M.f} />)}
    <Box p={[0, 8.1, 0]} s={[9, 0.3, 3.4]} m={M.r} />
    <mesh position={[0, 4, -1.55]} material={M.g}><planeGeometry args={[8, 7.6]} /></mesh>
    <Box p={[0, 1.4, -1]} s={[6, 0.3, 1]} m={M.f} />
    <Box p={[5.4, 4, 0]} s={[0.18, 8, 0.18]} m={M.f} />
    <mesh position={[5.4, 8.6, 0.1]} material={M.sign}><circleGeometry args={[1, 32]} /></mesh>
  </group>;
};

// a plain front door on a wall facing +x (put it against a building face at |x| = FRONT - 0.2)
export const Door: React.FC<{p: [number, number, number]; rotY?: number; col?: string}> = ({p, rotY = Math.PI / 2, col = '#3b82f6'}) => {
  const M = useMemo(() => ({d: std({color: col, roughness: 0.5}), f: std({color: '#f4f4f0'}), k: std({color: '#ffc845', metalness: 0.5, roughness: 0.3})}), [col]);
  return <group position={p} rotation={[0, rotY, 0]}>
    <Box p={[0, 4.6, 0]} s={[5.2, 9.4, 0.3]} m={M.f} /><Box p={[0, 4.4, 0.2]} s={[4.4, 8.6, 0.25]} m={M.d} />
    {[[0, 6.6], [0, 2.6]].map(([x, y], i) => <Box key={i} p={[x, y, 0.36]} s={[3.4, 2.8, 0.06]} m={M.f} cast={false} />)}
    <mesh position={[1.6, 4.4, 0.45]} material={M.k}><sphereGeometry args={[0.28, 14, 10]} /></mesh>
  </group>;
};

// =====================================================================================================
// BATHROOM with a mirror. Interior x -9..9, z -8..8, height 13. Mirror in the back wall (z = -8), centre (0, 7.6), 6 wide x 5 tall.
// The "reflection" is a mirrored copy of the room behind the glass (z -8..-24); put the reflected avatar there (z = -16 - z_real).
// =====================================================================================================
export const BATH: [number, number, number] = [3000, 0, -1000];
export const MIRROR = {y: 6.4, w: 6, h: 5};
const tileTex = () => canvasTex('bathTiles', 128, 128, (g, w, h) => { g.fillStyle = '#9fd3d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#78b4b3'; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(10, 10, 30, 6); });
const floorTex = () => canvasTex('bathFloor', 128, 128, (g, w, h) => { g.fillStyle = '#f2f4f8'; g.fillRect(0, 0, w, h); g.fillStyle = '#3b4a6b'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); });
const glassTex = () => canvasTex('mirrorGlass', 256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.moveTo(30, h); g.lineTo(120, 0); g.lineTo(160, 0); g.lineTo(70, h); g.fill(); g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(140, h); g.lineTo(220, 0); g.lineTo(236, 0); g.lineTo(156, h); g.fill(); });
const RoomHalf: React.FC<{mirror: 1 | -1}> = ({mirror}) => {                // the room (mirror = 1) or its reflection behind the glass (mirror = -1)
  const M = useMemo(() => ({tile: std({map: rep(tileTex(), 7, 5), roughness: 0.35}), floor: std({map: rep(floorTex(), 6, 6), roughness: 0.4}), white: std({color: '#ffffff', roughness: 0.3}),
    wood: std({color: '#a9744f'}), towel: std({color: '#ff7ab8', roughness: 0.9}), tap: std({color: '#c9d0de', metalness: 0.6, roughness: 0.25}), ceil: std({color: '#f7f8fb'}), plant: std({color: '#3fbf52'}), pot: std({color: '#c96f47'})}), []);
  const z = (v: number) => (mirror === 1 ? v : -16 - v);
  return <group>
    <Box p={[0, -0.2, z(0)]} s={[18, 0.4, 16]} m={M.floor} cast={false} /><Box p={[0, 13.2, z(0)]} s={[18, 0.4, 16]} m={M.ceil} cast={false} />
    <Box p={[-9.2, 6.5, z(0)]} s={[0.4, 13, 16]} m={M.tile} /><Box p={[9.2, 6.5, z(0)]} s={[0.4, 13, 16]} m={M.tile} /><Box p={[0, 6.5, z(8.2)]} s={[18, 13, 0.4]} m={M.tile} />
    {/* sink cabinet under the mirror */}
    <Box p={[0, 1.8, z(-6.6)]} s={[6.4, 3.6, 2.6]} m={M.wood} /><Box p={[0, 3.75, z(-6.6)]} s={[6.8, 0.3, 2.8]} m={M.white} />
    <mesh position={[0, 3.8, z(-6.4)]} material={M.white}><cylinderGeometry args={[1.1, 0.9, 0.3, 20]} /></mesh>
    <mesh position={[0, 4.4, z(-7.6)]} material={M.tap}><boxGeometry args={[0.25, 0.9, 0.25]} /></mesh>
    {/* towel rail + towel, a plant, a toothbrush cup */}
    <Box p={[7.5, 6.6, z(-7.8)]} s={[2.6, 0.12, 0.2]} m={M.tap} /><Box p={[7.5, 5.4, z(-7.7)]} s={[2.2, 2.4, 0.14]} m={M.towel} />
    <mesh position={[-7.5, 0.7, z(-6.8)]} material={M.pot}><cylinderGeometry args={[0.8, 0.6, 1.4, 14]} /></mesh>
    {[0, 1, 2].map((i) => <mesh key={i} position={[-7.5 + (i - 1) * 0.4, 2.2 + i * 0.15, z(-6.8)]} scale={[0.4, 1.1, 0.4]} material={M.plant}><sphereGeometry args={[1, 10, 8]} /></mesh>)}
    <mesh position={[2.2, 4.25, z(-7.2)]} material={M.towel}><cylinderGeometry args={[0.22, 0.2, 0.6, 12]} /></mesh>
    <pointLight position={[0, 11.5, z(-2)]} color="#fff6e6" intensity={70} distance={30} decay={2} />
  </group>;
};
export const Bathroom: React.FC<{reflection?: React.ReactNode; knock?: number}> = ({reflection, knock = 0}) => {
  const M = useMemo(() => ({tile: std({map: rep(tileTex(), 7, 5), roughness: 0.35}), frame: std({color: '#f4f4f0', roughness: 0.3}),
    glass: new THREE.MeshBasicMaterial({map: glassTex(), transparent: true, depthWrite: false}),
    ring: new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, depthWrite: false, side: THREE.DoubleSide}), light: new THREE.MeshBasicMaterial({color: new THREE.Color(1.2, 1.15, 1.0)})}), []);
  const {y, w, h} = MIRROR;
  M.ring.opacity = knock > 0 && knock < 1 ? 0.7 * (1 - knock) : 0;
  return <group position={BATH}>
    <RoomHalf mirror={1} /><RoomHalf mirror={-1} />
    {/* back wall around the mirror opening */}
    <Box p={[-(9 + w / 2) / 2 - w / 4, 6.5, -8.2]} s={[9 - w / 2, 13, 0.4]} m={M.tile} /><Box p={[(9 + w / 2) / 2 + w / 4, 6.5, -8.2]} s={[9 - w / 2, 13, 0.4]} m={M.tile} />
    <Box p={[0, (y - h / 2) / 2, -8.2]} s={[w, y - h / 2, 0.4]} m={M.tile} /><Box p={[0, (13 + y + h / 2) / 2, -8.2]} s={[w, 13 - y - h / 2, 0.4]} m={M.tile} />
    {/* frame, glass sheen, a light bar above */}
    {[[0, y + h / 2 + 0.2, w + 0.8, 0.4], [0, y - h / 2 - 0.2, w + 0.8, 0.4], [-w / 2 - 0.2, y, 0.4, h], [w / 2 + 0.2, y, 0.4, h]].map(([x, yy, ww, hh], i) => <Box key={i} p={[x, yy, -7.95]} s={[ww, hh, 0.3]} m={M.frame} />)}
    <mesh position={[0, y, -8.0]} material={M.glass}><planeGeometry args={[w, h]} /></mesh>
    {knock > 0 && knock < 1 && <mesh position={[0.6, y + 0.4, -7.98]} scale={[0.3 + knock * 2.4, 0.3 + knock * 2.4, 1]} material={M.ring}><ringGeometry args={[0.8, 1, 32]} /></mesh>}
    <Box p={[0, y + h / 2 + 1.0, -7.7]} s={[w - 1, 0.3, 0.3]} m={M.light} cast={false} />
    {reflection}
  </group>;
};

// =====================================================================================================
// BODY BANK HALL. Long hall along -z: x -20..20, z +10..-130, height 28. Two rows of glass tubes (x = ±12), every 10 units from z = 0 to -100.
// Each tube holds a sleeping body. At z = -120 the golden tube of BODY 0 (empty) on a dais. Screens on the side walls. Free-standing mirrors on pivots.
// =====================================================================================================
export const BANK: [number, number, number] = [-3000, 0, -3000];
export const TUBE_ZS = Array.from({length: 11}, (_, i) => -i * 10);
export const GOLD_TUBE: [number, number, number] = [0, 0, -120];
export const HALL_MIRRORS = [[-6, -15], [6, -25], [-6, -45], [6, -55], [-6, -75], [6, -85], [-4.5, -104], [4.5, -104]] as [number, number][];   // x, z (local)
const tubeLabel = (n: number | string, gold = false) => canvasTex(`tubeLabel-${n}-${gold}`, 512, 160, (g, w, h) => {
  g.fillStyle = gold ? '#3a2a00' : '#0b1433'; g.fillRect(0, 0, w, h); g.strokeStyle = gold ? '#ffc845' : '#5ff2ff'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  if (gold) { label(g, 'BODY 0', w / 2, 58, 64, '#ffd75a'); label(g, 'PROPERTY OF THE FOUNDER', w / 2, 120, 32, '#ffe9a6'); }
  else label(g, `No. ${n}`, w / 2, h / 2 + 4, 78, '#5ff2ff');
});
export const bankScreen = (red: boolean) => canvasTex(`bankScreen-${red}`, 1024, 576, (g, w, h) => {
  g.fillStyle = red ? '#2a0610' : '#0b1433'; g.fillRect(0, 0, w, h); g.fillStyle = red ? '#ff2743' : '#19c3c9'; g.fillRect(0, 0, w, 110);
  label(g, red ? 'ALERT' : 'BODY BANK', w / 2, 58, 70, '#ffffff');
  if (red) { label(g, 'BODY ZERO', w / 2, 260, 130, '#ff5468'); label(g, 'ORIGINAL OWNER RETURNED', w / 2, 410, 58, '#ffffff'); }
  else { label(g, 'BODIES READY', w / 2, 250, 90, '#5ff2ff'); label(g, '10,000', w / 2, 400, 120, '#ffffff'); }
});
const floorGlow = () => canvasTex('bankFloor', 256, 256, (g, w, h) => { g.fillStyle = '#1b2350'; g.fillRect(0, 0, w, h); g.fillStyle = '#26306a'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); g.fillStyle = '#3fd8ff'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); });
const panelTex = () => canvasTex('bankWall', 128, 256, (g, w, h) => { g.fillStyle = '#2a3770'; g.fillRect(0, 0, w, h); g.fillStyle = '#334390'; g.fillRect(6, 6, w - 12, h - 12); g.fillStyle = '#5ff2ff'; g.fillRect(0, h - 12, w, 4); });
export const SLEEPERS: Look[] = [];                                                  // filled by the composition with crowd looks
export const BodyBankHall: React.FC<{t: number; red?: number; sleepers: Look[]; mirrorTurn?: number; target?: [number, number]; mirrorFill?: (i: number) => React.ReactNode; hideMirror?: number}> =
  ({t, red = 0, sleepers, mirrorTurn = 0, target = [0, -108], mirrorFill, hideMirror = -1}) => {
    const M = useMemo(() => ({floor: std({map: rep(floorGlow(), 10, 35), roughness: 0.35}), wall: std({map: rep(panelTex(), 35, 1), roughness: 0.5}), ceil: std({color: '#151c42'}),
      glass: new THREE.MeshStandardMaterial({color: '#bff2ff', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide}),
      goldGlass: new THREE.MeshStandardMaterial({color: '#ffe9a6', transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide}),
      metal: std({color: '#9aa3b5', metalness: 0.5, roughness: 0.3}), gold: std({color: '#ffc845', metalness: 0.5, roughness: 0.3}),
      cyan: new THREE.MeshBasicMaterial({color: new THREE.Color(0.35, 1.0, 1.2)}), goldGlow: new THREE.MeshBasicMaterial({color: new THREE.Color(1.3, 1.0, 0.4)}), redGlow: new THREE.MeshBasicMaterial({color: new THREE.Color(1.3, 0.1, 0.15)}),
      frame: std({color: '#cfd5e0', metalness: 0.4, roughness: 0.3}), mback: std({color: '#3a4566', metalness: 0.3, roughness: 0.25}), mglass: new THREE.MeshBasicMaterial({map: glassTex(), transparent: true, depthWrite: false}),
      screens: [false, true].map((r) => new THREE.MeshBasicMaterial({map: bankScreen(r), color: new THREE.Color(0.85, 0.85, 0.85)}))}), []);
    const labels = useMemo(() => TUBE_ZS.flatMap((z, i) => [-1, 1].map((s) => new THREE.MeshBasicMaterial({map: tubeLabel(1000 + i * 437 + (s > 0 ? 211 : 0)), color: new THREE.Color(0.8, 0.8, 0.8)}))), []);
    const goldLabel = useMemo(() => new THREE.MeshBasicMaterial({map: tubeLabel(0, true), color: new THREE.Color(0.9, 0.9, 0.9)}), []);
    const strip = red > 0.5 ? M.redGlow : M.cyan;
    const Tube: React.FC<{x: number; z: number; k: number}> = ({x, z, k}) => <group position={[x, 0, z]}>
      <mesh position={[0, 0.5, 0]} material={M.metal} castShadow><cylinderGeometry args={[2.6, 2.8, 1, 24]} /></mesh>
      <mesh position={[0, 0.98, 0]} material={strip}><torusGeometry args={[2.45, 0.08, 6, 32]} /></mesh>
      <Avatar L={sleepers[k % sleepers.length]} position={[0, 1.6 + Math.sin(t * 1.2 + k) * 0.15, 0]} rotY={x > 0 ? -Math.PI / 2 : Math.PI / 2} face="sleep" phase={k}
        pose={{armL: [0.05, -0.12], armR: [0.05, 0.12], headTilt: 0.12}} />
      <mesh position={[0, 4.9, 0]} material={M.glass}><cylinderGeometry args={[2.3, 2.3, 7.8, 28, 1, true]} /></mesh>
      <mesh position={[0, 9.1, 0]} material={M.metal} castShadow><cylinderGeometry args={[2.7, 2.6, 0.9, 24]} /></mesh>
      <mesh position={[0, 8.55, 0]} material={strip}><torusGeometry args={[2.35, 0.06, 6, 32]} /></mesh>
      <mesh position={[x > 0 ? -2.75 : 2.75, 10.4, 0]} rotation={[0, x > 0 ? -Math.PI / 2 : Math.PI / 2, 0]} material={labels[k % labels.length]}><planeGeometry args={[3.2, 1.0]} /></mesh>
      <pointLight position={[0, 5, 0]} color={red > 0.5 ? '#ff3040' : '#5fe8ff'} intensity={12} distance={9} decay={2} />
    </group>;
    return <group position={BANK}>
      <Box p={[0, -0.2, -60]} s={[40, 0.4, 140]} m={M.floor} cast={false} /><Box p={[0, 28.2, -60]} s={[40, 0.4, 140]} m={M.ceil} cast={false} />
      <Box p={[-20.2, 14, -60]} s={[0.4, 28, 140]} m={M.wall} /><Box p={[20.2, 14, -60]} s={[0.4, 28, 140]} m={M.wall} /><Box p={[0, 14, -130.2]} s={[40, 28, 0.4]} m={M.wall} /><Box p={[0, 14, 10.2]} s={[40, 28, 0.4]} m={M.wall} />
      {[-1, 1].map((s) => <React.Fragment key={s}><Box p={[s * 19.9, 0.6, -60]} s={[0.2, 0.3, 140]} m={strip} cast={false} /><Box p={[s * 19.9, 27.4, -60]} s={[0.2, 0.3, 140]} m={strip} cast={false} /></React.Fragment>)}
      {TUBE_ZS.map((z, i) => [-1, 1].map((s) => <Tube key={`${i}${s}`} x={s * 12} z={z} k={i * 2 + (s > 0 ? 1 : 0)} />))}
      {/* side screens */}
      {[-30, -70, -100].map((z) => [-1, 1].map((s) => <mesh key={`${z}${s}`} position={[s * 19.95, 16, z]} rotation={[0, -s * Math.PI / 2, 0]} material={M.screens[red > 0.5 ? 1 : 0]}><planeGeometry args={[14, 7.9]} /></mesh>))}
      <mesh position={[0, 19, -129.9]} material={M.screens[red > 0.5 ? 1 : 0]}><planeGeometry args={[22, 12.4]} /></mesh>
      {/* the golden tube of body zero, empty, on a dais */}
      <group position={GOLD_TUBE}>
        <mesh position={[0, 0.6, 0]} material={M.gold} castShadow receiveShadow><cylinderGeometry args={[5, 5.4, 1.2, 32]} /></mesh>
        <mesh position={[0, 1.3, 0]} material={M.gold} castShadow><cylinderGeometry args={[3.1, 3.3, 0.6, 28]} /></mesh>
        <mesh position={[0, 5.5, 0]} material={M.goldGlass}><cylinderGeometry args={[2.9, 2.9, 8.2, 28, 1, true]} /></mesh>
        <mesh position={[0, 9.9, 0]} material={M.gold} castShadow><cylinderGeometry args={[3.3, 3.1, 0.8, 28]} /></mesh>
        <mesh position={[0, 9.4, 0]} material={M.goldGlow}><torusGeometry args={[2.95, 0.08, 6, 32]} /></mesh>
        <mesh position={[0, 3.1, 3.05]} rotation={[-0.15, 0, 0]} material={goldLabel}><planeGeometry args={[4.2, 1.31]} /></mesh>
        <pointLight position={[0, 6, 0]} color="#ffd36b" intensity={40} distance={16} decay={2} />
      </group>
      {/* free-standing mirrors: each swings from facing across the hall to facing the target point */}
      {HALL_MIRRORS.map(([x, z], i) => {
        if (i === hideMirror) return null;
        const a0 = x > 0 ? -Math.PI / 2 : Math.PI / 2, a1 = Math.atan2(target[0] - x, target[1] - z);
        const k = Math.min(1, Math.max(0, mirrorTurn * 1.4 - i * 0.05));
        return <group key={i} position={[x, 0, z]} rotation={[0, a0 + (((a1 - a0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * k, 0]}>
          <Box p={[0, 0.3, 0]} s={[3.6, 0.6, 1.6]} m={M.frame} />
          {[-1.85, 1.85].map((xx) => <Box key={xx} p={[xx, 4.9, 0]} s={[0.3, 9, 0.5]} m={M.frame} />)}
          <Box p={[0, 9.5, 0]} s={[4, 0.3, 0.5]} m={M.frame} />
          <Box p={[0, 4.9, -0.45]} s={[3.4, 8.8, 0.1]} m={M.mback} cast={false} />
          {mirrorFill && <group position={[0, 0.6, -0.15]} scale={0.95}>{mirrorFill(i)}</group>}
          <mesh position={[0, 4.9, 0.2]} material={M.mglass}><planeGeometry args={[3.4, 8.8]} /></mesh>
        </group>;
      })}
      <pointLight position={[0, 20, -20]} color="#9fb8ff" intensity={300} distance={80} decay={2} />
      <pointLight position={[0, 20, -80]} color="#9fb8ff" intensity={300} distance={80} decay={2} />
    </group>;
  };

// =====================================================================================================
// BEAMS: night, the Body Bank tower top sends glowing arcs to the houses. grow 0..1
// =====================================================================================================
export const Beams: React.FC<{from: [number, number, number]; targets: [number, number, number][]; grow: number; t: number}> = ({from, targets, grow, t}) => {
  const curves = useMemo(() => targets.map((p) => new THREE.QuadraticBezierCurve3(new THREE.Vector3(...from), new THREE.Vector3((from[0] + p[0]) / 2, from[1] + 60, (from[2] + p[2]) / 2), new THREE.Vector3(...p))), [targets.length]);
  const geos = useMemo(() => curves.map((c) => new THREE.TubeGeometry(c, 80, 0.55, 8, false)), [curves]);
  const mats = useMemo(() => targets.map((_, i) => new THREE.MeshBasicMaterial({color: new THREE.Color(...[[0.95, 0.45, 1.0], [0.35, 0.9, 1.0], [1.0, 0.85, 0.3]][i % 3] as [number, number, number]), transparent: true, opacity: 0.9, depthWrite: false, fog: false})), [targets.length]);
  return <group>{geos.map((g, i) => { const k = Math.max(0, Math.min(1, grow * 1.6 - (i % 5) * 0.12)); g.setDrawRange(0, Math.floor(k * 80) * 8 * 6);
    return <mesh key={i} geometry={g} material={mats[i]} />; })}</group>;
};

// =====================================================================================================
// DREAM STAGE: Noah's daydream (firefighter, athlete, robot). Purple-pink space with sparkles, a cloud to stand on.
// =====================================================================================================
export const DREAM: [number, number, number] = [0, 0, 6000];
const dreamSky = () => canvasTex('dreamSky', 512, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5b3fbf'); gr.addColorStop(0.5, '#c06bd6'); gr.addColorStop(1, '#ffb3d1'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = rng(12); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; const s = 1 + r() * 3; g.fillRect(r() * w, r() * h * 0.7, s, s); } });
export const DreamStage: React.FC<{t: number}> = ({t}) => {
  const M = useMemo(() => ({sky: new THREE.MeshBasicMaterial({map: dreamSky(), side: THREE.BackSide, fog: false}), cloud: std({color: '#ffffff', roughness: 1, emissive: '#ffd6f0', emissiveIntensity: 0.35}),
    star: new THREE.SpriteMaterial({map: canvasTex('dreamStar', 64, 64, (g, w, h) => { g.fillStyle = '#fff6b0'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 12 : 30; g.lineTo(32 + Math.cos(a) * rr, 32 + Math.sin(a) * rr); } g.fill(); }), transparent: true, depthWrite: false, fog: false})}), []);
  const stars = useMemo(() => { const r = rng(4); return Array.from({length: 24}, () => [(r() - 0.5) * 30, 3 + r() * 16, -6 - r() * 20, 0.6 + r() * 1.2, r() * 6]); }, []);
  return <group position={DREAM}>
    <mesh material={M.sky}><sphereGeometry args={[200, 32, 16]} /></mesh>
    {[[0, -0.6, 0, 3.2], [3, -1, 0.6, 2.4], [-3, -1, 0.4, 2.5], [1.4, -1.2, -1.6, 2.2], [-1.6, -1.1, -1.4, 2.3]].map(([x, y, z, s], i) => <mesh key={i} position={[x, y, z]} scale={[s, s * 0.55, s]} material={M.cloud}><icosahedronGeometry args={[1, 3]} /></mesh>)}
    {stars.map(([x, y, z, s, ph], i) => <sprite key={i} material={M.star} position={[x, y + Math.sin(t * 2 + ph) * 0.3, z]} scale={[s * (0.8 + 0.2 * Math.sin(t * 5 + ph)), s * (0.8 + 0.2 * Math.sin(t * 5 + ph)), 1]} />)}
    <pointLight position={[3, 8, 8]} color="#fff0f8" intensity={150} distance={40} decay={2} />
  </group>;
};
