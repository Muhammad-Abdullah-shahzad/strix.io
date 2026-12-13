import React, {useMemo} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Rig, Dust, Shot, clamp, add, ease, checkShots, SCREENS, fitDistance} from './Rig';
import {storyScreen} from './City';
import {canvasTex} from './tex';
import {Avatar, AvatarClock, Look, HERO, crowdLooks} from './Avatar';
import {MAILMAN} from './cast';
import {Letters} from './Props';
import {Fire, Smoke, Pulse, Confetti} from './FX';
import {Dragon, DragonEgg, DragonLook, MASON_DRAGON, BAKER_DRAGON, MAIL_DRAGON, FIRE_DRAGON, MAYOR_DRAGON, TOWN_DRAGONS} from './Dragon';
import {DragonTown, ValleySky, HALL, BAKERY, POST, FIRE_ST, SCHOOL, TOWER, D_SCREEN, D_SCREEN_SIZE, MASON_HOME, RICH_HOME, POOR_HOME, PLAZA_Z} from './DragonTown';
import {Attic, Nursery, Vault, ATTIC, NURSERY, VAULT, ColorEgg, NEST_ROWS, EGG_COLS, Loaves, Cake, Shards, GiantEye, oldPaintingTex} from './DragonSets';
import {Captions, Word} from './Captions';
import WORDS_JSON from './data/dragon_words.json';

// VIDEO 3 — "In this town, everybody has a dragon". Voice: audio/voice/dragon (tools/voice.py, reference pace 162 wpm).
// Town: Emberdale (DragonTown.tsx). Interiors: DragonSets.tsx. Every shot starts on a word (index into WORDS_JSON).
export const FPS = 30;
type WJ = {w: string; s: number; e: number};
const WJS = WORDS_JSON as WJ[];
export const DURATION = WJS[WJS.length - 1].e + 0.45;
const ws = (i: number) => (i === 0 ? 0 : WJS[i].s - 0.02);
const w = (i: number) => WJS[i].s;
const P = (v: number[]) => v as [number, number, number];
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const face2 = (from: number[], to: number[]) => Math.atan2(to[0] - from[0], to[2] - from[2]);   // rotY that turns a +z-facing body toward `to`

// ---------------------------------------------------------------- cast (hero = HERO base + outfit)
const MASON: Look = {...HERO, id: 'mason', shirt: '#f2b234', pants: '#3a4566', top: 'hoodie'};
const MASON_PJ: Look = {...HERO, id: 'masonPJ', shirt: '#7f96b8', shirt2: '#ffffff', pants: '#7f96b8', top: 'tee', logo: '#f2b234'};
const BAKER: Look = {id: 'baker', shirt: '#ffffff', shirt2: '#ffffff', pants: '#3a3d48', skin: '#e9bd94', hair: 'flat', hairCol: '#2a2423', top: 'jacket', logo: '#ff7a2a', beard: '#2a2423'};
const FIREMAN: Look = {id: 'fireman', shirt: '#2b3246', pants: '#2b3246', skin: '#c98f62', hair: 'flat', hairCol: '#2a2423', hat: 'fire', hatCol: '#e23b3b'};
const FIREMAN2: Look = {...FIREMAN, id: 'fireman2', skin: '#f3d3b1'};
const MAYOR: Look = {id: 'mayor', shirt: '#2b2b3a', shirt2: '#ffffff', pants: '#2b2b3a', skin: '#f3d3b1', hair: 'flat', hairCol: '#c9c9d2', top: 'jacket', tie: '#c4473a'};
const MAYOR_PALE: Look = {...MAYOR, id: 'mayorPale', skin: '#eef0f4'};
const DAD: Look = {id: 'dad', shirt: '#2f7f86', pants: '#3a4566', skin: '#c98f62', hair: 'flat', hairCol: '#2a2423', top: 'tee'};
const MOM: Look = {id: 'mom', shirt: '#c9a46a', shirt2: '#ffffff', pants: '#5b6f9c', skin: '#c98f62', hair: 'bun', hairCol: '#2a2423', top: 'jacket', logo: '#ffd23f'};
const BABY: Look = {id: 'baby', shirt: '#f4ecd8', pants: '#f4ecd8', skin: '#c98f62', hair: 'flat', hairCol: '#2a2423', top: 'tee'};
const TODDLER: Look = {id: 'toddler', shirt: '#2f7f86', pants: '#3a4566', skin: '#f6dfc4', hair: 'tufts', hairCol: '#c8963f', top: 'tee'};
const POOR_MAN: Look = {id: 'poorMan', shirt: '#8d7f6c', shirt2: '#c9bba4', pants: '#5a4636', skin: '#e9bd94', hair: 'flat', hairCol: '#5a4636', top: 'jacket', beard: '#5a4636'};
// crowd outfits from the town palette only (no rainbow): terracotta, teal, cream, wood, navy, sand
const PAL = ['#b24a32', '#2f7f86', '#e8dcc6', '#7a4a2a', '#3a4566', '#c9a46a'];
const calm = (L: Look, i: number): Look => ({...L, shirt: PAL[i % PAL.length], logo: PAL[(i + 2) % PAL.length], pants: ['#3a4566', '#5a4636', '#2b3246'][i % 3]});
const KIDS = crowdLooks(12, 41, ['#f2b234']).map(calm);
const TOWNS = crowdLooks(12, 63, ['#f2b234']).map((L, i) => calm(L, i + 3));
const PINK_BABY: DragonLook = {...TOWN_DRAGONS[3], id: 'tealBaby2', baby: true};
const BLUE_BABY: DragonLook = {...TOWN_DRAGONS[3], id: 'tealBaby', baby: true};

