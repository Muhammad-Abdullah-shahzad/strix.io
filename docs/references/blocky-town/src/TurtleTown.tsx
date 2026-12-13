import React, {useMemo} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Rig, Dust, Shot, clamp, add, ease, checkShots, SCREENS, fitDistance} from './Rig';
import {storyScreen} from './City';
import {canvasTex} from './tex';
import {Avatar, AvatarClock, Look, HERO, crowdLooks, Pose} from './Avatar';
import {Smoke, Pulse, Confetti} from './FX';
import {Mic, TVCamera} from './BodyProps';
import {Cake} from './DragonSets';
import {Turtle, headPoint, eyeAim, PLAT_Y, STADIUM, DOOR, NECK, TAIL_STEPS} from './Turtle';
import {World, TurtleSky, Clouds, CLIFF_Z} from './TurtleWorld';
import {Tunnel, Firework, TUNNEL, TUNNEL_SCREEN, TUNNEL_SCREEN_SIZE} from './TurtleSets';
import {Captions, Word} from './Captions';
import WORDS_JSON from './data/turtle_words.json';

// VIDEO 5 — "In this town, we all live on the back of a giant turtle". Voice: audio/voice/turtle (1.1x, gaps cut).
// The turtle stays at the origin; the land slides (World offset) while it walks, drops away while it floats. Town people are children of the turtle,
// so they ride every bob, tilt and shake. Checklist: QUALITY.md §4 top list.
export const FPS = 30;
type WJ = {w: string; s: number; e: number};
const WJS = WORDS_JSON as WJ[];
export const DURATION = WJS[WJS.length - 1].e + 0.45;
const ws = (i: number) => (i === 0 ? 0 : WJS[i].s - 0.02);
const w = (i: number) => WJS[i].s;
const P = (v: number[]) => v as [number, number, number];
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const walkTo = (p: number[], ry: number, secs: number, cps: number, stride = 0.6) => { const d = secs * cps * 8 * Math.sin(stride); return [p[0] + Math.sin(ry) * d, p[1], p[2] + Math.cos(ry) * d]; };
const face2 = (from: number[], to: number[]) => Math.atan2(to[0] - from[0], to[2] - from[2]);

// ---------------------------------------------------------------- cast (hero = HERO base + outfit; crowd in the town palette: cream, teal, coral, sand, navy)
const KAI: Look = {...HERO, id: 'kai', shirt: '#2f8fa8', shirt2: '#f4e6cf', pants: '#3a4566', top: 'hoodie'};
const PAL = ['#f4e6cf', '#2f8fa8', '#ff7a59', '#c9a46a', '#3a4566', '#e8f1ef'];
const calm = (L: Look, i: number): Look => ({...L, shirt: PAL[i % PAL.length], logo: PAL[(i + 2) % PAL.length], pants: ['#3a4566', '#5a4636', '#2b313b'][i % 3]});
const FRIENDS = crowdLooks(3, 51, ['#2f8fa8']).map((L, i) => calm(L, i + 2));
const CROWD = crowdLooks(16, 88, ['#2f8fa8']).map(calm);
const MAYOR: Look = {id: 'mayor', shirt: '#2b2b3a', shirt2: '#ffffff', pants: '#2b2b3a', skin: '#f3d3b1', hair: 'flat', hairCol: '#c9c9d2', top: 'jacket', tie: '#ff7a59', glasses: true};
const REPORTER: Look = {id: 'reporter', shirt: '#e8f1ef', shirt2: '#2f8fa8', pants: '#3a4566', skin: '#c98f62', hair: 'bob', hairCol: '#2a2423', top: 'jacket', logo: '#ff7a59'};
const RICH: Look = {id: 'rich', shirt: '#ffffff', shirt2: '#ffffff', pants: '#f4e6cf', skin: '#f6dfc4', hair: 'swoop', hairCol: '#c8963f', top: 'jacket', glasses: true};
const POOR: Look = {id: 'poor', shirt: '#8d7f6c', shirt2: '#c9bba4', pants: '#5a4636', skin: '#e9bd94', hair: 'flat', hairCol: '#5a4636', top: 'jacket', beard: '#5a4636'};

// ---------------------------------------------------------------- places (turtle space)
const Y = PLAT_Y;
const TAIL0 = TAIL_STEPS[0];
const KAI_SHACK = [24, TAIL0.top, -278];                 // Kai's shack on the first tail step, door faces -x
const KAI_YARD = [12, TAIL0.top, -284];                  // where Kai stands at home
const PODIUM = [0, Y, 44];                               // mayor's podium on the plaza (faces +z)
const KAI_PLAZA = [8, Y, 72];
const KAI_DOOR = [51, Y, -16];
const KAI_RIM = [-212, 21.5, 158];                       // Kai on the front-left flipper root at the shell edge; the head swings left to look at him
const HEAD_YAW = -1.0, HEAD_PITCH = -0.12;
const EYE_R = (yaw = 0, pitch = 0) => eyeAim(1, yaw, pitch).eye;
const EYE_CAM = (yaw = 0, pitch = 0, d = 34) => eyeAim(1, yaw, pitch, d).cam;
const EYE_L = () => eyeAim(-1, HEAD_YAW, HEAD_PITCH).eye;

