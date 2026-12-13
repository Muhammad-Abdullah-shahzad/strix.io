import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTex, rng} from './tex';
import {Batch, std, rep, lumpGeo, pebble, speckle, skyTex} from './City';

// The land around the turtle (video 5). The TURTLE stays at the origin; this whole world slides toward −z as the turtle walks (offset = −progress),
// so every camera placed on the town stays valid. Cliff edge ahead at z = CLIFF_Z (drop to the ocean), a beach + ocean to the right (x > 420).
export const CLIFF_Z = 1500, SEA_Y = -60;
// ocean + beach on the LEFT (x < -420) so it shows behind the turtle in the 3/4 shots; the cliff edge straight ahead
const SAND_MATS: THREE.MeshStandardMaterial[] = [];
const sand = () => canvasTex('twSand', 256, 256, (g, w, h) => { g.fillStyle = '#e4cf9c'; g.fillRect(0, 0, w, h); speckle(g, w, h, 3000, 4, 0.08); const r = rng(5);
  for (let i = 0; i < 18; i++) { g.strokeStyle = 'rgba(180,150,100,0.22)'; g.lineWidth = 2.5; g.beginPath(); const y = r() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y - 12, w * 0.6, y + 12, w, y); g.stroke(); } });
const grass = () => canvasTex('twGrass', 256, 256, (g, w, h) => { g.fillStyle = '#8bb35e'; g.fillRect(0, 0, w, h); const r = rng(6); for (let i = 0; i < 1600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(60,110,40,0.2)' : 'rgba(190,220,130,0.18)'; g.fillRect(r() * w, r() * h, 2, 5); } });
const rock = () => canvasTex('twRock2', 256, 256, (g, w, h) => {   // blotchy sandstone with cracks (no stripes)
  g.fillStyle = '#a89a86'; g.fillRect(0, 0, w, h); const r = rng(7);
  for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, s = 10 + r() * 30, gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, r() > 0.5 ? 'rgba(90,80,70,0.35)' : 'rgba(210,198,180,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, 2 * s, 2 * s); }
  g.strokeStyle = 'rgba(60,52,45,0.55)'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { let x = r() * w, y = 0; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 24; y += h / 8; g.lineTo(x, y); } g.stroke(); }
  speckle(g, w, h, 1800, 3, 0.08);
});
const waterTex = () => { const t = canvasTex('twWater', 256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2aa7c9'); gr.addColorStop(1, '#1f8db4'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const r = rng(8);
  for (let i = 0; i < 120; i++) { g.strokeStyle = `rgba(255,255,255,${0.12 + r() * 0.2})`; g.lineWidth = 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 4, x + 16, y); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); return t; };

let world: THREE.Group | null = null;
const buildWorld = () => {
  const G = new THREE.Group(); const r = rng(31);
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 12), lump = lumpGeo(), cone = (() => { const g = new THREE.ConeGeometry(1, 1, 7); g.translate(0, 0.5, 0); return g; })();
  const B = {leaf: new Batch(lump, std({roughness: 0.9, bumpMap: pebble(), bumpScale: 6})), cyl: new Batch(cyl, std({roughness: 0.8})), rock: new Batch(cone, std({map: rock(), roughness: 0.95, flatShading: true})),
    trim: new Batch(box, std({roughness: 0.8}))};
  const plane = (w: number, d: number, m: THREE.Material, x: number, y: number, z: number) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.receiveShadow = true; G.add(p); return p; };
  // land: sand plain (z < CLIFF_Z, x < 420), grass patches, a beach slope to the right, the ocean below the cliff and beyond the beach
  const sandM = std({map: rep(sand(), 160, 220)}); SAND_MATS.push(sandM); plane(2400 + 420, CLIFF_Z + 4000, sandM, -420 + (2400 + 420) / 2, 0, CLIFF_Z / 2 - 2000);
  for (let i = 0; i < 0; i++) { const g = new THREE.Mesh(new THREE.CircleGeometry(30 + r() * 70, 24), std({map: rep(grass(), 4, 4), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4}));
    g.rotation.x = -Math.PI / 2; g.position.set(-1500 + r() * 1850, 0.2, -2000 + r() * (CLIFF_Z + 1800)); if (Math.abs(g.position.x) < 300 && g.position.z > -500 && g.position.z < 600) continue; g.receiveShadow = true; G.add(g); }
  // the beach: a slab tilted so it runs from y 0 at x ≈ 410 down to the sea (y ≈ −166) at x ≈ 1090
  const beach = new THREE.Mesh(new THREE.PlaneGeometry(700, CLIFF_Z + 4000), std({map: rep(sand(), 50, 220), color: '#f0e0b6'}));
  beach.rotation.set(-Math.PI / 2, -Math.atan2(-SEA_Y, 300), 0); beach.position.set(-420 - 150, SEA_Y / 2, CLIFF_Z / 2 - 2000); beach.scale.set(Math.hypot(300, SEA_Y) / 700, 1, 1); beach.receiveShadow = true; G.add(beach);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), std({map: waterTex(), roughness: 0.12, metalness: 0.25})); sea.rotation.x = -Math.PI / 2; sea.position.set(0, SEA_Y, 0); G.add(sea);
  // the cliff face along z = CLIFF_Z, rocks at its foot
  const cliff = new THREE.Mesh(new THREE.BoxGeometry(2820, -SEA_Y + 2, 60), std({map: rep(rock(), 40, 1), roughness: 0.95})); cliff.position.set(-420 + 1410, SEA_Y / 2, CLIFF_Z + 30); cliff.castShadow = true; cliff.receiveShadow = true; G.add(cliff);
  for (let i = 0; i < 50; i++) B.rock.add(-400 + r() * 2800, SEA_Y - 4, CLIFF_Z + 70 + r() * 140, 14 + r() * 30, 16 + r() * 40, 14 + r() * 30, '#8e8476');
  const lip = new THREE.Mesh(new THREE.BoxGeometry(2820, 2, 8), std({color: '#7fa65a', roughness: 0.9})); lip.position.set(-420 + 1410, 0.6, CLIFF_Z + 2); G.add(lip);
  // palms, bushes and rocks on the plain (kept away from the turtle's path |x| < 300)
  for (let i = 0; i < 420; i++) { const x = -400 + r() * 2200, z = -2500 + r() * (CLIFF_Z + 2400); if (Math.abs(x) < 320 || z > CLIFF_Z - 20) continue;
    if (r() > 0.45) { const s = 1.4 + r() * 1.2; for (let k = 0; k < 4; k++) B.cyl.add(x + k * 0.4 * s, (1.6 + k * 3) * s, z, (0.6 - k * 0.06) * s, 3 * s, (0.6 - k * 0.06) * s, '#8a6a45');
      for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI * 2; B.leaf.add(x + 1.6 * s + Math.sin(a) * 2.6 * s, 12 * s, z + Math.cos(a) * 2.6 * s, 3.2 * s, 0.7 * s, 1.4 * s, j % 2 ? '#4f9a45' : '#5aa84c'); } }
    else if (r() > 0.5) B.leaf.add(x, 3, z, 6 + r() * 6, 4 + r() * 3, 6 + r() * 6, '#5a9a48');
    else B.rock.add(x, -1, z, 6 + r() * 10, 6 + r() * 12, 6 + r() * 10, '#a39886'); }
  // a little harbour village on the beach (seen in the "toward the ocean" shots): huts + a pier + boats
  for (let i = 0; i < 10; i++) { const z = -300 + i * 90; B.trim.add(-470, -14, z, 16, 8, 14, ['#fbf3e4', '#f4e6cf', '#e8f1ef'][i % 3]); B.trim.add(-470, -9, z, 18, 2, 16, '#ff7a59'); }
  B.trim.add(-800, SEA_Y + 3, 300, 160, 2, 8, '#a8896a');
  for (const [x, z] of [[-900, 200], [-980, 420], [-860, 640], [-1100, 80]]) { B.trim.add(x, SEA_Y + 2, z, 10, 4, 26, '#ffffff'); B.cyl.add(x, SEA_Y + 16, z, 0.3, 24, 0.3, '#e6e8ea'); }
  for (let i = 0; i < 30; i++) { const x = -450 - r() * 60, z = -1500 + i * 100; const s = 1.6; for (let k = 0; k < 4; k++) B.cyl.add(x + k * 0.4 * s, -18 + (1.6 + k * 3) * s, z, (0.6 - k * 0.06) * s, 3 * s, (0.6 - k * 0.06) * s, '#8a6a45'); for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI * 2; B.leaf.add(x + 1.6 * s + Math.sin(a) * 2.6 * s, -18 + 12 * s, z + Math.cos(a) * 2.6 * s, 3.2 * s, 0.7 * s, 1.4 * s, j % 2 ? '#4f9a45' : '#5aa84c'); } }
  for (const b of Object.values(B)) G.add((b as Batch).mesh());
  return G;
};
export const World: React.FC<{offset: number; lift?: number; visible?: boolean; night?: boolean}> = ({offset, lift = 0, visible = true, night = false}) => {
  const g = world ?? (world = buildWorld());
  for (const m of SAND_MATS) m.color.setScalar(night ? 0.45 : 0.88);
  g.position.set(0, -lift, -offset); g.visible = visible;
  return <primitive object={g} />;
};
// soft cumulus puffs for the flight through the clouds
export const Clouds: React.FC<{y: number; n?: number; spread?: number; seed?: number; t?: number}> = ({y, n = 40, spread = 1400, seed = 3, t = 0}) => {
  const M = useMemo(() => new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 1, transparent: true, opacity: 0.92}), []);
  const puffs = useMemo(() => { const r = rng(seed); return Array.from({length: n}, () => ({x: (r() - 0.5) * spread, z: (r() - 0.5) * spread, s: 30 + r() * 60, k: 3 + Math.floor(r() * 3)})); }, [n, spread, seed]);
  return <group position={[0, y, 0]}>{puffs.map((p, i) => <group key={i} position={[p.x, Math.sin(t * 0.3 + i) * 3, p.z]}>
    {Array.from({length: p.k}, (_, j) => <mesh key={j} material={M} position={[(j - p.k / 2) * p.s * 0.55, (j % 2) * p.s * 0.2, (j % 3 - 1) * p.s * 0.3]} scale={[p.s * 0.7, p.s * 0.45, p.s * 0.6]}><sphereGeometry args={[1, 16, 12]} /></mesh>)}
  </group>)}</group>;
};
export const TurtleSky: React.FC<{night: boolean}> = ({night}) => {
  const M = useMemo(() => ({d: new THREE.MeshBasicMaterial({map: skyTex('day'), color: new THREE.Color(0.72, 0.77, 0.86), side: THREE.BackSide, fog: false, depthWrite: false}), n: new THREE.MeshBasicMaterial({map: skyTex('night'), side: THREE.BackSide, fog: false, depthWrite: false})}), []);
  return <mesh material={night ? M.n : M.d} renderOrder={-2}><sphereGeometry args={[4500, 48, 24]} /></mesh>;
};
