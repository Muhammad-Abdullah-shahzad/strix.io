import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {canvasTex, shade} from './tex';
import {AvatarClock} from './Avatar';

// Blocky Roblox-style dragon, built from rounded blocks like the avatars. Origin = ground under the body centre, faces +z.
// Adult at scale 1: head ~7.5 units high (avatar = 5.2), nose to tail tip ~14. `baby` = big head, short neck, stubby wings.
export type DragonLook = {
  id: string; body: string; belly: string; wing: string; horn: string; spikes?: string;
  eye?: string; slit?: boolean; glowEyes?: boolean;        // iris colour; cat-slit pupils (menacing); glowing irises (the king)
  baby?: boolean; menace?: boolean; acc?: 'chef' | 'mail' | 'helmet' | 'saddle' | 'crown' | 'sash'; accCol?: string;
};
export type DFace = 'happy' | 'cute' | 'angry' | 'roar' | 'sleep' | 'bow' | 'shock' | 'sneeze';
//  fly 0..1 (legs tucked, wings spread + flapping) · spread 0..1 (wings open while standing) · walk = stride phase · jaw 0..1 override
//  neck = [pitch down(+)/up(−), yaw] · bow 0..1 (head to the ground) · lie 0..1 (sleeping, belly down) · rear 0..1 (up on the back legs)
//  breath 0..1 + breathKind · flapSpeed (rad/s)
export type DPose = {fly?: number; spread?: number; walk?: number; jaw?: number; neck?: [number, number]; bow?: number; lie?: number; rear?: number;
  breath?: number; breathKind?: 'fire' | 'water' | 'spark'; flapSpeed?: number; tail?: number; inhale?: number};

const rbox = (w: number, h: number, d: number, r: number, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
const bellyTex = (col: string) => canvasTex(`dbelly2-${col}`, 128, 256, (g, w, h) => {
  g.fillStyle = col; g.fillRect(0, 0, w, h);
  g.strokeStyle = shade(col, 0.9); g.lineWidth = 4;
  for (let y = 42; y < h - 20; y += 52) { g.beginPath(); g.moveTo(10, y); g.quadraticCurveTo(w / 2, y + 9, w - 10, y); g.stroke(); }
});
// cone with its base at the origin, pointing +y
const cone = (r: number, h: number, seg = 8) => { const g = new THREE.ConeGeometry(r, h, seg); g.translate(0, h / 2, 0); return g; };
// wing membrane in the XZ plane (x = out along the arm, −z = back), scalloped trailing edge between the finger tips
const wingShape = () => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.5); s.lineTo(2.6, 0.45); s.lineTo(5.0, -0.5);
  s.quadraticCurveTo(4.15, -1.1, 4.35, -2.2);
  s.quadraticCurveTo(3.45, -2.1, 3.0, -2.95);
  s.quadraticCurveTo(1.9, -2.2, 0.2, -2.0);
  s.lineTo(0, 0.5);
  const g = new THREE.ShapeGeometry(s, 10); g.rotateX(-Math.PI / 2);          // shape y → world −z (back)
  return g;
};
const FINGERS: [number, number][] = [[5.0, -0.5], [4.35, -2.2], [3.0, -2.95]];
const WRIST: [number, number] = [2.6, 0.45];
const bone = (a: [number, number], b: [number, number], r: number) => {
  const dx = b[0] - a[0], dz = -(b[1] - a[1]), L = Math.hypot(dx, dz);
  const g = new THREE.CylinderGeometry(r * 0.65, r, L, 8); g.rotateZ(-Math.PI / 2); g.rotateY(Math.atan2(-dz, dx)); g.translate((a[0] + b[0]) / 2, 0.03, -(a[1] + b[1]) / 2);
  return g;
};