// ---------------------------------------------------------------- places
const A = ATTIC, N = NURSERY, V = VAULT;
const SHELF_TOP = add(A, [6, 5.7, -9]);
const SIT = add(A, [-5.4, 0.3, -2]);                         // Mason sitting on the bed edge, facing +x
const SHOULDER = add(A, [-5.4, 4.35, -3.25]);                // baby on his right shoulder (sitting)
const PALM_M = add(A, [-1, 0, -2]), PALM_B = add(A, [1.06, 3.87, -1.2]);   // standing Mason + baby on his right palm (rotY 0.3)
const BED_LIE = add(A, [-8, 2.8, 0.5]);
const ST = [-8, 0, 96];                                      // street spot where the dragons bow to Mason (he faces −z)
const COT = [-121, 0, 128];                                  // centre of Mason's cottage
const COT_DOOR = [-106, 0, 129];
const ROOF = [-121, 27.5, 128];                              // the mayor's dragon on Mason's roof (scale 4.5)
const STREET_DRAGONS = [
  {D: TOWN_DRAGONS[0], p: [-1, 0, 80], r: 0.6, o: TOWNS[0]}, {D: TOWN_DRAGONS[1], p: [-15, 0, 78], r: -0.4, o: TOWNS[1], side: -1},
  {D: TOWN_DRAGONS[4], p: [4, 0, 66], r: 2.2, o: TOWNS[2]}, {D: TOWN_DRAGONS[3], p: [-9, 0, 64], r: -2.6, o: TOWNS[3]},
  {D: TOWN_DRAGONS[2], p: [9, 0, 82], r: 3.0, o: TOWNS[4]}, {D: MAIL_DRAGON, p: [-20, 0, 62], r: 1.4, o: TOWNS[5]},
];
const LINEUP = [{L: TODDLER, s: 0.5, D: PINK_BABY, ds: 0.3}, {L: KIDS[0], s: 0.75, D: TOWN_DRAGONS[1], ds: 0.5}, {L: KIDS[1], s: 0.9, D: TOWN_DRAGONS[4], ds: 0.8}, {L: TOWNS[6], s: 1, D: TOWN_DRAGONS[0], ds: 1.3}];
const RING = Array.from({length: 14}, (_, i) => ({D: TOWN_DRAGONS[i % 5], a0: (i / 14) * Math.PI * 2, y: 10 + (i % 4) * 7, r: 34 + (i % 3) * 6}));
const EYE_FAR = [-260, 470, -2150];
const PARTY = [34, 0, PLAZA_Z + 4];                        // first-birthday party table on the plaza

// ---------------------------------------------------------------- camera helper (same as NewBody.tsx)
type CamOpt = Partial<Pick<Shot, 'look2' | 'shake' | 'fov2' | 'curve' | 'impacts' | 'bloom' | 'tint'>> & {look?: number[]; push?: number; ap?: number; sr?: number; from?: number[]; to?: number[]};
const cam = (mood: Shot['mood'], target: number[], dist: number, h: number, yaw: number, fov: number, o: CamOpt = {}): Omit<Shot, 't0' | 't1'> => {
  const a = (yaw * Math.PI) / 180, push = o.push ?? 0.1;
  const from = o.from ?? add(target, [Math.sin(a) * dist, h, Math.cos(a) * dist]);
  const to = o.to ?? add(target, [Math.sin(a) * dist * (1 - push), h * (1 - push * 0.4), Math.cos(a) * dist * (1 - push)]);
  const look = o.look ?? target;
  const d0 = Math.hypot(from[0] - look[0], from[1] - look[1], from[2] - look[2]);
  const ap = o.ap ?? (d0 < 9 ? 0.0009 : d0 < 16 ? 0.0004 : d0 < 30 ? 0.00014 : 0);
  return {mood, from, to, look, look2: o.look2, fov, focus: d0, ap, sc: [look[0], 0, look[2]], sr: o.sr ?? Math.min(220, Math.max(40, d0 * 2.4)),
    shake: o.shake, fov2: o.fov2, curve: o.curve, impacts: o.impacts, bloom: o.bloom, tint: o.tint};
};
// move from a -> b (both absolute), looking at look (-> look2)
const mv = (mood: Shot['mood'], from: number[], to: number[], look: number[], fov: number, o: CamOpt = {}) => cam(mood, look, 0, 0, 0, fov, {...o, from, to});
const SCR_FIT = fitDistance(...D_SCREEN_SIZE, 46) + 4;
const scrCam = (o: CamOpt = {}) => mv('day', [3, D_SCREEN[1] - 8, D_SCREEN[2] + SCR_FIT + 8], [2, D_SCREEN[1] - 9, D_SCREEN[2] + SCR_FIT], [0, D_SCREEN[1] - 17, D_SCREEN[2]], 46, {sr: 200, bloom: 0.5, ...o});

