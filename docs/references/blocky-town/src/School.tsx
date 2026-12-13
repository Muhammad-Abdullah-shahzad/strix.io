import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTex, rng, shade} from './tex';

// School sets, built in code at world scale (avatar 5.2 tall). Each set sits far from the city so nothing else shows.
//  SCHOOL_FRONT: outside, entrance stairs face +z. Stairs: 8 steps of 0.8 up, 2 deep, from z = 30 (bottom) to z = 14 (top, door at z = 10).
//  CLASSROOM: x -20..20, z -15..15, height 14. Board on the front wall (z = -15). Desks face -z.
//  GYM: x -40..40, z -25..25, height 26. Hoops at x = ±38. Bleachers along z = -25.
export const SCHOOL_FRONT: [number, number, number] = [-3000, 0, 0];
export const CLASSROOM: [number, number, number] = [-3000, 0, -1000];
export const GYM: [number, number, number] = [-3000, 0, -2000];
export const STEP = {h: 0.8, d: 2, n: 8, z0: 30};
export const DESKS = Array.from({length: 12}, (_, i) => [-12 + (i % 4) * 8, -1 + Math.floor(i / 4) * 7] as [number, number]); // desk centres (x, z), relative to CLASSROOM

const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({roughness: 0.8, ...o});
const rep = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(x, y); c.needsUpdate = true; return c; };
const Box = ({p, s, m, cast = true}: {p: number[]; s: number[]; m: THREE.Material | THREE.Material[]; cast?: boolean}) =>
  <mesh position={p as any} scale={s as any} material={m} castShadow={cast} receiveShadow><boxGeometry /></mesh>;
const text = (g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, col: string, font = '"Arial Black", Arial') => {
  g.font = `900 ${px}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y);
};
const speck = (g: CanvasRenderingContext2D, w: number, h: number, n: number, a = 0.04) => { const r = rng(3); for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(60,60,80,${a})`; g.fillRect(r() * w, r() * h, 3, 3); } };

