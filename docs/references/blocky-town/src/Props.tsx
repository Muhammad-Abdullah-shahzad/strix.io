import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {canvasTex, rng, shade} from './tex';
import {TOWER_Z} from './City';

const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({roughness: 0.6, ...o});
const glow = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({color: new THREE.Color(r, g, b)});
const label = (g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, col: string) => {
  g.font = `900 ${px}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y);
};

// =====================================================================================================
// THE POWER WHEEL — a giant game-show wheel standing in the plaza in front of the tower, facing the street.
// 100 slots. Slot 0 is the blank one. Rotate it with `angle` (radians); slotAngle(i) puts slot i under the pointer.
// Labels run along each wedge near the rim, so a rim close-up (camera ~30 away, looking at R - 7.5) shows the
// pointer at the top and the label in the upper half, clear of the caption line.
// =====================================================================================================
export const WHEEL = {pos: [0, 0, TOWER_Z + 66] as [number, number, number], R: 32, hubY: 44, slots: 100};
export const slotAngle = (i: number, turns = 0) => ((i + 0.5) / WHEEL.slots) * Math.PI * 2 + turns * Math.PI * 2;
export const POWERS = ['FLY', 'FIRE', 'SPEED', 'STRONG', 'INVISIBLE', 'RAIN', 'ICE', 'JUMP', 'GLOW', 'MAGNET', 'FLOWERS', 'PIGEONS', 'SHRINK', 'GIANT', 'X-RAY', 'SPARKS', 'BOUNCE', 'WIND', 'ECHO', 'STICKY'];
export const slotPower = (i: number) => (i <= 5 || i >= 95) ? POWERS[(i * 3 + 11) % POWERS.length] : POWERS[(i * 7) % POWERS.length];      // slots 40 / 43 / 46 = FLY / FIRE / SPEED; the blank slot 0 gets its own neighbours (not slot 40's)
const WEDGE = ['#ff4f6d', '#ffb020', '#19c3c9', '#8a5cf6', '#2fbf71', '#3b82f6', '#ff7ab8', '#ff8a3d'];
const wheelTex = () => canvasTex('wheelFace3', 2048, 2048, (g, w, h) => {
  const c = w / 2, R = w / 2 - 4, n = WHEEL.slots, d = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 + i * d, a1 = a0 + d;                  // clockwise from the top, as seen from the front
    g.fillStyle = i === 0 ? '#f4f4f0' : WEDGE[i % WEDGE.length];
    g.beginPath(); g.moveTo(c, c); g.arc(c, c, R, a0, a1); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3; g.stroke();
    if (i === 0) continue;
    g.save(); g.translate(c, c); g.rotate(a0 + d / 2);                // text runs along the wedge, reading outward
    label(g, slotPower(i), R * 0.8, 1, 37, '#ffffff');
    g.restore();
  }
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(c, c, R * 0.3, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ff4fa3'; g.beginPath(); g.arc(c, c, R * 0.27, 0, Math.PI * 2); g.fill();
  label(g, 'POWER', c, c - 120, 110, '#ffffff'); label(g, 'WHEEL', c, c + 130, 110, '#ffffff');
});
// the same face smeared around the hub: shown while the wheel spins fast (stands in for motion blur)
const wheelBlurTex = () => canvasTex('wheelBlur', 1024, 1024, (g, w, h) => {
  const src = wheelTex().image as HTMLCanvasElement, n = 30;
  for (let k = 0; k < n; k++) { g.globalAlpha = 1 / (k + 1); g.save(); g.translate(w / 2, h / 2); g.rotate((k / (n - 1) - 0.5) * 0.6); g.drawImage(src, -w / 2, -h / 2, w, h); g.restore(); }
  g.globalAlpha = 1;
});
// the tiny screen hidden behind the blank slot: 'a' = SLOT 0 · 'b' = SLOT 0 + REMOVE ALL POWERS · 'warn' = red warning
export const slotScreenTex = (kind: 'a' | 'b' | 'warn') => canvasTex(`slotScreen2-${kind}`, 512, 320, (g, w, h) => {
  const warn = kind === 'warn';
  g.fillStyle = warn ? '#3a0710' : '#071a2e'; g.fillRect(0, 0, w, h);
  g.strokeStyle = warn ? '#ff3048' : '#38e8ff'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  if (warn) { label(g, 'WARNING', w / 2, 66, 60, '#ff4a5e'); label(g, 'SLOT ZERO MUST', w / 2, 150, 42, '#ffffff'); label(g, 'NEVER LEAVE', w / 2, 204, 42, '#ffffff'); label(g, 'THIS TOWN', w / 2, 258, 42, '#ffffff'); }
  else { label(g, 'SLOT 0', w / 2, kind === 'a' ? 160 : 100, kind === 'a' ? 110 : 84, '#5ff2ff'); if (kind === 'b') { label(g, 'REMOVE', w / 2, 190, 52, '#ffffff'); label(g, 'ALL POWERS', w / 2, 250, 52, '#ffffff'); } }
});
// where things are (world): the lever's ball for a pull 0..1, a point on the ladder at height h, the hidden screen
export const LADDER_TILT = 0.1177;
export const leverBall = (k: number) => { const a = 0.5 - k; return [7, 4.8 + 3.4 * Math.cos(a), WHEEL.pos[2] + 22 + 3.4 * Math.sin(a)]; };
export const ladderPoint = (h: number) => [-4.2, h * Math.cos(LADDER_TILT), WHEEL.pos[2] + 10 - h * Math.sin(LADDER_TILT) + 0.9];
export const SLOT_SCREEN = [0, WHEEL.hubY + WHEEL.R * 0.6, WHEEL.pos[2] + 0.92];

export const Wheel: React.FC<{angle: number; t: number; speed?: number; night?: boolean; panel?: number; screen?: 'a' | 'b' | 'warn'; screenDim?: boolean;
  lever?: number; ladder?: boolean; ladderShake?: number; flicker?: boolean}> =
  ({angle, t, speed = 0, night = false, panel = 0, screen = 'b', screenDim = false, lever = 0, ladder = false, ladderShake = 0, flicker = false}) => {
    const {R, hubY} = WHEEL;
    const M = useMemo(() => ({
      face: std({map: wheelTex(), roughness: 0.45, emissive: '#ffffff', emissiveMap: wheelTex(), emissiveIntensity: 0.08}),
      blur: std({map: wheelBlurTex(), roughness: 0.45, emissive: '#ffffff', emissiveMap: wheelBlurTex(), emissiveIntensity: 0.08, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2}),
      gold: std({color: '#ffc845', roughness: 0.3, metalness: 0.45}), pink: std({color: '#ff4fa3', roughness: 0.4}),
      white: std({color: '#f6f7fb'}), dark: std({color: '#2b3246'}), red: std({color: '#ff3048', roughness: 0.4}),
      bulbOn: glow(1.5, 1.3, 0.9), bulbAlt: glow(1.5, 0.5, 1.0), bulbOff: std({color: '#8a7f6a'}), stage: std({color: '#1b2350', roughness: 0.35}),
      neon: glow(1.7, 0.4, 1.0), cyan: glow(0.45, 1.4, 1.7), panel: std({color: '#f4f4f0', roughness: 0.5}), metal: std({color: '#aab2c2', metalness: 0.5, roughness: 0.4}),
      screens: {a: new THREE.MeshBasicMaterial({map: slotScreenTex('a')}), b: new THREE.MeshBasicMaterial({map: slotScreenTex('b')}), warn: new THREE.MeshBasicMaterial({map: slotScreenTex('warn')})},
    }), []);
    M.face.emissiveIntensity = M.blur.emissiveIntensity = night ? 0.2 : 0.08;
    const smear = Math.min(1, Math.max(0, (Math.abs(speed) - 1.2) / 2.5));        // 0 below 1.2 rad/s, full above 3.7
    M.blur.opacity = smear;
    const sm = M.screens[screen]; sm.color.setScalar(screenDim ? 0.38 : 0.74);     // under 1.0: the text must stay readable through the glow
    const pegs = useMemo(() => {
      const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.35, 1.6, 10), M.gold, WHEEL.slots);
      for (let i = 0; i < WHEEL.slots; i++) {
        const a = (i / WHEEL.slots) * Math.PI * 2;
        im.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(a) * (R - 1.2), Math.cos(a) * (R - 1.2), 1.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1)));
      }
      im.castShadow = true; return im;
    }, []);
    const bulbs = useMemo(() => Array.from({length: 48}, (_, i) => (i / 48) * Math.PI * 2), []);
    const blink = Math.floor(t * (flicker ? 17 : 6)) % 2;
    const tick = Math.sin(angle * WHEEL.slots) * 0.16 * Math.min(1, Math.abs(speed) * 0.6);   // the pointer flicks as the pegs pass
    return (
      <group position={WHEEL.pos}>
        {/* stand: two legs in an A, cross bar, base */}
        {[-1, 1].map((s) => <mesh key={s} position={[s * 14, hubY / 2, -4]} rotation={[0, 0, s * 0.3]} material={M.pink} castShadow><boxGeometry args={[3.4, hubY + 6, 3]} /></mesh>)}
        <mesh position={[0, 3, -4]} material={M.gold} castShadow receiveShadow><boxGeometry args={[46, 6, 10]} /></mesh>
        <mesh position={[0, hubY, -3]} rotation={[Math.PI / 2, 0, 0]} material={M.gold}><cylinderGeometry args={[3, 3, 6, 24]} /></mesh>
        {/* the wheel itself */}
        <group position={[0, hubY, 0]} rotation={[0, 0, angle]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={M.white} castShadow><cylinderGeometry args={[R + 0.4, R + 0.4, 1.2, 96]} /></mesh>
          <mesh position={[0, 0, 0.8]} material={M.face}><circleGeometry args={[R, 128]} /></mesh>   {/* 0.2 in front of the rim's cap: closer flickers from far away */}
          {smear > 0.01 && <mesh position={[0, 0, 0.86]} material={M.blur} renderOrder={1}><circleGeometry args={[R, 96]} /></mesh>}
          <mesh position={[0, 0, 0.3]} material={M.gold}><torusGeometry args={[R + 0.5, 0.9, 12, 128]} /></mesh>
          <primitive object={pegs} />
          {bulbs.map((a, i) => <mesh key={i} position={[Math.sin(a) * (R + 0.5), Math.cos(a) * (R + 0.5), 1.0]} material={flicker && (i * 7 + blink * 3) % 5 === 0 ? M.bulbOff : (i + blink) % 2 ? M.bulbOn : M.bulbAlt}>
            <sphereGeometry args={[0.55, 12, 10]} /></mesh>)}
          <mesh position={[0, 0, 1.2]} rotation={[Math.PI / 2, 0, 0]} material={M.gold}><cylinderGeometry args={[1.1, 1.1, 0.9, 24]} /></mesh>
          {/* slot 0: hinged panel over the hidden screen, part way out on the blank wedge */}
          {(night || panel > 0) && <group rotation={[0, 0, -slotAngle(0)]}>
            <mesh position={[0, R * 0.6, 0.92]} material={sm}><planeGeometry args={[4.6, 2.9]} /></mesh>
            <group position={[0, R * 0.6 + 1.6, 1.02]} rotation={[-panel * 1.9, 0, 0]}>
              <mesh position={[0, -1.6, 0.06]} material={M.panel} castShadow><boxGeometry args={[5.2, 3.3, 0.12]} /></mesh>
            </group>
          </group>}
        </group>
        {/* pointer at the top */}
        <group position={[0, hubY + R + 2.2, 2.2]} rotation={[0, 0, tick]}>
          <mesh rotation={[0, 0, Math.PI]} material={M.red} castShadow><coneGeometry args={[2.2, 5, 3]} /></mesh>
          <mesh position={[0, 2.4, -0.4]} material={M.gold}><sphereGeometry args={[1.3, 16, 12]} /></mesh>
        </group>
        {/* stage in front with neon rings and the lever (pull 0..1 tips it from +z to -z) */}
        <group position={[0, 0, 26]}>
          <mesh position={[0, 1.2, 0]} material={M.stage} receiveShadow castShadow><cylinderGeometry args={[17, 18, 2.4, 64]} /></mesh>
          <mesh position={[0, 2.45, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.neon}><ringGeometry args={[15.6, 16.4, 64]} /></mesh>
          <mesh position={[0, 2.44, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.cyan}><ringGeometry args={[9, 9.4, 48]} /></mesh>
          <group position={[7, 2.4, -4]}>
            <mesh position={[0, 1.2, 0]} material={M.dark} castShadow><boxGeometry args={[2.2, 2.4, 2.2]} /></mesh>
            <mesh position={[0, 2.45, 0]} material={M.gold}><boxGeometry args={[2.5, 0.2, 2.5]} /></mesh>
            <group position={[0, 2.4, 0]} rotation={[0.5 - lever, 0, 0]}>
              <mesh position={[0, 1.6, 0]} material={M.gold} castShadow><cylinderGeometry args={[0.22, 0.22, 3.2, 10]} /></mesh>
              <mesh position={[0, 3.4, 0]} material={M.red} castShadow><sphereGeometry args={[0.72, 16, 12]} /></mesh>
            </group>
          </group>
        </group>
        {/* night: a tall ladder up to the blank slot */}
        {ladder && <group position={[-4.2, 0, 10]} rotation={[-LADDER_TILT, 0, ladderShake]}>
          {[-0.95, 0.95].map((x) => <mesh key={x} position={[x, 32.5, 0]} material={M.metal} castShadow><boxGeometry args={[0.28, 65, 0.28]} /></mesh>)}
          {Array.from({length: 32}, (_, k) => <mesh key={k} position={[0, 1.5 + k * 2, 0]} material={M.metal}><boxGeometry args={[1.9, 0.2, 0.2]} /></mesh>)}
        </group>}
        {night && <pointLight position={[0, hubY, 34]} color="#ffe6f4" intensity={420} distance={120} decay={2} />}
      </group>
    );
  };

// =====================================================================================================
// VEHICLES (front points to -z, like Car in Town.tsx)
// =====================================================================================================
const busTex = () => canvasTex('busSide', 1024, 256, (g, w, h) => {
  g.fillStyle = '#ffb020'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(0, 150, w, 26);
  for (let i = 0; i < 7; i++) { g.fillStyle = '#20304f'; g.fillRect(60 + i * 132, 30, 110, 100); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(70 + i * 132, 36, 30, 88); }
  label(g, 'CITY BUS  42', w / 2, 214, 46, '#20304f');
});
export const Bus: React.FC<{p: [number, number, number]; rot?: [number, number, number]}> = ({p, rot = [0, 0, 0]}) => {
  const M = useMemo(() => ({
    side: std({map: busTex(), roughness: 0.45}), body: std({color: '#ffb020', roughness: 0.45}), glass: std({color: '#20304f', roughness: 0.15}),
    tyre: std({color: '#22242b', roughness: 0.8}), hub: std({color: '#dfe3ea'}), head: glow(1.3, 1.25, 1.0), dark: std({color: '#2b3246'}),
  }), []);
  const g = useMemo(() => new RoundedBoxGeometry(8.6, 9, 30, 3, 0.6), []);
  return <group position={p} rotation={rot}>
    <mesh position={[0, 5.6, 0]} geometry={g} material={[M.side, M.side, M.body, M.body, M.glass, M.body]} castShadow receiveShadow />
    {[[-3.9, -10], [3.9, -10], [-3.9, 9], [3.9, 9]].map(([x, z], i) => <group key={i} position={[x, 1.6, z]} rotation={[0, 0, Math.PI / 2]}>
      <mesh material={M.tyre} castShadow><cylinderGeometry args={[1.6, 1.6, 1.3, 18]} /></mesh><mesh material={M.hub}><cylinderGeometry args={[0.8, 0.8, 1.36, 12]} /></mesh></group>)}
    {[-2.8, 2.8].map((x) => <mesh key={x} position={[x, 3.2, -15.05]} material={M.head}><boxGeometry args={[1.6, 0.9, 0.2]} /></mesh>)}
    <mesh position={[0, 8.8, -15.05]} material={M.dark}><boxGeometry args={[5.5, 1.3, 0.2]} /></mesh>
  </group>;
};
const CG = {body: new RoundedBoxGeometry(7.4, 2.7, 15, 3, 0.45), cab: new RoundedBoxGeometry(6.7, 2.6, 8.4, 3, 0.4), wheel: new THREE.CylinderGeometry(1.35, 1.35, 1.2, 18)};
const policeTex = () => canvasTex('policeSide', 512, 128, (g, w, h) => {
  g.fillStyle = '#f6f7fb'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f3c88'; g.fillRect(0, 62, w, 30); label(g, 'POLICE', w / 2, 40, 40, '#1f3c88');
});
export const PoliceCar: React.FC<{p: [number, number, number]; t: number; rotY?: number}> = ({p, t, rotY = 0}) => {
  const M = useMemo(() => ({
    side: std({map: policeTex(), roughness: 0.4}), body: std({color: '#f6f7fb', roughness: 0.4}), glass: std({color: '#1d2a4d', roughness: 0.15}),
    tyre: std({color: '#22242b', roughness: 0.8}), red: glow(2.4, 0.15, 0.2), blue: glow(0.2, 0.5, 2.6), off: std({color: '#555b6e'}),
  }), []);
  const on = Math.floor(t * 5) % 2;
  return <group position={p} rotation={[0, rotY, 0]}>
    <mesh position={[0, 2.35, 0]} geometry={CG.body} material={[M.side, M.side, M.body, M.body, M.body, M.body]} castShadow receiveShadow />
    <mesh position={[0, 4.75, 0.6]} geometry={CG.cab} material={M.glass} castShadow />
    <mesh position={[-1.3, 6.25, 0.6]} material={on ? M.red : M.off}><boxGeometry args={[2.4, 0.6, 1]} /></mesh>
    <mesh position={[1.3, 6.25, 0.6]} material={on ? M.off : M.blue}><boxGeometry args={[2.4, 0.6, 1]} /></mesh>
    {[[-3.3, -4.6], [3.3, -4.6], [-3.3, 4.6], [3.3, 4.6]].map(([x, z], i) => <mesh key={i} position={[x, 1.35, z]} rotation={[0, 0, Math.PI / 2]} geometry={CG.wheel} material={M.tyre} castShadow />)}
    <pointLight position={[0, 7.5, 0.6]} color={on ? '#ff2a3c' : '#2a6bff'} intensity={140} distance={30} decay={2} />
  </group>;
};
// a car that has been smashed: tipped over and dented (pass a colour)
export const WreckedCar: React.FC<{p: [number, number, number]; col: string; roll?: number; rotY?: number}> = ({p, col, roll = Math.PI * 0.55, rotY = 0}) => {
  const M = useMemo(() => ({body: std({color: shade(col, 0.85), roughness: 0.5}), glass: std({color: '#1d2a4d', roughness: 0.2}), tyre: std({color: '#22242b', roughness: 0.8})}), [col]);
  return <group position={p} rotation={[0, rotY, roll]}>
    <mesh position={[0, 0, 0]} scale={[1, 0.8, 1]} geometry={CG.body} material={M.body} castShadow receiveShadow />
    <mesh position={[0, 1.9, 0.6]} scale={[1, 0.55, 1]} rotation={[0.08, 0, 0.12]} geometry={CG.cab} material={M.glass} castShadow />
    {[[-3.3, -4.6], [3.3, -4.6], [-3.3, 4.6], [3.3, 4.6]].map(([x, z], i) => <mesh key={i} position={[x, -1, z]} rotation={[0, 0, Math.PI / 2]} geometry={CG.wheel} material={M.tyre} castShadow />)}
  </group>;
};

// =====================================================================================================
// SMALL THINGS
// =====================================================================================================
const cooTex = () => canvasTex('coo', 256, 160, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.strokeStyle = '#2b3246'; g.lineWidth = 8;
  g.beginPath(); g.ellipse(128, 70, 112, 58, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(70, 118); g.lineTo(54, 156); g.lineTo(104, 124); g.fill();
  label(g, 'COO!', 128, 74, 64, '#2b3246');
});
// blocky pigeon, about 1.2 tall. flap = wing angle 0..1, talk = show the COO bubble
export const Pigeon: React.FC<{p: [number, number, number]; rotY?: number; flap?: number; talk?: boolean; scale?: number; bubble?: [number, number, number]}> = ({p, rotY = 0, flap = 0, talk = false, scale = 1, bubble = [0.7, 2.3, 0]}) => {
  const M = useMemo(() => ({
    body: std({color: '#8e95a8', roughness: 0.7}), neck: std({color: '#5f7d8c', roughness: 0.5, metalness: 0.2}), wing: std({color: '#6d7387', roughness: 0.7}),
    beak: std({color: '#e8a33a'}), eye: std({color: '#ff7a2f'}), dark: std({color: '#22242b'}),
    bubble: new THREE.SpriteMaterial({map: cooTex(), transparent: true, depthWrite: false}),
  }), []);
  return <group position={p} rotation={[0, rotY, 0]} scale={scale}>
    <mesh position={[0, 0.55, 0]} scale={[0.42, 0.38, 0.62]} material={M.body} castShadow><sphereGeometry args={[1, 18, 14]} /></mesh>
    <mesh position={[0, 0.95, 0.42]} scale={[0.26, 0.28, 0.26]} material={M.neck} castShadow><sphereGeometry args={[1, 16, 12]} /></mesh>
    <mesh position={[0, 1.22, 0.5]} scale={[0.22, 0.22, 0.24]} material={M.body}><sphereGeometry args={[1, 16, 12]} /></mesh>
    <mesh position={[0, 1.18, 0.78]} rotation={[Math.PI / 2, 0, 0]} material={M.beak}><coneGeometry args={[0.07, 0.2, 8]} /></mesh>
    {[-1, 1].map((s) => <mesh key={s} position={[s * 0.13, 1.28, 0.66]} material={M.eye}><sphereGeometry args={[0.045, 8, 6]} /></mesh>)}
    {[-1, 1].map((s) => <group key={`w${s}`} position={[s * 0.36, 0.7, 0]} rotation={[0, 0, s * (0.2 + flap * 1.1)]}>
      <mesh position={[s * 0.2, 0, -0.05]} scale={[0.32, 0.08, 0.5]} material={M.wing} castShadow><sphereGeometry args={[1, 12, 8]} /></mesh></group>)}
    <mesh position={[0, 0.5, -0.65]} rotation={[-0.4, 0, 0]} scale={[0.26, 0.05, 0.34]} material={M.wing}><boxGeometry /></mesh>
    {[-1, 1].map((s) => <mesh key={`l${s}`} position={[s * 0.12, 0.12, 0.05]} material={M.beak}><cylinderGeometry args={[0.03, 0.03, 0.26, 6]} /></mesh>)}
    {talk && <sprite material={M.bubble} position={bubble} scale={[1.9, 1.2, 1]} />}
  </group>;
};
// flower growing out of a hand: grow 0..1
export const Flower: React.FC<{p: [number, number, number]; grow: number; col?: string; rot?: [number, number, number]}> = ({p, grow, col = '#ff5a8a', rot = [0, 0, 0]}) => {
  const M = useMemo(() => ({stem: std({color: '#3fbf52'}), petal: std({color: col, roughness: 0.5}), mid: std({color: '#ffd23f'})}), [col]);
  const s = Math.max(0.001, grow);
  return <group position={p} rotation={rot} scale={[s, s, s]}>
    <mesh position={[0, 0.45, 0]} material={M.stem}><cylinderGeometry args={[0.05, 0.06, 0.9, 6]} /></mesh>
    <mesh position={[0.16, 0.4, 0]} rotation={[0, 0, -0.9]} scale={[0.16, 0.05, 0.08]} material={M.stem}><sphereGeometry args={[1, 8, 6]} /></mesh>
    {[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.17, 0.95, Math.sin(a) * 0.17]} scale={[0.15, 0.06, 0.15]} material={M.petal}><sphereGeometry args={[1, 10, 8]} /></mesh>; })}
    <mesh position={[0, 0.98, 0]} scale={[0.1, 0.07, 0.1]} material={M.mid}><sphereGeometry args={[1, 10, 8]} /></mesh>
  </group>;
};
// basketball
export const Ball: React.FC<{p: [number, number, number]}> = ({p}) => {
  const m = useMemo(() => std({map: canvasTex('ball', 256, 128, (g, w, h) => { g.fillStyle = '#ff7a2f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2b2b2b'; g.lineWidth = 5; for (const x of [64, 128, 192]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); }), roughness: 0.7}), []);
  return <mesh position={p} material={m} castShadow><sphereGeometry args={[0.62, 24, 16]} /></mesh>;
};
const envTex = () => canvasTex('envelope', 128, 80, (g, w, h) => { g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9ccd6'; g.lineWidth = 4; g.beginPath(); g.moveTo(2, 2); g.lineTo(w / 2, h * 0.6); g.lineTo(w - 2, 2); g.stroke(); g.fillStyle = '#ff5a6e'; g.fillRect(w - 30, 8, 20, 16); });
// one envelope (a letter flying to a door, lying on the ground…)
export const Envelope: React.FC<{p: [number, number, number]; rot?: [number, number, number]; s?: number}> = ({p, rot = [0, 0, 0], s = 1}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({map: envTex(), side: THREE.DoubleSide, roughness: 0.8}), []);
  return <mesh material={m} position={p} rotation={rot} scale={s}><planeGeometry args={[0.9, 0.56]} /></mesh>;
};
// letters / envelopes around the flying mailman: n envelopes on a loop, phase from time
export const Letters: React.FC<{p: [number, number, number]; t: number; n?: number; r?: number}> = ({p, t, n = 9, r = 4}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({map: envTex(), side: THREE.DoubleSide, roughness: 0.8}), []);
  const seeds = useMemo(() => { const q = rng(77); return Array.from({length: n}, () => [q(), q(), q()]); }, [n]);
  return <group position={p}>{seeds.map(([a, b, c], i) => {
    const ph = t * (0.6 + a * 0.5) + i * 0.7;
    return <mesh key={i} material={m} position={[Math.cos(ph) * r * (0.6 + b * 0.5), 1 + Math.sin(ph * 1.7) * 1.5 + c * 3, Math.sin(ph) * r * (0.6 + c * 0.5)]}
      rotation={[ph * 1.3, ph, ph * 0.7]}><planeGeometry args={[0.9, 0.56]} /></mesh>;
  })}</group>;
};