// ---------------------------------------------------------------- shot list: [first word, scene, camera]
type Row = [number, string, Omit<Shot, 't0' | 't1'>];
const ROWS: Row[] = [
  // ---- the rule + world tour
  [0, 'aerial', mv('day', [70, 150, 300], [55, 120, 230], [0, 40, -280], 50, {sr: 400})],
  [3, 'pairs', mv('day', [10, 6, 140], [9, 6, 128], [-2, 5, 100], 50, {sr: 90})],
  [7, 'nursery', mv('indoor', add(N, [2, 10, 16.5]), add(N, [1.5, 9.4, 15]), add(N, [0, 3.5, -1]), 52, {sr: 50})],
  [13, 'newborn', mv('indoor', add(N, [-3.6, 5.3, 17.4]), add(N, [-3.7, 5.2, 16.9]), add(N, [-4, 4.5, 10.6]), 56, {sr: 30})],
  [16, 'firstBday', mv('day', add(PARTY, [0, 5.6, -6.6]), add(PARTY, [0, 5.4, -5.9]), add(PARTY, [0, 2.9, 1.4]), 46, {sr: 40})],
  [22, 'bakery', mv('day', [8, 10, 104], [6, 9, 98], [-18, 5, 74], 50, {sr: 70})],
  [26, 'loaves', mv('day', [-15, 5.6, 60.5], [-15.6, 5.4, 61.2], [-24.5, 3.4, 66], 44, {sr: 40})],
  [31, 'oneBreath', mv('day', [-6, 5, 92], [-7, 4.8, 90.5], [-20, 3, 78], 48, {sr: 40, bloom: 0.5})],
  [34, 'mailFly', mv('day', [-14, 14, 40], [-12, 15, 34], [8, 24, 50], 50, {sr: 90})],
  [38, 'letters', mv('day', [-4, 6, 0], [-3.5, 6.5, 2], [4, 15, 26], 52, {sr: 70})],
  [43, 'fireRide', mv('day', [12, 16, 40], [11, 17, 36], [-8, 34, 4], 50, {sr: 100})],
  [47, 'water', mv('day', [0, 9, 44], [0, 10, 40], [8, 32, -8], 54, {sr: 120, bloom: 0.6})],
  [50, 'hallLow', mv('day', [26, 14, -262], [24, 16, -266], [0, 52, -322], 50, {sr: 140})],
  [57, 'hallWide', mv('day', [-60, 40, -200], [-54, 42, -210], [0, 46, -322], 50, {sr: 160})],
  [65, 'grows', mv('day', [-6, 6.5, PLAZA_Z + 40], [6, 6.5, PLAZA_Z + 40], [-5, 3.4, PLAZA_Z + 15], 50, {sr: 60, look2: [5, 3.4, PLAZA_Z + 15]})],
  [70, 'bigHouse', mv('day', [88, 42, 34], [92, 46, 28], [150, 62, -22], 52, {sr: 120})],
  [74, 'smallLife', mv('day', [-104, 6, 51], [-105.5, 5.8, 49.5], [-127, 4, 41], 48, {sr: 40})],
  // ---- Mason
  [78, 'masonIntro', mv('indoor', add(A, [4, 5.5, 3]), add(A, [3, 5.3, 2.4]), add(A, [-4.6, 4.2, -2]), 44, {sr: 30})],
  [83, 'twelve', mv('indoor', add(A, [-1.4, 5.0, -0.6]), add(A, [-1.8, 5.0, -0.9]), add(A, [-5.2, 4.8, -2]), 40, {sr: 24})],
  [86, 'neverHatched', mv('indoor', add(A, [-1.2, 4.6, -1.0]), add(A, [-1.6, 4.4, -1.3]), add(A, [-3.6, 3.6, -2]), 38, {sr: 20})],
  [91, 'cake12', mv('indoor', add(A, [3, 6, 7]), add(A, [3.6, 5.8, 6.2]), add(A, [8.6, 4.2, 1.6]), 44, {sr: 26})],
  [93, 'nothing', mv('indoor', add(A, [9.5, 5.6, 4.6]), add(A, [9.2, 5.5, 4.2]), add(A, [5.5, 4.8, 1]), 40, {sr: 22})],
  [95, 'eggBoy', mv('day', [3, 5.5, -77], [4, 5.4, -79], [22, 4, -95], 48, {sr: 50})],
  [99, 'flyHome', mv('day', [2, 5, -62], [2, 6, -66], [9, 13, -96], 50, {sr: 80})],
  [104, 'walked', mv('day', [12, 4.5, -48], [11.5, 4.4, -50], [8, 3.6, -66], 44, {sr: 40})],
  [106, 'shelfWide', mv('night', add(A, [1, 4.6, 0]), add(A, [1.6, 4.7, -0.8]), add(A, [6, 5.8, -9]), 46, {sr: 24})],
  [112, 'eggShelf', mv('night', add(A, [6.8, 6.8, -5.8]), add(A, [6.7, 6.7, -6.2]), add(A, [6, 6.2, -9]), 40, {sr: 16})],
  [118, 'clock', mv('night', add(A, [9.6, 5.0, 7.0]), add(A, [9.5, 4.9, 6.5]), add(A, [8.6, 4.25, 2.4]), 46, {sr: 16})],
  [125, 'heard', mv('night', add(A, [-6.2, 8.6, -1.0]), add(A, [-6.6, 8.2, -1.6]), add(A, [-8, 3.0, -4.0]), 44, {sr: 20})],
  [128, 'crack', mv('night', add(A, [6.9, 6.6, -6.4]), add(A, [6.6, 6.5, -6.9]), add(A, [6, 6.3, -9]), 38, {sr: 14, bloom: 0.6, curve: 'crash', impacts: [[0.05, 0.5]]})],
  [129, 'crawl', mv('night', add(A, [8.2, 6.9, -5.6]), add(A, [8.6, 6.7, -5.8]), add(A, [6.8, 6.1, -8.8]), 40, {sr: 14, look2: add(A, [7.7, 6.1, -8.8])})],
  [135, 'palm', mv('night', add(A, [3.4, 5.0, 4.4]), add(A, [3.0, 4.9, 3.8]), add(A, [0.2, 4.4, -1.1]), 42, {sr: 20})],
  [139, 'noFire', mv('night', add(A, [3.3, 5.0, 2.6]), add(A, [3.0, 4.95, 2.2]), add(A, [0.1, 4.4, -1.45]), 40, {sr: 14})],
  [143, 'sneeze', mv('night', add(A, [3.5, 5.1, 2.4]), add(A, [3.3, 5.05, 2.0]), add(A, [0.2, 4.4, -1.45]), 40, {sr: 14, impacts: [[0.85, 0.25]]})],
  [148, 'hoodie', mv('day', [-6.0, 4.4, 109], [-6.2, 4.3, 108.4], [-8, 3.6, 116], 42, {sr: 30})],
  [157, 'toSchool', mv('day', [-2, 8, 150], [-3, 7.5, 144], [-8, 4, 108], 48, {sr: 60})],
  // ---- the strange thing
  [161, 'strange', mv('day', [-5.6, 5.2, 88], [-6, 5.1, 89], [-8, 4.4, 96], 42, {sr: 30})],
  [166, 'stopped', mv('day', [-12, 9, 116], [-11, 8.6, 112], [-2, 3, 70], 50, {sr: 70})],
  [172, 'turned', mv('day', [-22, 6, 100], [-21, 5.8, 99], [-4, 3, 74], 50, {sr: 60})],
  [176, 'bowed', mv('day', [-8, 4.8, 93], [-8, 4.4, 92], [-5, 2, 70], 54, {sr: 60})],
  [179, 'bakerBow', mv('day', [-3.75, 7.6, 81.8], [-4.1, 7.4, 81.2], [-14, 2.2, 66], 44, {sr: 40})],
  [182, 'mailBow', mv('day', [4.26, 7.6, 32.3], [4.6, 7.4, 31.8], [12, 2.2, 20], 44, {sr: 40})],
  [185, 'fireBow', mv('day', [0.84, 8, -27.4], [0.5, 7.8, -27.9], [-15, 2.5, -44], 48, {sr: 60})],
  [189, 'tower', mv('day', [24, 70, -390], [22, 78, -420], [0, 140, -700], 50, {sr: 220})],
  [198, 'flashRed', scrCam({tint: 0.3})],
  [200, 'blackEgg', scrCam()],
  [203, 'kingReturned', scrCam({curve: 'crash', fov2: 38})],
  [208, 'mayorWhite', mv('day', [2.4, 6.0, -284.5], [2.1, 5.9, -285.6], [0, 5.0, -293], 38, {sr: 24})],
  [213, 'painting', scrCam({tint: 0})],
  [224, 'vault', mv('indoor', add(V, [2, 5, 14]), add(V, [1.5, 5, 6]), add(V, [0, 5.5, -19]), 48, {sr: 30})],
  // ---- that night
  [231, 'landing', mv('night', [-60, 30, 212], [-64, 32, 205], [-120, 44, 128], 55, {sr: 140})],
  [240, 'boom', mv('night', [-70, 12, 190], [-71, 12.3, 188], [-121, 32, 128], 54, {sr: 120, impacts: [[0.02, 1.2]], shake: 0.6})],
  [241, 'claws', mv('night', add(A, [6, 5, 7]), add(A, [5.4, 5.2, 6.2]), add(A, [-5, 9, -2.5]), 48, {sr: 30, shake: 0.25})],
  [247, 'eyes', mv('night', add(A, [4, 4.2, -1.8]), add(A, [3.2, 4.5, -1.9]), add(A, [-6.4, 10.4, -2.5]), 44, {sr: 30})],
  [255, 'shoulder', mv('night', add(A, [-0.6, 5.6, -7.2]), add(A, [-0.9, 5.5, -6.8]), add(A, [-5.2, 3.9, -3.9]), 44, {sr: 22})],
  [261, 'inhale', mv('night', add(A, [-2.6, 5.0, -2.6]), add(A, [-2.9, 5.0, -2.7]), add(A, [-5.3, 4.9, -3.25]), 38, {sr: 14})],
  [266, 'roar', mv('night', add(A, [-2.2, 4.8, -3.0]), add(A, [-2.0, 4.8, -2.9]), add(A, [-5.3, 4.9, -3.25]), 40, {sr: 18, impacts: [[0.15, 1.0], [0.6, 0.6]], shake: 0.5, curve: 'crash', fov2: 52})],
  [270, 'shatter', mv('night', [2, 7, 58], [3, 7.2, 56], [-30, 11, 34], 50, {sr: 70, shake: 0.5})],
  [273, 'shook', mv('night', [60, 120, 260], [58, 118, 252], [-30, 20, 60], 50, {sr: 300, shake: 1.2})],
  [276, 'flyIn', mv('night', [-50, 34, 196], [-52, 35, 192], [-100, 46, 116], 52, {sr: 160})],
  [284, 'wall', mv('night', [-56, 44, 196], [-62, 42, 190], [-121, 22, 128], 52, {sr: 160})],
  [290, 'backAway', mv('night', [-70, 26, 186], [-72, 27, 182], [-123, 36, 128], 52, {sr: 120})],
  [295, 'bowToo', mv('night', [-84, 6, 150], [-85, 6.4, 148.5], [-100, 28, 128], 58, {sr: 120})],
  [299, 'notEggBoy', mv('night', [-90, 6.2, 131], [-91, 6.0, 130.6], [-104, 5, 129], 44, {sr: 40})],
  [310, 'mountains', mv('night', [-120, 40, -200], [-123, 46, -220], [-260, 300, -2150], 46, {sr: 300})],
  [316, 'roarBack', mv('night', [0, 40, 160], [2, 42, 154], [-150, 300, -2000], 50, {sr: 200, shake: 0.6, impacts: [[0.3, 0.6]]})],
  [319, 'eye', mv('night', [-120, 300, -900], [-160, 330, -1150], EYE_FAR, 44, {sr: 300})],
];
export const SHOTS: (Shot & {scene: string})[] = ROWS.map(([wi, scene, c], k) => ({...c, scene, t0: ws(wi), t1: k + 1 < ROWS.length ? ws(ROWS[k + 1][0]) : DURATION}));
const shotAt = (t: number) => SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1];
const T0 = Object.fromEntries(SHOTS.map((s) => [s.scene, s.t0])) as Record<string, number>;
SCREENS.push(['hatchery tower screen', D_SCREEN, ...D_SCREEN_SIZE, 'EveryDragon']);
export const SHOT_PROBLEMS = checkShots(SHOTS, 'EveryDragon');