// walking + floating timeline (seconds)
const T_WALK0 = w(151), T_STOP = w(275), T_EDGE0 = w(292), T_STEP = w(300), T_FLOAT = w(308);
// the cliff (CLIFF_Z) reaches the front flippers (z ≈ 220) exactly at T_STEP
const V2 = 60, V1 = (CLIFF_Z - 220 - V2 * (T_STEP - T_EDGE0)) / (T_STOP - T_WALK0);
const progress = (t: number) => t < T_WALK0 ? 0 : t < T_STOP ? (t - T_WALK0) * V1 : t < T_EDGE0 ? (T_STOP - T_WALK0) * V1 : t < T_STEP ? (T_STOP - T_WALK0) * V1 + (t - T_EDGE0) * V2 : (T_STOP - T_WALK0) * V1 + (T_STEP - T_EDGE0) * V2 + (t - T_STEP) * 55;
const lift = (t: number) => t < T_STEP ? 0 : t < T_FLOAT ? -Math.sin(clamp((t - T_STEP) / (T_FLOAT - T_STEP)) * Math.PI) * 16 : (t - T_FLOAT) * (t - T_FLOAT) * 30 + (t - T_FLOAT) * 60;

// ---------------------------------------------------------------- camera helper
const mv = (mood: Shot['mood'], from: number[], to: number[], look: number[], fov: number, o: Partial<Shot> = {}): Omit<Shot, 't0' | 't1'> => {
  const d0 = Math.hypot(...from.map((v, i) => v - look[i]));
  return {mood, from, to, look, fov, focus: d0, ap: d0 < 9 ? 0.0009 : d0 < 16 ? 0.0004 : d0 < 30 ? 0.00014 : 0, sc: [look[0], 0, look[2]], sr: Math.min(500, Math.max(40, d0 * 2.4)), ...o};
};
const T = TUNNEL;
const SCR_FIT = fitDistance(...TUNNEL_SCREEN_SIZE, 44) + 2;
const scrCam = (o: Partial<Shot> = {}) => mv('hall', add(TUNNEL_SCREEN, [0.4, -0.3, SCR_FIT + 1]), add(TUNNEL_SCREEN, [0.3, -0.2, SCR_FIT]), TUNNEL_SCREEN, 44, {sr: 30, bloom: 0.5, ...o});
const headFace = (yaw: number, pitch: number) => headPoint([0, 8, 168], yaw, pitch);
const faceCam = (yaw: number, pitch: number, d: number, up = 6) => { const f = headFace(yaw, pitch), a = yaw; return [f[0] + Math.sin(a) * d, f[1] + up, f[2] + Math.cos(a) * d]; };