// ---------- textures ----------
const facadeTex = () => canvasTex('schoolFacade', 256, 256, (g, w, h) => {   // one 10 x 10 bay: cream wall + window
  g.fillStyle = '#f5d9a2'; g.fillRect(0, 0, w, h); speck(g, w, h, 300);
  g.fillStyle = 'rgba(160,110,50,0.14)'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 2);          // plank lines
  g.fillStyle = '#ffffff'; g.fillRect(52, 48, 152, 150);
  const gr = g.createLinearGradient(0, 56, 0, 190); gr.addColorStop(0, '#a6d8fa'); gr.addColorStop(1, '#6db4ec'); g.fillStyle = gr; g.fillRect(60, 56, 136, 134);
  g.fillStyle = '#ffffff'; g.fillRect(124, 56, 8, 134); g.fillRect(60, 118, 136, 8);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(70, 60, 22, 126);
  g.fillStyle = '#d9b97c'; g.fillRect(44, 198, 168, 14);
});
const brickBase = () => canvasTex('schoolBrick', 256, 128, (g, w, h) => {
  g.fillStyle = '#efe3da'; g.fillRect(0, 0, w, h); const r = rng(5);
  for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { g.fillStyle = shade('#c8574d', 0.9 + r() * 0.18); g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); }
});
const signTex = () => canvasTex('schoolSign', 1024, 200, (g, w, h) => {
  g.fillStyle = '#1f3c88'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14);
  text(g, 'SUNNY HILLS SCHOOL', w / 2, h / 2 + 4, 96, '#ffffff');
});
const clockTex = () => canvasTex('clock', 256, 256, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2b3246'; g.lineWidth = 12; g.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillStyle = '#2b3246'; g.fillRect(128 + Math.sin(a) * 96 - 5, 128 - Math.cos(a) * 96 - 5, 10, 10); }
  g.lineCap = 'round'; g.lineWidth = 12; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 62); g.stroke(); g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(178, 128); g.stroke();
});
const grassTex = () => canvasTex('grassField', 128, 128, (g, w, h) => { g.fillStyle = '#86d46b'; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 500; i++) { g.fillStyle = r() < 0.5 ? '#7bc962' : '#94dc78'; g.fillRect(r() * w, r() * h, 3, 5); } });
const pathTex = () => canvasTex('schoolPath', 128, 128, (g, w, h) => { g.fillStyle = '#e8e4dc'; g.fillRect(0, 0, w, h); speck(g, w, h, 120, 0.03); g.fillStyle = '#cfc9bd'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); });
const boardTex = () => canvasTex('chalkboard', 1024, 400, (g, w, h) => {
  g.fillStyle = '#2f6b4f'; g.fillRect(0, 0, w, h); speck(g, w, h, 900, 0.05);
  g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 30; g.beginPath(); g.moveTo(80, 300); g.bezierCurveTo(300, 260, 500, 340, 900, 290); g.stroke();
  text(g, 'POWERS 101', 300, 110, 82, '#f8f8f0', '"Chalkboard SE", "Comic Sans MS", cursive');
  text(g, '1. Never fly indoors', 330, 210, 48, '#f8f8f0', '"Chalkboard SE", "Comic Sans MS", cursive');
  text(g, '2. No x-ray in tests', 340, 280, 48, '#f8f8f0', '"Chalkboard SE", "Comic Sans MS", cursive');
  text(g, '2 + 2 = ?', 800, 160, 70, '#ffe28a', '"Chalkboard SE", "Comic Sans MS", cursive');
});
const classWallTex = () => canvasTex('classWall', 128, 256, (g, w, h) => {
  g.fillStyle = '#bfe8df'; g.fillRect(0, 0, w, h); g.fillStyle = '#a7dccf'; g.fillRect(0, h * 0.62, w, h * 0.38); g.fillStyle = '#ffffff'; g.fillRect(0, h * 0.6, w, 8);
});
const tileFloor = () => canvasTex('classFloor', 128, 128, (g, w, h) => {
  g.fillStyle = '#e9e2d4'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9cfbd'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); speck(g, w, h, 100, 0.03);
});
const posterTex = (k: number) => canvasTex(`classPoster-${k}`, 192, 256, (g, w, h) => {
  const bg = ['#ffe9a6', '#ffd3e2', '#d6ecff'][k]; g.fillStyle = bg; g.fillRect(0, 0, w, h);
  text(g, ['FLY SAFE', 'BE KIND', 'READ!'][k], w / 2, 40, 30, '#2b3246');
  g.fillStyle = ['#3b82f6', '#ff5a6e', '#2fbf71'][k];
  if (k === 0) { g.beginPath(); g.moveTo(96, 80); g.lineTo(150, 200); g.lineTo(96, 170); g.lineTo(42, 200); g.fill(); }
  else if (k === 1) { g.beginPath(); g.arc(70, 130, 34, 0, Math.PI * 2); g.arc(122, 130, 34, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(38, 145); g.lineTo(96, 215); g.lineTo(154, 145); g.fill(); }
  else { g.fillRect(40, 90, 50, 120); g.fillStyle = '#ffb020'; g.fillRect(100, 90, 50, 120); }
});
const gymFloor = () => canvasTex('gymFloor', 1024, 640, (g, w, h) => {
  for (let i = 0; i < 32; i++) { g.fillStyle = ['#e2a668', '#dc9c5e', '#e8b074', '#d99858'][i % 4]; g.fillRect(0, i * 20, w, 20); g.fillStyle = 'rgba(120,70,30,0.25)'; g.fillRect(0, i * 20, w, 2); }
  g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(40, 40, w - 80, h - 80);
  g.beginPath(); g.moveTo(w / 2, 40); g.lineTo(w / 2, h - 40); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, 80, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(59,130,246,0.55)'; g.fillRect(40, h / 2 - 90, 150, 180); g.fillRect(w - 190, h / 2 - 90, 150, 180);
  g.strokeStyle = '#ffffff'; for (const x of [40, w - 40]) { g.beginPath(); g.arc(x, h / 2, 230, x < w / 2 ? -1.2 : Math.PI - 1.2, x < w / 2 ? 1.2 : Math.PI + 1.2); g.stroke(); }
  g.fillStyle = 'rgba(255,90,110,0.85)'; g.beginPath(); g.arc(w / 2, h / 2, 60, 0, Math.PI * 2); g.fill();
});
const gymWall = () => canvasTex('gymWall', 128, 256, (g, w, h) => {
  g.fillStyle = '#f4f6fb'; g.fillRect(0, 0, w, h); g.fillStyle = '#3b82f6'; g.fillRect(0, h * 0.7, w, h * 0.3); g.fillStyle = '#ffd23f'; g.fillRect(0, h * 0.68, w, 8);
  g.fillStyle = 'rgba(40,60,100,0.08)'; for (let y = 0; y < h * 0.68; y += 32) g.fillRect(0, y, w, 2);
});
const bannerTex = (s: string, c: string) => canvasTex(`gymBanner-${s}`, 512, 160, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, 10); text(g, s, w / 2, h / 2 + 4, 64, '#ffffff'); });
const scoreTex = () => canvasTex('score', 512, 256, (g, w, h) => {
  g.fillStyle = '#101624'; g.fillRect(0, 0, w, h); text(g, 'HOME', 128, 44, 40, '#ffffff'); text(g, 'AWAY', 384, 44, 40, '#ffffff');
  text(g, '98', 128, 150, 120, '#ff4a5e'); text(g, '12', 384, 150, 120, '#ffd23f'); text(g, 'PERIOD 2', w / 2, 226, 32, '#5ff2ff');
});

