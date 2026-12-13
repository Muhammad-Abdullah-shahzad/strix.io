import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Rig, Dust, Shot, clamp, add, ease, checkShots, SCREENS} from './Rig';
import {City, Sky, Car, getCity} from './Town';
import {storyScreen, faceScreen, TOWER_Z, TOWER_H, FRONT} from './City';
import {Room, ROOM, BED_TOP} from './Room';
import {Avatar, AvatarClock, Look, Face, crowdLooks, HERO} from './Avatar';
import {Bus, Ball} from './Props';
import {Pulse, Smoke} from './FX';
import {SchoolFront, Classroom, SCHOOL_FRONT as SF, CLASSROOM as CL, STEP, DESKS} from './School';
import {Dog, Door, Hamster, Teacup, Teddy, Mic, TVCamera, Sign, Cupcake, BusStop, Bathroom, BATH, MIRROR, BodyBankHall, BANK, GOLD_TUBE, HALL_MIRRORS, Beams, DreamStage, DREAM} from './BodyProps';
import {Captions, Word} from './Captions';
import WORDS_JSON from './data/new_body_words.json';

// VIDEO 2 — "In this town, you get a new body every birthday". Voice: audio/voice/new_body (tools/voice.py).
// Every shot starts on a word (index into WORDS_JSON). Rule: the action each sentence names is readable in its shot (QUALITY.md rule 4).
export const FPS = 30;
type WJ = {w: string; s: number; e: number};
const WJS = WORDS_JSON as WJ[];
export const DURATION = WJS[WJS.length - 1].e + 0.45;
const ws = (i: number) => (i === 0 ? 0 : WJS[i].s - 0.02);
const w = (i: number) => WJS[i].s;
const P = (v: number[]) => v as [number, number, number];
const head = (p: number[], dy = 4.72) => add(p, [0, dy, 0]);

// ---------------------------------------------------------------- cast (the hero = HERO + outfit; nobody else has his hair or teal)
const NOAH: Look = {...HERO, id: 'noah', shirt: '#19c3c9', pants: '#2b3246', top: 'hoodie', badge: 'NOAH'};
const NOAH_PJ: Look = {...HERO, id: 'noahPJ', shirt: '#6f8fe6', shirt2: '#ffffff', pants: '#6f8fe6', top: 'tee', logo: '#ffd23f'};
const NOAH_GRAY: Look = {...HERO, id: 'noahGray', shirt: '#8d8f99', shirt2: '#f4f4f0', pants: '#6b6d76', top: 'jacket', tie: '#3a3d48', logo: '#8d8f99'};
const NOAH_FIRE: Look = {...HERO, id: 'noahFire', shirt: '#e2a43a', shirt2: '#e2a43a', pants: '#e2a43a', top: 'jacket', logo: '#d8e04a', hat: 'fire', hatCol: '#e23b4e'};
const NOAH_ATH: Look = {...HERO, id: 'noahAth', shirt: '#ff8a3d', shirt2: '#ffffff', pants: '#ffffff', top: 'tee', logo: '#ffffff'};
const NOAH_BOT: Look = {...HERO, id: 'noahBot', shirt: '#b8c0cf', shirt2: '#8a93a6', pants: '#9aa3b5', top: 'jacket', logo: '#5ff2ff', skin: '#c9d0de', hat: 'robot', metal: true};
const MOM: Look = {id: 'mom', shirt: '#ff7ab8', shirt2: '#ffffff', pants: '#5b6f9c', skin: '#f6dfc4', hair: 'bun', hairCol: '#2a2423', top: 'jacket', logo: '#ffd23f'};
const GRANDMA: Look = {id: 'grandma', shirt: '#8a5cf6', shirt2: '#f4f4f0', pants: '#5a4636', skin: '#f3d3b1', hair: 'bun', hairCol: '#d9d9e0', top: 'jacket', logo: '#ffd23f', glasses: true, badge: 'GRAN'};
const SIS_OLD: Look = {id: 'sisOld', shirt: '#b5793f', shirt2: '#f4f4f0', pants: '#5a4636', skin: '#f3d3b1', hair: 'flat', hairCol: '#e8e8ee', top: 'jacket', logo: '#ff7ab8', beard: '#f2f2f6', glasses: true, badge: 'MIA'};
const OLD_LADY: Look = {id: 'oldLady', shirt: '#ffb020', shirt2: '#ffffff', pants: '#5b6f9c', skin: '#f6dfc4', hair: 'bob', hairCol: '#d9d9e0', top: 'tee', logo: '#ff5a6e', glasses: true};
const TODDLER_BOSS: Look = {id: 'toddlerBoss', shirt: '#2b3246', shirt2: '#ffffff', pants: '#2b3246', skin: '#f6dfc4', hair: 'flat', hairCol: '#c8963f', top: 'jacket', tie: '#e23b4e', badge: 'MR. LEE'};
const BIG_KID: Look = {id: 'bigKid', shirt: '#ffd23f', pants: '#3b82f6', skin: '#c98f62', hair: 'spiky', hairCol: '#2a2423', top: 'hoodie', badge: 'TOM'};
const TEACHER: Look = {id: 'teacher2', shirt: '#2fbf71', shirt2: '#ffffff', pants: '#5b6f9c', skin: '#e9bd94', hair: 'bob', hairCol: '#3d2a22', top: 'jacket', logo: '#ff7ab8', badge: 'MS. KIM', glasses: true};
const DOCTOR = (i: number): Look => ({id: `doc${i}`, shirt: '#f7f8fb', shirt2: '#9be6fa', pants: '#5b6f9c', skin: ['#c98f62', '#f6dfc4'][i], hair: ['flat', 'bob'][i] as Look['hair'], hairCol: ['#2a2423', '#c8963f'][i], top: 'jacket', logo: '#e23b4e', badge: 'DR.'});
const POOL = crowdLooks(34, 21, ['#19c3c9', '#6f8fe6']);
const SLEEPERS = crowdLooks(22, 33, ['#19c3c9', '#6f8fe6']);
const BADGE_NAMES = ['SAM', 'LILY', 'BEN', 'ZOE', 'MAX', 'AVA', 'LEO', 'MIA', 'JAY', 'EVA'];
const BADGED = POOL.map((L, i) => ({...L, id: `${L.id}-b`, badge: BADGE_NAMES[i % BADGE_NAMES.length]}));