type Row = [number, string, Omit<Shot, 't0' | 't1'>];
const ROWS: Row[] = [
  // ---- the rule
  [0, 'aerial', mv('town', [760, 480, 960], [700, 440, 880], [0, 40, 80], 46, {sr: 600})],
  [7, 'reveal', mv('town', [560, 36, 420], [540, 40, 400], [0, 50, 250], 50, {sr: 500})],
  [13, 'asleep', mv('town', EYE_CAM(0, 0, 150), EYE_CAM(0, 0, 135), headPoint([20, 10, 110]), 44, {sr: 200})],
  [21, 'shell', mv('town', [80, 270, 300], [60, 250, 260], [0, Y, -10], 50, {sr: 300})],
  [27, 'school', mv('town', [52, Y + 12, 104], [54, Y + 12, 100], [92, Y + 9, 60], 50, {sr: 80})],
  [29, 'stadium', mv('town', [80, Y + 46, 60], [74, Y + 44, 52], [0, Y + 8, -20], 50, {sr: 120})],
  [33, 'richHead', mv('town', [110, 120, 470], [100, 116, 456], [0, 84, 330], 48, {sr: 160})],
  [40, 'view', mv('town', [6, 91, 358], [6, 91, 361], [-700, -40, 640], 50, {sr: 200})],
  [46, 'poorTail', mv('town', [90, 78, -226], [84, 76, -232], [8, 46, -318], 50, {sr: 160})],
  [52, 'seaweed', mv('town', [48, 54, -270], [47, 53.5, -272], [34, 48, -292], 44, {sr: 60})],
  [57, 'rule', mv('town', [6, Y + 7, 178], [6, Y + 7, 172], [0, Y + 6, 110], 52, {sr: 100})],
  [62, 'noLoud', mv('town', [7, Y + 8.6, 142], [7.3, Y + 8.6, 140.5], [13, Y + 7.2, 122], 46, {sr: 50})],
  [68, 'noMusic', mv('town', [0, Y + 7, 134], [0, Y + 7, 132], [-13, Y + 6, 122], 46, {sr: 60, look2: [13, Y + 3.5, 98]})],
  [72, 'noShout', mv('town', [-8, Y + 5.5, 112], [-8.4, Y + 5.5, 110.5], [-13, Y + 5, 98], 40, {sr: 50})],
  [74, 'because', mv('town', [300, 260, -620], [290, 252, -600], [-700, -60, 600], 52, {sr: 800})],
  [86, 'withHim', mv('town', [6, Y + 7, 150], [6, Y + 7, 144], [0, Y + 5, 80], 52, {sr: 100})],
  // ---- Kai
  [92, 'me', mv('town', [-2, 54, -260], [-1, 53.5, -263], [12, TAIL0.top + 3.5, -284], 46, {sr: 60})],
  [96, 'kai', mv('town', [3, 51, -276], [3.6, 51, -277], [12, 50.6, -283.6], 38, {sr: 30})],
  [99, 'liveTail', mv('town', [100, 86, -224], [94, 84, -230], [10, 46, -300], 50, {sr: 160})],
  [103, 'accident', mv('town', [2, 51, -272], [2.4, 51, -273], [13, 48, -286], 44, {sr: 30})],
  // ---- the birthday (night)
  [109, 'birthday', mv('night', [-6, 56, -258], [-5, 55.5, -261], [16, 49, -286], 48, {sr: 60})],
  [114, 'friends', mv('night', [1, 51.5, -282], [1.3, 51.4, -282.6], [9, 49.6, -291], 42, {sr: 30})],
  [121, 'quiet', mv('night', [11, 48.6, -284.5], [10.8, 48.5, -285], [8, 47.5, -288.5], 38, {sr: 20})],
  [127, 'wasnt', mv('night', [-4, 50, -270], [-4, 50.5, -271], [10, 60, -292], 52, {sr: 60, look2: [10, 102, -292]})],
  [129, 'boom', mv('night', [70, 100, -200], [66, 99, -206], [8, 104, -288], 56, {sr: 160, impacts: [[0.1, 1.2]], shake: 0.4})],
  [131, 'shook', mv('night', [520, 320, 420], [510, 314, 410], [0, 50, 0], 48, {sr: 600, shake: 1.0})],
  [134, 'rattled', mv('night', [6, Y + 7, 150], [6, Y + 7, 146], [0, Y + 6, 90], 52, {sr: 100, shake: 0.35})],
  [136, 'lightsOut', mv('night', [300, 230, 320], [292, 226, 312], [0, Y, 0], 50, {sr: 400})],
  [140, 'tilted', mv('night', [6, Y + 7, 150], [6, Y + 7, 147], [0, Y + 6, 90], 52, {sr: 100})],
  [146, 'eye', mv('night', EYE_CAM(0, 0, 90), EYE_CAM(0, 0, 76), EYE_R(), 40, {sr: 120})],
  // ---- morning: the town is moving
  [151, 'morning', mv('town', [640, 360, 760], [620, 350, 740], [0, 40, 120], 46, {sr: 600})],
  [157, 'step', mv('town', [380, 24, 330], [376, 23, 326], [270, 10, 180], 48, {sr: 200})],
  [161, 'ocean', mv('town', [0, 150, 200], [0, 150, 214], [-160, 0, 1400], 56, {sr: 400})],
  [165, 'mayor', mv('town', [0, Y + 6.4, 55], [0, Y + 6.3, 53.4], [0, Y + 5.8, 44], 40, {sr: 60})],
  [172, 'findKid', mv('town', [2.4, Y + 5.8, 53], [2.2, Y + 5.8, 52], [0, Y + 5.4, 44.8], 36, {sr: 30})],
  [178, 'lookedMe', mv('town', [14, Y + 7, 86], [13.6, Y + 7, 85], [2, Y + 5, 50], 48, {sr: 60})],
  [182, 'strange', mv('town', [9.5, Y + 5.6, 63.6], [9.4, Y + 5.6, 64], [8, Y + 5, 72], 38, {sr: 30})],
  [187, 'notBeach', mv('town', [220, 380, -720], [214, 372, -700], [-150, 0, 900], 50, {sr: 900})],
  [194, 'cliffs', mv('town', [0, 150, 300], [0, 148, 318], [0, -40, 1150], 50, {sr: 700})],
  [200, 'door', mv('town', [64, Y + 7, -6], [62, Y + 6.8, -8], [DOOR[0], Y + 3.6, DOOR[2]], 46, {sr: 50})],
  // ---- the tunnel
  [213, 'tunnel', mv('hall', add(T, [0, 6, 18]), add(T, [0, 6, 12]), add(T, [0, 6, -60]), 54, {sr: 60})],
  [220, 'hundreds', mv('hall', add(T, [-3, 4.5, -18]), add(T, [-3.2, 4.6, -20]), add(T, [7.2, 7, -32]), 50, {sr: 30})],
  [228, 'screen', mv('hall', add(T, [0.5, 6, -76]), add(T, [0.5, 6.4, -82]), add(T, [0, 8, -109]), 50, {sr: 40})],
  [236, 'status', scrCam()],
  [239, 'chained', scrCam()],
  [244, 'neverAsleep', mv('town', EYE_CAM(0, 0, 90), EYE_CAM(0, 0, 76), EYE_R(), 40, {sr: 120})],
  [248, 'prisoner', mv('town', [340, 18, 560], [334, 20, 552], [0, 70, 220], 48, {sr: 500})],
  [252, 'sitting', mv('town', [60, 160, 150], [140, 330, 320], [0, Y, 0], 50, {sr: 500})],
  [258, 'grab', mv('hall', add(T, [7, 7, -88]), add(T, [6.8, 6.8, -88.8]), add(T, [4, 4.5, -95]), 46, {sr: 30})],
  [266, 'pull', mv('hall', add(T, [7.2, 6.0, -89]), add(T, [7, 5.9, -89.8]), add(T, [4, 4.6, -96]), 40, {sr: 20})],
  [269, 'crack', mv('hall', add(T, [0, 6, -72]), add(T, [0, 6.2, -70]), add(T, [0, 6, -20]), 54, {sr: 60, impacts: [[0.05, 1.4]], shake: 0.4})],
  [270, 'snapped', mv('hall', add(T, [-2, 5, -36]), add(T, [-2.2, 5.1, -38]), add(T, [7, 6, -50]), 50, {sr: 40})],
  // ---- free
  [275, 'stopped', mv('town', [620, 320, 760], [612, 316, 752], [0, 40, 200], 46, {sr: 600})],
  [278, 'turned', mv('town', add(KAI_RIM, [10, 8, -14]), add(KAI_RIM, [9, 8, -12]), headPoint([-30, 14, 110], HEAD_YAW, HEAD_PITCH), 50, {sr: 200})],
  [288, 'smiled', mv('town', eyeAim(1, HEAD_YAW, HEAD_PITCH, 160, -8).cam, eyeAim(1, HEAD_YAW, HEAD_PITCH, 146, -8).cam, headPoint([22, -2, 150], HEAD_YAW, HEAD_PITCH), 44, {sr: 220})],
  [292, 'edge', mv('town', [760, 120, 840], [748, 118, 828], [0, 10, 420], 48, {sr: 700})],
  [300, 'steppedOff', mv('town', [560, 120, 520], [550, 112, 512], [0, 20, 180], 50, {sr: 800})],
  [304, 'didntFall', mv('town', [6, Y + 7, 140], [6, Y + 7, 137], [0, Y + 6, 90], 52, {sr: 100, shake: 0.3})],
  [308, 'floated', mv('town', [600, 160, 600], [588, 166, 590], [0, 40, 200], 50, {sr: 800})],
  [310, 'clouds', mv('town', [560, 160, 560], [540, 170, 540], [0, 60, 0], 48, {sr: 600})],
  [317, 'cheer', mv('town', [6, Y + 7, 180], [6, Y + 7, 176], [0, Y + 6, 130], 52, {sr: 100})],
  [321, 'another', mv('town', [10, 190, 320], [10, 190, 340], [60, 150, 1700], 34, {sr: 300})],
  [328, 'stillChained', mv('town', [320, 230, 1260], [312, 228, 1280], [60, 130, 1700], 40, {sr: 400})],
  [330, 'stillTown', mv('town', [420, 400, 1340], [410, 392, 1360], [60, 130, 1700], 44, {sr: 500})],
];
export const SHOTS: (Shot & {scene: string})[] = ROWS.map(([wi, scene, c], k) => ({...c, scene, t0: ws(wi), t1: k + 1 < ROWS.length ? ws(ROWS[k + 1][0]) : DURATION} as Shot & {scene: string}));
const shotAt = (t: number) => SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1];
const T0 = Object.fromEntries(SHOTS.map((s) => [s.scene, s.t0])) as Record<string, number>;
SCREENS.push(['tunnel screen', TUNNEL_SCREEN, ...TUNNEL_SCREEN_SIZE, 'TurtleTown']);
export const SHOT_PROBLEMS = checkShots(SHOTS, 'TurtleTown');

