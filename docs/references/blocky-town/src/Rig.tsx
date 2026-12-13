import React, {useMemo} from 'react';
import {useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {BokehPass} from 'three/examples/jsm/postprocessing/BokehPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {MOODS, Mood, GradeShader, PUNCH} from './look';
import {canvasTex} from './tex';

// Shared camera + light + effects rig for every composition (same pipeline as Test.tsx, which it was taken from).
// A Shot: camera moves from -> to (eased) while looking at look (-> look2), fov, depth of field (focus distance, aperture),
// sc / sr = centre and half-size of the sun's shadow area, mood = light + grade preset (look.ts), shake = camera shake amount.
// fov2 = zoom to this fov during the shot · curve 'crash' = the whole move happens in the first 0.28 s (crash zoom / snap), then holds
// impacts = [[seconds into the shot, strength]] camera jolts that die out in ~0.4 s · bloom = multiplier on the mood's glow (0.4 for close-ups of screens and fire)
export type Shot = {t0: number; t1: number; mood: Mood; from: number[]; to: number[]; look: number[]; look2?: number[];
  fov: number; focus: number; ap: number; sc: number[]; sr: number; shake?: number; tint?: number;
  fov2?: number; curve?: 'crash'; impacts?: [number, number][]; bloom?: number};
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (u: number) => u * 0.6 + (0.5 - Math.cos(Math.PI * u) / 2) * 0.4;
export const lerp3 = (a: number[], b: number[], u: number) => a.map((v, i) => v + (b[i] - v) * u) as [number, number, number];
export const add = (a: number[], b: number[]) => a.map((v, i) => v + b[i]);
export const shotAt = (shots: Shot[], t: number) => shots.find((s) => t >= s.t0 && t < s.t1) ?? shots[shots.length - 1];

const dustRef = {obj: null as THREE.Object3D | null};
export const Dust: React.FC<{t: number}> = ({t}) => {
  const {camera} = useThree();
  const g = useMemo(() => {
    const sprite = canvasTex('dot', 64, 64, (c, w, h) => {
      const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    });
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const make = (n: number, px: number, op: number) => {
      const p = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { p[i * 3] = (r() - 0.5) * 12; p[i * 3 + 1] = (r() - 0.5) * 22; p[i * 3 + 2] = -4 - r() * 20; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
      return new THREE.Points(geo, new THREE.PointsMaterial({size: px, sizeAttenuation: false, map: sprite, transparent: true, opacity: op, depthWrite: false, fog: false}));
    };
    const grp = new THREE.Group(); grp.add(make(46, 7, 0.9), make(10, 15, 0.45)); return grp;
  }, []);
  dustRef.obj = g;
  useFrame(() => { g.position.copy(camera.position); g.quaternion.copy(camera.quaternion); g.translateY(((t * 0.22) % 2) - 1); g.translateX(Math.sin(t * 0.5) * 0.25); });
  return <primitive object={g} />;
};

// red = 0..1 story tint (red sky / alarm) on daylight shots
export const Rig: React.FC<{shot: Shot; t: number; red?: number}> = ({shot: s, t, red = 0}) => {
  const {camera, gl, scene} = useThree();
  const M = MOODS[s.mood];
  const u = s.curve === 'crash' ? 1 - Math.pow(1 - clamp((t - s.t0) / 0.28), 3) : ease(clamp((t - s.t0) / Math.max(0.001, s.t1 - s.t0)));
  const cam = camera as THREE.PerspectiveCamera;
  const L = useMemo(() => {
    const sun = new THREE.DirectionalLight('#fff4e0', 1.6);
    sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004;
    return {sun, hemi: new THREE.HemisphereLight('#f2f8ff', '#e9eef7', 2.2), fog: new THREE.Fog('#dff3fc', 500, 2600)};
  }, []);
  const post = useMemo(() => {
    const v = gl.getDrawingBufferSize(new THREE.Vector2());
    gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0;
    const c = new EffectComposer(gl, new THREE.WebGLRenderTarget(v.x, v.y, {type: THREE.HalfFloatType, samples: 4}));
    c.addPass(new RenderPass(scene, camera));
    const bokeh = new BokehPass(scene, camera, {focus: 10, aperture: 0, maxblur: 0.008});
    const render = bokeh.render.bind(bokeh);
    bokeh.render = (...a: Parameters<typeof render>) => { if (dustRef.obj) dustRef.obj.visible = false; render(...a); if (dustRef.obj) dustRef.obj.visible = true; };
    c.addPass(bokeh);
    const bloom = new UnrealBloomPass(v, 0.3, 0.7, 0.95); c.addPass(bloom);
    c.addPass(new OutputPass());
    const grade = new ShaderPass(GradeShader); c.addPass(grade);
    return {c, bokeh, bloom, grade};
  }, []);
  useFrame(() => {
    let k = s.shake ?? 0;
    for (const [ti, amp] of s.impacts ?? []) { const dt = t - s.t0 - ti; if (dt >= 0) k += amp * Math.exp(-dt * 7); }
    const sh = k ? [Math.sin(t * 61) * k, Math.sin(t * 47 + 1) * k, Math.sin(t * 53 + 2) * k * 0.5] : [0, 0, 0];
    cam.position.set(...(add(lerp3(s.from, s.to, u), sh) as [number, number, number]));
    cam.lookAt(...(s.look2 ? lerp3(s.look, s.look2, u) : (s.look as [number, number, number])));
    cam.fov = s.fov2 !== undefined ? s.fov + (s.fov2 - s.fov) * u : s.fov;
    // near plane follows the subject distance: a close near plane (0.3) on a wide shot wrecks depth precision and the ground planes flicker (z-fighting)
    cam.near = Math.min(4, Math.max(0.25, s.focus * 0.05)); cam.far = 9000; cam.updateProjectionMatrix();
    const U = (post.bokeh as any).uniforms;
    if (U.nearClip) { U.nearClip.value = cam.near; U.farClip.value = cam.far; }
    U.focus.value = s.focus; U.aperture.value = s.ap; U.maxblur.value = s.ap ? 0.008 : 0;
    const c = new THREE.Vector3(...(s.sc as [number, number, number]));
    L.sun.position.copy(c).addScaledVector(new THREE.Vector3(...M.dir).normalize(), 900); L.sun.target.position.copy(c); L.sun.target.updateMatrixWorld();
    const sc = L.sun.shadow.camera; sc.left = sc.bottom = -s.sr; sc.right = sc.top = s.sr; sc.near = 10; sc.far = 2400; sc.updateProjectionMatrix();
    L.sun.shadow.normalBias = Math.max(0.03, (s.sr / 2048) * 1.4);
    const k2 = (s.tint ?? 0) + (s.mood === 'day' ? red : 0);
    L.sun.color.set(M.sun[0]).lerp(new THREE.Color('#ffc2ac'), k2); L.sun.intensity = M.sun[1];
    L.hemi.color.set(M.hemi[0]).lerp(new THREE.Color('#ffc6bb'), k2 * 0.85); L.hemi.groundColor.set(M.hemi[1]); L.hemi.intensity = M.hemi[2];
    L.fog.color.set(M.fog[0]).lerp(new THREE.Color('#ffb7a4'), k2); L.fog.near = M.fog[1]; L.fog.far = M.fog[2];
    scene.fog = L.fog;
    post.bloom.strength = M.bloom * (s.bloom ?? 1);
    const g = post.grade.uniforms; g.lift.value.set(...M.grade.lift); g.gain.value = M.grade.gain; g.sat.value = M.grade.sat; g.gamma.value = M.grade.gamma; g.black.value = M.grade.black ?? PUNCH.black; g.curve.value = M.grade.curve ?? PUNCH.curve; g.vib.value = M.grade.vib ?? PUNCH.vib;
  });
  useFrame(() => post.c.render(), 1);
  return <><primitive object={L.sun} /><primitive object={L.sun.target} /><primitive object={L.hemi} /></>;
};

// =====================================================================================================
// SHOT CHECKS — run once per composition: checkShots(SHOTS). Problems print as "SHOT CHECK: …" in the render log.
// The render log must have none before a video is sent (QUALITY.md §4). Add every new interior set to SETS.
// =====================================================================================================
type SetBox = {name: string; min: [number, number, number]; max: [number, number, number]};
export const SETS: SetBox[] = [
  {name: 'bedroom (Room.tsx)', min: [2987, 0, -11], max: [3013, 14, 11]},
  {name: 'bathroom + its mirror world (BodyProps.tsx)', min: [2991, 0, -1024], max: [3009, 13, -992]},
  {name: 'classroom (School.tsx)', min: [-3020, 0, -1015], max: [-2980, 14, -985]},
  {name: 'gym (School.tsx)', min: [-3040, 0, -2025], max: [-2960, 26, -1975]},
  {name: 'Body Bank hall (BodyProps.tsx)', min: [-3020, 0, -3130], max: [-2980, 28, -2990]},
  {name: 'attic (DragonSets.tsx)', min: [3988, 0, -10], max: [4012, 14, 10]},
  {name: 'hatchery nursery (DragonSets.tsx)', min: [3975, 0, -1018], max: [4025, 18, -982]},
  {name: 'old vault (DragonSets.tsx)', min: [3992, 0, -2020], max: [4008, 13, -1980]},
  {name: 'candy shop (TimeSets.tsx)', min: [4986, 0, -10], max: [5014, 12, 10]},
  {name: "Leo's room (TimeSets.tsx)", min: [4989, 0, -1009], max: [5011, 11, -991]},
  {name: 'cafeteria (TimeSets.tsx)', min: [4976, 0, -2016], max: [5024, 13, -1984]},
  {name: 'workshop (TimeSets.tsx)', min: [4984, 0, -3010], max: [5016, 12, -2990]},
  {name: 'tower lobby (TimeSets.tsx)', min: [4968, 0, -4032], max: [5032, 30, -3968]},
  {name: 'basement (TimeSets.tsx)', min: [4982, 0, -5014], max: [5018, 12, -4986]},
  {name: 'shell tunnel (TurtleSets.tsx)', min: [6991, 0, -110], max: [7009, 14, 20]},
];
const inside = (p: number[], b: SetBox, m = 0) => p.every((v, i) => v >= b.min[i] + m && v <= b.max[i] - m);
// camera distance that fits a flat thing of size w x h (a screen, a sign) fully in a 9:16 frame at this fov, with margin
export const fitDistance = (w: number, h: number, fov: number, margin = 1.12) => {
  const v = Math.tan((fov * Math.PI) / 360), hz = v * (9 / 16);
  return Math.max((h * margin) / 2 / v, (w * margin) / 2 / hz);
};
// screens: [name, centre, width, height] — a shot that looks at a screen centre must be at least fitDistance away
// [name, centre, width, height, composition] — a screen is only checked for its own composition (towns of different videos share coordinates)
export const SCREENS: [string, number[], number, number, string?][] = [];
export const checkShots = (shots: (Shot & {scene: string})[], comp: string) => {
  const out: string[] = [];
  for (const s of shots) {
    for (const b of SETS) {
      const lookIn = inside(s.look, b), camIn = [s.from, s.to].map((p) => inside(p, b, 0.3));
      if (lookIn && camIn.some((c) => !c)) out.push(`${s.scene}: camera is outside the walls of the ${b.name} (looks at a point inside it)`);
      if (!lookIn && camIn.some((c) => c) && !inside(s.look2 ?? s.look, b)) out.push(`${s.scene}: camera is inside the ${b.name} but looks at a point outside it`);
    }
    for (const [name, c, w, h, owner] of SCREENS) {
      if (owner && owner !== comp) continue;
      const d = Math.hypot(s.from[0] - c[0], s.from[1] - c[1], s.from[2] - c[2]);
      const aimed = Math.hypot(s.look[0] - c[0], s.look[1] - c[1], s.look[2] - c[2]) < Math.max(w, h) * 0.3;
      if (aimed && d < fitDistance(w, h, Math.max(s.fov, s.fov2 ?? 0)) * 0.98) out.push(`${s.scene}: ${name} will be cut off — camera ${d.toFixed(0)} away, needs ${fitDistance(w, h, s.fov).toFixed(0)} at fov ${s.fov}`);
    }
    if (s.t1 - s.t0 < 0.5) out.push(`${s.scene}: shot lasts ${(s.t1 - s.t0).toFixed(2)} s (minimum 0.5)`);
  }
  for (const m of out) console.warn(`SHOT CHECK [${comp}]: ${m}`);
  return out;
};
