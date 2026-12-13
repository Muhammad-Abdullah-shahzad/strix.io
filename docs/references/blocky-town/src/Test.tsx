import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {BokehPass} from 'three/examples/jsm/postprocessing/BokehPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {City, Sky, Car, getCity} from './Town';
import {Room, ROOM, BED_TOP} from './Room';
import {Avatar, Look, crowdLooks, HERO} from './Avatar';
import {canvasTex} from './tex';
import {Captions, Word} from './Captions';
import {MOODS, Mood, GradeShader} from './look';

export const FPS = 30, SECONDS = 20;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (u: number) => u * 0.6 + (0.5 - Math.cos(Math.PI * u) / 2) * 0.4;
const lerp3 = (a: number[], b: number[], u: number) => a.map((v, i) => v + (b[i] - v) * u) as [number, number, number];
const add = (a: number[], b: number[]) => a.map((v, i) => v + b[i]);

// test line (no voice yet) — word start times in seconds. Real videos load these from the voice-over's word timings.
export const WORDS: Word[] = [
  ['In', 0.07], ['this', 0.25], ['town,', 0.45], ['the', 0.95], ['sky', 1.12], ['turns', 1.42], ['red', 1.72, true],
  ['every', 2.05], ['time', 2.32], ['someone', 2.55], ['lies.', 2.95],
  ['So', 3.4], ['everybody', 3.6], ['tells', 4.1], ['the', 4.35], ['truth.', 4.5, true],
  ['My', 5.05], ['name', 5.22], ['is', 5.45], ['Leo.', 5.6, true],
  ['And', 6.2], ['this', 6.38], ['morning,', 6.58], ['the', 7.1], ['sky', 7.28], ['turned', 7.6], ['red', 7.95, true],
  ['when', 8.35], ['I', 8.55], ['said', 8.7], ['hello.', 8.95, true],
  ['That', 10.05], ['night,', 10.3], ['the', 10.85], ['whole', 11.0], ['town', 11.3], ['searched', 11.6], ['for', 12.05], ['the', 12.2], ['liar.', 12.38, true],
  ['I', 13.35], ['hid', 13.5], ['in', 13.8], ['my', 13.95], ['room.', 14.15, true],
  ['Then', 15.4], ['I', 15.65], ['noticed', 15.8], ['something', 16.2], ['strange.', 16.65, true],
  ['My', 17.45], ['window', 17.65], ['was', 18.05], ['the', 18.2], ['only', 18.35], ['one', 18.7], ['glowing', 18.95], ['red.', 19.4, true],
];

// hero spot on the left sidewalk; he faces the shot-3 camera
const LEO_P: [number, number, number] = [-24, 0.4, 20];
const LEO_R = Math.atan2(-1.9, 14);
const HEAD = [LEO_P[0], LEO_P[1] + 4.68, LEO_P[2]];
const face = (d: number, dy = 0) => [HEAD[0] + Math.sin(LEO_R) * d, HEAD[1] + dy, HEAD[2] + Math.cos(LEO_R) * d];
// in his room he sits on the side of the bed, facing +x
const SIT = add(ROOM, [-5.4, BED_TOP - 1.75, -2]);
const SIT_HEAD = add(SIT, [0, 4.68, 0]);
const HOME = getCity().home;