const EMPH = new Set(['Boom!', 'Crack!', 'smiled.', 'floated.']);
const CAPTION_WORDS: Word[] = WJS.map((x) => [x.w, x.s, EMPH.has(x.w)] as Word);

// ---------------------------------------------------------------- screens + signs
const SCR_STATUS = storyScreen('tu-status', 'TURTLE STATUS', [['AWAKE', 170, '#ff5468', 40]], true, 'WARNING');
const SCR_CHAINED = storyScreen('tu-chained', 'TURTLE STATUS', [['CHAINED FOR', 96, '#ffffff'], ['300 YEARS', 130, '#ff5468', 30]], true, 'DO NOT RELEASE');
const SCR_FREE = storyScreen('tu-free', 'TURTLE STATUS', [['CHAINS', 120, '#ffffff'], ['BROKEN', 140, '#5ff0ff', 30]], false, 'FREE', '#2f8fa8', '#f4e6cf');
const ruleTex = () => canvasTex('tuRule', 512, 320, (g, cw, ch) => {
  g.fillStyle = '#f4e6cf'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#ff7a59'; g.fillRect(0, 0, cw, 70);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.font = '900 46px "Arial Black", Arial'; g.fillText('TOWN RULE', cw / 2, 36);
  g.fillStyle = '#2b313b'; g.font = '900 52px "Arial Black", Arial'; g.fillText('NO LOUD NOISES', cw / 2, 140); g.font = '900 60px "Arial Black", Arial'; g.fillStyle = '#2f8fa8'; g.fillText('AFTER 9 PM', cw / 2, 220);
  g.strokeStyle = '#7a5a3a'; g.lineWidth = 12; g.strokeRect(6, 6, cw - 12, ch - 12);
});
const iconTex = (kind: 'music' | 'fire' | 'shout') => canvasTex(`tuIcon-${kind}`, 256, 256, (g, cw, ch) => {
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill(); g.fillStyle = '#2b313b'; g.strokeStyle = '#2b313b'; g.lineWidth = 12; g.lineCap = 'round';
  if (kind === 'music') { g.beginPath(); g.ellipse(92, 170, 26, 20, -0.4, 0, Math.PI * 2); g.ellipse(170, 150, 26, 20, -0.4, 0, Math.PI * 2); g.fill(); g.fillRect(108, 70, 12, 100); g.fillRect(186, 50, 12, 100); g.fillRect(108, 60, 90, 18); }
  if (kind === 'fire') { g.beginPath(); g.moveTo(128, 50); g.lineTo(150, 110); g.lineTo(150, 180); g.lineTo(106, 180); g.lineTo(106, 110); g.closePath(); g.fill(); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 70, 70 + Math.sin(a) * 40); g.lineTo(128 + Math.cos(a) * 92, 70 + Math.sin(a) * 52); g.stroke(); } }
  if (kind === 'shout') { g.beginPath(); g.arc(110, 128, 54, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.ellipse(110, 150, 18, 14, 0, 0, Math.PI * 2); g.fill(); for (const a of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(176 + Math.cos(a) * 8, 128 + Math.sin(a) * 40); g.lineTo(204 + Math.cos(a) * 20, 128 + Math.sin(a) * 60); g.stroke(); } }
  g.strokeStyle = '#e8473c'; g.lineWidth = 22; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(49, 49); g.lineTo(207, 207); g.stroke();
});
const Board: React.FC<{p: number[]; tex: THREE.Texture; w: number; h: number; ry?: number; post?: number}> = ({p, tex, w: bw, h, ry = 0, post = 0}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({map: tex, roughness: 0.6, transparent: true}), [tex]);
  return <group position={P(p)} rotation={[0, ry, 0]}>
    {post > 0 && [-bw * 0.35, bw * 0.35].map((x) => <mesh key={x} position={[x, post / 2, -0.15]}><boxGeometry args={[0.3, post, 0.3]} /><meshStandardMaterial color="#7a5a3a" /></mesh>)}
    <mesh material={m} position={[0, post + h / 2, 0]}><planeGeometry args={[bw, h]} /></mesh>
  </group>;
};
const Podium: React.FC<{p: number[]}> = ({p}) => <group position={P(p)}>
  <mesh position={[0, 1.8, 0]} castShadow><boxGeometry args={[3.6, 3.6, 2]} /><meshStandardMaterial color="#f4e6cf" roughness={0.6} /></mesh>
  <mesh position={[0, 2.4, 1.02]}><planeGeometry args={[2.6, 1.2]} /><meshStandardMaterial color="#ff7a59" /></mesh>
  {[-0.7, 0, 0.7].map((x) => <Mic key={x} p={[x * 1.3, 3.15, 0.7]} rot={[-0.6, 0, 0]} col={['#2f8fa8', '#ff7a59', '#2b313b'][Math.round(x / 0.7) + 1]} />)}