// ---------------------------------------------------------------- places
const SPOT = [-24, 0.4, 20];                                           // left sidewalk, clear between z -30 and 44
const HOUSE_DOOR = [-27.5, 0.4, 24];                                   // Noah at his front door (left side)
const city = getCity();
const GB = city.buildings.find((b) => b.side < 0 && b.zc < -80 && b.zc > -200 && b.floors <= 5) ?? city.buildings.find((b) => b.side < 0)!;
const ROOF_Y = GB.H + 1.2, GS = 6;                                     // grandma's roof and her size
const GRAN_P = [-FRONT - 3.6, ROOF_Y - 2 * GS, GB.zc];
const NOAH_BED = add(ROOM, [-8.5, BED_TOP + 0.45, -2.6]);              // lying: feet here, head toward the pillow
const NOAH_SIT = add(ROOM, [-8.5, BED_TOP - 1.5, -6.8]);               // sitting up in bed, legs along the bed
const NOAH_STAND = add(ROOM, [0.5, 0, 0]);
const BANK_NOAH = add(BANK, [0, 0, -111]);
const TOWER_TOP: [number, number, number] = [0, TOWER_H + 30, TOWER_Z];

// ---------------------------------------------------------------- camera helper (same as PowerWheel.tsx)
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

// ---------------------------------------------------------------- shot list: [first word, scene, camera]
type Row = [number, string, Omit<Shot, 't0' | 't1'>];
const R0 = ROOM, BT = BATH, BK = BANK;
const ROWS: Row[] = [
  // ---- the rule
  [0, 'aerial', cam('day', [0, 40, -330], 0, 0, 0, 50, {from: [4, 112, 230], to: [3, 100, 170]})],
  [7, 'towerScreen', cam('day', [0, 108, TOWER_Z + 41], 0, 0, 0, 62, {from: [8, 80, TOWER_Z + 190], to: [7, 81, TOWER_Z + 182], sr: 160})],
  [12, 'sleepKid', cam('indoor', add(R0, [-8.5, 3.3, -6.4]), 0, 0, 0, 42, {from: add(R0, [-6.4, 9.6, -2.0]), to: add(R0, [-6.6, 9.3, -2.4]), sr: 32})],
  [18, 'wakeSwap', cam('indoor', add(R0, [-8.5, 5.4, -6.8]), 0, 0, 0, 46, {from: add(R0, [-5.2, 6.6, 1.6]), to: add(R0, [-5.6, 6.5, 1.0]), sr: 32, curve: 'crash', fov2: 38})],
  [23, 'confused', cam('day', [-24, 3.4, 11], 0, 0, 0, 50, {from: [-15.6, 3.6, 28], to: [-16.2, 3.6, 26.6], sr: 60})],
  // ---- the tour
  [29, 'dadDog', cam('day', [-23, 2.6, 18], 0, 0, 0, 44, {from: [-18.6, 4.4, 28.5], to: [-19.2, 4.3, 27.2], sr: 50})],
  [39, 'dogWork', cam('day', [-23, 2.8, 2.5], 0, 0, 0, 46, {from: [-17.6, 3.8, -9.5], to: [-17.9, 3.8, -8.6], look2: [-23, 2.8, -1.5], sr: 60})],
  [44, 'dogDoor', cam('day', [-27, 3.2, -5.0], 0, 0, 0, 46, {from: [-22.5, 4.4, 2.5], to: [-22.8, 4.3, 1.6], sr: 50})],
  [49, 'grandmaReveal', cam('day', [-30, ROOF_Y + 2, GB.zc], 0, 0, 0, 62, {from: [20, 6, GB.zc + 52], to: [18.5, 7, GB.zc + 48], sr: 150})],
  [59, 'grandmaTea', cam('day', [GRAN_P[0] + 4, ROOF_Y + 13, GB.zc - 3], 0, 0, 0, 50, {from: [GRAN_P[0] + 42, ROOF_Y + 15, GB.zc + 16], to: [GRAN_P[0] + 39, ROOF_Y + 15, GB.zc + 14.5], sr: 90})],
  [70, 'cake6', cam('indoor', add(R0, [2.4, 3.6, 1.6]), 0, 0, 0, 40, {from: add(R0, [2.8, 5.6, 7.4]), to: add(R0, [2.8, 5.2, 6.4]), sr: 32, ap: 0.0006})],
  [75, 'sisterOld', cam('indoor', add(R0, [2.4, 3.6, 1.4]), 0, 0, 0, 46, {from: add(R0, [4.4, 4.9, 10.4]), to: add(R0, [4.3, 4.8, 9.8]), sr: 32})],
  [85, 'sisterCry', cam('indoor', head(add(R0, [2.4, 0, 1.4]), 4.4), 9, 0.8, 22, 36, {sr: 32})],
  [94, 'badges', cam('day', [24, 3.4, 10], 0, 0, 0, 44, {from: [17.6, 3.6, 14], to: [17.6, 3.6, 4], look2: [24, 3.4, 0], sr: 60, ap: 0.0002})],
  [100, 'teacherCheck', cam('day', add(SF, [0.4, 9.4, 14.9]), 0, 0, 0, 40, {from: add(SF, [-12.4, 10.2, 27.4]), to: add(SF, [-11.8, 10.1, 26.8]), sr: 60})],
  [106, 'busStop', cam('day', [24.5, 5.4, 26.5], 0, 0, 0, 56, {from: [16.4, 4.8, 36], to: [16.8, 4.8, 34.8], sr: 70})],
  [114, 'samePlace', cam('day', [0, 70, TOWER_Z], 0, 0, 0, 54, {from: [3, 4.4, 120], to: [3, 5, 90], sr: 160})],
  [122, 'bodyBank', cam('day', [0, 150, TOWER_Z], 0, 0, 0, 62, {from: [2, 4, TOWER_Z + 150], to: [2, 4, TOWER_Z + 140], look2: [0, 210, TOWER_Z], sr: 170})],
  [130, 'beams', cam('night', [0, 40, -150], 0, 0, 0, 56, {from: [40, 150, 200], to: [36, 140, 170], sr: 300, bloom: 0.8})],
  // ---- Noah's birthday night
  [138, 'noahName', cam('indoor', add(NOAH_STAND, [0, 3.3, 0]), 9.6, 0.6, 12, 40, {sr: 32})],
  [142, 'tonight13', cam('indoor', add(NOAH_STAND, [0.5, 4.1, 0.6]), 8.4, 0.3, 14, 38, {sr: 32, bloom: 0.8})],
  [147, 'cantSleep', cam('indoor', add(R0, [-8.5, 3.4, -7.2]), 0, 0, 0, 42, {from: add(R0, [-8.3, 10.2, -3.6]), to: add(R0, [-8.3, 9.6, -4.2]), sr: 32})],
  [150, 'hoped', cam('indoor', add(R0, [-8.5, 3.5, -7.8]), 0, 0, 0, 34, {from: add(R0, [-8.4, 8.6, -6.2]), to: add(R0, [-8.4, 8.0, -6.6]), sr: 32, tint: 0})],
  [155, 'dreamFire', cam('room', add(DREAM, [0, 3.3, 0]), 14, 0.8, 18, 40, {sr: 30})],
  [157, 'dreamAth', cam('room', add(DREAM, [0, 3.3, 0]), 14, 0.8, -18, 40, {sr: 30})],
  [160, 'dreamBot', cam('room', add(DREAM, [0, 3.3, 0]), 13, 0.4, 8, 40, {sr: 30, fov2: 34, curve: 'crash'})],
  [163, 'shook', cam('indoor', add(R0, [-5, 4, -4]), 0, 0, 0, 56, {from: add(R0, [7, 9, 9]), to: add(R0, [6.6, 8.8, 8.6]), sr: 32, impacts: [[0.05, 0.25], [0.4, 0.2], [0.8, 0.15]], shake: 0.06})],
  [169, 'openEyes', cam('indoor', add(R0, [-8.5, 3.5, -7.3]), 0, 0, 0, 30, {from: add(R0, [-8.45, 8.4, -7.0]), to: add(R0, [-8.45, 8.0, -7.2]), sr: 32})],
  [176, 'lookHands', cam('indoor', head(NOAH_SIT, 3.6), 0, 0, 0, 44, {from: add(NOAH_SIT, [1.2, 5.0, 6.6]), to: add(NOAH_SIT, [1.1, 4.9, 6.1]), sr: 32})],
  [178, 'myHands', cam('indoor', head(NOAH_SIT, 3.2), 0, 0, 0, 40, {from: add(NOAH_SIT, [2.6, 4.6, 5.4]), to: add(NOAH_SIT, [2.4, 4.5, 5.0]), sr: 32})],
  [182, 'sameHair', cam('indoor', head(NOAH_STAND, 4.9), 8.4, 0.8, -32, 34, {sr: 32})],
  [186, 'samePJ', cam('indoor', add(NOAH_STAND, [0, 2.8, 0]), 9.4, 2.4, 8, 44, {sr: 32})],
  [188, 'stillMe', cam('indoor', add(NOAH_STAND, [0, 3.2, 0]), 10, 1, -16, 46, {sr: 32})],
  [192, 'momScream', cam('indoor', head(add(R0, [8.5, 0, 7.5]), 4.4), 8.4, 0.6, -150, 38, {sr: 32, fov2: 32, curve: 'crash'})],
  [195, 'dadBark', cam('indoor', add(R0, [2.6, 3.4, 2.4]), 0, 0, 0, 48, {from: add(R0, [-3.2, 4.4, 7.4]), to: add(R0, [-2.8, 4.3, 6.9]), sr: 32})],
  // ---- the next morning
  [198, 'crowdHouse', cam('day', [-22, 3.6, 21], 0, 0, 0, 54, {from: [-4, 14, 40], to: [-5.2, 13.4, 38.6], sr: 70})],
  [206, 'reporters', cam('day', [-22.4, 4.4, 22.2], 0, 0, 0, 46, {from: [-27.2, 5.6, 15.4], to: [-27.0, 5.6, 16.0], sr: 40, ap: 0.0002})],
  [208, 'mayor', cam('day', [-15.5, 6.7, 18.5], 0, 0, 0, 42, {from: [-22.4, 7.0, 18.9], to: [-21.7, 6.9, 18.9], sr: 40})],
  [216, 'hundred', cam('day', [-12, 4, 22], 0, 0, 0, 56, {from: [-28.4, 8.6, 25], to: [-28, 8.2, 24.6], sr: 60})],
  [226, 'screenFace', cam('day', [0, 108, TOWER_Z + 41], 0, 0, 0, 66, {from: [-8, 78, TOWER_Z + 178], to: [-7, 79, TOWER_Z + 170], sr: 160})],
  [233, 'headline', cam('day', [0, 108, TOWER_Z + 41], 0, 0, 0, 62, {from: [2, 102, TOWER_Z + 192], to: [2, 103, TOWER_Z + 182], sr: 160})],
  [240, 'poke', cam('class', head(add(CL, [DESKS[1][0], 0.4, DESKS[1][1] + 1.4]), 4.0), 9.5, 1.6, 180, 46, {sr: 40})],
  [252, 'strange', cam('class', head(add(CL, [DESKS[1][0], 0.4, DESKS[1][1] + 1.4]), 4.68), 6.6, 0.2, 180, 34, {sr: 40, fov2: 26, curve: 'crash'})],
  // ---- the mirror
  [257, 'mirrorWalk', cam('room', add(BT, [0, 5.4, -8]), 0, 0, 0, 46, {from: add(BT, [3.4, 6.2, 5.4]), to: add(BT, [3.2, 6.2, 4.8]), sr: 30, ap: 0})],
  [263, 'reflStill', cam('room', add(BT, [0.6, 5.6, -13.4]), 0, 0, 0, 40, {from: add(BT, [4.6, 6.2, -0.2]), to: add(BT, [4.4, 6.2, -0.7]), sr: 30, ap: 0})],
  [267, 'stare', cam('room', add(BT, [0, 5.95, -13.4]), 0, 0, 0, 22, {from: add(BT, [0.4, 6.0, -2.6]), to: add(BT, [0.4, 6.0, -3.4]), sr: 30, ap: 0})],
  [275, 'reflSmile', cam('room', add(BT, [0, 5.75, -13.4]), 0, 0, 0, 22, {from: add(BT, [0.3, 5.9, -4.6]), to: add(BT, [0.3, 5.9, -5.2]), sr: 30, ap: 0})],
  [278, 'notSmile', cam('room', head(add(BT, [3.6, 0.4, -2.6])), 5.0, 0, 160, 40, {sr: 30})],
  [282, 'graySuit', cam('room', add(BT, [0, 4.4, -13.4]), 0, 0, 0, 40, {from: add(BT, [-1.4, 5.6, -1.6]), to: add(BT, [-1.3, 5.6, -2.2]), sr: 30, ap: 0})],
  [293, 'knock', cam('room', add(BT, [0.4, 5.0, -12]), 0, 0, 0, 38, {from: add(BT, [0.9, 5.4, -1.8]), to: add(BT, [0.8, 5.4, -2.4]), sr: 30, ap: 0, impacts: [[0.18, 0.12], [0.42, 0.12]]})],
  [298, 'inside', cam('room', head(add(BT, [3.6, 0.4, -2.6])), 5.0, 0, 160, 42, {sr: 30, fov2: 34, curve: 'crash'})],
  // ---- the Body Bank at night
  [301, 'bankNight', cam('night', [0, 34, TOWER_Z + 40], 0, 0, 0, 66, {from: [9, 3.4, TOWER_Z + 134], to: [8.4, 3.6, TOWER_Z + 129], sr: 120, bloom: 0.7})],
  [309, 'tubes', cam('hall', add(BK, [0, 6, -50]), 0, 0, 0, 58, {from: add(BK, [0, 12, 6]), to: add(BK, [0, 11, -2]), sr: 80, ap: 0})],
  [317, 'numbers', cam('hall', add(BK, [-12, 8.6, -20]), 0, 0, 0, 44, {from: add(BK, [-2, 9.6, -7]), to: add(BK, [-2.6, 9.4, -9]), sr: 40, ap: 0})],
  [322, 'hallEnd', cam('hall', add(BK, [0, 5, -112]), 0, 0, 0, 50, {from: add(BK, [2.4, 4.4, -78]), to: add(BK, [2.2, 4.4, -84]), sr: 50, ap: 0})],
  [333, 'goldLabel', cam('hall', add(BK, [0, 3.4, -116.9]), 0, 0, 0, 42, {from: add(BK, [0.6, 4.6, -106.6]), to: add(BK, [0.5, 4.4, -107.4]), sr: 30, ap: 0, bloom: 0.5})],
  [339, 'empty', cam('hall', add(BK, [0, 5.4, -120]), 0, 0, 0, 46, {from: add(BK, [7.5, 7.4, -110]), to: add(BK, [7.1, 7.2, -110.6]), sr: 30, ap: 0, bloom: 0.5})],
  [342, 'standing', cam('hall', head(BANK_NOAH, 3.4), 0, 0, 0, 46, {from: add(BK, [1.8, 5.8, -100]), to: add(BK, [1.7, 5.8, -101.2]), sr: 30, ap: 0.00012, bloom: 0.6})],
  [352, 'hands2', cam('hall', add(BANK_NOAH, [0, 4.4, 0.8]), 0, 0, 0, 46, {from: add(BANK_NOAH, [0.6, 4.8, 7.6]), to: add(BANK_NOAH, [0.6, 4.8, 7.0]), sr: 30, bloom: 0.6})],
  [358, 'neverMine', cam('hall', head(BANK_NOAH), 6.8, 0, 0, 34, {sr: 30, fov2: 26, curve: 'crash', bloom: 0.6})],
  [363, 'red', cam('hall', add(BK, [0, 8, -100]), 0, 0, 0, 58, {from: add(BK, [-8, 14, -60]), to: add(BK, [-7.4, 13.6, -64]), sr: 80, ap: 0, impacts: [[0.05, 0.15]]})],
  [371, 'screenRed', cam('hall', add(BK, [0, 19, -129.9]), 0, 0, 0, 58, {from: add(BK, [0, 15, -90]), to: add(BK, [0, 15.4, -92]), sr: 40, ap: 0, bloom: 0.5})],
  [376, 'mirrorsTurn', cam('hall', add(BK, [0, 5, -80]), 0, 0, 0, 60, {from: add(BK, [0, 14, -122]), to: add(BK, [0, 13.4, -120]), sr: 80, ap: 0})],
  [384, 'graySmile', cam('hall', add(BK, [-4.5, 5.6, -104]), 0, 0, 0, 44, {from: add(BK, [-1.8, 6.2, -110.2]), to: add(BK, [-2.0, 6.1, -109.6]), sr: 40, ap: 0})],
  [394, 'stepOut', cam('hall', add(BK, [-2.2, 4.4, -107]), 0, 0, 0, 54, {from: add(BK, [5.6, 6.0, -111.6]), to: add(BK, [5.3, 6.0, -111.1]), sr: 40, ap: 0})],
];
export const SHOTS: (Shot & {scene: string})[] = ROWS.map(([wi, scene, c], k) => ({...c, scene, t0: ws(wi), t1: k + 1 < ROWS.length ? ws(ROWS[k + 1][0]) : DURATION}));
const shotAt = (t: number) => SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1];
const T0 = Object.fromEntries(SHOTS.map((s) => [s.scene, s.t0])) as Record<string, number>;
SCREENS.push(['tower screen', [0, 110, TOWER_Z + 41.4], 90, 58, 'NewBody'], ['Body Bank end screen', [BANK[0], 19, BANK[2] - 129.9], 22, 12.4, 'NewBody']);
export const SHOT_PROBLEMS = checkShots(SHOTS, 'NewBody');