const Breath: React.FC<{t: number; power: number; kind: 'fire' | 'water' | 'spark'}> = ({t, power, kind}) => {
  const water = kind === 'water', spark = kind === 'spark';
  const n = spark ? 12 : 70;
  const cols = water ? ['#ffffff', '#9fe6ff', '#3fb4f2'] : ['#fff6c8', '#ffb43a', '#ff5a1f'];
  const mats = useMemo(() => cols.map((c, i) => new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(water ? 1.05 : i === 0 ? 1.3 : 1.05), transparent: true, depthWrite: false,
    blending: !water && i === 0 ? THREE.AdditiveBlending : THREE.NormalBlending})), [kind]);
  const geo = useMemo(() => new THREE.IcosahedronGeometry(1, 1), []);
  if (power <= 0.01) return null;
  const len = spark ? 1.2 : (water ? 12 : 8) * power;
  return <group>
    {Array.from({length: n}, (_, i) => {
      const u = ((t * (spark ? 1.6 : water ? 2.8 : 2.2) + i / n) % 1);
      const h1 = Math.sin(i * 12.9898) * 43758.5453, h2 = Math.sin(i * 78.233) * 12543.1, rx = h1 - Math.floor(h1) - 0.5, ry = h2 - Math.floor(h2) - 0.5;
      const spread = spark ? 0.2 + u * 0.7 : water ? 0.12 + u * 0.9 : 0.15 + u * 1.6;
      const sz = spark ? 0.07 * (1 - u) : water ? (0.12 + u * 0.32) : (0.18 + u * 0.75) * (1 - u * 0.4);
      const m = mats[Math.min(2, Math.floor(u * (water ? 2.2 : 3)))];
      m.opacity = (water ? 0.85 : 0.92) * (1 - u * u);
      return <mesh key={i} geometry={geo} material={m} position={[rx * spread, ry * spread - u * u * (water ? 2.4 : -0.6), u * len]} scale={[sz, sz, sz * (water ? 2.2 : 1.4)]} />;
    })}
    {kind === 'fire' && <pointLight color="#ff8a3a" intensity={18 * power} distance={14} decay={1.6} position={[0, 0, 2.5]} />}
  </group>;
};