</group>;
const Shack: React.FC<{p: number[]}> = ({p}) => <group position={P(p)}>
  <mesh position={[0, 4, 0]} castShadow receiveShadow><boxGeometry args={[11, 8, 10]} /><meshStandardMaterial color="#9a7650" roughness={0.9} /></mesh>
  <mesh position={[0, 8.4, 0]} rotation={[0, 0, 0]} castShadow><boxGeometry args={[12.4, 0.6, 11.4]} /><meshStandardMaterial color="#ff7a59" roughness={0.7} /></mesh>
  <mesh position={[-5.55, 3, 1.6]}><boxGeometry args={[0.2, 6, 2.8]} /><meshStandardMaterial color="#2f8fa8" /></mesh>
  <mesh position={[-5.55, 5.2, -2.6]}><boxGeometry args={[0.2, 2.4, 2.6]} /><meshStandardMaterial color="#cdeefa" emissive="#ffd9a0" emissiveIntensity={0.25} /></mesh>
  {[0, 1, 2].map((k) => <mesh key={k} position={[-6.2, 0.4 + k * 0.0, -6 + k * 0.6]}><cylinderGeometry args={[0.9, 0.9, 0.8, 12]} /><meshStandardMaterial color="#7a5a3a" /></mesh>)}
</group>;