// ---------------------------------------------------------------- captions
const EMPH = new Set(['Suddenly,', 'never', 'dog.', 'giant.', 'empty.', 'red.']);   // rare punch words only — never the last word of every sentence
const CAPTION_WORDS: Word[] = WJS.map((x) => [x.w, x.s, EMPH.has(x.w)] as Word);

// ---------------------------------------------------------------- tower screens
const SCR_BANK = storyScreen('nbBank', 'BODY BANK', [["TODAY'S BIRTHDAYS", 76, '#ffffff'], ['312', 190, '#62f0ff', 40]], false, 'NEW BODIES AT MIDNIGHT');
const SCR_NEWS = faceScreen('nbNews', 'BREAKING NEWS', 'NOAH, 13', 'KEPT HIS BODY', 'FIRST TIME IN 100 YEARS');
const SCR_HEAD = storyScreen('nbHead', 'BREAKING NEWS', [['BOY TURNS 13', 118, '#ffffff'], ['AND STAYS', 104, '#ffd75a', 30], ['THE SAME', 104, '#ffd75a', 30]], true, 'LIVE');

// ---------------------------------------------------------------- crowd outside the house (faces toward Noah at the door)
const CROWD = Array.from({length: 26}, (_, i) => {
  const row = Math.floor(i / 9), k = i % 9;
  return {L: BADGED[(i * 5 + 2) % BADGED.length], x: -18.4 + row * 3.4 + (k % 2) * 0.8, z: 12 + k * 3 + row * 1.2};
});
const WALKERS = Array.from({length: 12}, (_, k) => ({L: BADGED[(k * 7) % BADGED.length], x: k % 2 ? 24.2 : 22.6, z0: 90 - k * 13, dir: k % 3 ? 1 : -1, sp: 5 + (k % 4) * 0.4}));
const CARS = [{x: 4.5, z0: 230, v: -26, col: '#ff5a6e'}, {x: 12, z0: 90, v: -20, col: '#ffd23f'}, {x: -4.5, z0: -180, v: 24, col: '#8a5cf6'}, {x: -12, z0: 120, v: 18, col: '#ff8a3d'}];
const BEAM_TARGETS = city.buildings.filter((_, i) => i % 3 === 0).slice(0, 16).map((b) => [b.side * (FRONT + 17), b.H + 2, b.zc] as [number, number, number]);

