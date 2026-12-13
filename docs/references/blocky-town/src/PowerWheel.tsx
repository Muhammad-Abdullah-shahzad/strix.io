import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Rig, Dust, Shot, clamp, add, ease, checkShots, SCREENS} from './Rig';
import {City, Sky, Car} from './Town';
import {storyScreen, TOWER_Z} from './City';
import {Room, ROOM} from './Room';
import {Avatar, AvatarClock, Look, Face, crowdLooks} from './Avatar';
import {Wheel, WHEEL, slotAngle, leverBall, ladderPoint, SLOT_SCREEN, Bus, PoliceCar, WreckedCar, Pigeon, Flower, Ball, Letters, Envelope} from './Props';
import {Fire, Smoke, Rain, StormCloud, Pulse, SpeedLines, Impact, Confetti} from './FX';
import {SchoolFront, Classroom, Gym, SCHOOL_FRONT as SF, CLASSROOM as CL, GYM, STEP, DESKS} from './School';
import {MAX, MAILMAN, TEACHER, RAIN_GIRL, PIGEON_MAN, SISTER, BRUNO, COP, FLY_HERO} from './cast';
import {Captions, Word} from './Captions';
import WORDS_JSON from './data/power_wheel_words.json';

// VIDEO 1 — "In this town, a giant wheel gives every kid a superpower on their 13th birthday" (v2 staging, 2026-11-13).
// Voice: audio/voice/power_wheel (tools/voice.py). Every shot starts on a word (index into WORDS_JSON).
// Rule used for every shot: the action the sentence names must be readable in that shot (see QUALITY.md).
export const FPS = 30;
type WJ = {w: string; s: number; e: number};
const WJS = WORDS_JSON as WJ[];
export const DURATION = WJS[WJS.length - 1].e + 0.45;
const ws = (i: number) => (i === 0 ? 0 : WJS[i].s - 0.02);
const w = (i: number) => WJS[i].s;

// ---------------------------------------------------------------- places
const W = WHEEL.pos, HUB = [0, WHEEL.hubY, W[2]];
const RIMV = [0, WHEEL.hubY + WHEEL.R - 7.5, W[2]];                   // look point for rim close-ups (pointer on top, label above the caption)
const STAGE = [0, 2.4, W[2] + 26];
const MS = [5.2, 2.4, leverBall(0)[2] + 1.5];                         // Max on the stage, next to the lever (his right hand reaches it)
const SPOT = [-24, 0.4, 20];                                          // left sidewalk, clear of trees and lamps between z -30 and 44
const B = [-2, 0, 60], BS = 2.6;                                      // Bruno on Main Street, and how giant he is
const MAX_TOUCH = [-7.4, 0, 62.8];                                    // beside Bruno's hanging left arm: Max's own left hand reaches it
const MAX_END = [-1, 0, 70];
const BUS_PARK = [12, 0, 44], BUS_REST = [6, 0, 49];
const TOP = 57.2;                                                     // Max's height on the ladder, at the blank slot
const SIT = -1.5;                                                     // y offset for sitting on the ground
const P = (v: number[]) => v as [number, number, number];
const head = (p: number[], dy = 4.75) => add(p, [0, dy, 0]);

// camera: around target at dist / height / yaw (0 = camera on +z looking -z) with a slow push-in, or explicit from / to
type CamOpt = Partial<Pick<Shot, 'look2' | 'shake' | 'fov2' | 'curve' | 'impacts' | 'bloom' | 'tint'>> & {look?: number[]; push?: number; ap?: number; sr?: number; from?: number[]; to?: number[]};
const cam = (mood: Shot['mood'], target: number[], dist: number, h: number, yaw: number, fov: number, o: CamOpt = {}): Omit<Shot, 't0' | 't1'> => {
  const a = (yaw * Math.PI) / 180, push = o.push ?? 0.1;
  const from = o.from ?? add(target, [Math.sin(a) * dist, h, Math.cos(a) * dist]);
  const to = o.to ?? add(target, [Math.sin(a) * dist * (1 - push), h * (1 - push * 0.4), Math.cos(a) * dist * (1 - push)]);
  const look = o.look ?? target;
  const d0 = Math.hypot(from[0] - look[0], from[1] - look[1], from[2] - look[2]);
  const ap = o.ap ?? (d0 < 9 ? 0.0009 : d0 < 16 ? 0.0004 : d0 < 30 ? 0.00014 : 0);       // closer = more background blur
  return {mood, from, to, look, look2: o.look2, fov, focus: d0, ap, sc: [look[0], 0, look[2]], sr: o.sr ?? Math.min(220, Math.max(40, d0 * 2.4)),
    shake: o.shake, fov2: o.fov2, curve: o.curve, impacts: o.impacts, bloom: o.bloom, tint: o.tint};
};
const rim = (o: CamOpt = {}) => cam('day', RIMV, 30, 0.5, 0, 34, {sr: 60, push: 0.04, ap: 0, ...o});