// ---------------------------------------------------------------- the scene
const Scene: React.FC<{t: number}> = ({t}) => {
  const s = shotAt(t), sc = s.scene, u = t - s.t0, d = s.t1 - s.t0, k = ease(clamp(u / d));
  const at = (...n: string[]) => n.includes(sc);
  const night = s.mood === 'night', inTunnel = s.mood === 'hall';
  const off = progress(t), up = lift(t);
  const walking = t >= T_WALK0 && t < T_STOP || (t >= T_EDGE0 && t < T_STEP);
  const lightsOn = night && !(t >= T0.lightsOut + (T0.tilted - T0.lightsOut) * 0.45 && t < T0.morning);
  const tilt: [number, number] = at('tilted') ? [0, -0.05 * k] : at('eye') ? [0, -0.05] : t >= T_STEP && t < T_FLOAT ? [0.18 * Math.sin(clamp((t - T_STEP) / (T_FLOAT - T_STEP)) * Math.PI), 0] : [0, 0];
  const rattle = at('shook', 'rattled') ? 1.6 : at('boom') && u > 0.2 ? 1 : at('didntFall') ? 0.6 : 0;
  const eyeR = at('eye') ? clamp((u - 0.3) / 0.7) : t >= T0.eye ? 1 : 0;
  const headYaw = at('turned') ? HEAD_YAW * k : t >= T0.smiled && t < T0.edge ? HEAD_YAW : t >= T0.edge && t < T0.edge + 0.8 ? HEAD_YAW * (1 - clamp((t - T0.edge) / 0.8)) : 0;
  const headPitch = at('turned') ? HEAD_PITCH * k : t >= T0.smiled && t < T0.edge ? HEAD_PITCH : 0;
  const smile = at('smiled') ? clamp(u / 0.5) : t > T0.smiled ? 1 : 0;
  const scr = at('status') ? SCR_STATUS : at('chained', 'screen') ? (at('screen') ? SCR_STATUS : SCR_CHAINED) : t >= T0.crack ? SCR_FREE : SCR_STATUS;
  const broken = at('crack', 'snapped') ? clamp((t - w(269)) / 1.6) : t > T0.snapped + 0.1 ? 1 : 0;
  const walkPhase = walking ? (t - T_WALK0) * 0.13 : undefined;
  const flying = t >= T_FLOAT;
  const people = (yard: boolean) => yard;   // marker for readability
  void people;
  return <AvatarClock.Provider value={t}>
    <Rig shot={s} t={t} />
    {!inTunnel && <TurtleSky night={night} />}
    {!inTunnel && <World offset={off} lift={up} night={night} />}
    {!inTunnel && t >= T_FLOAT - 0.5 && <Clouds y={420 - up} n={46} spread={1800} t={t} />}
    {!inTunnel && t >= T_FLOAT - 0.5 && <Clouds y={900 - up} n={30} spread={2400} seed={9} t={t} />}
    {inTunnel && <Tunnel t={t} broken={broken} screen={scr} lever={at('pull', 'crack', 'snapped') ? clamp((t - w(266) - 0.3) / 0.4) : 0} />}
    {!inTunnel && <Turtle t={t} tilt={tilt}
      pose={{night: lightsOn, walk: walkPhase, eyeR, eyeL: eyeR > 0.9 ? 0.9 : 0, smile, headYaw, headPitch, rattle, paddle: flying ? 1 : 0}}
      headChildren={at('view', 'richHead') ? <Avatar L={RICH} position={[-8, 44, 138]} rotY={-0.9} pose={{armR: [-1.2, 0.3]}} face="laugh" /> : undefined}>
      {/* ---- the town's people ride on the turtle */}
      {at('school') && [0, 1, 2, 3].map((i) => <Avatar key={i} L={CROWD[i + 4]} position={[78 + i * 3, Y, 76 + (i % 2) * 2]} rotY={Math.PI * 0.9} scale={0.8} pose={{walk: t * 0.8 + i}} />)}
      {at('seaweed') && <Avatar L={POOR} position={[30, TAIL0.top, -294]} rotY={0.9} face="worried" pose={{armR: [-2.75, -0.35]}} />}
      {at('poorTail') && [0, 1].map((i) => <Avatar key={i} L={CROWD[i + 9]} position={[-14 + i * 12, TAIL0.top, -296 + i * 4]} rotY={1.2 - i} />)}
      {at('rule', 'noLoud', 'noMusic', 'noFire', 'noShout', 'withHim') && <>
        <Board p={[13, Y, 122]} tex={ruleTex()} w={8} h={5} ry={-0.35} post={3} />
        <Board p={[-13, Y, 122]} tex={iconTex('music')} w={4} h={4} ry={0.35} post={3.4} />
        <Board p={[13, Y, 98]} tex={iconTex('fire')} w={3.4} h={3.4} ry={-0.35} post={1.4} />
        <Board p={[-13, Y, 98]} tex={iconTex('shout')} w={3.4} h={3.4} ry={0.35} post={1.4} />
      </>}
      {at('rule', 'withHim', 'rattled', 'tilted', 'didntFall', 'cheer') && CROWD.slice(0, 8).map((C, i) => { const x = (i % 2 ? 1 : -1) * (2.2 + (i % 3) * 1.4), z = 96 - i * 4;
        const walkOk = at('rule');
        return <Avatar key={i} L={C} position={P(walkOk ? walkTo([x, Y, z + 4], Math.PI, u, 0.7, 0.35) : [x, Y, z])} rotY={walkOk ? Math.PI : (at('withHim') ? 0.2 * (i % 2 ? 1 : -1) : Math.PI + (i % 2 ? 0.4 : -0.4))}
          pose={walkOk ? {walk: t * 0.7 + i, stride: 0.35, lean: 0.15} : at('cheer') ? {cheer: 1} : at('didntFall') ? {armL: [-1.2, -0.8], armR: [-1.2, 0.8], lean: -0.1} : at('tilted') ? {armL: [-0.6, -0.9], armR: [-0.6, 0.9]} : {}}
          face={at('cheer') ? 'laugh' : at('withHim') ? 'worried' : at('rattled', 'tilted', 'didntFall') ? 'scream' : 'grin'} phase={i} />; })}
      {/* Kai at home on the tail */}
      {(at('me', 'kai', 'liveTail', 'accident', 'birthday', 'friends', 'quiet', 'wasnt') || at('boom')) && <Shack p={KAI_SHACK} />}
      {at('me', 'kai', 'liveTail') && <Avatar L={KAI} position={P(KAI_YARD)} rotY={face2(KAI_YARD, [-2, 0, -262])} pose={at('me') ? {wave: (t * 3) % 1} : {}} face={at('me') ? 'laugh' : 'grin'} />}
      {at('accident') && <><Avatar L={KAI} position={P(KAI_YARD)} rotY={-0.6} pose={{armL: [-1.4, -0.4], armR: [-1.4, 0.4], lean: 0.1}} face="scream" />
        {[0, 1, 2].map((i) => <mesh key={i} position={[9.6 - i * 0.9, TAIL0.top + Math.max(0.5, 4 - k * 9 + i), -282.6 + i * 0.5]} rotation={[k * 4 + i, k * 3, 0]} castShadow><cylinderGeometry args={[0.9, 0.9, 1.6, 12]} /><meshStandardMaterial color={['#ff7a59', '#2f8fa8', '#c9a46a'][i]} metalness={0.4} roughness={0.3} /></mesh>)}</>}
      {at('birthday', 'friends', 'quiet', 'wasnt') && <>
        <Avatar L={KAI} position={P(KAI_YARD)} rotY={face2(KAI_YARD, [6, 0, -292])} face={at('wasnt') ? 'scream' : 'laugh'} pose={at('wasnt') ? {lookUp: 0.6} : {}} />
        {FRIENDS.map((F, i) => { const p = [4 + i * 3.4, TAIL0.top, -294 + (i % 2) * 2]; return <Avatar key={i} L={F} position={P(p)} rotY={face2(p, KAI_YARD)} face={at('wasnt') ? 'shock' : at('quiet') ? 'worried' : 'laugh'} pose={at('friends') && i === 1 ? {armR: [-1.5, 0.1]} : at('wasnt') ? {lookUp: 0.6} : {}} phase={i} />; })}
        <mesh position={[16, TAIL0.top + 1.6, -288]} castShadow><boxGeometry args={[3, 3.2, 2.4]} /><meshStandardMaterial color="#8a5a34" /></mesh>
        <Cake p={[16, TAIL0.top + 3.2, -288]} candles={13} t={t} s={0.55} />
        {at('friends') && <mesh position={[7.4 + 0.6, TAIL0.top + 3.7, -290.2]} castShadow><cylinderGeometry args={[0.18, 0.18, 1.2, 8]} /><meshStandardMaterial color="#ff7a59" /></mesh>}
        {at('quiet') && <><mesh position={[8, TAIL0.top + 0.6, -288.5]}><cylinderGeometry args={[0.18, 0.18, 1.2, 8]} /><meshStandardMaterial color="#ff7a59" /></mesh>
          <mesh position={[8, TAIL0.top + 1.35 + Math.sin(t * 30) * 0.03, -288.5]}><sphereGeometry args={[0.14 + 0.05 * Math.abs(Math.sin(t * 25)), 8, 6]} /><meshBasicMaterial color={new THREE.Color('#ffd27a').multiplyScalar(1.6)} toneMapped={false} /></mesh>
          <pointLight position={[8, TAIL0.top + 2, -288]} color="#ffb35a" intensity={3} distance={8} /></>}
        {night && <pointLight position={[12, TAIL0.top + 7, -282]} color="#ffd9a0" intensity={40} distance={30} decay={1.6} />}
      </>}
      {at('wasnt', 'boom') && <Firework p={[8, TAIL0.top + 1, -288.5]} h={60} rise={at('wasnt') ? clamp(u / d) : 1} burst={at('boom') ? clamp(u / 1.6) : 0} />}
      {/* the mayor, the reporters, the crowd turning to Kai */}
      {at('mayor', 'findKid', 'lookedMe', 'strange') && <>
        <Podium p={PODIUM} />
        <Avatar L={MAYOR} position={P(add(PODIUM, [0, 0, -2]))} face="angry" pose={at('findKid') ? {point: 1} : at('mayor') ? {armL: [-1.6, -0.4], armR: [-1.6, 0.4]} : at('lookedMe', 'strange') ? {point: 1, headTurn: 0.7} : {}} />
        {[[-8, 50], [8, 50]].map(([x, z], i) => <group key={i}><Avatar L={{...REPORTER, id: `rep${i}`, skin: i ? '#f3d3b1' : '#c98f62'}} position={[x, Y, z]} rotY={face2([x, 0, z], PODIUM)} pose={{armR: [-1.4, 0.2]}} /><TVCamera p={[x * 0.75, Y + 4.6, z - 1.6]} rot={[0, face2([x, 0, z], PODIUM) + Math.PI, 0]} /></group>)}
        {CROWD.slice(0, 10).map((C, i) => { const xs = [-15, -10.5, -6, 6, 10.5], p = [xs[i % 5] * (i % 5 === 4 ? 1 : 1), Y, 58 + Math.floor(i / 5) * 4.5]; const turn = at('lookedMe', 'strange') ? clamp((t - T0.lookedMe) / 0.6) : 0;
          return <Avatar key={i} L={C} position={P(p)} rotY={lerp(face2(p, PODIUM), face2(p, KAI_PLAZA), turn)} face={turn > 0.5 ? 'angry' : 'worried'} phase={i} />; })}
      </>}
      {at('lookedMe', 'strange') && <Avatar L={KAI} position={P(KAI_PLAZA)} rotY={Math.PI} face={at('strange') ? 'worried' : 'scream'} />}
      {at('door') && <Avatar L={KAI} position={P(KAI_DOOR)} rotY={face2(KAI_DOOR, DOOR)} pose={{armR: [-1.5, 0.2]}} face="worried" />}
      {at('turned', 'smiled') && <Avatar L={KAI} position={P(KAI_RIM)} rotY={face2(KAI_RIM, EYE_L())} face={at('smiled') ? 'laugh' : 'scream'} pose={{lookUp: 0.25}} />}
      {at('cheer', 'clouds', 'floated') && <Avatar L={KAI} position={[3, Y, 150]} rotY={Math.PI} pose={{cheer: 1}} face="laugh" />}
    </Turtle>}
    {/* morning step dust, boom smoke */}
    {at('step') && <Smoke p={[300, 4, 190]} t={t} t0={T0.step + 0.5} size={14} col="#e4cf9c" dur={1.6} />}
        {/* the tunnel: Kai walks in, grabs the lever */}
    {at('tunnel') && <Avatar L={KAI} position={P(walkTo(add(T, [0.5, 0, 12]), Math.PI, u, 0.7, 0.45))} rotY={Math.PI} pose={{walk: t * 0.7, stride: 0.45}} face="worried" />}
    {at('screen') && <Avatar L={KAI} position={P(add(T, [-1.5, 0, -88]))} rotY={Math.PI} face="scream" />}
    {at('grab', 'pull', 'crack', 'snapped') && <Avatar L={KAI} position={P(add(T, [4, 0, -93.6]))} rotY={Math.PI} pose={{armR: [at('grab') ? -1.6 - k * 0.5 : at('pull') ? lerp(-2.1, -1.1, clamp((t - w(266) - 0.3) / 0.4)) : -1.1, 0.05]}} face={at('crack', 'snapped') ? 'scream' : 'determined'} />}
    {/* the other turtle, still chained, far ahead in the clouds */}
    {t >= T0.another && <Turtle t={t} position={[60, 120 - up * 0, 1700]} rotY={Math.PI * 0.85} scale={0.7} pose={{townCopy: true, chained: true, paddle: 0.6, eyeR: 0.4, eyeL: 0.4}} />}
    <Dust t={t} />
  </AvatarClock.Provider>;
};

export const TurtleTown: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{backgroundColor: '#8fd6f8'}}>
      <ThreeCanvas width={width} height={height} shadows camera={{fov: 50, near: 1, far: 9000}}>
        <Scene t={t} />
      </ThreeCanvas>
      <Captions words={CAPTION_WORDS} t={t} />
    </AbsoluteFill>
  );
};