// ---------- SCHOOL FRONT ----------
export const SchoolFront: React.FC = () => {
  const M = useMemo(() => {
    const fac = facadeTex();
    return {
      wall: std({map: rep(fac, 12, 3)}), side: std({map: rep(fac, 3, 3)}), brick: std({map: rep(brickBase(), 24, 2)}), trim: std({color: '#ffffff'}),
      roof: std({color: '#c8574d'}), nose: std({color: '#a9a091'}), entry: std({color: '#ffe9a6'}), hedge: std({color: '#3fbf52', roughness: 0.95}), bed: std({color: '#b9673f'}), bloom: ['#ff5a8a', '#ffd23f', '#8a5cf6', '#ffffff'].map((c) => std({color: c})), sign: new THREE.MeshBasicMaterial({map: signTex()}), clock: std({map: clockTex(), roughness: 0.5}),
      grass: std({map: rep(grassTex(), 60, 60), roughness: 1}), path: std({map: rep(pathTex(), 8, 12)}), step: std({color: '#ece7de'}),
      door: std({color: '#1f3c88', roughness: 0.5}), glass: std({color: '#9cd2f7', roughness: 0.1, emissive: '#5aa6e6', emissiveIntensity: 0.2}),
      pole: std({color: '#c9ced8', metalness: 0.4, roughness: 0.4}), flag: std({color: '#ff5a6e', side: THREE.DoubleSide}),
      trunk: std({color: '#8a5a3c'}), leaf: std({color: '#58e04e', roughness: 0.9}), fence: std({color: '#ffffff'}), house: std({color: '#ffd7b8'}),
    };
  }, []);
  const trees = useMemo(() => { const r = rng(4); return Array.from({length: 14}, (_, i) => [(i % 2 ? 1 : -1) * (42 + r() * 40), 26 + r() * 50, 0.8 + r() * 0.5]); }, []);
  return (
    <group position={SCHOOL_FRONT}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 60]} material={M.grass} receiveShadow><planeGeometry args={[1200, 1200]} /></mesh>
      <Box p={[0, 0.06, 60]} s={[26, 0.12, 60]} m={M.path} cast={false} />
      {/* building: 120 wide, 34 tall, 30 deep, front face at z = 10 */}
      <Box p={[0, 17, -5]} s={[120, 34, 30]} m={[M.side, M.side, M.trim, M.trim, M.wall, M.wall]} />
      <Box p={[0, 3, 10.3]} s={[120.6, 6, 0.6]} m={M.brick} />
      <Box p={[0, 34.6, -5]} s={[123, 1.4, 33]} m={M.roof} /><Box p={[0, 23, 10.4]} s={[120.4, 0.6, 0.8]} m={M.trim} />
      {/* entrance block, sign, clock, doors */}
      <Box p={[0, 20, 11]} s={[30, 40, 3]} m={M.entry} />
      {[-15.4, 15.4].map((x) => <Box key={`p${x}`} p={[x, 20, 11.6]} s={[1.6, 40, 3.4]} m={M.trim} />)}
      <Box p={[0, 24.4, 12.7]} s={[30.8, 0.8, 0.5]} m={M.trim} />
      <Box p={[0, 40.6, 11]} s={[31, 1.4, 4]} m={M.roof} />
      <mesh position={[0, 27.5, 12.6]} material={M.sign}><planeGeometry args={[27, 5.3]} /></mesh>
      {/* entrance detail: canopy over the doors, two columns, windows above the sign */}
      <Box p={[0, 18.6, 15.2]} s={[22, 0.8, 6]} m={M.roof} />
      {[-10, 10].map((x) => <Box key={`c${x}`} p={[x, 12.4 / 2 + 6.4, 17.4]} s={[1.4, 12.4, 1.4]} m={M.trim} />)}
      {[-8.5, 0, 8.5].map((x) => <group key={`w${x}`}><Box p={[x, 21.6, 12.55]} s={[6.4, 2.6, 0.2]} m={M.trim} cast={false} /><Box p={[x, 21.6, 12.7]} s={[5.6, 2, 0.1]} m={M.glass} cast={false} /></group>)}
      <mesh position={[0, 34.5, 12.6]} material={M.clock}><circleGeometry args={[3.6, 48]} /></mesh>
      {[-4.2, 4.2].map((x) => <group key={x}><Box p={[x, 11.9, 12.7]} s={[8, 11, 0.4]} m={M.door} /><Box p={[x, 13.4, 12.95]} s={[6, 6, 0.1]} m={M.glass} cast={false} /></group>)}
      {/* stairs: 8 solid steps up to a landing in front of the doors (each step is a block from the ground up: no overlapping faces) */}
      {Array.from({length: STEP.n}, (_, i) => <Box key={i} p={[0, STEP.h * (i + 1) / 2, STEP.z0 - STEP.d * (i + 0.5)]} s={[34, STEP.h * (i + 1), STEP.d]} m={M.step} />)}
      {/* a darker edge strip on every step, so the stairs read from any angle */}
      {Array.from({length: STEP.n}, (_, i) => <Box key={`n${i}`} p={[0, STEP.h * (i + 1) + 0.03, STEP.z0 - STEP.d * i - 0.1]} s={[34.1, 0.1, 0.3]} m={M.nose} cast={false} />)}
      <Box p={[0, STEP.h * STEP.n / 2, (STEP.z0 - STEP.d * STEP.n + 12.5) / 2]} s={[34, STEP.h * STEP.n, STEP.z0 - STEP.d * STEP.n - 12.5]} m={M.step} />
      {/* depth on the wings: a sill under every window, hedges and flower beds along the wall, lamps by the path */}
      {[-55, -45, -35, -25, 25, 35, 45, 55].map((x) => [0, 1, 2].map((f) => <Box key={`s${x}${f}`} p={[x, f * 11.33 + 2.5, 10.5]} s={[6.8, 0.45, 1]} m={M.trim} cast={false} />))}
      {[-1, 1].map((s) => <group key={`g${s}`}>
        <Box p={[s * 38, 1.6, 13.5]} s={[42, 3.2, 3]} m={M.hedge} />
        <Box p={[s * 38, 0.5, 16.6]} s={[42, 1, 2.2]} m={M.bed} />
        {Array.from({length: 14}, (_, i) => <mesh key={i} position={[s * (18.5 + i * 3), 1.4, 16.6]} material={M.bloom[i % 4]} castShadow><sphereGeometry args={[0.55, 10, 8]} /></mesh>)}
        <Box p={[s * 15, 6, 40]} s={[0.4, 12, 0.4]} m={M.pole} /><mesh position={[s * 15, 12.4, 40]} material={M.trim}><sphereGeometry args={[0.9, 14, 10]} /></mesh>
      </group>)}
      {/* flag pole, fence, trees, houses far behind */}
      <Box p={[-26, 18, 24]} s={[0.5, 36, 0.5]} m={M.pole} /><mesh position={[-22.5, 33, 24]} material={M.flag}><planeGeometry args={[7, 4]} /></mesh>
      {[-1, 1].map((s) => Array.from({length: 18}, (_, i) => <Box key={`${s}${i}`} p={[s * (16 + i * 3.4), 1.4, 46]} s={[0.4, 2.8, 0.4]} m={M.fence} />))}
      {[-1, 1].map((s) => <Box key={`r${s}`} p={[s * 46.5, 2.3, 46]} s={[61, 0.4, 0.3]} m={M.fence} />)}
      {trees.map(([x, z, k], i) => <group key={i} position={[x, 0, z]} scale={k}>
        <mesh position={[0, 4, 0]} material={M.trunk} castShadow><cylinderGeometry args={[0.6, 0.8, 8, 10]} /></mesh>
        {[[0, 11, 0, 5], [3, 9.5, 1, 3.6], [-3, 9.6, -1, 3.8], [0, 14.5, 0, 3.4]].map(([a, b, c, d], j) =>
          <mesh key={j} position={[a, b, c]} material={M.leaf} castShadow><icosahedronGeometry args={[d, 2]} /></mesh>)}
      </group>)}
      {Array.from({length: 10}, (_, i) => <Box key={`h${i}`} p={[-220 + i * 48, 9, -120]} s={[30, 18, 24]} m={M.house} cast={false} />)}
    </group>
  );
};