const Eye: React.FC<{side: number; D: DragonLook; face: DFace; blink: boolean; M: any}> = ({side, D, face, blink, M}) => {
  const big = D.baby ? 1.25 : D.menace ? 0.72 : 1;
  const mean = D.menace || face === 'angry' || face === 'roar';
  const lid = face === 'sleep' || blink ? 1 : face === 'bow' ? 0.55 : D.menace ? 0.48 : mean ? 0.34 : face === 'sneeze' ? 0.85 : 0;
  const lidTilt = mean ? -0.42 * side : 0;
  const browTilt = mean ? -0.5 * side : face === 'shock' ? 0.35 * side : face === 'cute' ? 0.15 * side : 0;
  const browY = face === 'shock' ? 0.62 : 0.5;
  const pupil = D.slit ? 0.24 : face === 'shock' ? 0.09 : face === 'cute' ? 0.2 : 0.15;
  return <group position={[side * 0.6, 0.38, 1.0]} rotation={[0, side * 0.3, 0]} scale={big * 1.15}>
    <mesh material={M.white} scale={[0.4, 0.44, 0.24]}><sphereGeometry args={[1, 24, 16]} /></mesh>
    <mesh material={M.iris} position={[0, -0.02, 0.243]}><circleGeometry args={[0.27, 28]} /></mesh>
    <mesh material={M.pupil} position={[0, -0.02, 0.246]} scale={D.slit ? [0.3, 1.05, 1] : [1, 1, 1]}><circleGeometry args={[pupil, 24]} /></mesh>
    <mesh material={M.shine} position={[0.08, 0.1, 0.249]}><circleGeometry args={[0.065, 14]} /></mesh>
    {(face === 'cute' || D.baby) && <mesh material={M.shine} position={[-0.09, -0.12, 0.249]}><circleGeometry args={[0.035, 10]} /></mesh>}
    {lid > 0 && <group rotation={[0, 0, lidTilt]}>
      <mesh material={M.lid} position={[0, 0.46 - lid * 0.46, 0.02]} scale={[0.46, 0.5, 0.3]}><sphereGeometry args={[1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
    </group>}
    {(!D.baby || mean || face === 'shock') && <mesh material={M.brow} position={[0, browY - 0.04, 0.12]} rotation={[0, 0, Math.PI / 2 + browTilt]}><capsuleGeometry args={[0.055, 0.42, 4, 8]} /></mesh>}
  </group>;
};

export const Dragon: React.FC<{D: DragonLook; face?: DFace; pose?: DPose; position?: [number, number, number]; rotY?: number; scale?: number;
  phase?: number; rider?: React.ReactNode; children?: React.ReactNode}> = ({D, face = 'happy', pose = {}, position = [0, 0, 0], rotY = 0, scale = 1, phase = 0, rider, children}) => {
  const clock = React.useContext(AvatarClock);
  const t = (clock ?? 0) + phase * 1.91;
  const live = clock !== undefined;
  const baby = !!D.baby;
  const M = useMemo(() => ({
    body: new THREE.MeshStandardMaterial({color: D.body, roughness: 0.48}),
    belly: new THREE.MeshStandardMaterial({color: '#ffffff', map: bellyTex(D.belly), roughness: 0.62}),
    wing: new THREE.MeshStandardMaterial({color: D.wing, roughness: 0.65, side: THREE.DoubleSide}),
    wingBone: new THREE.MeshStandardMaterial({color: shade(D.body, 0.86), roughness: 0.5}),
    horn: new THREE.MeshStandardMaterial({color: D.horn, roughness: 0.38}),
    spike: new THREE.MeshStandardMaterial({color: D.spikes ?? D.horn, roughness: 0.42}),
    claw: new THREE.MeshStandardMaterial({color: '#f4ecd8', roughness: 0.4}),
    white: new THREE.MeshStandardMaterial({color: '#eceef3', roughness: 0.35}),
    iris: D.glowEyes ? new THREE.MeshBasicMaterial({color: new THREE.Color(D.eye ?? '#ffd23f').multiplyScalar(1.05)}) : new THREE.MeshStandardMaterial({color: D.eye ?? '#5a3a1f', roughness: 0.3}),
    pupil: new THREE.MeshBasicMaterial({color: '#141420'}),
    shine: new THREE.MeshBasicMaterial({color: '#ffffff'}),
    lid: new THREE.MeshStandardMaterial({color: D.body, roughness: 0.48}),
    brow: new THREE.MeshStandardMaterial({color: shade(D.body, 0.62), roughness: 0.5}),
    mouth: new THREE.MeshStandardMaterial({color: '#6a1426', roughness: 0.85}),
    tongue: new THREE.MeshStandardMaterial({color: '#e8607a', roughness: 0.6}),
    nostril: new THREE.MeshBasicMaterial({color: shade(D.body, 0.35)}),
    acc: new THREE.MeshStandardMaterial({color: D.accCol ?? '#ffffff', roughness: 0.6}),
    leather: new THREE.MeshStandardMaterial({color: '#7a4a2a', roughness: 0.7}),
    gold: new THREE.MeshStandardMaterial({color: '#ffc845', roughness: 0.3, metalness: 0.45}),
  }), [D.id]);
  const G = useMemo(() => ({
    torso: rbox(2.7, 2.5, 3.8, 1.05, 5), bellyBottom: rbox(1.95, 0.26, 2.9, 0.12), chest: rbox(1.95, 1.75, 0.3, 0.13),
    leg: rbox(0.95, 1.4, 1.0, 0.36), thigh: rbox(1.25, 1.6, 1.45, 0.5), foot: rbox(1.05, 0.45, 1.3, 0.2),
    neck: rbox(1.25, 1.3, 1.25, 0.46), skull: rbox(2.4, 2.0, 2.15, 0.75, 5), snout: rbox(1.8, 1.12, 1.3, 0.46), jaw: rbox(1.7, 0.42, 1.6, 0.18),
    tail: [1.35, 1.1, 0.9, 0.7, 0.52].map((w) => rbox(w, w * 0.85, 1.25, w * 0.32)),
    claw: cone(0.12, 0.38), spike: cone(0.3, 0.62, 4), horn: cone(0.27, 1.45, 10), fin: cone(0.32, 0.9, 3),
    fang: new THREE.ConeGeometry(0.09, 0.3, 6), tip: new THREE.OctahedronGeometry(0.62, 0),
    wing: wingShape(), bones: [bone([0, 0.5], WRIST, 0.19), ...FINGERS.map((f) => bone(WRIST, f, 0.13))],
  }), []);

  // ---------- motion ----------
  const fly = pose.fly ?? 0, spread = Math.max(fly, pose.spread ?? 0), bow = pose.bow ?? 0, lie = pose.lie ?? 0, rear = pose.rear ?? 0;
  const breathe = live ? Math.sin(t * 2.1) * 0.022 : 0;
  const blink = live && face !== 'sleep' && ((t + 0.7) % 3.9) < 0.12;
  const flap = live ? Math.sin(t * (pose.flapSpeed ?? 7.5)) : 0;
  const bob = fly * flap * -0.22 + breathe * 2;
  const walk = pose.walk;
  const jaw = pose.jaw ?? (face === 'roar' ? 0.8 : face === 'shock' ? 0.4 : face === 'sneeze' ? 0.3 : face === 'happy' || face === 'cute' ? 0.08 : 0);
  const [nP0, nY] = pose.neck ?? [0, 0]; const nP = nP0 - (pose.inhale ?? 0) * 0.5;
  const neckSway = live ? Math.sin(t * 1.1) * 0.035 : 0;
  const bodyPitch = -rear * 0.7 + bow * 0.3 + fly * 0.06;
  const bodyY = 2.7 - lie * 1.2 + bob - bow * 0.45 + rear * 0.8;
  const menace = !!D.menace;
  const headS = baby ? 1.25 : menace ? 0.78 : 1, legS = baby ? 0.8 : 1, wingS = baby ? 0.6 : menace ? 1.25 : 0.85, tailN = baby ? 3 : 5;
  const tailSway = (i: number) => (live ? Math.sin(t * 1.4 - i * 0.55) * (0.1 + 0.05 * i) : 0) * (pose.tail ?? 1);

  // wings: spread = arm straight out, flapping; folded = arm swept back along the top of the flank, membrane hanging down the side
  const roll = -1.25 * (1 - spread), sweep = 1.3 * (1 - spread);
  const raise = spread * (flap * 0.6 * Math.max(fly, 0.3) + 0.15) + (1 - spread) * 0.3;
  const Wing = ({side}: {side: number}) => (
    <group position={[side * 1.0, 1.0, 0.75]} rotation={[0, side * sweep, side * raise]} scale={[side, 1, 1]}>
      <group rotation={[roll, 0, 0]} scale={[wingS * (0.72 + 0.28 * spread), wingS, wingS]}>
        <mesh geometry={G.wing} material={M.wing} castShadow />
        {G.bones.map((b, i) => <mesh key={i} geometry={b} material={M.wingBone} castShadow />)}
        {FINGERS.slice(0, 1).map((f, i) => <mesh key={i} geometry={G.claw} material={M.claw} position={[f[0], 0, -f[1]]} rotation={[0, 0, -Math.PI / 2]} />)}
      </group>
    </group>
  );
  const Leg = ({x, rearLeg, ph}: {x: number; rearLeg: boolean; ph: number}) => {
    const swing = walk !== undefined ? Math.sin(walk * Math.PI * 2 + ph) * 0.5 : 0;
    const rx = swing - (rearLeg ? 0 : bow * 0.5) + fly * (rearLeg ? 1.3 : 0.85) - lie * (rearLeg ? -1.2 : 1.25) + (rearLeg ? rear * 0.55 : -rear * 0.95);
    const py = rearLeg ? -0.6 : -0.7, foot = rearLeg ? -1.875 : -1.775;
    return <group position={[x, py, rearLeg ? -1.15 : 1.15]} rotation={[rx, 0, 0]} scale={[1, legS, 1]}>
      <mesh geometry={rearLeg ? G.thigh : G.leg} material={M.body} position={[0, rearLeg ? -0.8 : -0.85, 0]} castShadow />
      <group position={[0, foot, 0.18]}>
        <mesh geometry={G.foot} material={M.body} castShadow />
        {[-0.32, 0, 0.32].map((cx) => <mesh key={cx} geometry={G.claw} material={M.claw} position={[cx, -0.08, 0.62]} rotation={[Math.PI / 2, 0, 0]} />)}
      </group>
    </group>;
  };

  // head: origin = skull centre, +z = snout
  const head = (
    <group position={[0, baby ? 1.0 : 1.15, 0.3]} rotation={[-(baby ? 0.4 : 0.35) - bow * 0.6 + nP * 0.5, nY * 0.5, 0]} scale={headS}>
      <mesh geometry={G.skull} material={M.body} castShadow />
      <mesh geometry={G.snout} material={M.body} position={[0, -0.47, 1.33]} castShadow />
      {[-1, 1].map((s) => <mesh key={s} material={M.nostril} position={[s * 0.4, 0.04, 2.03]} scale={[0.11, 0.07, 0.04]}><sphereGeometry args={[1, 10, 8]} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={s} geometry={G.fang} material={M.claw} position={[s * 0.6, -1.06, 1.82]} rotation={[Math.PI, 0, 0]} />)}
      <mesh material={M.mouth} position={[0, -0.97, 1.25]}><boxGeometry args={[1.55, 0.06, 1.45]} /></mesh>
      <group position={[0, -0.92, 0.45]} rotation={[jaw * 0.7, 0, 0]}>
        <mesh geometry={G.jaw} material={M.body} position={[0, -0.12, 0.95]} castShadow />
        <mesh material={M.tongue} position={[0, 0.1, 0.85]} scale={[0.34, 0.07, 0.5]}><sphereGeometry args={[1, 16, 10]} /></mesh>
        {[-0.5, -0.17, 0.17, 0.5].map((x) => <mesh key={x} geometry={G.fang} material={M.claw} position={[x, 0.18, 1.62]} scale={0.7} />)}
      </group>
      {[-1, 1].map((s) => <Eye key={s} side={s} D={D} face={face} blink={blink} M={M} />)}
      {[-1, 1].map((s) => <mesh key={s} geometry={G.horn} material={M.horn} position={[s * 0.7, 0.85, -0.45]} rotation={[-0.95, 0, -s * 0.3]} scale={baby ? [0.9, 0.8, 0.9] : menace ? [1.2, 1.55, 1.2] : 1} castShadow />)}
      {menace && [-1, 1].map((s) => <mesh key={s} geometry={G.horn} material={M.horn} position={[s * 1.05, 0.35, -0.6]} rotation={[-1.25, 0, -s * 0.9]} scale={[0.8, 0.9, 0.8]} castShadow />)}
      {[-1, 1].map((s) => <mesh key={s} geometry={G.fin} material={M.spike} position={[s * 1.15, 0.15, -0.3]} rotation={[-0.4, 0, -s * 1.25]} scale={[0.35, 1, 1]} />)}
      {baby && [-1, 1].map((s) => <mesh key={s} position={[s * 0.85, -0.2, 1.05]} scale={[0.24, 0.13, 0.05]}><sphereGeometry args={[1, 12, 8]} /><meshBasicMaterial color="#ff8fb0" transparent opacity={0.5} /></mesh>)}
      {D.acc === 'chef' && <group position={[0, 1.05, -0.1]}>
        <mesh material={M.acc} position={[0, 0.15, 0]}><cylinderGeometry args={[0.68, 0.68, 0.6, 20]} /></mesh>
        {[[-0.38, 0.62, 0], [0.38, 0.62, 0], [0, 0.72, 0.28], [0, 0.66, -0.32], [0, 0.88, 0]].map((p, i) => <mesh key={i} material={M.acc} position={p as any} scale={0.5}><sphereGeometry args={[1, 16, 12]} /></mesh>)}
      </group>}
      {D.acc === 'helmet' && <group position={[0, 0.95, -0.05]}>
        <mesh material={M.acc} scale={[1.15, 0.62, 1.15]}><sphereGeometry args={[1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
        <mesh material={M.acc} position={[0, 0.02, 0]}><cylinderGeometry args={[1.3, 1.36, 0.08, 26]} /></mesh>
        <mesh material={M.gold} position={[0, 0.36, 1.05]}><boxGeometry args={[0.4, 0.46, 0.06]} /></mesh>
      </group>}
      {D.acc === 'crown' && <group position={[0, 1.05, -0.1]}>
        <mesh material={M.gold}><cylinderGeometry args={[0.72, 0.78, 0.36, 8, 1, true]} /></mesh>
        {Array.from({length: 8}, (_, i) => <mesh key={i} material={M.gold} position={[Math.sin(i * Math.PI / 4) * 0.72, 0.33, Math.cos(i * Math.PI / 4) * 0.72]}><coneGeometry args={[0.14, 0.4, 4]} /></mesh>)}
      </group>}
      {pose.breath ? <group position={[0, -0.75, 2.05]}><Breath t={t} power={pose.breath} kind={pose.breathKind ?? 'fire'} /></group> : null}
    </group>
  );
  // neck: block 1 leans forward, block 2 straightens up; the head tips back level
  const neck = baby ? <group rotation={[0.25 + bow * 0.9 + neckSway, nY * 0.5, 0]}>{head}</group> : (
    <group rotation={[0.55 + bow * 0.9 + nP * 0.5 + neckSway - rear * 0.3, nY * 0.5, 0]}>
      <mesh geometry={G.neck} material={M.body} position={[0, 0.5, 0]} castShadow />
      <mesh geometry={G.spike} material={M.spike} position={[0, 0.7, -0.62]} rotation={[-0.7, 0, 0]} scale={[0.5, 0.9, 0.9]} />
      <group position={[0, 0.95, 0]} rotation={[-0.2 + bow * 0.3, 0, 0]}>
        <mesh geometry={G.neck} material={M.body} position={[0, 0.45, 0]} castShadow />
        <mesh geometry={G.spike} material={M.spike} position={[0, 0.65, -0.62]} rotation={[-0.7, 0, 0]} scale={[0.5, 0.9, 0.9]} />
        {menace ? <group position={[0, 0.95, 0]} rotation={[-0.25, 0, 0]} scale={0.92}>
          <mesh geometry={G.neck} material={M.body} position={[0, 0.45, 0]} castShadow />
          <mesh geometry={G.spike} material={M.spike} position={[0, 0.65, -0.62]} rotation={[-0.7, 0, 0]} scale={[0.5, 1.1, 1]} />
          <group rotation={[0.25, 0, 0]}>{head}</group>
        </group> : head}
      </group>
    </group>
  );

  let tail: React.ReactNode = <mesh geometry={G.tip} material={M.spike} position={[0, 0, -0.95]} scale={[0.32, 1, 1.25]} rotation={[0, 0, Math.PI / 2]} castShadow />;
  for (let i = tailN - 1; i >= 0; i--) {
    const k = baby ? i + 2 : i, w = G.tail[Math.min(4, k)];
    tail = <group position={[0, 0, i === 0 ? 0 : -1.05]} rotation={[i === 0 ? 0.3 - rear * 0.45 + lie * 0.25 : -0.08 + fly * 0.03, tailSway(i), 0]}>
      <mesh geometry={w} material={M.body} position={[0, 0, -0.5]} castShadow />
      {!baby && <mesh geometry={G.spike} material={M.spike} position={[0, w.parameters.height * 0.42, -0.5]} rotation={[-0.35, 0, 0]} scale={[0.45, 0.8 - i * 0.08, 0.8]} />}
      {tail}
    </group>;
  }

  return (
    <group position={position} rotation={[0, rotY, 0]} scale={scale}>
      <group position={[0, bodyY, 0]} rotation={[bodyPitch, 0, 0]}>
        <mesh geometry={G.torso} material={M.body} scale={[1 + breathe + (pose.inhale ?? 0) * 0.22, 1 + breathe + (pose.inhale ?? 0) * 0.18, 1 + (pose.inhale ?? 0) * 0.08]} castShadow receiveShadow />
        <mesh material={M.belly} position={[0, -0.95, 0.15]} scale={[1.0, 0.42, 1.55]}><sphereGeometry args={[1, 28, 18]} /></mesh>
        <mesh material={M.belly} position={[0, -0.2, 1.55]} scale={[1.02, 1.08, 0.48]}><sphereGeometry args={[1, 28, 18]} /></mesh>
        {[0.7, -0.3, -1.25].map((z) => <mesh key={z} geometry={G.spike} material={M.spike} position={[0, 1.18, z]} rotation={[-0.3, 0, 0]} scale={baby ? [0.45, 0.7, 0.7] : menace ? [0.6, 1.5, 1.3] : [0.5, 1, 1]} />)}
        <Leg x={-1.0} rearLeg={false} ph={0} /><Leg x={1.0} rearLeg={false} ph={Math.PI} />
        <Leg x={-1.08} rearLeg ph={Math.PI} /><Leg x={1.08} rearLeg ph={0} />
        <Wing side={1} /><Wing side={-1} />
        <group position={[0, 0.75, 1.45]}>{neck}</group>
        <group position={[0, -0.05, -1.75]}>{tail}</group>
        {D.acc === 'mail' && <group>
          <mesh material={M.leather} position={[1.45, -0.3, 0.35]} castShadow><boxGeometry args={[0.42, 1.15, 1.5]} /></mesh>
          <mesh material={M.leather} position={[0, 1.2, 0.35]}><boxGeometry args={[2.8, 0.12, 0.32]} /></mesh>
          <mesh material={M.acc} position={[1.67, -0.1, 0.35]}><boxGeometry args={[0.04, 0.45, 0.8]} /></mesh>
        </group>}
        {(D.acc === 'saddle' || D.acc === 'helmet') && <group position={[0, 1.22, -0.25]}>
          <mesh material={M.leather}><boxGeometry args={[1.75, 0.28, 1.8]} /></mesh>
          <mesh material={M.leather} position={[0, 0.28, -0.78]}><boxGeometry args={[1.5, 0.45, 0.28]} /></mesh>
        </group>}
        {D.acc === 'sash' && <mesh material={M.acc} position={[0, 0.05, 0.3]} rotation={[0, 0, 0.6]}><boxGeometry args={[2.85, 0.42, 2.2]} /></mesh>}
        {rider && <group position={[0, 1.36, -0.25]}>{rider}</group>}
        {children}
      </group>
    </group>
  );
};

// Mason's egg: black, purple speckles, glowing crack lines (crack 0..1), shell halves fall apart at 1
const eggTex = () => canvasTex('degg', 256, 256, (g, w, h) => {
  g.fillStyle = '#26263a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * w, y = (Math.sin(i * 37.1) * 0.5 + 0.5) * h, r = 3 + (i % 5) * 2.4;
    g.fillStyle = i % 3 ? '#4d3f9a' : '#6f5ad8'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
});
export const DragonEgg: React.FC<{p: [number, number, number]; s?: number; crack?: number; open?: number; t?: number}> = ({p, s = 1, crack = 0, open = 0, t = 0}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({map: eggTex(), roughness: 0.35, metalness: 0.1}), []);
  const glow = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color('#ffcf3a').multiplyScalar(1.6)}), []);
  const shake = crack > 0 && crack < 1 ? Math.sin(t * 40) * 0.06 * crack : 0;
  const lines: [number, number, number][] = [[0, 0.15, 0], [0.5, 0.05, 0.6], [-0.6, 0.2, -0.5], [1.4, 0.1, 0.4]];
  return <group position={p} scale={s} rotation={[0, 0, shake]}>
    {[0, 1].map((half) => <group key={half} position={[0, 0.9, 0]} rotation={[0, 0, (half ? 1 : -1) * open * 0.9]}>
      <mesh material={m} position={[(half ? 0.02 : -0.02) + (half ? 1 : -1) * open * 0.4, 0.15 - open * 0.5, 0]} scale={[0.75, 1.0, 0.75]} castShadow>
        <sphereGeometry args={[1, 32, 24, half ? 0 : Math.PI, Math.PI]} />
      </mesh>
    </group>)}
    {crack > 0.05 && lines.slice(0, Math.ceil(crack * 4)).map(([a, y, r], i) =>
      <mesh key={i} material={glow} position={[Math.sin(a) * 0.77, 1.1 + y, Math.cos(a) * 0.77]} rotation={[0, a, r]}><boxGeometry args={[0.06, 0.55 * crack + 0.15, 0.02]} /></mesh>)}
    {crack > 0.3 && <pointLight color="#ffcf3a" intensity={6 * crack} distance={5} position={[0, 1.2, 0.9]} />}
  </group>;
};

