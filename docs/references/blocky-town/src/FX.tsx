import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTex, rng} from './tex';

// Effects. All are driven by the time `t` (seconds) so every render is identical. Keep colours <= 1.0 where they must stay saturated.
const flameTex = () => canvasTex('flame', 128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(64, 76, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.25, 'rgba(255,200,70,0.95)'); gr.addColorStop(0.6, 'rgba(255,90,20,0.6)'); gr.addColorStop(1, 'rgba(255,40,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const puffTex = () => canvasTex('puff', 128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});

// FIRE: rising flame sprites + flickering light. size = height of the flames, power 0..1 (0 = out)
export const Fire: React.FC<{p: [number, number, number]; t: number; size?: number; power?: number; n?: number; light?: boolean}> =
  ({p, t, size = 3, power = 1, n = 16, light = true}) => {
    const mat = useMemo(() => new THREE.SpriteMaterial({map: flameTex(), color: new THREE.Color(0.78, 0.74, 0.7), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}), []);
    const seeds = useMemo(() => { const r = rng(9); return Array.from({length: n}, () => [r(), r(), r(), r()]); }, [n]);
    if (power <= 0.01) return null;
    return <group position={p}>
      {seeds.map(([a, b, c, d], i) => {
        const life = ((t * (1.4 + a)) + b) % 1;                         // 0 at the base -> 1 at the tip
        const x = (c - 0.5) * size * 0.5 * (1 - life * 0.6), z = (d - 0.5) * size * 0.4;
        const s = size * (0.55 - life * 0.42) * power;
        return <sprite key={i} material={mat} position={[x + Math.sin(t * 9 + i) * 0.08 * size, life * size * power, z]} scale={[s, s * 1.25, 1]} />;
      })}
      {light && <pointLight position={[0, size * 0.5, 0]} color="#ff8a3a" intensity={(32 + Math.sin(t * 23) * 8) * size * power} distance={size * 9} decay={2} />}
    </group>;
  };

// SMOKE PUFF: grey cloud that swells and fades from t0 (when a fire goes out, an impact, a landing)
export const Smoke: React.FC<{p: [number, number, number]; t: number; t0: number; size?: number; col?: string; dur?: number}> = ({p, t, t0, size = 3, col = '#9aa0ad', dur = 1.6}) => {
  const mat = useMemo(() => new THREE.SpriteMaterial({map: puffTex(), color: col, transparent: true, depthWrite: false}), [col]);
  const seeds = useMemo(() => { const r = rng(21); return Array.from({length: 12}, () => [r() - 0.5, r(), r() - 0.5, r()]); }, []);
  const u = (t - t0) / dur; if (u < 0 || u > 1) return null;
  mat.opacity = 0.8 * (1 - u);
  return <group position={p}>{seeds.map(([a, b, c, d], i) => {
    const s = size * (0.5 + u * 1.2) * (0.6 + d * 0.6);
    return <sprite key={i} material={mat} position={[a * size * (0.4 + u * 1.3), b * size * 0.8 + u * size * 0.9, c * size * (0.4 + u * 1.3)]} scale={[s, s, 1]} />;
  })}</group>;
};

// RAIN in a box around p (w x h x d): thick streaks you can see at 1080p. stop 0..1 slows the drops and fades them out (the rain stopping)
export const Rain: React.FC<{p: [number, number, number]; t: number; w?: number; h?: number; d?: number; n?: number; stop?: number}> =
  ({p, t, w = 40, h = 30, d = 40, n = 700, stop = 0}) => {
    const {mesh, base, mat} = useMemo(() => {
      const r = rng(5), base = Array.from({length: n}, () => [r() * w - w / 2, r(), r() * d - d / 2, 0.7 + r() * 0.6]);
      const mat = new THREE.MeshBasicMaterial({color: '#e4eeff', transparent: true, opacity: 0.8, depthWrite: false, fog: false});
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 1.5, 0.07), mat, n); mesh.frustumCulled = false;
      return {mesh, base, mat};
    }, [n, w, h, d]);
    const m4 = useMemo(() => new THREE.Matrix4(), []);
    base.forEach(([x, y0, z, sp], i) => {
      const y = h - (((y0 * h) + t * 38 * sp * (1 - stop * 0.85)) % h);
      m4.makeScale(1, 1 - stop * 0.6, 1).setPosition(x + (h - y) * 0.06, y, z); mesh.setMatrixAt(i, m4);
    });
    mesh.instanceMatrix.needsUpdate = true; mat.opacity = 0.8 * (1 - stop);
    if (stop >= 0.99) return null;
    return <primitive object={mesh} position={p} />;
  };

// grey storm cloud (lumpy) — clear 0..1 pulls the clouds apart and fades them
export const StormCloud: React.FC<{p: [number, number, number]; scale?: number; clear?: number; dark?: boolean}> = ({p, scale = 10, clear = 0, dark = true}) => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({color: dark ? '#7b8396' : '#ffffff', roughness: 1, transparent: true}), [dark]);
  mat.opacity = 1 - clear;
  const parts = useMemo(() => { const r = rng(14); return Array.from({length: 9}, (_, i) => [(i - 4) * 0.8 + (r() - 0.5) * 0.5, (r() - 0.5) * 0.5, (r() - 0.5) * 0.8, 0.8 + r() * 0.7]); }, []);
  if (clear >= 0.99) return null;
  return <group position={p} scale={scale}>{parts.map(([x, y, z, s], i) =>
    <mesh key={i} material={mat} position={[x * (1 + clear * 1.5), y, z]} scale={s}><icosahedronGeometry args={[1, 3]} /></mesh>)}</group>;
};