// ---------------------------------------------------------------- shot list: [first word, scene, camera]
type Row = [number, string, Omit<Shot, 't0' | 't1'>];
const THROW_LAND = 0.95;
const ROWS: Row[] = [
  // ---- the rule and the tour
  [0, 'aerial', cam('day', add(HUB, [0, 4, 0]), 0, 0, 0, 50, {from: [4, 112, 230], to: [2, 58, W[2] + 150], curve: 'crash'})],
  [5, 'wheelWide', cam('day', add(HUB, [0, -14, 0]), 105, 6, 8, 48, {sr: 150})],
  [13, 'kidSpin', cam('day', [6.1, 6.6, W[2] + 22.6], 0, 0, 0, 44, {from: [14.1, 7.6, W[2] + 32.5], to: [13.5, 7.4, W[2] + 31.6], sr: 50})],
  [15, 'pointerTick', rim()],
  [23, 'wheelLow', cam('day', add(HUB, [0, 8, 0]), 0, 0, 0, 64, {from: [4, 2.6, W[2] + 50], to: [4, 2.8, W[2] + 47.5], sr: 120})],
  [28, 'flyers', cam('day', [0, 22, -20], 0, 0, 0, 52, {from: [-12.4, 6, 48], to: [-11.2, 7, 44.2], sr: 120})],
  [32, 'mailFly', cam('day', [-23, 9.6, 25], 0, 0, 0, 46, {from: [-19.5, 8, 41], to: [-20, 8.2, 39], sr: 60})],
  [36, 'mailDeliver', cam('day', [-26, 7.2, 26.5], 0, 0, 0, 50, {from: [-9, 6.4, 30.5], to: [-9, 6.4, 4.5], look2: [-26, 7.2, 0.5], sr: 70, ap: 0.00012})],
  [42, 'teacherFade', cam('room', add(CL, [-4, 4.8, -11.5]), 15, 0.8, 18, 42, {sr: 40})],
  [46, 'classNervous', cam('room', add(CL, [2, 4.2, 0.8]), 0, 0, 0, 54, {from: add(CL, [-13, 4.8, -6.5]), to: add(CL, [-12.2, 4.8, -6.1]), sr: 40, ap: 0.0002})],
  [53, 'rainGirl', cam('day', [-24, 5.2, 0], 11, 0, 25, 48, {push: 0.05, sr: 70, ap: 0})],
  [61, 'sunny', cam('day', [-24, 4.4, -8], 13, 0.4, 35, 44, {sr: 60})],
  [67, 'pigeonWide', cam('day', [-24, 3.6, -20], 17, 1.5, 40, 46, {sr: 50})],
  [71, 'pigeonMan', cam('day', [-24, 4.6, -20], 10.5, 0.6, 20, 42, {sr: 45})],
  [78, 'pigeonClose', cam('day', [-24, 5.6, -20], 10.5, 0.2, 30, 40, {sr: 40})],
  [84, 'powers', cam('day', [0, 4.6, 10], 0, 0, 0, 56, {from: [0.4, 4.4, 27], to: [0.3, 4.4, 25], sr: 80, bloom: 0.5})],
  [88, 'maxAlone', cam('day', head(SPOT, 3.2), 17, 0, 10, 40, {sr: 60})],
  [91, 'maxName', cam('day', add(SPOT, [0.5, 3.3, 0]), 16, 0.2, 8, 38, {sr: 60})],
  // ---- the spin
  [95, 'plaza', cam('day', [0, 16, W[2] + 30], 0, 0, 0, 50, {from: [16, 30, W[2] + 120], to: [14, 27, W[2] + 110], sr: 170})],
  [99, 'crowdClose', cam('day', [0, 3.6, W[2] + 60], 0, 0, 0, 60, {from: [0.6, 9, W[2] + 43], to: [0.5, 8.6, W[2] + 44.5], sr: 60, ap: 0})],
  [107, 'maxStage', cam('day', head(MS, 4.5), 9.5, 0.3, 25, 38, {sr: 40})],
  [111, 'screenSpin', cam('day', [0, 108, TOWER_Z + 41], 0, 0, 0, 68, {from: [8, 74, W[2] + 112], to: [7, 75, W[2] + 106], sr: 160})],
  [115, 'lever', cam('day', [6.1, 6.6, W[2] + 22.6], 0, 0, 0, 44, {from: [14.1, 7.6, W[2] + 32.5], to: [13.3, 7.3, W[2] + 31.4], sr: 40})],
  [119, 'wheelSpin', cam('day', add(HUB, [0, -4, 0]), 0, 0, 0, 60, {from: [17, 7, W[2] + 64], to: [15.5, 7, W[2] + 60], sr: 130})],
  [123, 'wedge40', rim()],
  [125, 'wedge43', rim()],
  [127, 'wedge46', rim()],
  [128, 'wheelSlow', cam('day', add(HUB, [0, 2, 0]), 0, 0, 0, 58, {from: [-7.6, 8.6, W[2] + 77], to: [-7.2, 8.3, W[2] + 74], sr: 130, ap: 0})],
  [133, 'pointerStop', rim({push: 0.1})],
  [141, 'blank', rim({fov2: 15, curve: 'crash', push: 0})],
  [144, 'crowdSilent', cam('day', [0, 4.7, W[2] + 55], 0, 0, 0, 54, {from: [0.3, 5.3, W[2] + 42.5], to: [0.3, 5.2, W[2] + 43.6], sr: 60})],
  [148, 'oneLaugh', cam('day', [-2.5, 4.9, W[2] + 54], 6.2, 0.2, 172, 40, {sr: 40})],
  [151, 'allLaugh', cam('day', [0, 4.2, W[2] + 57], 0, 0, 0, 60, {from: [1.2, 7.4, W[2] + 43.5], to: [1.2, 7.8, W[2] + 41.5], sr: 100, ap: 0})],
  [154, 'maxSad', cam('day', head(add(SPOT, [0, 0, 2]), 3.0), 15, 1.5, 15, 42, {sr: 70})],
  // ---- no power
  [165, 'schoolFly', cam('town', add(SF, [0, 17, 14]), 0, 0, 0, 66, {from: add(SF, [3, 4, 82]), to: add(SF, [2.8, 4.2, 76]), sr: 110})],
  [171, 'schoolStairs', cam('town', add(SF, [3, 5.2, 25]), 0, 0, 0, 46, {from: add(SF, [-7, 8.6, 14.2]), to: add(SF, [-7.4, 8.8, 13.6]), look2: add(SF, [3, 6.8, 21.4]), sr: 50, ap: 0.0002})],
  [176, 'gymLift', cam('class', add(GYM, [1.5, 5.5, -8]), 0, 0, 0, 54, {from: add(GYM, [7, 5.5, 20]), to: add(GYM, [6.4, 5.5, 18]), sr: 60})],
  [181, 'gymBall', cam('class', add(GYM, [10, 4.4, 6]), 9, 0.6, -40, 40, {sr: 50})],
  [186, 'sister', cam('indoor', add(ROOM, [2, 3.5, 1.5]), 0, 0, 0, 42, {from: add(ROOM, [-3.4, 4.3, 9.6]), to: add(ROOM, [-3, 4.2, 9]), sr: 32})],
  [197, 'maxHands', cam('indoor', add(ROOM, [-5, 3.5, 4]), 0, 0, 0, 46, {from: add(ROOM, [-2.5, 5.6, 9.9]), to: add(ROOM, [-2.7, 5.5, 9.5]), sr: 32})],
  // ---- the discovery
  [202, 'maxCurious', cam('day', head(SPOT, 4.72), 7.6, 0, 8, 34, {sr: 50, fov2: 28, curve: 'crash'})],
  [207, 'mailDrop1', cam('day', [-24, 7, 14], 0, 0, 0, 50, {from: [-8, 8, 53.7], to: [-9.6, 8, 50.9], sr: 90})],
  [214, 'mailDrop2', cam('day', [-23.5, 8, 15], 0, 0, 0, 58, {from: [-14, 5, 36], to: [-14.4, 5.1, 35], sr: 70, impacts: [[0.56, 0.5]], ap: 0})],
  [220, 'classSit', cam('room', add(CL, [-4, 4.2, 0.2]), 0, 0, 0, 46, {from: add(CL, [3.5, 5.6, -11]), to: add(CL, [3, 5.5, -10]), sr: 40})],
  [229, 'teacherAppear', cam('room', add(CL, [-4, 4.8, -11.5]), 11, 0.6, 22, 40, {sr: 40, fov2: 34, curve: 'crash'})],
  [231, 'neighbor', cam('day', [-23, 3.6, 2.2], 15, 1, 30, 44, {sr: 60})],
  [239, 'rainStart', cam('day', [-23, 6.7, 2], 21, 0, 25, 56, {push: 0.03, sr: 70, ap: 0})],
  [243, 'maxRealize', cam('day', [-25.2, 5.12, 2.4], 6.6, 0, 15, 30, {sr: 50})],
  [247, 'pulseWide', cam('day', [-24, 7, 20], 0, 0, 0, 58, {from: [-18.4, 2.6, 36], to: [-18.8, 2.7, 34.4], sr: 90, ap: 0})],
  // ---- that night
  [254, 'nightSneak', cam('night', [-3, 36, W[2]], 0, 0, 0, 58, {from: [6, 7, W[2] + 78], to: [5, 7.4, W[2] + 72], sr: 130, bloom: 0.7})],
  [262, 'panelOpen', cam('night', [-2, 62.4, W[2] + 1], 0, 0, 0, 56, {from: [5, 62, W[2] + 15], to: [4.4, 62.2, W[2] + 14], sr: 40, bloom: 0.5, ap: 0})],
  [270, 'slotScreen', cam('night', [0.2, 61.4, W[2] + 1], 0, 0, 0, 40, {from: [0.6, 61.2, W[2] + 15], to: [0.5, 61.3, W[2] + 13.6], sr: 40, bloom: 0.45, ap: 0})],
  [277, 'warnFlash', cam('night', [0.2, 61.6, W[2] + 1], 0, 0, 0, 36, {from: [0.4, 61.3, W[2] + 14], to: [0.4, 61.4, W[2] + 13.2], sr: 40, bloom: 0.45, shake: 0.03, ap: 0})],
  [283, 'warnHold', cam('night', [-1.2, 62.2, W[2] + 1], 0, 0, 0, 70, {from: [-2, 61, W[2] + 12], to: [-1.8, 61.1, W[2] + 11.4], sr: 40, bloom: 0.45, ap: 0})],
  [290, 'groundShake', cam('night', [-4.2, 60.4, W[2] + 4], 0, 0, 0, 50, {from: [5.5, 58.5, W[2] + 17], to: [5.2, 58.6, W[2] + 16.4], sr: 40, shake: 0.4, bloom: 0.5})],
  // ---- Bruno
  [294, 'boom', cam('night', add(B, [0, 5, 0]), 0, 0, 0, 52, {from: [10, 9, 98], to: [9.4, 8.6, 95], sr: 100, impacts: [[0.2, 1.0]], ap: 0})],
  [295, 'brunoReveal', cam('night', add(B, [0, 9.5, 0]), 0, 0, 0, 60, {from: [5, 1.4, 81], to: [4.6, 1.5, 79], sr: 80, bloom: 0.7, ap: 0})],
  [305, 'brunoTwo', cam('night', add(B, [0, 11.8, 0]), 0, 0, 0, 60, {from: [1, 11, 80], to: [0.8, 11, 79.2], fov2: 52, curve: 'crash', sr: 60, bloom: 0.3, ap: 0})],
  [311, 'brunoPowers', cam('night', add(B, [-0.5, 11.5, 0]), 0, 0, 0, 60, {from: [6, 3, 87], to: [5.5, 3.2, 85], sr: 90, bloom: 0.6, ap: 0})],
  [315, 'smashWide', cam('night', [0, 6, 64], 0, 0, 0, 54, {from: [9, 16, 96], to: [8.4, 15.4, 93], sr: 130, impacts: [[THROW_LAND, 0.9]], bloom: 0.7, ap: 0})],
  [323, 'police', cam('night', [-1, 5.4, 66], 0, 0, 0, 52, {from: [0.5, 11.5, 111], to: [0.4, 11.2, 109], sr: 110, bloom: 0.7, ap: 0})],
  [328, 'heroes', cam('night', [1, 19, 66], 26, -4, 0, 62, {sr: 80, bloom: 0.7, ap: 0})],
  [335, 'maxRun', cam('night', [-11, 4, 83], 0, 0, 0, 60, {from: [-24, 4.5, 78], to: [-23.4, 4.6, 74], look2: [-7, 5, 65], sr: 80, bloom: 0.7, ap: 0})],
  [341, 'busOverhead', cam('night', add(B, [-0.5, 12, 0]), 0, 0, 0, 72, {from: [-9.5, 2.2, 74.5], to: [-9.3, 2.3, 73.5], sr: 70, bloom: 0.6, ap: 0})],
  [348, 'touch', cam('night', [-6.4, 6.4, 61.6], 0, 0, 0, 54, {from: [-17.5, 5, 56.5], to: [-17, 5.1, 56.8], look2: [-5, 10, 61], sr: 40, bloom: 0.5, ap: 0})],
  [355, 'brunoShrink', cam('night', add(B, [0, 11.5, 0]), 0, 0, 0, 46, {from: [1.6, 9, 74], to: [1, 4.9, 68.5], look2: add(B, [0, 4.5, 0]), sr: 60, bloom: 0.6, ap: 0})],
  [359, 'busCrash', cam('night', [-3.5, 5, 58], 0, 0, 0, 56, {from: [1, 4, 82], to: [0.8, 4, 80.6], sr: 80, impacts: [[0.45, 1.0]], bloom: 0.7, ap: 0})],
  // ---- the twist
  [365, 'cheer', cam('night', add(MAX_END, [0, 4.4, 0]), 0, 0, 0, 60, {from: [1.2, 3.3, 82.5], to: [1, 3.4, 81.3], sr: 70, bloom: 0.7, ap: 0.00012})],
  [372, 'screenRed', cam('night', [0, 108, TOWER_Z + 41], 0, 0, 0, 40, {from: [6, 14, 40], to: [5.5, 15, 30], sr: 160})],
  [379, 'screenRedClose', cam('night', [0, 108, TOWER_Z + 41], 0, 0, 0, 62, {from: [8, 76, W[2] + 128], to: [7, 77, W[2] + 122], sr: 160})],
  [382, 'offTown', cam('night', [-1, 8, 64], 0, 0, 0, 58, {from: [12, 20, 97], to: [11.4, 19.4, 95], sr: 120, tint: 0.35, ap: 0})],
  [390, 'maxEnd', cam('night', head(MAX_END, 4.72), 0, 0, 0, 34, {from: [0.4, 5.3, 63.2], to: [0.3, 5.3, 63.5], fov2: 28, curve: 'crash', sr: 40, tint: 0.3, bloom: 0.6})],
];
export const SHOTS: (Shot & {scene: string})[] = ROWS.map(([wi, scene, c], k) => ({...c, scene, t0: ws(wi), t1: k + 1 < ROWS.length ? ws(ROWS[k + 1][0]) : DURATION}));
const shotAt = (t: number) => SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1];
const T0 = Object.fromEntries(SHOTS.map((s) => [s.scene, s.t0])) as Record<string, number>;
SCREENS.push(['tower screen', [0, 110, TOWER_Z + 41.4], 90, 58, 'PowerWheel']);
export const SHOT_PROBLEMS = checkShots(SHOTS, 'PowerWheel');