// ---------- CLASSROOM ----------
export const Classroom: React.FC = () => {
  const M = useMemo(() => ({
    floor: std({map: rep(tileFloor(), 10, 8)}), wall: std({map: rep(classWallTex(), 12, 1)}), ceil: std({color: '#f7f8fb'}),
    board: std({map: boardTex(), roughness: 0.9}), frame: std({color: '#b98557'}), desk: std({color: '#e7c08a'}), metal: std({color: '#8f97a8', metalness: 0.4, roughness: 0.4}),
    chairs: ['#ff5a6e', '#3b82f6', '#ffb020', '#2fbf71', '#8a5cf6', '#19c3c9'].map((c) => std({color: c, roughness: 0.5})),
    tdesk: std({color: '#a9744f'}), white: std({color: '#ffffff'}), glass: std({color: '#bfe6ff', emissive: '#9fd6ff', emissiveIntensity: 0.6, roughness: 0.1}),
    light: new THREE.MeshBasicMaterial({color: new THREE.Color(1.15, 1.15, 1.1)}), posters: [0, 1, 2].map((k) => std({map: posterTex(k)})),
    clock: std({map: clockTex()}), apple: std({color: '#ff3d4d', roughness: 0.4}), book: std({color: '#3b82f6'}),
  }), []);
  return (
    <group position={CLASSROOM}>
      <Box p={[0, -0.2, 0]} s={[40, 0.4, 30]} m={M.floor} cast={false} /><Box p={[0, 14.2, 0]} s={[40, 0.4, 30]} m={M.ceil} cast={false} />
      <Box p={[0, 7, -15.2]} s={[40, 14, 0.4]} m={M.wall} /><Box p={[0, 7, 15.2]} s={[40, 14, 0.4]} m={M.wall} /><Box p={[20.2, 7, 0]} s={[0.4, 14, 30]} m={M.wall} />
      {/* left wall with three big windows (sky shows through) */}
      {[-10, 0, 10].map((z, i) => <group key={i}>
        <Box p={[-20.2, 4.4 / 2, z]} s={[0.4, 4.4, 8.4]} m={M.wall} /><Box p={[-20.2, 12.6, z]} s={[0.4, 3.2, 8.4]} m={M.wall} />
        <mesh position={[-20.05, 7.7, z]} rotation={[0, Math.PI / 2, 0]} material={M.glass}><planeGeometry args={[7.6, 6.2]} /></mesh>
        <Box p={[-19.9, 7.7, z]} s={[0.25, 6.6, 0.25]} m={M.white} /><Box p={[-19.9, 7.7, z]} s={[0.25, 0.25, 7.8]} m={M.white} />
      </group>)}
      {[-15, -5, 5, 15].map((z) => <Box key={z} p={[-20.2, 7, z]} s={[0.4, 14, 1.6]} m={M.wall} />)}
      {/* chalkboard, teacher's desk with an apple, clock, posters */}
      <Box p={[2, 7.4, -14.9]} s={[24.6, 7.6, 0.3]} m={M.frame} /><mesh position={[2, 7.4, -14.7]} material={M.board}><planeGeometry args={[24, 7]} /></mesh>
      <Box p={[2, 3.4, -14.6]} s={[24, 0.3, 0.6]} m={M.frame} />
      <Box p={[4, 2.6, -9.5]} s={[9, 0.5, 4]} m={M.tdesk} /><Box p={[4, 1.2, -9.5]} s={[8.6, 2.4, 3.6]} m={M.tdesk} />
      <mesh position={[6.4, 3.25, -9.2]} material={M.apple} castShadow><sphereGeometry args={[0.42, 16, 12]} /></mesh>
      <Box p={[2.5, 3.05, -9.6]} s={[1.6, 0.4, 1.2]} m={M.book} />
      <mesh position={[-14, 11.4, -14.95]} material={M.clock}><circleGeometry args={[1.5, 40]} /></mesh>
      {[0, 1, 2].map((k) => <mesh key={k} position={[19.95, 8.5, -8 + k * 8]} rotation={[0, -Math.PI / 2, 0]} material={M.posters[k]}><planeGeometry args={[3.6, 4.8]} /></mesh>)}
      {/* ceiling lights */}
      {[-8, 8].map((x) => [-6, 6].map((z) => <Box key={`${x}${z}`} p={[x, 13.9, z]} s={[8, 0.2, 1.6]} m={M.light} cast={false} />))}
      <pointLight position={[0, 12, 0]} color="#fff6e6" intensity={260} distance={50} decay={2} />
      {/* 12 desks + chairs facing the board */}
      {DESKS.map(([x, z], i) => <group key={i} position={[x, 0, z]}>
        <Box p={[0, 3.1, -1.2]} s={[5, 0.3, 3]} m={M.desk} />
        {[[-2.2, -2.4], [2.2, -2.4], [-2.2, 0], [2.2, 0]].map(([a, b], j) => <Box key={j} p={[a, 1.5, b]} s={[0.25, 3, 0.25]} m={M.metal} cast={false} />)}
        <Box p={[0, 1.75, 1.6]} s={[2.8, 0.3, 2.4]} m={M.chairs[i % 6]} /><Box p={[0, 3.3, 2.8]} s={[2.8, 2.8, 0.3]} m={M.chairs[i % 6]} />
        {[[-1.2, 0.6], [1.2, 0.6], [-1.2, 2.6], [1.2, 2.6]].map(([a, b], j) => <Box key={`c${j}`} p={[a, 0.85, b]} s={[0.2, 1.7, 0.2]} m={M.metal} cast={false} />)}
      </group>)}
    </group>
  );
};