// sc/sr = centre and half-size of the shadow area for the shot
type Shot = {t0: number; t1: number; mood: Mood; from: number[]; to: number[]; look: number[]; look2?: number[]; fov: number; focus: number; ap: number; sc: number[]; sr: number};
const SHOTS: Shot[] = [
  {t0: 0, t1: 2.05, mood: 'day', from: [5, 104, 300], to: [4, 97, 264], look: [0, 84, -150], fov: 50, focus: 300, ap: 0, sc: [0, 0, 40], sr: 470},
  {t0: 2.05, t1: 5.05, mood: 'day', from: [25.6, 3.2, 46], to: [25.6, 3.4, 36], look: [24.6, 8, -30], fov: 56, focus: 30, ap: 0.00003, sc: [22, 0, 0], sr: 110},
  {t0: 5.05, t1: 6.2, mood: 'day', from: [-26.4, 3.0, 34.4], to: [-26.1, 3.0, 32.8], look: [-23.7, 3.3, 20], fov: 38, focus: 13.6, ap: 0.00009, sc: [-22, 0, 0], sr: 90},
  {t0: 6.2, t1: 7.95, mood: 'day', from: [2.2, 3.4, -268], to: [2.2, 3.6, -271], look: [0, 70, -400], look2: [0, 92, -400], fov: 66, focus: 140, ap: 0, sc: [0, 0, -330], sr: 180},
  {t0: 7.95, t1: 10, mood: 'day', from: face(6.9, -0.1), to: face(6.2, -0.06), look: [HEAD[0], HEAD[1] + 0.04, HEAD[2]], fov: 30, focus: 6, ap: 0.0006, sc: [-23, 0, 10], sr: 60},
  {t0: 10, t1: 13.3, mood: 'night', from: [-6, 2.4, 46], to: [-6, 2.9, 33], look: [-2, 60, -200], fov: 58, focus: 60, ap: 0, sc: [0, 0, 0], sr: 150},
  {t0: 13.3, t1: 15.4, mood: 'indoor', from: add(ROOM, [10.4, 6.2, 9.2]), to: add(ROOM, [9.2, 5.8, 7.9]), look: add(ROOM, [-3.2, 4.2, -3.5]), fov: 50, focus: 16, ap: 0.00004, sc: ROOM, sr: 32},
  {t0: 15.4, t1: 17.4, mood: 'indoor', from: add(SIT_HEAD, [6.2, 0.05, -2.9]), to: add(SIT_HEAD, [5.4, 0.05, -2.5]), look: add(SIT_HEAD, [0, 0.05, 0]), fov: 30, focus: 6, ap: 0.0005, sc: ROOM, sr: 32},
  {t0: 17.4, t1: 20, mood: 'night', from: [30, 20, HOME.z + 46], to: [18, 24, HOME.z + 31], look: [HOME.x, HOME.y - 2, HOME.z], fov: 46, focus: 50, ap: 0, sc: [HOME.x, 0, HOME.z], sr: 120},
];
const shotAt = (t: number) => SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1];

const LEO: Look = {...HERO, id: 'leo', shirt: '#ff8a3d', pants: '#2f4a7a', top: 'hoodie'};
// crowd: 26 looks shared by ~100 people
const POOL = crowdLooks(26, 5);
const person = (i: number) => ({L: POOL[i % POOL.length], sp: 5 + (i % 4) * 0.45, ph: i * 0.37});
const WALKERS = [
  ...Array.from({length: 22}, (_, k) => ({i: k, x: k % 2 ? 24.0 : 22.5, z0: -4 - k * 6.5, dir: 1})),            // right sidewalk, toward the camera
  ...Array.from({length: 6}, (_, k) => ({i: 22 + k, x: 24.4, z0: 120 + k * 12, dir: -1})),
  ...Array.from({length: 10}, (_, k) => ({i: 30 + k, x: -(k % 2 ? 24.4 : 22.6), z0: -112 - k * 7, dir: 1})),     // left sidewalk, clear of the hero's spot
  ...Array.from({length: 10}, (_, k) => ({i: 40 + k, x: -(k % 2 ? 24.4 : 22.6), z0: 160 + k * 8, dir: -1})),
].map((w) => ({...w, ...person(w.i)}));
const STANDERS = [[28, 8, 1.57], [27.4, -18, 3.14], [27.4, -23.4, 0], [27.6, -72, -1.57], [-27.4, -60, 0], [-27.4, -54.6, 3.14], [-27.6, -92, 1.57], [27.4, -118, 3.14], [27.4, -123.4, 0], [-27.6, -140, 1.57], [20.5, 82, -1.57], [-20.5, 96, 1.57]]
  .map(([x, z, rot], i) => ({x, z, rot, L: POOL[(i * 5 + 3) % POOL.length]}));