// ---------------------------------------------------------------- captions (emphasis = about one per sentence)
const EMPH = new Set(['wheel', 'forever.', 'slots.', 'fly.', '3,000', 'invisible,', 'rain,', 'terrible.', 'pigeons.', 'me.', 'Max.', 'spin.', 'wheel!', 'lever.',
  'Flying.', 'Fire.', 'speed.', 'blank.', 'silent.', 'laughed.', 'power.', 'stairs.', 'basketball.', 'flowers', 'nothing.', 'strange.', 'dropped', 'appeared.',
  'rain.', 'off.', 'night,', 'screen.', 'zero.', 'warning', 'town.', 'shook.', 'Boom!', 'Bruno', 'fire.', 'Street.', 'police', 'heroes', 'him.', 'bus', 'arm.', 'out.', 'us.', 'name.', 'red.', 'activated.']);
const CAPTION_WORDS: Word[] = WJS.map((x) => [x.w, x.s, EMPH.has(x.w)] as Word);

// ---------------------------------------------------------------- screens on the tower
const SCR_DEFAULT = storyScreen('pwDefault', 'POWER WHEEL LIVE', [['100 SLOTS', 150, '#62f0ff', 40], ['WHAT WILL YOU GET?', 70, '#ffffff']], false, 'SPIN AT 13');
const SCR_SPIN = storyScreen('pwSpin', 'POWER DAY', [['MAX', 170, '#62f0ff', 40], ['SPIN THE WHEEL!', 86, '#ffffff']], false, 'AGE 13 TODAY');
const SCR_ZERO = storyScreen('pwZero', 'ALERT', [['SLOT ZERO', 150, '#ff5468', 40], ['ACTIVATED', 110, '#ffffff']], true, 'POWERS SWITCHING OFF');

// ---------------------------------------------------------------- people (nobody but Max has his hair or a red top)
const POOL = crowdLooks(30, 11, ['#ff5a6e', '#ff8a3d']);
const CROWD = Array.from({length: 60}, (_, i) => ({L: POOL[i % POOL.length], x: -27.5 + (i % 12) * 5 + (Math.floor(i / 12) % 2) * 2.4, z: W[2] + 54 + Math.floor(i / 12) * 5.5}));
const WALKERS = Array.from({length: 16}, (_, k) => ({L: POOL[(k * 7) % POOL.length], x: k % 2 ? 24.2 : 22.6, z0: 90 - k * 11, dir: k % 3 ? 1 : -1, sp: 5 + (k % 4) * 0.4}));
const CAPES = ['#e23b4e', '#ffd23f', '#2fbf71', '#8a5cf6'];
const FLYERS = [FLY_HERO, {...POOL[3], cape: CAPES[1]} as Look, {...POOL[8], cape: CAPES[2]} as Look, {...POOL[14], cape: CAPES[3]} as Look];
const FLY_HERO2: Look = {...FLY_HERO, id: 'flyhero2', cape: '#2fbf71', shirt: '#8a5cf6', pants: '#8a5cf6', hair: 'bob', hairCol: '#2a2423'};
const CARS = [{x: 4.5, z0: 230, v: -26, col: '#ff5a6e'}, {x: 12, z0: 90, v: -20, col: '#ffd23f'}, {x: -4.5, z0: -180, v: 24, col: '#8a5cf6'}, {x: -12, z0: 120, v: 18, col: '#ff8a3d'}, {x: 12, z0: 250, v: -21, col: '#ff7ab8'}];
// the crowd around Max at the end: two groups, with a clear lane between them (x -3.5..2.5) for the camera
const CHEER = Array.from({length: 26}, (_, i) => {
  const left = i % 2 === 0, j = Math.floor(i / 2), front = j >= 11;
  const x = front ? (left ? -7.5 - (j - 11) * 3 : 6 + (j - 11) * 3) : (left ? -5.5 - (j % 4) * 3.2 - (Math.floor(j / 4) % 2) * 1.4 : 4 + (j % 4) * 3.2 + (Math.floor(j / 4) % 2) * 1.4);
  const z = front ? 74.5 + (j - 11) * 1.5 : 60 + Math.floor(j / 4) * 4.4 + (j % 4) * 0.9;
  return {L: POOL[(i * 3 + 1) % POOL.length], x, z};
});
const COPS = [[-6, 0, 87], [3, 0, 89], [8, 0, 86]];
const AURAS = ['#7fd0ff', '#ffe28a', '#ff8ad0', '#9effa6', '#c2a2ff', '#ffb36b'];