// ---------- GYM ----------
export const Gym: React.FC = () => {
  const M = useMemo(() => ({
    floor: std({map: gymFloor(), roughness: 0.35}), wall: std({map: rep(gymWall(), 16, 1)}), ceil: std({color: '#d9dee8'}), beam: std({color: '#9aa3b5'}),
    bleach: ['#3b82f6', '#2f6fd8'].map((c) => std({color: c, roughness: 0.6})), board: std({color: '#ffffff', roughness: 0.4}), rim: std({color: '#ff6a2f', roughness: 0.4}),
    pole: std({color: '#2b3246'}), net: std({color: '#ffffff', transparent: true, opacity: 0.8}), light: new THREE.MeshBasicMaterial({color: new THREE.Color(1.2, 1.2, 1.15)}),
    banners: [['GO HEROES', '#ff5a6e'], ['POWER UP!', '#8a5cf6'], ['CHAMPIONS', '#2fbf71']].map(([s, c]) => new THREE.MeshBasicMaterial({map: bannerTex(s, c)})),
    score: new THREE.MeshBasicMaterial({map: scoreTex()}),
  }), []);
  return (
    <group position={GYM}>
      <Box p={[0, -0.2, 0]} s={[80, 0.4, 50]} m={M.floor} cast={false} /><Box p={[0, 26.2, 0]} s={[80, 0.4, 50]} m={M.ceil} cast={false} />
      <Box p={[0, 13, -25.2]} s={[80, 26, 0.4]} m={M.wall} /><Box p={[0, 13, 25.2]} s={[80, 26, 0.4]} m={M.wall} />
      <Box p={[-40.2, 13, 0]} s={[0.4, 26, 50]} m={M.wall} /><Box p={[40.2, 13, 0]} s={[0.4, 26, 50]} m={M.wall} />
      {[-30, -15, 0, 15, 30].map((x) => <Box key={x} p={[x, 24.5, 0]} s={[1, 1.6, 50]} m={M.beam} cast={false} />)}
      {[-22, 0, 22].map((x) => [-12, 12].map((z) => <Box key={`${x}${z}`} p={[x, 25.7, z]} s={[6, 0.3, 6]} m={M.light} cast={false} />))}
      <pointLight position={[0, 22, 0]} color="#ffffff" intensity={900} distance={90} decay={2} />
      {/* bleachers along the back wall */}
      {Array.from({length: 6}, (_, i) => <Box key={i} p={[0, 0.9 + i * 1.8, -23.5 + i * 0.0 - 0.1]} s={[60, 1.8, 3 + (5 - i) * 2.6]} m={M.bleach[i % 2]} />)}
      {/* hoops at both ends */}
      {[-1, 1].map((s) => <group key={s} position={[s * 38.6, 0, 0]} rotation={[0, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
        <Box p={[0, 8, -1]} s={[0.8, 16, 0.8]} m={M.pole} />
        <Box p={[0, 15.5, 0.6]} s={[7, 4.2, 0.3]} m={M.board} />
        <mesh position={[0, 13.8, 1.9]} rotation={[Math.PI / 2, 0, 0]} material={M.rim}><torusGeometry args={[1.1, 0.12, 8, 24]} /></mesh>
        <mesh position={[0, 12.9, 1.9]} material={M.net}><cylinderGeometry args={[1.1, 0.7, 1.8, 14, 1, true]} /></mesh>
      </group>)}
      {M.banners.map((m, i) => <mesh key={i} position={[-24 + i * 24, 19, -24.9]} material={m}><planeGeometry args={[14, 4.4]} /></mesh>)}
      <mesh position={[0, 19, 24.9]} rotation={[0, Math.PI, 0]} material={M.score}><planeGeometry args={[12, 6]} /></mesh>
    </group>
  );
};