// the cast of this town
export const MASON_DRAGON: DragonLook = {id: 'mason', body: '#363750', belly: '#5c4fc7', wing: '#3d3570', horn: '#e9e2ff', spikes: '#7b6cf0', eye: '#ffcf3a', glowEyes: true, baby: true};
export const BAKER_DRAGON: DragonLook = {id: 'baker', body: '#f07a2a', belly: '#ffe2b0', wing: '#ffb35a', horn: '#fff1d6', spikes: '#c4501a', eye: '#4a2e1a', acc: 'chef', accCol: '#ffffff'};
export const MAIL_DRAGON: DragonLook = {id: 'mail', body: '#3b7be0', belly: '#ffd84a', wing: '#7fb0ff', horn: '#fff4c8', spikes: '#ffd84a', eye: '#2a2a40', acc: 'mail', accCol: '#ffffff'};
export const FIRE_DRAGON: DragonLook = {id: 'firefighter', body: '#1fb3d4', belly: '#e6fbff', wing: '#7fe3f7', horn: '#ffffff', spikes: '#0d7fa0', eye: '#1d3550', acc: 'helmet', accCol: '#e23b3b'};
export const MAYOR_DRAGON: DragonLook = {id: 'mayor', body: '#6e1f3a', belly: '#e8b84a', wing: '#9a2a48', horn: '#2a1a1f', spikes: '#e8b84a', eye: '#ff3b3b', slit: true, glowEyes: true, menace: true, acc: 'sash', accCol: '#e8b84a'};
// town dragons stay in one family (greens / teal / gold) so a street of them is not a rainbow
export const TOWN_DRAGONS: DragonLook[] = [
  {id: 'tg', body: '#5aa84a', belly: '#efe6b0', wing: '#8fcf72', horn: '#fff6dc', spikes: '#3a7a34', eye: '#2a2a2a'},
  {id: 'ty', body: '#d9a441', belly: '#fbecc4', wing: '#ebc46a', horn: '#ffffff', spikes: '#a8742a', eye: '#3a2a1a'},
  {id: 'tj', body: '#3f8f6a', belly: '#e6f2dc', wing: '#72b892', horn: '#fff6dc', spikes: '#2a6a4c', eye: '#1a2a2a'},
  {id: 'tt', body: '#2f9e94', belly: '#e8f6f0', wing: '#6fc8bc', horn: '#fff6dc', spikes: '#1d6e66', eye: '#1a2a3a'},
  {id: 'to', body: '#8aa63a', belly: '#f2efc8', wing: '#b4cc6a', horn: '#fff6dc', spikes: '#5e7428', eye: '#1a1a1a'},
];