// ---------------------------------------------------------------- the wheel over the whole video
const SPIN0 = w(116) + 0.15, STOP = w(135);                          // spins after "pulled", rests on the blank slot at "stopped on a"
const idle = (t: number) => 0.18 * t;
const wheelAngle = (t: number, sc: string, u: number) => {
  if (sc === 'pointerTick') return slotAngle(20) + 1.1 * Math.pow(1 - clamp(u / 1.1), 2);
  if (sc.startsWith('wedge')) return slotAngle(+sc.slice(5)) + (1 - clamp(u / 0.22)) * 0.07;
  if (t < SPIN0) return idle(t);
  const A0 = idle(SPIN0), A1 = slotAngle(0) - Math.PI * 2 * Math.ceil((A0 - slotAngle(0)) / (Math.PI * 2) + 7);
  if (t >= STOP) return A1;
  const k = (t - SPIN0) / (STOP - SPIN0); return A0 + (A1 - A0) * (1 - Math.pow(1 - k, 3));
};

// someone at the lever (facing +x, right hand on the ball). pull 0..1
const LeverActor: React.FC<{L: Look; pull: number; face: Face; sweat?: boolean}> = ({L, pull, face, sweat}) => {
  const ball = leverBall(pull), x = MS[0], dy = ball[1] - (2.4 + 3.9), dx = ball[0] - x;
  return <Avatar L={L} position={[x, 2.4, ball[2] + 1.5]} rotY={Math.PI / 2} face={face} sweat={sweat} pose={{armR: [Math.atan2(-dx, -dy), 0], walk: pull * 0.5, stride: 0.5}} />;
};
// someone who has just lost a flying power: hangs for a moment, then drops to the ground and sits. k = seconds since it happened
const Faller: React.FC<{L: Look; from: number[]; k: number; rotY?: number; t: number}> = ({L, from, k, rotY = 0.4, t}) => {
  if (k < 0) return <Avatar L={L} position={P(from)} rotY={rotY} pose={{fly: 1}} face="grin" />;
  const fall = Math.max(0, k - 0.13), y = Math.max(0.4 + SIT, from[1] - fall * fall * 70), down = y <= 0.4 + SIT + 0.01;
  return <>
    <Avatar L={L} position={[from[0], y, from[2]]} rotY={rotY} rotZ={down ? 0 : Math.sin(k * 30) * 0.25} pose={down ? {sit: true, armL: [-0.5, -0.5], armR: [-0.5, 0.5]} : {cheer: 1}} face={down ? 'worried' : 'shock'} sweat={down} />
    {!down && fall > 0 && <SpeedLines p={[from[0], y + 5.5, from[2]]} t={t} n={8} len={5} rot={[Math.PI / 2, 0, 0]} />}
  </>;
};