// ---------------------------------------------------------------- the scene for the current shot
const Scene: React.FC<{t: number}> = ({t}) => {
  const s = shotAt(t), sc = s.scene, u = t - s.t0, d = s.t1 - s.t0, k = ease(clamp(u / d));
  const at = (...n: string[]) => n.includes(sc);
  const night = s.mood === 'night', day = s.mood === 'day' || s.mood === 'town', inCity = day || night;
  const room = at('sleepKid', 'wakeSwap', 'cake6', 'sisterOld', 'sisterCry', 'noahName', 'tonight13', 'cantSleep', 'hoped', 'shook', 'openEyes', 'lookHands', 'myHands', 'sameHair', 'sameFace', 'samePJ', 'stillMe', 'momScream', 'dadBark');
  const bath = at('mirrorWalk', 'reflStill', 'stare', 'reflSmile', 'notSmile', 'graySuit', 'knock', 'inside');
  const bank = s.mood === 'hall';
  const dream = at('dreamFire', 'dreamAth', 'dreamBot');
  const screen = t >= T0.screenFace && t < T0.poke ? (t >= T0.headline ? SCR_HEAD : SCR_NEWS) : SCR_BANK;
  const red = bank && t >= w(370) ? 1 : 0;
  const tShake = T0.shook;
  const shaking = sc === 'shook' ? Math.max(0, 1 - u * 1.1) : 0;
  return <AvatarClock.Provider value={t}>
    <Rig shot={s} t={t} />
    {inCity && <Sky night={night} />}
    <City night={night} visible={inCity} screen={screen} banner="HAPPY BIRTHDAY" />
    {room && <Room lamp={sc === 'shook' ? 0.6 + Math.sin(t * 40) * 0.4 : 0.55} />}
    {room && !at('shook', 'cantSleep', 'openEyes') && <pointLight position={P(add(R0, [3, 9, 9]))} color="#fff1dd" intensity={210} distance={34} decay={2} />}
    {bank && <pointLight position={P(add(BANK, [3, 9, -100]))} color="#e6ecff" intensity={90} distance={30} decay={2} />}
    {at('teacherCheck') && <SchoolFront />}
    {at('poke', 'strange') && <Classroom />}
    {dream && <DreamStage t={t} />}

    {/* city life */}
    {day && at('aerial', 'confused', 'dadDog', 'dogWork', 'samePlace', 'badges', 'busStop') && CARS.map((c, i) => <Car key={i} p={[c.x, 0, c.z0 + c.v * t]} col={c.col} back={c.v > 0} />)}
    {day && at('aerial', 'samePlace', 'badges', 'busStop') && WALKERS.map((x, i) => <Avatar key={i} phase={i} L={x.L} position={[x.x, 0.4, x.z0 + x.dir * x.sp * (t % 30)]} rotY={x.dir > 0 ? 0 : Math.PI} pose={{walk: t * x.sp / 6 + i * 0.3}} />)}

    {/* ===== the rule ===== */}
    {sc === 'sleepKid' && <Avatar L={POOL[4]} position={P(add(R0, [-8.5, BED_TOP + 0.45, -2.6]))} rotX={-Math.PI / 2} face="sleep" pose={{armL: [0.1, -0.1], armR: [0.1, 0.1]}} />}
    {sc === 'wakeSwap' && <>
      <Avatar L={OLD_LADY} position={P(add(R0, [-8.5, BED_TOP - 1.5, -6.8]))} face={u > 0.15 ? 'shock' : 'sleep'} pose={{sit: true, armL: [-0.55, -0.35], armR: [-0.55, 0.35]}} />
      <Pulse p={P(add(R0, [-8.5, BED_TOP, -5]))} t={u} t0={0} r={9} dur={0.5} />
    </>}
    {sc === 'confused' && <>
      <Avatar L={TODDLER_BOSS} position={[-25.2, 0.4, 13]} rotY={0.3} scale={0.55} face="worried" pose={{armL: [-1.2, -0.1], armR: [-1.2, 0.1], lookUp: -0.3}} />
      <Avatar L={BIG_KID} position={[-21.6, 0.4, 9]} rotY={-0.2} scale={1.55} face="shock" pose={{armL: [-1.1, -0.2], armR: [-1.1, 0.2], lookUp: -0.25}} />
      <Avatar L={BADGED[6]} position={[-27.4, 0.4, 7]} rotY={0.5} face="worried" pose={{headTurn: Math.sin(t * 3) * 0.5}} />
    </>}

    {/* ===== the tour ===== */}
    {sc === 'dadDog' && (t < WJS[38].s ? <Avatar L={{...POOL[5], id: 'dadHuman', badge: 'DAD'} as Look} position={[-23, 0.4, 18]} rotY={0.2} face="grin" /> : <Dog p={[-23, 0.4, 18]} rotY={0.2} wag={t} badge="DAD" mood="bark" />)}
    {sc === 'dadDog' && <Smoke p={[-23, 2.4, 18]} t={t} t0={WJS[38].s - 0.08} size={3.2} col="#f2f2f6" dur={0.6} />}
    {sc === 'dogWork' && <Dog p={[-23, 0.4, 4 - u * 7]} rotY={Math.PI} walk={t * 1.8} wag={t} badge="DAD" brief />}
    {sc === 'dogDoor' && <><Door p={[-29.6, 0.4, -6]} /><Dog p={[-26.4, 0.4, -6]} rotY={-0.35} paw={Math.abs(Math.sin(t * 6))} mood="sad" badge="DAD" /></>}
    {at('grandmaReveal', 'grandmaTea') && <Avatar L={GRANDMA} position={P(GRAN_P)} rotY={Math.PI / 2} scale={GS} face="smile"
      pose={{sit: true, armR: sc === 'grandmaTea' ? [-2.0 + Math.sin(t * 2) * 0.1, 0.55] : [-0.6, 0.2], armL: [-0.7, -0.15], headTilt: 0.05}}>
      <Teacup p={sc === 'grandmaTea' ? [1.0, 4.2, 1.75] : [1.6, 3.0, 1.6]} s={1.2} />
    </Avatar>}
    {sc === 'grandmaReveal' && [[-22, 0.4, GB.zc + 6], [-25, 0.4, GB.zc + 10], [-20.5, 0.4, GB.zc + 12]].map((p, i) => <Avatar key={i} L={BADGED[i + 2]} position={P(p)} rotY={2.6 + i * 0.3} face="shock" pose={{lookUp: 0.8}} />)}
    {sc === 'cake6' && <><Cupcake p={P(add(R0, [2.4, 2.2, 1.6]))} t={t} text="6" /><mesh position={P(add(R0, [2.4, 1.1, 1.6]))}><boxGeometry args={[3, 2.2, 3]} /><meshStandardMaterial color="#a9744f" /></mesh></>}
    {at('sisterOld', 'sisterCry') && <Avatar L={SIS_OLD} position={P(add(R0, [2.4, 0, 1.4]))} rotY={0.18} face={sc === 'sisterCry' ? 'cry' : 'shock'}
      pose={sc === 'sisterOld' ? {armL: [-0.6, 0.3], armR: [-0.6, -0.3]} : {headTurn: Math.sin(t * 3) * 0.3}}>
      {sc === 'sisterOld' && <Teddy p={[0, 0.85, 1.6]} s={1.1} />}
    </Avatar>}
    {sc === 'sisterCry' && <Teddy p={P(add(R0, [7.5, 0, -4]))} rot={[0, -0.6, 1.4]} s={1.6} />}
    {sc === 'badges' && [[24.2, 0], [23.5, 4.4], [24.4, 8.8], [23.6, 13.2]].map(([x, z], i) => <Avatar key={i} L={BADGED[i * 2 + 1]} position={[x, 0.4, z]} rotY={-Math.PI / 2 + 0.25} face={i % 2 ? 'grin' : 'smile'} />)}
    {sc === 'teacherCheck' && <>
      {/* two people only: the teacher at the door checks one kid's badge. Camera ~perpendicular to the line between them; both bodies turned ~0.6 rad toward the camera so both faces read */}
      <Avatar L={TEACHER} position={P(add(SF, [-1.0, STEP.h * STEP.n, 13.2]))} rotY={Math.atan2(2.8, 3.4) - 0.57} face="angry" pose={{armL: [-1.4, 0.25], point: 1}}>
        <mesh position={[-1.35, 3.4, 1.8]} rotation={[-0.6, 0, 0]}><boxGeometry args={[1.0, 1.3, 0.08]} /><meshStandardMaterial color="#a9744f" /></mesh>
      </Avatar>
      <Avatar L={{...BIG_KID, id: 'bigKid2'}} position={P(add(SF, [1.8, STEP.h * STEP.n, 16.6]))} rotY={Math.atan2(-2.8, -3.4) + 0.6} face="worried" pose={{lookUp: -0.1, armL: [-0.35, -0.2], headTurn: -0.25}} />
    </>}
    {sc === 'busStop' && <>
      <BusStop p={[27.8, 0.4, 27]} rotY={-Math.PI / 2} />
      {[['JAKE?', '#ffe94a'], ['LILY!', '#ff9ccd'], ['IS THAT YOU?', '#9be6fa']].map(([txt, col], i) => <Avatar key={i} L={BADGED[i + 5]} position={[24.2 - (i % 2) * 0.6, 0.4, 22.5 + i * 4.2]} rotY={-Math.PI / 2 + 0.35} face="worried" pose={{lift: 1}}>
        <Sign p={[0, 4.2, 0.2]} text={txt} col={col} />
      </Avatar>)}
    </>}
    {sc === 'beams' && <Beams from={TOWER_TOP} targets={BEAM_TARGETS} grow={clamp(u / (d * 0.8))} t={t} />}

    {/* ===== Noah's birthday night ===== */}
    {at('noahName', 'tonight13') && <Avatar L={NOAH_PJ} position={P(NOAH_STAND)} rotY={0.2} face={sc === 'tonight13' ? 'laugh' : 'grin'}
      pose={sc === 'noahName' ? {wave: clamp(u / 0.15)} : {armR: [-1.2, -0.3]}}>
      {sc === 'tonight13' && <Cupcake p={[1.25, 2.85, 2.0]} t={t} text="13" />}
    </Avatar>}
    {at('cantSleep', 'shook', 'openEyes') && <pointLight position={P(add(NOAH_BED, [0.5, 6, -3]))} color="#cfd8ff" intensity={45} distance={14} decay={2} />}
    {at('cantSleep', 'hoped', 'shook', 'openEyes') && <Avatar L={NOAH_PJ} position={P(NOAH_BED)} rotX={-Math.PI / 2}
      face={sc === 'openEyes' ? (u > 0.35 ? 'shock' : 'sleep') : sc === 'shook' ? 'scream' : sc === 'hoped' ? 'laugh' : 'worried'} pose={{armL: [0.1, -0.1], armR: [0.1, 0.1], headTurn: sc === 'cantSleep' ? Math.sin(t * 2) * 0.2 : 0}} />}
    {sc === 'dreamFire' && <Avatar L={NOAH_FIRE} position={P(DREAM)} rotY={0.3} face="determined" pose={{armR: [-2.6, 0.2], armL: [-0.5, -0.2]}} />}
    {sc === 'dreamAth' && <Avatar L={NOAH_ATH} position={P(DREAM)} rotY={-0.3} face="grin" pose={{armR: [-2.9, 0.1]}}><Ball p={[1.5, 6.9 + Math.abs(Math.sin(t * 9)) * 0.2, 0]} /></Avatar>}
    {sc === 'dreamBot' && <Avatar L={NOAH_BOT} position={P(DREAM)} rotY={0.1} face="neutral" pose={{armL: [-1.57, 0], armR: [-1.57, 0], walk: t * 0.8, stride: 0.25}} />}
    {sc === 'shook' && <><Pulse p={P(add(R0, [-5, 0.2, -4]))} t={u} t0={0.02} r={18} dur={0.6} />{shaking > 0 && <pointLight position={P(add(R0, [-4, 9, -4]))} color="#e6f0ff" intensity={160 * shaking} distance={30} decay={2} />}</>}
    {at('lookHands', 'myHands') && <Avatar L={NOAH_PJ} position={P(NOAH_SIT)} rotY={0} face={sc === 'myHands' ? 'scream' : 'shock'}
      pose={{sit: true, armL: [-1.55 + Math.sin(t * 3) * 0.08, 0.12], armR: [-1.55 - Math.sin(t * 3) * 0.08, -0.12], lookUp: sc === 'lookHands' ? -0.45 : -0.3}} />}
    {at('sameHair', 'sameFace', 'samePJ', 'stillMe') && <Avatar L={NOAH_PJ} position={P(NOAH_STAND)} rotY={0.15}
      face={sc === 'stillMe' ? 'laugh' : sc === 'samePJ' ? 'shock' : 'worried'}
      pose={sc === 'sameHair' ? {armR: [-2.65, -0.55]} : sc === 'sameFace' ? {armR: [-2.2, -0.45]} : sc === 'samePJ' ? {lookUp: -0.55, armL: [-0.4, -0.3], armR: [-0.4, 0.3]} : {armL: [-0.6, -0.9], armR: [-0.6, 0.9]}} />}
    {sc === 'momScream' && <Avatar L={MOM} position={P(add(R0, [8.5, 0, 7.5]))} rotY={-2.4} face="scream" pose={{cheer: 0.8}} />}
    {sc === 'dadBark' && <><Dog p={P(add(R0, [4.5, 0, 3]))} rotY={-1.9} bark={Math.abs(Math.sin(t * 14))} mood="bark" wag={t * 2} tie="#3b82f6" badge="DAD" />
      <Avatar L={NOAH_PJ} position={P(add(R0, [-1.5, 0, 0.6]))} rotY={1.2} face="shock" pose={{armL: [-0.6, -0.5], armR: [-0.6, 0.5]}} /></>}

    {/* ===== the next morning ===== */}
    {at('crowdHouse', 'reporters', 'doctors', 'mayor', 'hundred') && <>
      <Avatar L={NOAH} position={P(HOUSE_DOOR)} rotY={Math.PI / 2} face={sc === 'hundred' ? 'worried' : 'shock'} sweat={sc === 'hundred'} />
      {CROWD.map((c, i) => <Avatar key={i} phase={i} L={c.L} position={[c.x, 0.4, c.z]} rotY={Math.atan2(HOUSE_DOOR[0] - c.x, HOUSE_DOOR[2] - c.z)}
        face={sc === 'hundred' ? 'scream' : i % 3 ? 'shock' : 'laugh'} pose={{point: i % 4 === 0 ? 1 : 0, lookUp: -0.05}} />)}
      {[[-22.5, 20.6], [-22, 23.6]].map(([x, z], i) => <Avatar key={`r${i}`} L={POOL[20 + i]} position={[x, 0.4, z]} rotY={-Math.PI / 2 + (i ? 0.2 : -0.1)} face="grin" pose={{armR: [-1.6, 0.05]}}>
        <Mic p={[1.6, 3.4, 2.1]} rot={[-1.2, 0, 0]} col={i ? '#3b82f6' : '#e23b4e'} />
      </Avatar>)}
      <Avatar L={POOL[22]} position={[-19.5, 0.4, 18.5]} rotY={-Math.PI / 2 + 0.3} face="shock" pose={{armR: [-2.7, 0.5]}}><TVCamera p={[1.3, 5.4, 0.6]} /></Avatar>
      {[[-21, 26.4], [-21.6, 29.2]].map(([x, z], i) => <Avatar key={`d${i}`} L={DOCTOR(i)} position={[x, 0.4, z]} rotY={-Math.PI / 2 - 0.35} face="shock" pose={{armR: [-1.1, 0.1]}} />)}
      <mesh position={[-15.5, 2.6, 18.5]}><boxGeometry args={[1.6, 5.2, 1.6]} /><meshStandardMaterial color="#2b3246" /></mesh>
      <Hamster p={[-15.5, 5.2, 18.5]} rotY={-Math.PI / 2} t={t} scale={1.4} />
      <Mic p={[-16.3, 5.3, 20.2]} rot={[0, 0, -0.45]} col="#ffd23f" />
    </>}
    {/* ===== school ===== */}
    {at('poke', 'strange') && <>
      <Avatar L={NOAH} position={P(add(CL, [DESKS[1][0], 0.4, DESKS[1][1] + 1.4]))} rotY={Math.PI} face={sc === 'strange' ? 'shock' : 'worried'} pose={{sit: true, armL: [-1.0, 0], armR: [-1.0, 0]}} />
      {sc === 'poke' && [[-2.7, 0.2], [2.7, 0.4], [-1.5, 2.8], [1.5, 2.9]].map(([dx, dz], i) => <Avatar key={i} phase={i} L={POOL[10 + i]} position={P(add(CL, [DESKS[1][0] + dx, 0.4, DESKS[1][1] + 1.4 + dz]))}
        rotY={Math.atan2(-dx, -dz)} face={i % 2 ? 'laugh' : 'grin'} pose={{armR: [-1.6 + Math.sin(t * 10 + i) * 0.15, 0.1], armL: i > 1 ? [-1.6 + Math.sin(t * 9 + i) * 0.15, -0.1] : undefined}} />)}
    </>}
    {/* ===== the mirror ===== */}
    {bath && (() => {
      const nx = sc === 'mirrorWalk' ? -4 + k * 5 : sc === 'reflStill' ? 3.4 : 3.6, nz = -2.6;
      const reflX = sc === 'mirrorWalk' ? nx : 0, reflFace: Face = at('reflSmile', 'graySuit', 'knock', 'inside') ? 'creepy' : 'neutral';
      const look = at('graySuit', 'knock', 'inside') ? NOAH_GRAY : NOAH;
      const knockK = sc === 'knock' ? ((u % 0.24) / 0.24) : 0;
      return <>
        <Bathroom knock={knockK} reflection={<Avatar L={look} position={[reflX, 0.4, -16 - nz]} rotY={sc === 'mirrorWalk' ? Math.PI / 2 : 0} face={reflFace}
          pose={sc === 'mirrorWalk' ? {walk: t * 1.1} : sc === 'knock' ? {armR: [-2.0 + (u % 0.24 < 0.12 ? 0.25 : 0), 0.3]} : {}} />} />
        {!at('stare', 'reflSmile', 'knock', 'graySuit') && <Avatar L={NOAH} position={P(add(BT, [nx, 0.4, nz]))} rotY={sc === 'mirrorWalk' ? Math.PI / 2 : sc === 'reflStill' ? Math.PI - 0.5 * clamp(u / 0.4) : -2.6}
          face={sc === 'inside' ? 'scream' : sc === 'notSmile' ? 'shock' : sc === 'graySuit' ? 'scream' : 'worried'} sweat={at('notSmile', 'graySuit')}
          pose={sc === 'mirrorWalk' ? {walk: t * 1.1} : sc === 'reflStill' ? {headTurn: -0.5, wave: u > 0.3 ? (t * 3) % 1 : 0} : sc === 'inside' ? {lean: -0.35, armL: [-1.2, -0.5], armR: [-1.2, 0.5]} : {}} />}
      </>;
    })()}

    {/* ===== the Body Bank ===== */}
    {sc === 'bankNight' && <Avatar L={NOAH} position={[3.6 - k * 1.5, 0, TOWER_Z + 117 - k * 5]} rotY={Math.PI + 0.3} face="worried" pose={{walk: t * 1.2, stride: 0.5}} />}
    {bank && (() => {
      const walkIn = sc === 'hallEnd' ? k : 1;
      const nz = sc === 'hallEnd' ? -92 - walkIn * 19 : -111;
      const target: [number, number] = [0, -111];
      const out = sc === 'stepOut' ? clamp((u - 0.15) / (d - 0.2)) : 0;
      return <>
        <BodyBankHall t={t} red={red} sleepers={SLEEPERS} target={target} mirrorTurn={sc === 'mirrorsTurn' ? clamp(u / (d * 0.85)) : at('graySmile', 'stepOut') ? 1 : 0} 
          mirrorFill={(i) => (sc === 'stepOut' && i === 6 && out > 0) ? null : at('mirrorsTurn', 'graySmile', 'stepOut') && t >= T0.mirrorsTurn ? <Avatar L={NOAH_GRAY} position={[0, 0, 0]} rotY={0} face={at('graySmile', 'stepOut') ? 'creepy' : 'neutral'} phase={i} /> : null} />
        {!at('tubes', 'numbers', 'goldLabel', 'empty', 'screenRed') && <Avatar L={NOAH} position={P(add(BANK, [0, 0, nz]))} rotY={sc === 'stepOut' ? -0.57 : sc === 'hallEnd' ? Math.PI : at('standing', 'hands2', 'neverMine') ? 0 : Math.PI}
          face={at('neverMine', 'stepOut', 'mirrorsTurn') ? 'scream' : at('hands2', 'standing') ? 'shock' : 'worried'} sweat={at('neverMine', 'stepOut')}
          pose={sc === 'hallEnd' ? {walk: t * 1.0, stride: 0.5} : sc === 'hands2' ? {armL: [-1.15, -0.12], armR: [-1.15, 0.12], lookUp: -0.55} : sc === 'stepOut' ? {lean: -0.2, armL: [-0.9, -0.4], armR: [-0.9, 0.4]} : {}} />}
        {sc === 'stepOut' && out > 0 && (() => { const m = HALL_MIRRORS[6], a = Math.atan2(target[0] - m[0], target[1] - m[1]);
          const dist = out * 3.2; return <><Avatar L={NOAH_GRAY} position={P(add(BANK, [m[0] + Math.sin(a) * dist, 0, m[1] + Math.cos(a) * dist]))} rotY={a} face="creepy" pose={{walk: out * 2, stride: 0.45}} />
            {out < 0.6 && <Pulse p={P(add(BANK, [m[0], 0, m[1]]))} t={out} t0={0.05} r={6} dur={0.5} />}</>; })()}
      </>;
    })()}

    {at('graySmile', 'stepOut') && <pointLight position={P(add(BANK, [-0.5, 8, -108]))} color="#eef2ff" intensity={22} distance={20} decay={2} />}
    <Dust t={t} />
  </AvatarClock.Provider>;
};

export const NewBody: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{backgroundColor: '#8fd6f8'}}>
      <ThreeCanvas width={width} height={height} shadows camera={{fov: 50, near: 1.5, far: 12000}}>
        <Scene t={t} />
      </ThreeCanvas>
      <Captions words={CAPTION_WORDS} t={t} />
    </AbsoluteFill>
  );
};