// ---------------------------------------------------------------- captions ("3 07" shows as one 3:07)
const EMPH = new Set(['Crack!', 'Boom!', 'roared.', 'bowed.', 'bigger.']);
const CAPTION_WORDS: Word[] = WJS.flatMap((x, i) => x.w === '07' ? [] : [[x.w === '3' && WJS[i + 1]?.w === '07' ? '3:07' : x.w, x.s, EMPH.has(x.w)] as Word]);

// ---------------------------------------------------------------- screens + small textures
const SCR_EGGS = storyScreen('dgEggs2', 'HATCHERY', [['EGGS TODAY', 96, '#ffffff'], ['312', 160, '#ffd23f', 40]], false, 'EMBERDALE', '#2f7f86', '#e8dcc6');
const SCR_ALERT = storyScreen('dgAlert', 'ALERT', [['BLACK EGG', 150, '#ffffff', 30], ['HATCHED', 130, '#ffd23f', 30]], true, 'HATCHERY TOWER');
const SCR_KING = storyScreen('dgKing', 'ALERT', [['THE DRAGON KING', 92, '#ffffff', 26], ['HAS RETURNED', 104, '#ffd23f', 26]], true, 'ALL DRAGONS OBEY');
const SCR_OLD = oldPaintingTex();
const clockTex = () => canvasTex('dgClock', 256, 128, (g, cw, ch) => {
  g.fillStyle = '#16141f'; g.fillRect(0, 0, cw, ch); g.font = '900 78px "Arial Black", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ff3b4e'; g.fillText('3:07', cw / 2 - 18, ch / 2 + 4); g.font = '900 26px "Arial Black", Arial'; g.fillText('AM', cw - 34, ch / 2 + 24);
});
const sign200 = () => canvasTex('dg200', 256, 128, (g, cw, ch) => {
  g.fillStyle = '#fff3d6'; g.fillRect(0, 0, cw, ch); g.strokeStyle = '#a8402a'; g.lineWidth = 10; g.strokeRect(5, 5, cw - 10, ch - 10);
  g.font = '900 64px "Arial Black", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#a8402a'; g.fillText('200', cw / 2, 52); g.font = '900 26px "Arial Black", Arial'; g.fillText('LOAVES', cw / 2, 100);
});
const Clock: React.FC = () => {
  const m = useMemo(() => new THREE.MeshBasicMaterial({map: clockTex(), toneMapped: false}), []);
  return <group position={P(add(A, [8.6, 3.6, 2.4]))} rotation={[0, 0.15, 0]}>
    <mesh position={[0, 0.65, 0]} castShadow><boxGeometry args={[2.2, 1.3, 0.9]} /><meshStandardMaterial color="#2b2b3a" roughness={0.5} /></mesh>
    <mesh material={m} position={[0, 0.65, 0.46]}><planeGeometry args={[1.9, 0.95]} /></mesh>
  </group>;
};
const Sign200: React.FC<{p: [number, number, number]}> = ({p}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({map: sign200(), roughness: 0.7}), []);
  return <mesh material={m} position={p} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[3.2, 1.6]} /></mesh>;
};
const Balloons: React.FC<{p: [number, number, number]; t: number}> = ({p, t}) => <group position={p}>
  {['#b24a32', '#f4ecd8', '#2f7f86', '#b24a32'].map((c, i) => <group key={i} position={[i * 1.1 - 1.6, 0, Math.sin(i) * 0.6]}>
    <mesh position={[0, 3.2 + Math.sin(t * 2 + i) * 0.12, 0]}><cylinderGeometry args={[0.02, 0.02, 3.2, 4]} /><meshStandardMaterial color="#ffffff" /></mesh>
    <mesh position={[0, 5.2 + Math.sin(t * 2 + i) * 0.15, 0]} scale={[0.75, 0.9, 0.75]} castShadow><sphereGeometry args={[1, 18, 14]} /><meshStandardMaterial color={c} roughness={0.3} /></mesh>
  </group>)}
