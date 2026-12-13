import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTex, rng} from './tex';
import {speckle} from './City';

// Video 5 interior: the tunnel inside the shell (registered in Rig.tsx SETS). Bone-white curved walls, hundreds of chains nailed in, the red screen + lever.
export const TUNNEL = [7000, 0, 0];         // corridor x ±9, z +20 (door end) .. -110 (screen end), 14 high
export const TUNNEL_SCREEN = [7000, 8, -109.4];
export const TUNNEL_SCREEN_SIZE: [number, number] = [14, 8];
export const LEVER = [7004, 0, -96];        // lever console (tunnel-local x +4)
const add = (a: number[], b: number[]) => a.map((v, i) => v + b[i]) as [number, number, number];
const boneTex = () => canvasTex('tunnelBone', 256, 256, (g, w, h) => {
  g.fillStyle = '#d9cfb4'; g.fillRect(0, 0, w, h); const r = rng(14);
  for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(120,100,70,${0.15 + r() * 0.2})`; g.lineWidth = 2 + r() * 3; g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, s = 8 + r() * 20, gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(90,70,45,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, 2 * s, 2 * s); }
  speckle(g, w, h, 1600, 4, 0.08);
});
// chain link geometry pre-rotated in the two planes so vertical chains need no per-link rotation
const linkA = () => { const g = new THREE.TorusGeometry(0.42, 0.13, 6, 14); g.scale(1, 1.55, 1); return g; };
const linkB = () => { const g = linkA(); g.rotateY(Math.PI / 2); return g; };
export const CHAINS = (() => { const r = rng(21); const out: {x: number; z: number; y0: number; y1: number}[] = [];
  for (let z = 16; z > -100; z -= 2.4) for (const side of [-1, 1]) out.push({x: side * (7.6 - r() * 0.6), z: z + (r() - 0.5) * 0.8, y0: 0.6, y1: 13.2});
  for (let z = 12; z > -96; z -= 6) out.push({x: (r() - 0.5) * 10, z, y0: 11, y1: 13.6});                   // short ones hanging from the ceiling
  return out; })();
export const Tunnel: React.FC<{t: number; broken?: number; screen?: THREE.Texture; lever?: number}> = ({t, broken = 0, screen, lever = 0}) => {
  const M = useMemo(() => {
    const b = boneTex(); b.wrapS = b.wrapT = THREE.RepeatWrapping; b.repeat.set(10, 2);
    return {bone: new THREE.MeshStandardMaterial({map: b, roughness: 0.85, side: THREE.DoubleSide}), floor: new THREE.MeshStandardMaterial({map: (() => { const f = boneTex().clone(); f.wrapS = f.wrapT = THREE.RepeatWrapping; f.repeat.set(2, 14); f.needsUpdate = true; return f; })(), color: '#bfb393', roughness: 0.9}),
      chain: new THREE.MeshStandardMaterial({color: '#a3a8b2', roughness: 0.4, metalness: 0.35}), spike: new THREE.MeshStandardMaterial({color: '#4a4d55', roughness: 0.4, metalness: 0.6}),
      scr: new THREE.MeshBasicMaterial({toneMapped: false}), frame: new THREE.MeshStandardMaterial({color: '#2b2e35', roughness: 0.4, metalness: 0.4}),
      red: new THREE.MeshStandardMaterial({color: '#d63a3a', roughness: 0.3, emissive: '#d63a3a', emissiveIntensity: 0.4}), lamp: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffcf8a').multiplyScalar(1.1), toneMapped: false})};
  }, []);
  if (screen && M.scr.map !== screen) { M.scr.map = screen; M.scr.needsUpdate = true; }
  // instanced chain links: whole chains before the crack, flying pieces after it
  const inst = useMemo(() => {
    const per = CHAINS.map((c) => Math.round((c.y1 - c.y0) / 0.62));
    const total = per.reduce((a, b) => a + b, 0);
    const A = new THREE.InstancedMesh(linkA(), M.chain, Math.ceil(total / 2) + CHAINS.length), Bm = new THREE.InstancedMesh(linkB(), M.chain, Math.ceil(total / 2) + CHAINS.length);
    A.castShadow = Bm.castShadow = true; A.frustumCulled = Bm.frustumCulled = false;
    return {A, B: Bm, per};
  }, []);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  let ia = 0, ib = 0;
  CHAINS.forEach((c, ci) => { for (let k = 0; k < inst.per[ci]; k++) {
    let x = c.x, y = c.y0 + 0.31 + k * 0.62, z = c.z, rot = 0;
    if (broken > 0) { const s = Math.sin(ci * 12.9 + k * 7.1) * 43758.5, h1 = s - Math.floor(s), h2 = (s * 1.7) - Math.floor(s * 1.7), u = broken;
      const vx = (c.x > 0 ? -1 : 1) * (2 + h1 * 5), vy = 4 + h2 * 6; x += vx * u; z += (h1 - 0.5) * 4 * u; y = Math.max(0.3, y + vy * u - 9.8 * u * u * 1.4); rot = u * (6 + h1 * 10); }
    e.set(rot, rot * 0.7, 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(TUNNEL[0] + x, y, TUNNEL[2] + z), q, one);
    if (k % 2 === 0) inst.A.setMatrixAt(ia++, m4); else inst.B.setMatrixAt(ib++, m4);
  } });
  inst.A.count = ia; inst.B.count = ib; inst.A.instanceMatrix.needsUpdate = true; inst.B.instanceMatrix.needsUpdate = true;
  return <group>
    <primitive object={inst.A} /><primitive object={inst.B} />
    <group position={TUNNEL as any}>
      {/* arched bone tunnel: floor + a half-cylinder vault */}
      <mesh material={M.floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -45]} receiveShadow><planeGeometry args={[18, 130]} /></mesh>
      <mesh material={M.bone} position={[0, 0, -45]} rotation={[-Math.PI / 2, 0, 0]} scale={[9, 130, 14]}><cylinderGeometry args={[1, 1, 1, 48, 1, true, -Math.PI / 2, Math.PI]} /></mesh>
      {[[0, 20], [0, -110]].map(([, z], i) => <mesh key={i} material={M.bone} position={[0, 7, z]}><planeGeometry args={[18, 14]} /></mesh>)}
      {/* rib arches every 8 units */}
      {Array.from({length: 16}, (_, i) => <mesh key={i} material={M.bone} position={[0, 0, 16 - i * 8]} scale={[8.6, 13.4, 1]}><torusGeometry args={[1, 0.035, 8, 40, Math.PI]} /></mesh>)}
      {/* iron spikes nailing each chain to floor and ceiling */}
      {CHAINS.map((c, i) => <group key={i}>
        <mesh material={M.spike} position={[c.x, c.y0 - 0.1, c.z]}><cylinderGeometry args={[0.35, 0.2, 0.7, 6]} /></mesh>
        <mesh material={M.spike} position={[c.x * 0.97, c.y1 + 0.2, c.z]} rotation={[0, 0, c.x > 0 ? 0.5 : -0.5]}><cylinderGeometry args={[0.2, 0.4, 1.0, 6]} /></mesh>
      </group>)}
      {/* lanterns on hooks */}
      {Array.from({length: 7}, (_, i) => <group key={i} position={[0, 11.2, 12 - i * 17]}>
        <mesh material={M.lamp} scale={[0.5, 0.7, 0.5]}><sphereGeometry args={[1, 12, 10]} /></mesh>
        <pointLight color="#ffc27a" intensity={22} distance={22} decay={1.7} />
      </group>)}
      {/* the screen at the far end, the lever console */}
      <mesh material={M.frame} position={[0, 8, -109.7]}><boxGeometry args={[TUNNEL_SCREEN_SIZE[0] + 1.2, TUNNEL_SCREEN_SIZE[1] + 1.2, 0.4]} /></mesh>
      {screen && <mesh material={M.scr} position={[0, 8, -109.45]}><planeGeometry args={TUNNEL_SCREEN_SIZE} /></mesh>}
      <pointLight position={[0, 8, -104]} color="#ff4d4d" intensity={6} distance={18} decay={1.6} />
      <group position={[4, 0, -96]}>
        <mesh material={M.frame} position={[0, 1.4, 0]} castShadow><boxGeometry args={[3.2, 2.8, 1.8]} /></mesh>
        <group position={[0, 2.85, 0]} rotation={[0.5 - lever * 1.2, 0, 0]}>
          <mesh material={M.spike} position={[0, 1.6, 0]}><cylinderGeometry args={[0.13, 0.13, 3.2, 10]} /></mesh>
          <mesh material={M.red} position={[0, 3.3, 0]} castShadow><sphereGeometry args={[0.42, 16, 12]} /></mesh>
        </group>
      </group>
    </group>
  </group>;
};
// firework: a little rocket rising (u 0..1), then a big burst (b 0..1) of sparks that fall
export const Firework: React.FC<{p: [number, number, number]; rise: number; burst: number; h?: number}> = ({p, rise, burst, h = 40}) => {
  const M = useMemo(() => ['#fff3b0', '#ff7a59', '#5ff0ff', '#ffffff'].map((c) => new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(1.5), toneMapped: false, transparent: true})), []);
  const dirs = useMemo(() => { const r = rng(12); return Array.from({length: 90}, () => { const a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1); return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a), r()]; }); }, []);
  const top = add(p, [0, h, 0]);
  return <group>
    {rise > 0 && rise < 1 && <group position={add(p, [0, h * rise, 0])}>
      <mesh material={M[0]} scale={[0.3, 0.9, 0.3]}><sphereGeometry args={[1, 8, 6]} /></mesh>
      {[1, 2, 3].map((k) => <mesh key={k} material={M[1]} position={[0, -k * 0.9, 0]} scale={0.35 - k * 0.08}><sphereGeometry args={[1, 6, 4]} /></mesh>)}
    </group>}
    {burst > 0 && dirs.map(([x, y, z, s], i) => { const R = 26 * Math.sqrt(burst) * (0.7 + s * 0.3), m = M[i % 4]; m.opacity = Math.max(0, 1 - burst * 0.9);
      return <mesh key={i} material={m} position={[top[0] + x * R, top[1] + y * R - 14 * burst * burst, top[2] + z * R]} scale={0.6 * (1 - burst * 0.5)}><sphereGeometry args={[1, 6, 4]} /></mesh>; })}
    {burst > 0 && burst < 0.6 && <pointLight position={top} color="#ffd9a0" intensity={1200 * (0.6 - burst)} distance={300} decay={1.4} />}
  </group>;
};