// POWER-OFF PULSE: Max's power. A ring on the ground and a soft shell that grow from p, starting at t0
export const Pulse: React.FC<{p: [number, number, number]; t: number; t0: number; r?: number; dur?: number}> = ({p, t, t0, r = 14, dur = 0.8}) => {
  const M = useMemo(() => ({
    ring: new THREE.MeshBasicMaterial({color: new THREE.Color(0.55, 0.95, 1.0), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending}),
    shell: new THREE.MeshBasicMaterial({color: new THREE.Color(0.45, 0.85, 1.0), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide}),
  }), []);
  const u = (t - t0) / dur; if (u < 0 || u > 1) return null;
  const k = 1 - Math.pow(1 - u, 2.2), s = 0.5 + k * r;
  M.ring.opacity = 0.95 * (1 - u * u); M.shell.opacity = 0.16 * (1 - u);
  const s2 = 0.5 + (1 - Math.pow(1 - Math.max(0, u - 0.18), 2.2)) * r;
  return <group position={p}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.3, 0]} scale={[s, s, 1]} material={M.ring}><ringGeometry args={[0.74, 1, 64]} /></mesh>
    {u > 0.18 && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.32, 0]} scale={[s2, s2, 1]} material={M.ring}><ringGeometry args={[0.86, 1, 64]} /></mesh>}
    <mesh position={[0, 3, 0]} scale={[s * 0.8, s * 0.8, s * 0.8]} material={M.shell}><sphereGeometry args={[1, 32, 20]} /></mesh>
  </group>;
};

// SPEED LINES behind something moving fast along +z (place them at the mover, they trail toward -z)
// rot turns the bundle: [Math.PI / 2, 0, 0] = streaks above something that is falling
export const SpeedLines: React.FC<{p: [number, number, number]; t: number; n?: number; len?: number; col?: string; rot?: [number, number, number]}> = ({p, t, n = 14, len = 9, col = '#ffffff', rot = [0, 0, 0]}) => {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: 0.6, depthWrite: false}), [col]);
  const seeds = useMemo(() => { const r = rng(31); return Array.from({length: n}, () => [r() - 0.5, r(), r()]); }, [n]);
  return <group position={p} rotation={rot}>{seeds.map(([x, y, z], i) => {
    const off = ((t * 3 + z) % 1) * len;
    return <mesh key={i} material={mat} position={[x * 3.4, 0.6 + y * 4.6, -off - 2]}><boxGeometry args={[0.06, 0.06, len * (0.4 + z * 0.5)]} /></mesh>;
  })}</group>;
};

// GROUND SHAKE BURST: dust ring + flying debris at an impact, from t0
export const Impact: React.FC<{p: [number, number, number]; t: number; t0: number; size?: number}> = ({p, t, t0, size = 8}) => {
  const deb = useMemo(() => new THREE.MeshStandardMaterial({color: '#a9b0bf', roughness: 0.9}), []);
  const seeds = useMemo(() => { const r = rng(44); return Array.from({length: 16}, () => [r() * Math.PI * 2, 0.5 + r(), 0.4 + r()]); }, []);
  const u = t - t0; if (u < 0 || u > 1.6) return null;
  return <group position={p}>
    <Smoke p={[0, 0, 0]} t={t} t0={t0} size={size * 0.6} col="#c9ccd6" dur={1.6} />
    {seeds.map(([a, v, s], i) => {
      const r = u * v * size * 1.4, y = Math.max(0, u * v * size * 1.6 - 9.8 * u * u * 2);
      return <mesh key={i} material={deb} position={[Math.cos(a) * r, y + 0.3, Math.sin(a) * r]} rotation={[u * 7 * v, u * 5, 0]} scale={s * 0.5}><boxGeometry /></mesh>;
    })}
  </group>;
};

// CONFETTI falling in a box around p (celebrations). Starts at t0.
export const Confetti: React.FC<{p: [number, number, number]; t: number; t0?: number; w?: number; h?: number; n?: number}> = ({p, t, t0 = 0, w = 30, h = 22, n = 260}) => {
  const {mesh, base} = useMemo(() => {
    const r = rng(61), cols = ['#ff4f6d', '#ffb020', '#19c3c9', '#8a5cf6', '#2fbf71', '#ffe94a', '#ff7ab8'];
    const base = Array.from({length: n}, () => [r() * w - w / 2, r(), r() * w - w / 2, 0.6 + r() * 0.8, r() * 6.28]);
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.2), new THREE.MeshBasicMaterial({side: THREE.DoubleSide, fog: false}), n);
    base.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(cols[i % cols.length]))); mesh.frustumCulled = false;
    return {mesh, base};
  }, [n, w, h]);
  const o = useMemo(() => new THREE.Object3D(), []);
  const tt = Math.max(0, t - t0);
  base.forEach(([x, y0, z, sp, ph], i) => {
    const y = h - (((y0 * h) + tt * 5.5 * sp) % h);
    o.position.set(x + Math.sin(tt * 2 + ph) * 0.8, y, z); o.rotation.set(tt * 5 * sp + ph, tt * 3 + ph, ph); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return <primitive object={mesh} position={p} />;
};