const FANS = Array.from({length: 40}, (_, i) => ({L: POOL[(i * 7 + 1) % POOL.length], x: -15.75 + (i % 8) * 4.5 + (Math.floor(i / 8) % 2) * 2.2, z: -278.5 - Math.floor(i / 8) * 5.6}));
const SEARCH = Array.from({length: 18}, (_, i) => ({L: POOL[(i * 3 + 2) % POOL.length], x: -13.5 + (i % 6) * 5.4 + (Math.floor(i / 6) % 2) * 2.4, z0: 6 - Math.floor(i / 6) * 13 - (i % 3) * 3, ph: i * 0.41}));
const CARS = [
  {x: 4.5, z0: 230, v: -26, col: '#ff5a6e'}, {x: 12, z0: 90, v: -20, col: '#ffd23f'}, {x: 4.5, z0: 40, v: -24, col: '#19c3c9'},
  {x: 4.5, z0: 150, v: -25, col: '#f4f4f0'}, {x: -4.5, z0: -180, v: 24, col: '#8a5cf6'}, {x: -12, z0: 120, v: 18, col: '#ff8a3d'},
  {x: -12, z0: -230, v: 20, col: '#3b82f6'}, {x: -4.5, z0: 20, v: 22, col: '#2fbf71'}, {x: 12, z0: 250, v: -21, col: '#ff7ab8'},
];

// a few floating dust specks that ride with the camera
const dust = {obj: null as THREE.Object3D | null};
const Dust: React.FC<{t: number}> = ({t}) => {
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
  dust.obj = g;
  useFrame(() => {
    g.position.copy(camera.position); g.quaternion.copy(camera.quaternion);
    g.translateY(((t * 0.22) % 2) - 1); g.translateX(Math.sin(t * 0.5) * 0.25);
  });
  return <primitive object={g} />;
};

// camera, lights, fog, depth of field, bloom and colour grade for the current shot's mood
const Rig: React.FC<{t: number; red: number}> = ({t, red}) => {
  const {camera, gl, scene} = useThree();
  const s = shotAt(t), M = MOODS[s.mood];
  const u = ease(clamp((t - s.t0) / (s.t1 - s.t0)));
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
    const render = bokeh.render.bind(bokeh);                      // keep dust out of the depth pass
    bokeh.render = (...a: Parameters<typeof render>) => { if (dust.obj) dust.obj.visible = false; render(...a); if (dust.obj) dust.obj.visible = true; };
    c.addPass(bokeh);
    const bloom = new UnrealBloomPass(v, 0.3, 0.7, 0.95);
    c.addPass(bloom);
    c.addPass(new OutputPass());
    const grade = new ShaderPass(GradeShader);
    c.addPass(grade);
    return {c, bokeh, bloom, grade};
  }, []);
  useFrame(() => {
    cam.position.set(...lerp3(s.from, s.to, u));
    cam.lookAt(...(s.look2 ? lerp3(s.look, s.look2, u) : (s.look as [number, number, number])));
    cam.fov = s.fov; cam.updateProjectionMatrix();
    const U = (post.bokeh as any).uniforms;
    U.focus.value = s.focus; U.aperture.value = s.ap; U.maxblur.value = s.ap ? 0.008 : 0;
    const c = new THREE.Vector3(...(s.sc as [number, number, number]));
    L.sun.position.copy(c).addScaledVector(new THREE.Vector3(...M.dir).normalize(), 900); L.sun.target.position.copy(c); L.sun.target.updateMatrixWorld();
    const sc = L.sun.shadow.camera; sc.left = sc.bottom = -s.sr; sc.right = sc.top = s.sr; sc.near = 10; sc.far = 2400; sc.updateProjectionMatrix();
    L.sun.shadow.normalBias = Math.max(0.03, (s.sr / 2048) * 1.4);
    const k = s.mood === 'day' ? red : 0;                           // the red-sky moment only tints daylight
    L.sun.color.set(M.sun[0]).lerp(new THREE.Color('#ffc2ac'), k); L.sun.intensity = M.sun[1];
    L.hemi.color.set(M.hemi[0]).lerp(new THREE.Color('#ffc6bb'), k * 0.85); L.hemi.groundColor.set(M.hemi[1]); L.hemi.intensity = M.hemi[2];
    L.fog.color.set(M.fog[0]).lerp(new THREE.Color('#ffb7a4'), k); L.fog.near = M.fog[1]; L.fog.far = M.fog[2];
    scene.fog = L.fog;
    post.bloom.strength = M.bloom;
    const g = post.grade.uniforms; g.lift.value.set(...M.grade.lift); g.gain.value = M.grade.gain; g.sat.value = M.grade.sat; g.gamma.value = M.grade.gamma;
  });
  useFrame(() => post.c.render(), 1);
  return <><primitive object={L.sun} /><primitive object={L.sun.target} /><primitive object={L.hemi} /></>;
};