</group>;

// ---------------------------------------------------------------- the scene for the current shot
const Scene: React.FC<{t: number}> = ({t}) => {
  const s = shotAt(t), sc = s.scene, u = t - s.t0, d = s.t1 - s.t0, k = ease(clamp(u / d));
  const at = (...n: string[]) => n.includes(sc);
  const night = s.mood === 'night', town = s.mood === 'day' || (night && !at('claws', 'eyes', 'shoulder', 'inhale', 'roar', 'shelfWide', 'eggShelf', 'clock', 'heard', 'crack', 'crawl', 'palm', 'noFire', 'sneeze'));
  const attic = at('masonIntro', 'twelve', 'neverHatched', 'cake12', 'nothing', 'shelfWide', 'eggShelf', 'clock', 'heard', 'crack', 'crawl', 'palm', 'noFire', 'sneeze', 'claws', 'eyes', 'shoulder', 'inhale', 'roar');
  const screen = at('flashRed') ? (u > d * 0.35 ? SCR_ALERT : SCR_EGGS) : at('blackEgg') ? SCR_ALERT : at('kingReturned') ? SCR_KING : at('painting') ? SCR_OLD : SCR_EGGS;
  const holed = t >= T0.claws;
  const hatched = t >= T0.crawl;
  const eggCrack = at('crack') ? clamp(u / d * 1.2) : hatched ? 1 : 0;
  const masonAttic = night ? MASON_PJ : MASON;
  // the street block: dragons walk, freeze, turn to Mason, bow
  const stTurn = at('turned') ? k : t >= T0.bowed && t < T0.bakerBow ? 1 : 0;
  const stBow = at('bowed') ? ease(clamp(u / (d * 0.8))) : 0;
  const walkingSt = at('toSchool', 'strange');
  return <AvatarClock.Provider value={t}>
    <Rig shot={s} t={t} />
    {town && <ValleySky night={night} />}
    {town && night && <hemisphereLight args={['#9aa8ff', '#3a3f6a', 1.7]} />}
    <DragonTown night={night} visible={town} screen={screen} />
    {attic && <Attic night={night} hole={holed} claws={at('claws')} lamp={night ? (at('clock', 'heard') ? 0 : 0.7) : 0.25} t={t} shatter={t >= T0.shatter ? 1 : 0} />}
    {at('nursery', 'newborn') && <Nursery />}
    {at('vault') && <Vault t={t} />}

    {/* ---- town life: flying dragons over the valley */}
    {town && !night && at('aerial', 'pairs', 'bakery', 'mailFly', 'fireRide', 'hallWide', 'bigHouse', 'flyHome', 'walked', 'toSchool', 'stopped', 'tower') &&
      [[-30, 74, 40], [40, 82, -60], [-60, 95, -180], [20, 72, 120], [70, 110, -300], [-90, 80, -20]].map((p, i) =>
        <Dragon key={i} D={TOWN_DRAGONS[i % 5]} position={P(add(p, [Math.sin(t * 0.3 + i) * 30, Math.sin(t * 0.8 + i) * 3, Math.cos(t * 0.3 + i) * 30]))} rotY={t * 0.3 + i + Math.PI / 2} pose={{fly: 1}} phase={i} scale={1.2} />)}
    {/* the mayor's dragon asleep on the town hall (day) */}
    {!night && town && <Dragon D={MAYOR_DRAGON} scale={6} position={[-4, 49, -322]} rotY={Math.PI / 2} face="sleep" pose={{lie: 1, tail: 0.3}} />}

    {at('pairs') && [0, 1, 2, 3, 4].map((i) => { const z = 128 - i * 12 - t * 2.2, x = i % 2 ? 7 : -9;
      return <group key={i}><Avatar L={TOWNS[i]} position={[x - 2.6, 0, z]} rotY={Math.PI} pose={{walk: t * 0.9 + i * 0.3}} /><Dragon D={TOWN_DRAGONS[i]} position={[x + 2.4, 0, z - 1]} rotY={Math.PI} pose={{walk: t * 0.7 + i * 0.4}} phase={i} /></group>; })}

    {at('nursery', 'newborn') && <>
      {NEST_ROWS.map(({x, z, col}, i) => <ColorEgg key={i} p={P(add(N, [x, 2.55, z]))} col={col} s={0.9} rot={Math.sin(t * 3 + i) * 0.05} />)}
      <Avatar L={DAD} position={P(add(N, [-6.0, 0, 10.5]))} rotY={0.15} face="laugh" pose={{armR: [-1.15, -0.2]}}>
        <Avatar L={BABY} position={[1.4, 3.85, 2.3]} rotX={-Math.PI / 2} scale={0.34} face="smile" />
      </Avatar>
      <Avatar L={MOM} position={P(add(N, [-2.2, 0, 10.7]))} rotY={-0.15} face="laugh" pose={{armR: [-1.15, 0.1]}} />
      <ColorEgg p={P(add(N, [-0.55, 2.6, 12.3]))} col="#2f9e94" s={0.55} />
      <pointLight position={P(add(N, [-4, 7, 16.5]))} color="#fff1dd" intensity={45} distance={20} decay={1.6} />
    </>}

    {at('firstBday') && <>
      <mesh position={P(add(PARTY, [0, 0.8, 0]))} castShadow><boxGeometry args={[6, 1.6, 3.6]} /><meshStandardMaterial color="#8a5a34" roughness={0.7} /></mesh>
      <mesh position={P(add(PARTY, [0, 1.62, 0]))}><boxGeometry args={[6.2, 0.05, 3.8]} /><meshStandardMaterial color="#e8dcc6" roughness={0.8} /></mesh>
      <Cake p={P(add(PARTY, [0, 1.6, -0.3]))} candles={1} t={t} s={0.6} />
      <Avatar L={TODDLER} position={P(add(PARTY, [0, 0, 2.3]))} rotY={Math.PI} scale={0.64} face={u > 0.6 ? 'laugh' : 'shock'} pose={{cheer: u > 0.6 ? 1 : 0}} />
      {u <= 0.6 && <ColorEgg p={P(add(PARTY, [1.15, 1.6, 0.35]))} col="#2f9e94" s={0.42} rot={Math.sin(t * 40) * 0.12} />}
      {u > 0.6 && <Dragon D={PINK_BABY} position={P(add(PARTY, [1.15, 1.6, 0.35]))} scale={0.22} rotY={Math.PI - 0.35} face="cute" pose={{spread: 0.7}} />}
      {u > 0.6 && <Confetti p={P(add(PARTY, [0, 2, 0]))} t={t} t0={T0.firstBday + 0.6} w={12} h={10} n={120} />}
      <Balloons p={P(add(PARTY, [-3.8, 0, 2.8]))} t={t} />
      <Avatar L={MOM} position={P(add(PARTY, [4.2, 0, 3]))} rotY={-2.6} face="laugh" pose={{cheer: 0.6}} />
    </>}

    {at('bakery', 'loaves', 'oneBreath', 'bakerBow') && <>
      <Dragon D={BAKER_DRAGON} position={at('bakerBow') ? [-14, 0, 66] : [-12, 0, 78]} rotY={at('bakerBow') ? face2([-14, 0, 66], [-7, 0, 78.5]) : -Math.PI / 2}
        face={at('bakerBow') ? 'bow' : 'happy'} pose={{breath: at('oneBreath') ? 1 : at('bakery') && u > d * 0.5 ? 0.8 : 0, bow: at('bakerBow') ? ease(clamp(u / (d * 0.7))) : 0}} />
      <Avatar L={BAKER} position={[-19.5, 0.4, 71]} rotY={at('bakerBow') ? 0.9 : -2.1} face={at('bakerBow') ? 'shock' : 'laugh'} pose={{armR: [-1.4, 0.3]}} />
      <Loaves p={[-25.5, 0.4, 66]} n={5} rows={4} done={at('oneBreath') ? k : 1} rotY={Math.PI / 2} />
      <Sign200 p={[-26.3, 6.6, 66]} />
    </>}

    {at('mailFly', 'letters') && <>
      <Dragon D={MAIL_DRAGON} position={at('letters') ? [4, 15, 32 - u * 6] : [6, 22, 56 - u * 8]} rotY={Math.PI} pose={{fly: 1}}
        rider={<Avatar L={MAILMAN} position={[0, -0.96, 0]} scale={0.55} pose={{sit: true, wave: 1}} face="laugh" />} />
      <Letters p={at('letters') ? [4, 11, 28 - u * 6] : [6, 18, 52 - u * 8]} t={t} n={14} r={5} />
    </>}

    {at('fireRide', 'water') && <>
      <Fire p={[38, 36, -12]} t={t} size={10} power={at('water') ? 1 - k * 0.7 : 1} />
      <Smoke p={[38, 44, -12]} t={t} t0={s.t0} size={9} dur={3} />
      {[[8, 34, -2], [2, 40, -18]].map((p, i) => <Dragon key={i} D={FIRE_DRAGON} scale={1.4} position={P(at('fireRide') ? add(p, [-20 + u * 14, 0, 20 - u * 12]) : p)} rotY={at('fireRide') ? 2.2 : Math.PI / 2 - 0.2 * i}
        face="angry" pose={{fly: 1, breath: at('water') ? 1 : 0, breathKind: 'water', neck: [0.25, 0]}} phase={i}
        rider={<Avatar L={i ? FIREMAN2 : FIREMAN} position={[0, -0.96, 0]} scale={0.55} pose={{sit: true, point: 1}} face="determined" />} />)}
    </>}

    {at('grows') && LINEUP.map((m, i) => { const x = -10.5 + i * 7;
      return <group key={i}><Avatar L={m.L} position={[x - 2, 0, PLAZA_Z + 16]} scale={m.s} face={i % 2 ? 'laugh' : 'grin'} /><Dragon D={m.D} position={[x + 2.2, 0, PLAZA_Z + 15]} scale={m.ds} face="happy" rotY={-0.25} phase={i} /></group>; })}

    {at('bigHouse') && <Dragon D={TOWN_DRAGONS[1]} position={[RICH_HOME[0] - 2, 76, RICH_HOME[2] + 26]} scale={2.4} rotY={-Math.PI / 2 - 0.4} face="happy" pose={{spread: 0.5}} />}
    {at('smallLife') && <>
      <Avatar L={POOR_MAN} position={[POOR_HOME[0] + 5, 0, POOR_HOME[2] + 3]} rotY={1.9} face="cry" />
      <Dragon D={TOWN_DRAGONS[0]} position={[POOR_HOME[0] + 6.5, 0, POOR_HOME[2] - 1.2]} scale={0.38} rotY={1.4} face="happy" />
    </>}

    {/* ---- the attic */}
    {at('masonIntro', 'twelve', 'neverHatched') && <>
      <Avatar L={MASON} position={P(SIT)} rotY={Math.PI / 2} pose={{sit: true, armL: [-1.2, -0.25], armR: [-1.2, 0.25]}} face={at('neverHatched') ? 'cry' : 'grin'} />
      <DragonEgg p={P(add(A, [-3.6, 3.15, -2]))} s={0.45} />
    </>}
    {at('cake12', 'nothing') && <>
      <Avatar L={MASON} position={P(add(A, [5.5, 0, 1]))} rotY={Math.PI / 2} face={at('nothing') ? 'cry' : 'laugh'} pose={{lean: at('cake12') && u > d * 0.6 ? 0.25 : 0}} />
      <Cake p={P(add(A, [9, 3.6, 1]))} candles={12} lit={!(at('nothing') || u > d * 0.75)} t={t} s={0.8} />
      <DragonEgg p={P(add(A, [9, 3.6, 3.3]))} s={0.4} />
    </>}
    {attic && !at('cake12', 'nothing', 'masonIntro', 'twelve', 'neverHatched') && <DragonEgg p={P(SHELF_TOP)} s={0.5} crack={eggCrack} open={hatched ? 1 : at('crack') ? clamp((u / d - 0.75) * 4) : 0} t={t} />}
    {at('clock') && <Clock />}
    {at('shelfWide', 'clock', 'heard', 'crack') && <Avatar L={MASON_PJ} position={P(BED_LIE)} rotX={-Math.PI / 2} face={at('heard', 'crack') ? 'scream' : 'sleep'} />}
    {at('crawl') && <Dragon D={MASON_DRAGON} position={P(add(SHELF_TOP, [0.3 + k * 1.2, 0, 0.25]))} scale={0.2} rotY={Math.PI / 2} face="cute" pose={{walk: t * 1.6}} />}
    {at('noFire') && <Smoke p={P(add(PALM_B, [0.25, 0.55, 0.35]))} t={t} t0={T0.noFire + 0.45} size={0.5} col="#c4c4cc" dur={0.9} />}
    {at('palm', 'noFire', 'sneeze') && <>
      <Avatar L={MASON_PJ} position={P(PALM_M)} rotY={0.3} face={at('sneeze') && u > d * 0.45 ? 'laugh' : 'grin'} pose={{armR: [-1.25, 0.15]}} />
      <Dragon D={MASON_DRAGON} position={P(PALM_B)} rotY={0.7} scale={0.15} face={at('sneeze') ? (u > d * 0.3 && u < d * 0.55 ? 'sneeze' : 'cute') : 'cute'}
        pose={{jaw: at('noFire') ? clamp(u / 0.4) * 0.8 : undefined, breath: at('sneeze') && u > d * 0.45 && u < d * 0.8 ? 1 : 0, breathKind: 'spark', spread: 0.5}} />
    </>}
    {at('claws', 'eyes', 'shoulder', 'inhale', 'roar') && <>
      <Avatar L={MASON_PJ} position={P(SIT)} rotY={Math.PI / 2} pose={{sit: true, armR: at('shoulder') ? [-0.4, 0.5] : undefined}} face={at('claws', 'eyes') ? 'scream' : at('roar') ? 'scream' : 'shock'} />
      {at('claws', 'eyes') && <Dragon D={MASON_DRAGON} position={P(add(A, [-4.2, 2.3, 0.6]))} scale={0.22} rotY={-2.2} face="shock" />}
      {at('shoulder', 'inhale', 'roar') && <Dragon D={MASON_DRAGON} position={P(at('shoulder') ? (k < 0.65 ? add(SHOULDER, [0.2, -2.0 + 2.25 * (k / 0.65), -1.3]) : add(SHOULDER, [0.2 * (1 - (k - 0.65) / 0.35), 0.25 * (1 - (k - 0.65) / 0.35), -1.3 * (1 - (k - 0.65) / 0.35)])) : SHOULDER)} scale={0.22} rotY={Math.PI / 2}
        face={at('roar') ? 'roar' : 'angry'} pose={{inhale: at('inhale') ? k : 0, spread: at('roar') ? 1 : 0.4, jaw: at('roar') ? 1 : undefined}} />}
      {at('eyes') && <Dragon D={MAYOR_DRAGON} position={P(add(A, [-14.2, 8.2, -2.5]))} rotY={Math.PI / 2} scale={1.3} face="angry" pose={{bow: 1, spread: 0.6}} />}
      {at('roar') && <Pulse p={P(SHOULDER)} t={t} t0={T0.roar + 0.1} r={14} dur={0.9} />}
      {at('claws') && <Smoke p={P(add(A, [-6, 10, -2.5]))} t={t} t0={T0.claws} size={2.5} col="#c9a77a" dur={1.4} />}
    </>}

    {/* ---- street: hoodie walk, dragons stop / turn / bow */}
    {at('hoodie', 'toSchool', 'strange', 'stopped', 'turned', 'bowed') && <>
      <Avatar L={MASON} position={P(walkingSt || at('hoodie') ? add(ST, [0, 0, (at('hoodie') ? 20 : at('toSchool') ? 30 : 4) - u * 3]) : ST)} rotY={Math.PI}
        face={at('strange', 'stopped', 'turned', 'bowed') ? 'shock' : 'grin'} pose={walkingSt || at('hoodie') ? {walk: t * 0.9} : {}}>
        <Dragon D={MASON_DRAGON} position={[0, 2.05, 0.42]} scale={0.13} rotY={0} face="cute" pose={{spread: 0}} />
      </Avatar>
      {STREET_DRAGONS.map((x, i) => { const tr = face2(x.p, ST), rot = lerp(x.r, tr, stTurn); const moving = at('hoodie', 'toSchool', 'strange');
        const p = moving ? add(x.p, [Math.sin(x.r) * (u - d) * 2, 0, Math.cos(x.r) * (u - d) * 2]) : x.p;
        return <group key={i}>
          <Dragon D={x.D} position={P(p)} rotY={rot} face={stBow > 0.3 ? 'bow' : 'happy'} pose={{walk: moving ? t * 0.8 + i : undefined, bow: stBow}} phase={i} />
          <Avatar L={x.o} position={P(add(p, [Math.cos(x.r) * 4.4 * ((x as any).side ?? 1), 0, -Math.sin(x.r) * 4.4 * ((x as any).side ?? 1)]))} rotY={at('turned', 'bowed') ? face2(p, ST) : rot} face={at('turned', 'bowed') ? 'shock' : 'smile'} pose={{walk: moving ? t * 0.9 + i : undefined}} />
        </group>; })}
    </>}

    {at('eggBoy', 'flyHome') && <>
      {[0, 1, 2].map((i) => <Avatar key={i} L={KIDS[i + 2]} position={[24 + (i % 2) * 2, 0.4, -92 - i * 4]} rotY={-1.9} face="laugh" pose={{point: at('eggBoy') && i !== 1 ? 1 : 0, cheer: i === 1 ? 0.4 : 0}} />)}
      {at('eggBoy') && <><Avatar L={MASON} position={[12.2 + u * 0.6, 0, -90.5 + u * 0.3]} rotY={2.3} face="worried" pose={{walk: t * 0.8, armL: [-1.1, -0.2], armR: [-1.1, 0.2]}} />
        <DragonEgg p={P([14 + u + 1.25, 2.9, -88 + u * 0.5 + 1.1])} s={0.38} /></>}
      {at('flyHome') && [0, 1, 2, 3].map((i) => <Dragon key={i} D={TOWN_DRAGONS[i]} position={[13 - i * 3.2 + u * 2, 5 + u * (5 + i * 2), -94 + i * 4 - u * 7]} rotY={-2.5} pose={{fly: 1}} phase={i}
        rider={<Avatar L={KIDS[i + 5]} position={[0, -0.96, 0]} scale={0.5} pose={{sit: true, cheer: 1}} face="laugh" />} />)}
    </>}
    {at('walked') && <><Avatar L={MASON} position={[8, 0, -68 + u * 3]} rotY={0} face="cry" pose={{walk: t * 0.8, armL: [-1.1, -0.2], armR: [-1.1, 0.2]}} />
      <DragonEgg p={[8, 2.9, -68 + u * 3 + 1.6]} s={0.38} /></>}

    {at('bakerBow', 'mailBow', 'fireBow') && (() => { const m = at('bakerBow') ? [-7, 0, 78.5] : at('mailBow') ? [6, 0, 28] : [-3, 0, -30], f = at('bakerBow') ? [-14, 0, 66] : at('mailBow') ? [12, 0, 20] : [-15, 0, -44];
      return <Avatar L={MASON} position={P(m)} rotY={face2(m, f)} face="shock" />; })()}
    {at('flashRed', 'blackEgg') && <pointLight position={[0, D_SCREEN[1] - 10, D_SCREEN[2] + 40]} color="#ff2a2a" intensity={(Math.sin(t * 16) > 0 ? 1 : 0.15) * 2500} distance={260} decay={1.2} />}
    {at('mailBow') && <><Dragon D={MAIL_DRAGON} position={[12, 0, 20]} rotY={face2([12, 0, 20], [6, 0, 28])} face="bow" pose={{bow: ease(clamp(u / (d * 0.7)))}} />
      <Avatar L={MAILMAN} position={[17, 0.4, 24]} rotY={-0.6} face="shock" /></>}
    {at('fireBow') && <>{[[-20, 0, -38], [-11, 0, -50]].map((p, i) => <Dragon key={i} D={FIRE_DRAGON} scale={1.4} position={P(p)} rotY={face2(p, [-3, 0, -30])} face="bow" pose={{bow: ease(clamp(u / (d * 0.6)))}} phase={i} />)}
      <Avatar L={FIREMAN} position={[-17, 0, -48]} rotY={0.9} face="shock" /></>}

    {at('mayorWhite') && <Avatar L={u > d * 0.45 ? MAYOR_PALE : MAYOR} position={[0, 0.5, -293]} rotY={0} face={u > d * 0.45 ? 'scream' : 'worried'} sweat={u > d * 0.45} />}

    {/* ---- that night at the cottage */}
    {at('landing', 'boom', 'backAway', 'bowToo', 'wall') && <Dragon D={MAYOR_DRAGON} scale={4.5}
      position={P(at('landing') ? add(ROOF, [0, 40 * (1 - k), 0]) : at('backAway') ? add(ROOF, [-6 * k, 3 * k, 0]) : ROOF)} rotY={Math.PI / 2}
      face={at('bowToo') ? 'bow' : at('backAway') ? 'shock' : 'angry'} pose={{fly: at('landing') ? 1 - k : at('backAway') ? 0.6 * k : 0, spread: at('landing', 'boom') ? 1 : 0.6, walk: at('backAway') ? -u * 0.8 : undefined, bow: at('bowToo') ? ease(clamp(u / (d * 0.6))) : 0, neck: at('boom') ? [0.6, 0] : [0, 0]}} />}
    {at('boom') && <Smoke p={P(add(ROOF, [0, 4, 0]))} t={t} t0={T0.boom} size={10} col="#8a7a9a" dur={1.2} />}
    {at('shatter') && [20, 36, 52].map((z, i) => <Shards key={z} p={[-29, 6 + (i % 2) * 11, z]} t={t} t0={T0.shatter + i * 0.08} rotY={Math.PI / 2} />)}
    {at('flyIn') && RING.slice(0, 10).map((r, i) => <Dragon key={i} D={r.D} position={[lerp(-62 - (i % 5) * 7, -128 + (i % 5) * 7, k), lerp(50 + ((i * 7) % 5) * 3, 30 + (i % 3) * 7, k), lerp(156 - Math.floor(i / 5) * 10, 112 + Math.floor(i / 5) * 12, k)]} rotY={-2.4} pose={{fly: 1}} phase={i} scale={1.2} />)}
    {at('wall', 'backAway', 'bowToo', 'notEggBoy') && RING.map((r, i) => { const a = r.a0 + t * 0.45;
      return <Dragon key={i} D={r.D} position={[COT[0] + Math.sin(a) * r.r, r.y, COT[2] + Math.cos(a) * r.r]} rotY={a + Math.PI / 2} pose={{fly: 1}} phase={i} scale={1.25} />; })}
    {at('bowToo', 'notEggBoy') && <pointLight position={P(add(COT_DOOR, [5, 9, 2]))} color="#ffd9a0" intensity={160} distance={30} decay={1.7} />}
    {at('bowToo', 'notEggBoy') && <Avatar L={MASON_PJ} position={P(at('bowToo') ? add(COT_DOOR, [6, 0, 2]) : COT_DOOR)} rotY={at('bowToo') ? -Math.PI / 2 : Math.PI / 2} face={at('notEggBoy') ? 'laugh' : 'scream'}>
      <Dragon D={MASON_DRAGON} position={[1.25, 4.05, 0]} scale={0.22} rotY={0} face={at('notEggBoy') ? 'cute' : 'angry'} />
    </Avatar>}

    {/* ---- the ending */}
    {at('roarBack') && <Pulse p={[-200, 300, -2000]} t={t} t0={T0.roarBack + 0.2} r={600} dur={1.4} />}
    {at('roarBack', 'eye') && <GiantEye p={P(EYE_FAR)} s={70} open={at('eye') ? ease(clamp(u / (d * 0.6))) : 0} />}
    <Dust t={t} />
  </AvatarClock.Provider>;
};

export const EveryDragon: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{backgroundColor: '#8fd6f8'}}>
      <ThreeCanvas width={width} height={height} shadows camera={{fov: 50, near: 0.5, far: 12000}}>
        <Scene t={t} />
      </ThreeCanvas>
      <Captions words={CAPTION_WORDS} t={t} />
    </AbsoluteFill>
  );
};