// ---------------------------------------------------------------- the scene for the current shot
const Scene: React.FC<{t: number}> = ({t}) => {
  const s = shotAt(t), sc = s.scene, u = t - s.t0, d = s.t1 - s.t0, k = ease(clamp(u / d));
  const night = s.mood === 'night', day = s.mood === 'day' || s.mood === 'town', inCity = day || night;
  const at = (...n: string[]) => n.includes(sc);
  const zeroOn = t >= w(377);                                            // on "turned" in "the giant screen turned red"
  const screen = zeroOn ? SCR_ZERO : (t >= w(95) && t < w(154) ? SCR_SPIN : SCR_DEFAULT);
  const angle = wheelAngle(t, sc, u), speed = (wheelAngle(t + 0.02, sc, u + 0.02) - wheelAngle(t - 0.02, sc, u - 0.02)) / 0.04;
  const plazaDay = day && at('aerial', 'wheelWide', 'kidSpin', 'wheelLow', 'plaza', 'crowdClose', 'maxStage', 'screenSpin', 'lever', 'wheelSpin', 'wheelSlow', 'crowdSilent', 'oneLaugh', 'allLaugh');
  const traffic = at('aerial', 'flyers', 'maxAlone', 'maxName', 'maxSad', 'maxCurious');
  const walkers = at('aerial', 'flyers', 'maxAlone', 'maxName', 'maxSad', 'maxCurious', 'mailDrop1', 'neighbor', 'sunny', 'powers');
  // wheel details
  const leverPull = sc === 'kidSpin' ? clamp((u - 0.2) / 0.4) : sc === 'lever' ? clamp((u - 0.15) / 0.3) : t > T0.lever && day ? 1 : 0;
  const panel = t >= w(263) ? clamp((t - w(263)) / 0.6) : 0;
  const slotKind = t >= w(279) ? 'warn' : t >= w(274) ? 'b' : 'a';
  const nightWheel = at('nightSneak', 'panelOpen', 'slotScreen', 'warnFlash', 'warnHold', 'groundShake');
  const shakeZ = sc === 'groundShake' ? Math.sin(t * 38) * 0.02 : 0;
  // Bruno's night
  const tBoom = w(294), smash = night && t >= T0.boom;
  const tThrow = T0.smashWide + 0.25, tLand = T0.smashWide + THROW_LAND;
  const tOut = w(353);                                                   // the fire starts dying on "the fire went out"
  const fireP = t < T0.brunoReveal + 0.45 ? 0 : t < tOut ? Math.min(1, (t - T0.brunoReveal - 0.45) / 0.3) : Math.max(0, 1 - (t - tOut) / 0.45);
  const shrink = clamp((t - T0.brunoShrink - 0.12) / 0.5), bScale = BS - (BS - 1) * shrink;
  const tCrash = T0.busCrash + 0.45;
  return <AvatarClock.Provider value={t}>
    <Rig shot={s} t={t} />
    <Sky night={night || s.mood === 'indoor'} />
    <City night={night} visible={inCity} screen={screen} banner="HAPPY POWER DAY" />
    {inCity && <Wheel angle={night ? slotAngle(0) : angle} speed={night ? 0 : speed} t={t} night={night} panel={panel} screen={slotKind}
      screenDim={sc === 'warnFlash' && Math.floor(u * 7) % 2 === 1} lever={leverPull} ladder={night} ladderShake={shakeZ} flicker={sc === 'groundShake'} />}
    {s.mood === 'indoor' && <Room lamp={0.45} />}
    {at('schoolFly', 'schoolStairs') && <SchoolFront />}
    {at('teacherFade', 'classNervous', 'classSit', 'teacherAppear') && <Classroom />}
    {at('gymLift', 'gymBall') && <Gym />}

    {/* day traffic and walkers */}
    {traffic && CARS.filter((c) => sc === 'aerial' || sc === 'flyers' || c.x > 0).map((c, i) => <Car key={i} p={[c.x, 0, c.z0 + c.v * t]} col={c.col} back={c.v > 0} />)}
    {walkers && WALKERS.map((x, i) => <Avatar key={i} phase={i} L={x.L} position={[x.x, 0.4, x.z0 + x.dir * x.sp * (t % 30)]} rotY={x.dir > 0 ? 0 : Math.PI} pose={{walk: t * x.sp / 6 + i * 0.3}} />)}

    {/* the plaza crowd */}
    {plazaDay && CROWD.map((c, i) => {
      const laughOne = sc === 'oneLaugh' && i === 5, laugh = sc === 'allLaugh' || laughOne, silent = at('crowdSilent', 'oneLaugh') && !laughOne;
      const excited = at('plaza', 'crowdClose', 'maxStage', 'screenSpin', 'lever', 'wheelSpin', 'wheelSlow', 'kidSpin');
      const hop = laugh ? Math.abs(Math.sin(t * 11 + i)) * 0.3 : excited ? Math.abs(Math.sin(t * 6 + i * 1.7)) * 0.2 : 0;
      return <Avatar key={i} phase={i} L={c.L} position={[c.x, hop, c.z]} rotY={Math.PI} face={laugh ? 'laugh' : silent ? 'shock' : excited ? (i % 2 ? 'laugh' : 'grin') : 'smile'}
        pose={{cheer: excited && i % 3 === 0 ? 1 : 0, lookUp: 0.3, point: laugh && i % 2 === 1 ? 1 : 0, headTilt: laugh ? Math.sin(t * 14 + i) * 0.12 : 0}} />;
    })}

    {/* ===== the rule and the tour ===== */}
    {sc === 'kidSpin' && <LeverActor L={POOL[5]} pull={leverPull} face="grin" />}
    {at('flyers', 'maxAlone', 'maxSad') && FLYERS.slice(0, 3).map((L, i) => <Avatar key={i} L={L} rotY={0.2 - i * 0.2} pose={{fly: 1}} face="grin"
      position={[-8 + i * 9 + Math.sin(t * 0.7 + i) * 2, 24 + i * 6 + Math.sin(t * 1.3 + i) * 1.2, -40 + i * 26 + ((t * 7) % 30)]} />)}
    {sc === 'mailFly' && <>
      <Avatar L={MAILMAN} position={[-24 + k * 1.5, 8.4 + k * 2, 22 + k * 7]} rotY={0.2} pose={{fly: 1}} face="grin" />
      <Letters p={[-24 + k * 1.5, 7 + k * 2, 21 + k * 7]} t={t} n={9} r={3} />
      <SpeedLines p={[-24 + k * 1.5, 8.6 + k * 2, 22 + k * 7]} t={t} />
    </>}
    {sc === 'mailDeliver' && (() => { const mz = 26 - 26 * k; return <>
      <Avatar L={MAILMAN} position={[-26, 7 + Math.sin(t * 5) * 0.25, mz]} rotY={Math.PI} pose={{fly: 1}} face="grin" />
      <SpeedLines p={[-26, 7.2, mz]} t={t} rot={[0, Math.PI, 0]} />
      <Letters p={[-26, 6, mz + 1.5]} t={t} n={10} r={2.6} />
      {Array.from({length: 10}, (_, j) => { const zj = 24 - j * 2.6, age = (26 - zj < 26 * k ? (k - (26 - zj) / 26) * d : -1); if (age < 0) return null;
        return <Envelope key={j} p={[Math.max(-29.5, -26.4 - age * 10), Math.max(4.2 + (j % 3) * 0.9, 6.6 - age * age * 12), zj]} rot={[0, Math.PI / 2, age < 0.35 ? age * 16 : 0.2 * j]} s={1.3} />; })}
    </>; })()}
    {at('teacherFade', 'classNervous') && <Avatar L={TEACHER} position={P(add(CL, sc === 'teacherFade' ? [-4, 0, -11.5] : [0, 0, 4.2]))} rotY={sc === 'teacherFade' ? 0.3 : Math.PI} pose={{point: sc === 'teacherFade' ? 1 : 0}}
      opacity={sc === 'teacherFade' ? 1 - clamp((u - 0.25) / 0.55) * 0.9 : 0.13} face="smile" />}
    {at('teacherFade', 'classNervous', 'classSit', 'teacherAppear') && DESKS.map(([x, z], i) => (i === 1 && at('classSit', 'teacherAppear')) ? null :
      <Avatar key={i} phase={i} L={POOL[i + 2]} position={P(add(CL, [x, 0.4, z + 1.4]))} rotY={Math.PI} pose={{sit: true, armL: [-1.0, 0], armR: [-1.0, 0], headTurn: sc === 'classNervous' ? Math.sin(t * 3.4 + i * 2) * 0.7 : 0}}
        face={sc === 'classNervous' ? 'worried' : sc === 'teacherAppear' && u > 0.15 ? 'scream' : 'smile'} sweat={sc === 'classNervous' && i < 4} />)}
    {sc === 'rainGirl' && <>
      <StormCloud p={[-24, 17, -1]} scale={6} clear={clamp((u - 0.75) / 0.7)} />
      <Rain p={[-24, 0, 0]} t={t} w={30} h={22} d={30} stop={clamp((u - 0.6) / 0.45)} />
      <Avatar L={RAIN_GIRL} position={[-24, 0.4, 0]} rotY={0.45} pose={{cheer: clamp((u - 0.25) / 0.3)}} face={u > 0.6 ? 'grin' : 'determined'} />
    </>}
    {sc === 'sunny' && <>
      <StormCloud p={[-34 - u * 4, 20, -14]} scale={4} dark={false} /><StormCloud p={[-12 + u * 4, 22, -18]} scale={4.6} dark={false} />
      <Avatar L={RAIN_GIRL} position={[-24, 0.4, -8]} rotY={0.6} pose={{wave: 1}} face="grin" />
      <Avatar L={POOL[12]} position={[-27.6, 0.4, -14 + u * 1.5]} rotY={0.3} pose={{walk: t * 0.9}} face="grin" />
      <Avatar L={POOL[17]} position={[-21, 0.4, -17 + u * 1.5]} rotY={0.2} pose={{walk: t * 0.9 + 0.4, cheer: 0.6}} face="grin" />
    </>}
    {at('pigeonWide', 'pigeonMan', 'pigeonClose') && <>
      <Avatar L={PIGEON_MAN} position={[-24, 0.4, -20]} rotY={0.5} face="worried" sweat={sc === 'pigeonClose'} pose={{armL: [-0.5, -0.5], armR: [-0.5, 0.5], headTurn: Math.sin(t * 2.4) * 0.35}}>
        <Pigeon p={[0, 5.72, 0]} rotY={0.4} flap={Math.abs(Math.sin(t * 9)) * 0.5} talk={sc === 'pigeonWide' && Math.floor(t * 3) % 2 === 0} bubble={[0, 2.3, 0]} />
        <Pigeon p={[-1.5, 4.0, 0]} rotY={0.9} talk={Math.floor(t * 3.4) % 2 === 0} bubble={[0.35, 2.5, 0]} />
        <Pigeon p={[1.5, 4.0, 0]} rotY={-0.9} talk={Math.floor(t * 3.4 + 1) % 2 === 0} bubble={[-0.35, 2.5, 0]} />
      </Avatar>
      {sc === 'pigeonWide' && [[-21.6, 0.4, -17.4, 0.8], [-26.6, 0.4, -17.8, -0.6], [-20.6, 0.4, -20.5, 2], [-25.8, 0.4, -15.2, 0.2], [-23, 0.4, -15.8, 3]].map(([x, y, z, r], i) =>
        <Pigeon key={i} p={[x, y, z]} rotY={r} talk={i === 4 && Math.floor(t * 3) % 2 === 1} flap={i === 2 ? Math.abs(Math.sin(t * 10)) : 0} scale={1.5} />)}
    </>}
    {sc === 'powers' && <>
      <Avatar L={POOL[1]} position={[-3.0, 1.4 + Math.sin(t * 3) * 0.3, 10]} rotY={0.1} pose={{cheer: 1}} face="grin" />
      <Avatar L={POOL[6]} position={[0, 0, 11.4]} rotY={0} pose={{armL: [-1.5, -0.25], armR: [-1.5, 0.25]}} face="grin">
        <Fire p={[-1.6, 3.9, 1.9]} t={t} size={0.9} light={false} /><Fire p={[1.6, 3.9, 1.9]} t={t + 0.4} size={0.9} light={false} />
      </Avatar>
      <Avatar L={POOL[10]} position={[3.0, 0, 10]} rotY={-0.1} pose={{armL: [-1.5, 0.2], armR: [-1.5, -0.2]}} face="smile">
        <mesh position={[0, 3.9, 2.3]} rotation={[0.3, t * 1.5, 0.2]}><boxGeometry args={[1.2, 1.2, 1.2]} /><meshStandardMaterial color="#aee9ff" transparent opacity={0.85} roughness={0.1} emissive="#5fc8ff" emissiveIntensity={0.5} /></mesh>
      </Avatar>
    </>}
    {at('maxAlone', 'maxName', 'maxCurious') && <Avatar L={MAX} position={P(SPOT)} rotY={0.14} face={sc === 'maxName' ? 'laugh' : sc === 'maxAlone' ? 'worried' : 'shock'}
      pose={sc === 'maxName' ? {wave: clamp(u / 0.15)} : sc === 'maxCurious' ? {headTilt: 0.12 * clamp(u / 0.3), headTurn: -0.2 * clamp(u / 0.3)} : {}} />}

    {/* ===== the spin ===== */}
    {at('plaza', 'maxStage', 'crowdClose', 'wheelSpin', 'wheelSlow', 'screenSpin') && <Avatar L={MAX} position={P(MS)} rotY={at('wheelSpin', 'wheelSlow') ? Math.PI : 0.3}
      face={sc === 'allLaugh' ? 'worried' : at('wheelSpin', 'wheelSlow') ? 'shock' : 'worried'} sweat={sc === 'maxStage'}
      pose={at('wheelSpin', 'wheelSlow') ? {lookUp: 0.6} : sc === 'maxStage' ? {lookUp: 0.25, headTurn: Math.sin(t * 3) * 0.2} : {}} />}
    {sc === 'lever' && <LeverActor L={MAX} pull={leverPull} face="determined" />}
    {sc === 'maxSad' && <>
      <Avatar L={MAX} position={P(add(SPOT, [0, 0, 1 + u * 1.3]))} rotY={0.1} face="worried" pose={{walk: t * 0.8, stride: 0.45, lookUp: -0.25}} />
      {[0, 1].map((i) => <Avatar key={i} L={POOL[20 + i]} position={[-29.4 + i * 9.4, 2.4 + Math.sin(t * 3 + i) * 0.3, 15 - i * 3]} rotY={0.35 - i * 0.7} face="laugh" pose={{point: 1, headTilt: Math.sin(t * 13 + i) * 0.1}} />)}
    </>}

    {/* ===== no power ===== */}
    {at('schoolFly', 'schoolStairs') && (() => { const st = (sc === 'schoolFly' ? 0.6 + u * 1.2 : 1.6 + u * 1.9), kk = Math.floor(st + 0.5); return <>
      {[[-12, 11, 44, 0.3], [8, 14, 36, -0.2], [-22, 9, 50, 0.5], [20, 12, 46, -0.4], [0, 17, 56, 0]].map(([x, y, z, r], i) =>
        <Avatar key={i} L={{...POOL[i * 3 + 1], cape: CAPES[i % 4]} as Look} position={P(add(SF, [x * (1 - k * 0.5), y + 9 + k * 3, Math.max(32, z - (T0.schoolStairs > t ? u : u + 0.9) * 8)]))} rotY={Math.PI + r} pose={{fly: 1}} face="grin" />)}
      <Avatar L={MAX} position={P(add(SF, [3, STEP.h * (kk + 1) + Math.abs(Math.sin(st * Math.PI)) * 0.25, 29 - 2 * st]))} rotY={Math.PI} pose={{walk: st * 0.5, stride: 0.5, lookUp: sc === 'schoolStairs' ? 0.2 : 0}} face="worried" />
    </>; })()}
    {at('gymLift', 'gymBall') && <>
      <Avatar L={POOL[4]} position={P(add(GYM, [-2.4, 0, -6]))} rotY={0.3} pose={{lift: 1}} face="grin" /><Car p={P(add(GYM, [-2.4, 5.0 + Math.sin(t * 4) * 0.15, -6]))} col="#ffd23f" />
      <Avatar L={POOL[9]} position={P(add(GYM, [5.2, 0, -13]))} rotY={-0.1} pose={{lift: 1}} face="grin" /><Car p={P(add(GYM, [5.2, 5.0 + Math.sin(t * 4 + 1) * 0.15, -13]))} col="#3ec7c2" />
      <Avatar L={MAX} position={P(add(GYM, [10, 0, 6]))} rotY={-0.7} pose={{armR: [-1.6, 0.1], armL: [-1.6, -0.1]}} face="worried"><Ball p={[0, 3.9, 2.1]} /></Avatar>
    </>}
    {sc === 'sister' && <>
      <Avatar L={SISTER} position={P(add(ROOM, [2, 0, 1.5]))} rotY={-0.59} scale={0.8} face={u > 0.5 ? 'laugh' : 'grin'} pose={{armL: [-1.3, 0.25], armR: [-1.3, -0.25]}}>
        {[['#ff5a8a', -0.5, 0.2], ['#ffd23f', 0.5, 0.25], ['#8a5cf6', 0, 0.5], ['#19c3c9', -0.9, 0.55], ['#ff8a3d', 0.9, 0.6]].map(([c, x, t0], i) =>
          <Flower key={i} p={[x as number, 2.75, 1.95]} grow={clamp((u - (t0 as number)) / 0.45) * 1.5} col={c as string} rot={[1.05, 0, -(x as number) * 0.6]} />)}
      </Avatar>
      <pointLight position={P(add(ROOM, [-1, 6, 7]))} color="#fff1dd" intensity={110} distance={30} decay={2} />
    </>}
    {sc === 'maxHands' && <>
      <Avatar L={MAX} position={P(add(ROOM, [-5, 0, 4]))} rotY={0.42} face="worried" sweat pose={{armL: [-1.2, 0.12], armR: [-1.2, -0.12], lookUp: -0.32}} />
      <pointLight position={P(add(ROOM, [-2, 6.5, 8.5]))} color="#fff1dd" intensity={110} distance={30} decay={2} />
    </>}

    {/* ===== the discovery ===== */}
    {sc === 'mailDrop1' && <>
      <Avatar L={MAX} position={[-26.5, 0.4, 14 + u * 3.4]} rotY={0} pose={{walk: t * 1.1}} face="worried" />
      <Avatar L={MAILMAN} position={[-22, 13, 36 - k * 20]} rotY={Math.PI} pose={{fly: 1}} face="grin" /><Letters p={[-22, 11.5, 37.5 - k * 20]} t={t} n={7} r={2.4} />
    </>}
    {sc === 'boom' && <>
      <Fire p={[5, 2, 50]} t={t} size={u < 0.4 ? 9 : 6} power={1} />
      <Smoke p={[5, 5, 50]} t={t} t0={T0.boom + 0.1} size={9} col="#6a6470" dur={1.4} />
      <Impact p={[5, 4, 50]} t={t} t0={T0.boom + 0.12} size={12} />
      <WreckedCar p={[5 - u * 6, 2 + u * 16 - u * u * 9, 50 + u * 4]} col="#8a5cf6" roll={u * 7} rotY={0.6} />
    </>}
    {sc === 'mailDrop2' && <>
      <Avatar L={MAX} position={[-26.5, 0.4, 18]} rotY={0.5} face={u > 0.2 ? 'scream' : 'worried'} pose={{headTurn: -0.9 * clamp((u - 0.15) / 0.2), armL: u > 0.6 ? [-1.0, -0.6] : undefined, armR: u > 0.6 ? [-1.0, 0.6] : undefined}} />
      <Pulse p={[-26.5, 0.4, 18]} t={u} t0={0} r={13} dur={0.6} />
      <Faller L={MAILMAN} from={[-22, 13, 14]} k={u - 0.02} rotY={0.9} t={t} />
      {u > 0.13 && Array.from({length: 9}, (_, j) => { const a = u - 0.13 - j * 0.03; return a < 0 ? null :
        <Envelope key={j} p={[-22 + Math.sin(j * 2.1) * 2.6, Math.max(0.5, 12 - j * 0.7 - a * a * 22 - a * 2), 14 + Math.cos(j * 1.7) * 2.2]} rot={[a * 9 + j, a * 5, j]} s={1.2} />; })}
      <Smoke p={[-22, 0.5, 14]} t={u} t0={0.56} size={2.6} col="#d9dee8" dur={0.6} />
    </>}
    {at('classSit', 'teacherAppear') && <>
      <Avatar L={MAX} position={P(add(CL, [DESKS[1][0], 0.4 + (sc === 'classSit' ? Math.max(0, 1 - u / 0.22) * 1.1 : 0), DESKS[1][1] + 1.4]))} rotY={Math.PI} pose={{sit: true, armL: [-1.0, 0], armR: [-1.0, 0]}} face="worried" />
      <Avatar L={TEACHER} position={P(add(CL, [-4, 0, -11.5]))} rotY={0.3} pose={{point: sc === 'teacherAppear' ? 0 : 1, cheer: sc === 'teacherAppear' ? clamp(u / 0.2) * 0.6 : 0}}
        opacity={sc === 'teacherAppear' ? 0.1 + clamp(u / 0.22) * 0.9 : 0.1} face={sc === 'teacherAppear' ? 'scream' : 'smile'} />
      {sc === 'teacherAppear' && <Pulse p={P(add(CL, [DESKS[1][0], 0, DESKS[1][1] + 1.4]))} t={u} t0={0} r={16} />}
    </>}
    {at('neighbor', 'rainStart', 'maxRealize') && (() => { const rain = sc === 'rainStart' ? clamp((u - 0.15) / 0.25) : sc === 'maxRealize' ? 1 : 0; return <>
      <Avatar L={MAX} position={[-25.2, 0.4, 2.4]} rotY={sc === 'maxRealize' ? 0.25 : 0.35} face={sc === 'maxRealize' ? (u > 0.55 ? 'laugh' : 'scream') : sc === 'rainStart' ? 'shock' : 'worried'}
        pose={sc === 'rainStart' ? {lookUp: 0.5} : sc === 'maxRealize' ? {armL: [-1.2, 0.1], armR: [-1.2, -0.1], lookUp: u > 0.55 ? 0 : -0.25} : {}} />
      <Avatar L={RAIN_GIRL} position={[-20.8, 0.4, 2]} rotY={0.5} face={rain > 0.1 ? 'scream' : 'laugh'} pose={rain > 0.1 ? {lookUp: 0.6, armL: [-0.4, -0.6], armR: [-0.4, 0.6]} : {wave: clamp(u / 0.2)}} />
      {rain > 0 && <><StormCloud p={[-23, 17, 0]} scale={6} clear={1 - rain} />{sc === 'maxRealize' ? <Rain p={[-27, 0, -7]} t={t} w={22} h={22} d={14} n={350} /> : <Rain p={[-23, 0, 2]} t={t} w={30} h={22} d={30} stop={1 - rain} />}</>}
      {sc === 'rainStart' && <Pulse p={[-25.2, 0.4, 2.4]} t={u} t0={0} r={12} dur={0.6} />}
    </>; })()}
    {sc === 'pulseWide' && <>
      <Avatar L={MAX} position={P(SPOT)} rotY={0.35} face="laugh" pose={{armL: [-0.7, -0.75], armR: [-0.7, 0.75]}} />
      <Pulse p={P(SPOT)} t={u} t0={0.12} r={42} dur={1.2} />
      {[[-27.6, 15, 16.5], [-20.4, 13, 15.5], [-24.5, 17, 12]].map((f, i) => <Faller key={i} L={FLYERS[i + 1]} from={f} k={u - 0.3 - i * 0.14} rotY={0.5 - i * 0.3} t={t} />)}
      {[[-28.2, 0.4, 11], [-20.2, 0.4, 9.5]].map(([x, y, z], i) => <Avatar key={i} L={POOL[22 + i]} position={[x, y, z]} rotY={0.3} aura={u < 0.45 + i * 0.1 ? AURAS[i + 2] : undefined} face={u < 0.45 + i * 0.1 ? 'grin' : 'shock'} pose={{cheer: u < 0.45 + i * 0.1 ? 1 : 0}} />)}
    </>}

    {/* ===== that night, at the wheel ===== */}
    {nightWheel && (() => {
      const h = sc === 'nightSneak' ? 16 + u * 9 : TOP, p = ladderPoint(h), turn = sc === 'warnHold' ? clamp((u - 0.45) / 0.45) : 0;
      return <>
        <Avatar L={MAX} position={P(p)} rotY={Math.PI - turn * 2.3} rotZ={shakeZ * 1.5} sweat={at('warnHold', 'groundShake')} face={at('warnHold', 'groundShake') ? 'scream' : 'shock'}
          pose={sc === 'nightSneak' ? {walk: t * 1.5, stride: 0.5, armL: [-2.5 + Math.sin(t * 9.4) * 0.4, 0], armR: [-2.5 - Math.sin(t * 9.4) * 0.4, 0]} :
            sc === 'groundShake' ? {armL: [-2.6, 0.15], armR: [-2.6, -0.15]} : {armL: [-2.7, 0.1], armR: [-2.2, 0], headTurn: -turn * 0.4}} />
        {panel > 0.3 && <pointLight position={P(add(SLOT_SCREEN, [0, 0, 3.4]))} color={slotKind === 'warn' ? '#ff2a3c' : '#38e8ff'} intensity={slotKind === 'warn' ? 20 : 12} distance={26} decay={2} />}
      </>;
    })()}

    {/* ===== Bruno on Main Street ===== */}
    {night && <>
      {/* the street: parked cars, the bus, police — what happens to them over the night */}
      {t < tBoom + 0.35 ? <Car p={[-14, t > tBoom + 0.2 ? Math.abs(Math.sin((t - tBoom - 0.2) * 20)) * 1.2 : 0, 50]} col="#ffd23f" /> : <WreckedCar p={[-14, 2.2, 50]} col="#ffd23f" roll={Math.PI} rotY={-0.3} />}
      <Car p={[13, t > tBoom + 0.2 && t < tBoom + 0.5 ? Math.abs(Math.sin((t - tBoom - 0.2) * 20)) : 0, 84]} col="#19c3c9" />
      {t >= tLand && <><WreckedCar p={[-13, 5.4, 49]} col="#ff7ab8" roll={2.5} rotY={1.1} /><Fire p={[-13.5, 5, 49.5]} t={t} size={t < tLand + 0.5 ? 7 : 3.6} power={zeroOn ? 0.5 : 1} light={false} /></>}
      {t >= T0.smashWide && <><PoliceCar p={[9, 0, 94]} t={t} rotY={0.5} /><PoliceCar p={[-8.5, 0, 97]} t={t + 0.2} rotY={-0.35} /></>}
      {t >= T0.smashWide && t < T0.cheer && COPS.map((c, i) => <Avatar key={i} phase={i} L={COP} position={[c[0], 0, c[2] + (sc === 'police' ? u * 1.6 : 0)]} rotY={Math.PI * 0.97} face="worried" sweat={i === 1}
        pose={{armR: [-1.5, 0.1], armL: i === 1 ? [-1.5, -0.1] : undefined, walk: sc === 'police' ? -t * 1.2 : undefined, stride: 0.35}} />)}
    </>}
    {smash && (() => {
      const heldBus = at('busOverhead', 'touch') || (sc === 'brunoShrink');
      const busDown = t >= tCrash;
      const drop = t < tBoom ? 999 : Math.max(0, 60 * (1 - clamp((t - tBoom) / 0.2)));
      const angry: Face = t >= tOut - 0.05 ? 'shock' : 'angry';
      const carHeld = at('brunoPowers') || (sc === 'smashWide' && t < tThrow);
      const kT = clamp((t - tThrow) / (tLand - tThrow));
      const armR: [number, number] = heldBus || carHeld ? [-3.05, 0.08] : sc === 'smashWide' ? [-1.3, 0.2] : sc === 'heroes' ? [-2.7, 0.3] : sc === 'brunoTwo' ? [-2.2, 0] : [-0.2, 0.25];
      const armL: [number, number] = sc === 'brunoTwo' ? [-2.2, 0] : sc === 'brunoPowers' ? [-1.1, -0.9] : sc === 'heroes' ? [-2.7, -0.3] : sc === 'police' ? [-1.4, -0.3] : [-0.12, -0.12];
      const handR = sc === 'brunoTwo' ? [1.5, 5.3, 1.45] : armR[0] < -2.5 ? [1.5, 5.8, 0] : armR[0] < -1.0 ? [1.9, 4.0, 2.0] : [1.6, 1.95, 0.35];
      const handL = sc === 'brunoTwo' ? [-1.5, 5.3, 1.45] : armL[0] < -2.2 ? [-1.5, 5.8, 0] : armL[0] < -1.3 ? [-1.9, 4.0, 2.0] : armL[1] < -0.6 ? [-3.0, 3.1, 1.5] : [-1.55, 1.95, 0.35];
      const busY = 5.8 * bScale - 0.5;
      return <>
        <Avatar L={BRUNO} position={t >= T0.cheer ? [1.8, 0.0 + SIT, 58] : [B[0], drop, B[2] + (sc === 'police' ? u * 2 : 0)]} rotY={t >= T0.cheer ? 0.4 : 0} scale={bScale} face={shrink > 0.2 ? 'shock' : angry} sweat={shrink > 0.5}
          pose={shrink >= 1 && t >= T0.cheer ? {sit: true, armL: [-0.4, -0.4], armR: [-0.4, 0.4]} : {armR: shrink > 0.5 && !busDown ? [-3.05, 0.08] : shrink > 0.5 ? [-2.6, 0.5] : armR, armL: shrink > 0.5 && busDown ? [-2.6, -0.5] : armL, walk: sc === 'police' ? t * 1.1 : sc === 'smashWide' ? t * 0.8 : undefined, stride: 0.4}}>
          {!heldBus && !carHeld && <Fire p={P(handR)} t={t} size={sc === 'brunoTwo' ? 1.5 : 1.15} power={fireP} />}
          <Fire p={P(handL)} t={t + 0.4} size={sc === 'brunoPowers' ? 1.7 : sc === 'brunoTwo' ? 1.5 : 1.15} power={fireP} />
        </Avatar>
        {t >= tBoom + 0.2 && t < tBoom + 1.6 && <Impact p={P(B)} t={t} t0={tBoom + 0.2} size={7} />}
        {/* the car he throws */}
        {carHeld && <Car p={[B[0] + 1.5 * BS, 5.8 * BS, B[2]]} col="#ff7ab8" />}
        {sc === 'smashWide' && t >= tThrow && t < tLand && <group position={[B[0] + 3.9 + (-13 - B[0] - 3.9) * kT, 5.8 * BS + (5.4 - 5.8 * BS) * kT + Math.sin(kT * Math.PI) * 7, B[2] + (49 - B[2]) * kT]} rotation={[-kT * 5, kT * 2, kT * 3]}><Car p={[0, -3, 0]} col="#ff7ab8" /></group>}
        {t >= tLand && t < tLand + 1.6 && <Impact p={[-13, 0, 49.5]} t={t} t0={tLand} size={12} />}
        {/* people running away from him */}
        {sc === 'smashWide' && [[-11, 64], [8, 68], [-7, 72], [14, 62]].map(([x, z], i) => <Avatar key={i} L={POOL[i * 4 + 2]} position={[x, 0, z + u * 8]} rotY={0} face="shock" pose={{walk: t * 1.7 + i * 0.3, stride: 1, cheer: i % 2}} />)}
        {sc === 'brunoReveal' && <Avatar L={POOL[7]} position={[3.2, 0, 67.5]} rotY={Math.PI} face="shock" pose={{lookUp: 0.7, armL: [-0.5, -0.5], armR: [-0.5, 0.5]}} />}
        {/* the bus: parked, then over Max's head, then it comes down behind them */}
        {t < T0.busOverhead ? <Bus p={P(BUS_PARK)} /> : busDown ? <Bus p={P(BUS_REST)} rot={[0, Math.PI / 2, 0.05]} /> :
          sc === 'busCrash' ? <Bus p={[B[0] + 1.5 + (BUS_REST[0] - B[0] - 1.5) * clamp((u - 0.03) / 0.2), Math.max(0, 5.3 - Math.pow(Math.max(0, u - 0.12) * 7, 2)), B[2] + (BUS_REST[2] - B[2]) * clamp((u - 0.03) / 0.2)]} rot={[0, Math.PI / 2, 0.12]} /> :
            <Bus p={[B[0] + 1.5 * bScale, busY + (sc === 'brunoShrink' ? Math.sin(u * 20) * 0.2 : 0), B[2]]} rot={[0, Math.PI / 2, 0.08 + shrink * 0.1]} />}
        {busDown && t < tCrash + 1.6 && <><Impact p={P(add(BUS_REST, [-6, 0, 3]))} t={t} t0={tCrash} size={12} /><Impact p={P(add(BUS_REST, [8, 0, 3]))} t={t} t0={tCrash} size={10} /></>}
        {t >= tOut && t < tOut + 1.4 && <><Smoke p={[B[0] - 1.55 * BS, 5.4, B[2] + 1.2]} t={t} t0={tOut + 0.25} size={3.2} dur={1.1} /></>}
        {/* the heroes who cannot get close */}
        {at('heroes', 'smashWide') && [[4.5, 18, 66], [-3.5, 22, 69]].map(([x, y, z], i) => { const kk = sc === 'heroes' ? clamp((u - 0.3) / 0.7) : 0;
          return <Avatar key={i} L={i ? FLY_HERO2 : FLY_HERO} position={[x + (i ? -1 : 1) * kk * 3.5, y + kk * 2.5, z + kk * 3]} rotY={i ? 0.9 : -0.9} rotZ={(i ? -1 : 1) * kk * 1.4} pose={{fly: 1 - kk * 0.5, cheer: kk}} face="worried" />; })}
        {/* Max */}
        {sc === 'maxRun' && <><Avatar L={MAX} position={[MAX_TOUCH[0] - 4 * (1 - k), 0, 84 - k * 19]} rotY={Math.PI} face="determined" pose={{walk: t * 1.7, stride: 1, lean: 0.25}} /><SpeedLines p={[MAX_TOUCH[0] - 4 * (1 - k), 0, 84 - k * 19]} t={t} rot={[0, Math.PI, 0]} n={10} /></>}
        {sc === 'busOverhead' && <Avatar L={MAX} position={[MAX_TOUCH[0], 0, 66.5 - k * 2.4]} rotY={Math.PI} face="determined" pose={{walk: t * 1.2, stride: 0.6, lookUp: 0.5}} />}
        {at('touch', 'brunoShrink') && <Avatar L={MAX} position={P(MAX_TOUCH)} rotY={Math.PI} face="determined" pose={{armL: [-0.3 - 2.18 * clamp((t - T0.touch) / 0.14), 0], lookUp: 0.3}} />}
        {sc === 'touch' && <Pulse p={[-5.9, 0.2, 61.5]} t={t} t0={w(350)} r={15} dur={0.7} />}
        {sc === 'busCrash' && <Avatar L={MAX} position={[-5.6, 0, 63.4]} rotY={0.3} face="scream" pose={{cheer: 0.8, lean: 0.5}} />}
      </>;
    })()}

    {/* ===== the twist ===== */}
    {night && t >= T0.cheer && <>
      <Avatar L={MAX} position={P(MAX_END)} rotY={zeroOn || t >= T0.screenRed ? Math.PI : 0} sweat={sc === 'maxEnd'} face={sc === 'cheer' ? 'laugh' : zeroOn ? 'scream' : 'worried'}
        pose={sc === 'cheer' ? {cheer: 1} : {lookUp: 0.4}} />
      {CHEER.map((c, i) => { const cheer = sc === 'cheer', hop = cheer ? Math.abs(Math.sin(t * 9 + i * 1.3)) * 0.45 : 0, off = t - w(383) - (i % 6) * 0.22;
        return <Avatar key={i} phase={i} L={c.L} position={[c.x, hop, c.z]} rotY={cheer ? Math.atan2(MAX_END[0] - c.x, MAX_END[2] - c.z) : Math.PI} face={cheer ? (i % 3 ? 'grin' : 'laugh') : zeroOn ? 'shock' : 'smile'}
          pose={{cheer: cheer ? 1 : 0, lookUp: cheer ? 0.1 : 0.5}} aura={i % 4 === 1 && off < 0 ? AURAS[i % 6] : undefined} />; })}
      {sc === 'cheer' && <Confetti p={[MAX_END[0], 0, MAX_END[2] + 2]} t={t} t0={T0.cheer - 1.5} w={30} h={20} />}
      {sc === 'offTown' && [[6, 21, 84], [1, 25, 75], [9.5, 21, 76]].map((f, i) => <Faller key={i} L={i === 0 ? FLY_HERO : i === 1 ? FLY_HERO2 : FLYERS[2]} from={f} k={u - 0.12 - i * 0.2} rotY={0.5 - i * 0.5} t={t} />)}
      {sc === 'maxEnd' && <pointLight position={[1.4, 6.2, 64.6]} color="#ffe9d6" intensity={46} distance={16} decay={2} />}
      {t >= w(378) && <pointLight position={[-4, 9, 60]} color="#ff3040" intensity={sc === 'maxEnd' ? 34 : 60} distance={40} decay={2} />}
    </>}

    <Dust t={t} />
  </AvatarClock.Provider>;
};

export const PowerWheel: React.FC = () => {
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