const Scene: React.FC<{t: number}> = ({t}) => {
  const mood = shotAt(t).mood, day = mood === 'day', indoor = mood === 'indoor';
  const red = clamp((t - 7.5) / 0.3);
  const shock = t >= 7.95;
  const shake = shock && day ? Math.sin(t * 60) * Math.max(0, 1 - (t - 7.95) * 3) * 0.05 : 0;
  const wave = t > 5.15 && t < 6.2 ? Math.min(1, (t - 5.15) * 5) : 0;
  const glow = clamp((t - 16.0) / 0.9);                             // red light creeping into his room
  return (
    <>
      <Rig t={t} red={red} />
      <Sky red={red} night={!day} />
      <City red={red} night={mood === 'night'} homeRed={t >= 15.4} visible={!indoor} />
      <group visible={day}>
        {CARS.map((c, i) => <Car key={i} p={[c.x, 0, c.z0 + c.v * t]} col={c.col} back={c.v > 0} />)}
        <Avatar L={LEO} position={[LEO_P[0] + shake, LEO_P[1], LEO_P[2]]} rotY={LEO_R}
          face={shock ? 'shock' : 'smile'} sweat={shock} pose={{wave, headTilt: shock ? 0 : Math.sin(t * 2) * 0.03}} />
        {FANS.map((f, i) => <Avatar key={i} L={f.L} position={[f.x, 0, f.z]} rotY={Math.PI}
          face={red > 0.5 ? 'shock' : 'smile'} pose={{lookUp: 0.5, headTilt: Math.sin(t * 1.5 + i) * 0.04}} />)}
      </group>
      <group visible={!indoor}>
        {WALKERS.map((w) => <Avatar key={w.i} L={w.L} position={[w.x, 0.4, w.z0 + w.dir * w.sp * t]} rotY={w.dir > 0 ? 0 : Math.PI}
          face={w.i % 5 === 3 ? 'grin' : day ? 'smile' : 'worried'} pose={{walk: (t * w.sp) / 6 + w.ph}} />)}
        {STANDERS.map((p, i) => <Avatar key={i} L={p.L} position={[p.x, 0.4, p.z]} rotY={p.rot}
          face={day ? 'smile' : 'worried'} pose={{headTilt: Math.sin(t * 1.3 + i) * 0.05, headTurn: Math.sin(t * 0.8 + i * 2) * 0.25}} />)}
      </group>
      <group visible={mood === 'night'}>
        {SEARCH.map((p, i) => <Avatar key={i} L={p.L} position={[p.x, 0, p.z0 + (t - 10) * 3.2]} rotY={0}
          face="worried" pose={{walk: (t * 3.2) / 6 + p.ph, headTurn: Math.sin(t * 2.2 + i) * 0.7}} />)}
      </group>
      <group visible={indoor}>
        <Room lamp={1} red={glow} />
        <Avatar L={LEO} position={SIT as [number, number, number]} rotY={Math.PI / 2} face={glow > 0.4 ? 'shock' : 'worried'}
          pose={{sit: true, headTurn: glow * 0.55, headTilt: Math.sin(t * 2) * 0.02}} />
      </group>
      {t >= 17.4 && <pointLight position={[HOME.x + 6, HOME.y, HOME.z]} color="#ff1e30" intensity={80} distance={40} decay={2} />}
      <Dust t={t} />
    </>
  );
};

export const Test: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{backgroundColor: '#8fd6f8'}}>
      <ThreeCanvas width={width} height={height} shadows camera={{fov: 50, near: 1.5, far: 12000}}>
        <Scene t={t} />
      </ThreeCanvas>
      <Captions words={WORDS} t={t} />
    </AbsoluteFill>
  );
};
