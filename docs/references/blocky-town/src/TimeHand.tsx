import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Rig, Dust, Shot, clamp, add, ease, checkShots, SCREENS, fitDistance} from './Rig';
import {storyScreen} from './City';
import {Avatar, AvatarClock, Look, HERO, crowdLooks, Pose} from './Avatar';
import {Car} from './Town';
import {Confetti, Pulse} from './FX';
import {Cake} from './DragonSets';
import {TimeTown, BlueSky, PLAZA, TOWER, TOWER_H, T_SCREEN, T_SCREEN_SIZE, CANDY, PHONE, SALE_HOUSE, LEO_HOUSE, MARKET, BUS_STOP, PARK, SCHOOL, ICE_CREAM} from './TimeTown';
import {CandyShop, LeoRoom, Cafeteria, Workshop, Lobby, Basement, SHOP, ROOM, CAFE, WORK, LOBBY, LOBBY_SCREEN, LOBBY_SCREEN_SIZE, BASE,
  CandyBar, Phone, Board, SaleSign, Scanner, Bench, BusShelter, IceCreamCart, Beam} from './TimeSets';
import {Captions, Word} from './Captions';
import WORDS_JSON from './data/time_words.json';

// VIDEO 4 — "In this town, your time left is written on your hand". Voice: audio/voice/time_hand (reference pace).
// Town: Tickford (TimeTown.tsx). Interiors + props: TimeSets.tsx. The time display is part of the avatar (Look.wrist) and moves with the left arm.
export const FPS = 30;
type WJ = {w: string; s: number; e: number};
const WJS = WORDS_JSON as WJ[];
export const DURATION = WJS[WJS.length - 1].e + 1.3;   // cliffhanger holds ~1 s after the last word
const ws = (i: number) => (i === 0 ? 0 : WJS[i].s - 0.02);
const P = (v: number[]) => v as [number, number, number];
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
// a walking avatar covers 8·sin(stride) units per walk cycle — move it exactly that far so feet never slide or walk on the spot
const walkTo = (p: number[], ry: number, secs: number, cps: number, stride = 0.6) => { const d = secs * cps * 8 * Math.sin(stride); return [p[0] + Math.sin(ry) * d, p[1], p[2] + Math.cos(ry) * d]; };

// ---------------------------------------------------------------- cast (hero = HERO base + outfit; crowd in the town palette)
const LEO: Look = {...HERO, id: 'leo', shirt: '#2f6fb3', pants: '#2b3246', top: 'hoodie'};
const MOM: Look = {id: 'mom', shirt: '#2f6f8a', shirt2: '#e6e8ea', pants: '#3a4566', skin: '#e9bd94', hair: 'bun', hairCol: '#3d2a22', top: 'jacket', logo: T_LOGO()};
function T_LOGO() { return '#20c6dc'; }
const BRO: Look = {...HERO, id: 'bro', shirt: '#20c6dc', pants: '#3a4566', top: 'tee', hair: 'flat'};
const RICH: Look = {id: 'rich', shirt: '#f4f1ea', shirt2: '#ffffff', pants: '#f4f1ea', skin: '#f3d3b1', hair: 'flat', hairCol: '#c9c9d2', top: 'jacket', tie: '#26303d', glasses: true};
const SELLER: Look = {id: 'seller', shirt: '#8d7f6c', shirt2: '#c9bba4', pants: '#5a4636', skin: '#c98f62', hair: 'flat', hairCol: '#2a2423', top: 'jacket', beard: '#2a2423'};
const OLD: Look = {id: 'old', shirt: '#7a8590', shirt2: '#e6e8ea', pants: '#4a4f5a', skin: '#f3d3b1', hair: 'flat', hairCol: '#e8e8ee', top: 'jacket', glasses: true};
const CASHIER: Look = {id: 'cashier', shirt: '#ffffff', shirt2: '#20c6dc', pants: '#3a4566', skin: '#f6dfc4', hair: 'ponytail', hairCol: '#c8963f', top: 'jacket', logo: '#20c6dc'};
const BUSMAN: Look = {id: 'busman', shirt: '#3a4566', shirt2: '#e6e8ea', pants: '#2b313b', skin: '#e9bd94', hair: 'flat', hairCol: '#5a4636', top: 'jacket', tie: '#20c6dc'};
const GIRL: Look = {id: 'girl', shirt: '#f2a7c3', pants: '#3b6fd8', skin: '#c98f62', hair: 'bob', hairCol: '#2a2423', top: 'hoodie'};
const PAL = ['#f2f2ee', '#20c6dc', '#9aa3ad', '#3a4566', '#2f6f8a', '#cfd5dc'];
const calm = (L: Look, i: number): Look => ({...L, shirt: PAL[i % PAL.length] === '#2f6fb3' ? '#9aa3ad' : PAL[i % PAL.length], logo: PAL[(i + 2) % PAL.length], pants: ['#3a4566', '#2b313b', '#5a6270'][i % 3]});
const TIMES = ['12 YRS', '3 YRS', '28 YRS', '1 WK', '7 YRS', '19 YRS', '2 MTH', '41 YRS', '5 YRS', '9 DAYS', '33 YRS', '14 YRS'];
const CROWD = crowdLooks(16, 77, ['#2f6fb3']).map((L, i) => ({...calm(L, i), wrist: TIMES[i % TIMES.length]}));
const KIDS = crowdLooks(10, 91, ['#2f6fb3']).map((L, i) => ({...calm(L, i + 2), wrist: TIMES[(i + 5) % TIMES.length]}));

// ---------------------------------------------------------------- wrist camera helpers (band positions measured from the arm pose, see WristLab)
const L2W = (p: number[], ry: number, v: number[], s = 1) => [p[0] + (v[0] * Math.cos(ry) + v[2] * Math.sin(ry)) * s, p[1] + v[1] * s, p[2] + (-v[0] * Math.sin(ry) + v[2] * Math.cos(ry)) * s];
const CHECK: Pose = {armL: [-1.45, 0.75], headTurn: 0.5, lookUp: -0.25};
const PAY: Pose = {armL: [-1.75, 0]};
const BAND = {hang: [-1.5, 2.48, 0], check: [-0.53, 3.78, 1.03], pay: [-1.5, 4.15, 1.4]};
const CAMOFF = {hang: [-1.2, 2.95, 4.7], check: [-0.1, 6.9, 3.5], pay: [-1.0, 7.4, 3.9]};
type WK = keyof typeof BAND;
const wristCam = (mood: Shot['mood'], p: number[], ry: number, k: WK, s = 1, fov = 32, o: Partial<Shot> = {}): Omit<Shot, 't0' | 't1'> => {
  const look = L2W(p, ry, BAND[k], s), from = L2W(p, ry, CAMOFF[k], s), to = from.map((v, i) => v + (look[i] - v) * 0.12);
  return {mood, from, to, look, fov, focus: Math.hypot(...from.map((v, i) => v - look[i])), ap: 0.0012, sc: [look[0], 0, look[2]], sr: 20, ...o};
};
const mv = (mood: Shot['mood'], from: number[], to: number[], look: number[], fov: number, o: Partial<Shot> = {}): Omit<Shot, 't0' | 't1'> => {
  const d0 = Math.hypot(...from.map((v, i) => v - look[i]));
  return {mood, from, to, look, fov, focus: d0, ap: d0 < 9 ? 0.0009 : d0 < 16 ? 0.0004 : d0 < 30 ? 0.00014 : 0, sc: [look[0], 0, look[2]], sr: Math.min(260, Math.max(40, d0 * 2.4)), ...o};
};

// ---------------------------------------------------------------- places
const TOWN0 = [-24, 0.4, 140], KIOSK = [-22, 0.4, 112], KID = [-19.6, 0.4, 112], BENCH = [-27, 0.4, 70];
const LEO_LAWN = [-176, 0, -40], STREET = [0, 0, 70], BUS = [27, 0.4, 60], PBENCH = [-110, 0, -150];
const RICH_P = [228, 58, -84], SELLER_P = [-10, 0, 291], MOM_P = add(WORK, [0, 0, -5]), BRO_P = [-19.2, 0.4, 26];
const SHOP_LEO = add(SHOP, [2.0, 0, 0.3]), FAM_DOOR = [-99, 0, 0];
const SCR_FIT = fitDistance(...LOBBY_SCREEN_SIZE, 46) + 3;
const lobbyCam = (o: Partial<Shot> = {}) => mv('hall', add(LOBBY, [0.5, 12.6, -24 + SCR_FIT + 1.5]), add(LOBBY, [0.4, 12.7, -24 + SCR_FIT]), add(LOBBY, [0, 13, -24]), 46, {sr: 40, bloom: 0.5, ...o});

// ---------------------------------------------------------------- shot list: [first word, scene, camera]
type Row = [number, string, Omit<Shot, 't0' | 't1'>];
const ROWS: Row[] = [
  [0, 'aerial', mv('town', [90, 170, 330], [80, 150, 280], [0, 60, -260], 50, {sr: 500})],
  [7, 'wristIntro', wristCam('town', TOWN0, Math.PI / 2, 'hang')],
  [11, 'pay', mv('town', [-21.5, 5.8, 103], [-21.4, 5.7, 104.2], [-21.2, 4.0, 111.5], 42)],
  [18, 'candy', mv('room', add(SHOP, [7.5, 6, -0.4]), add(SHOP, [7, 5.9, -0.6]), add(SHOP, [1.5, 4.4, -2.6]), 48)],
  [24, 'phone', mv('town', [18, 5.5, 108], [19, 5.4, 109.5], [29.4, 4.6, 120], 44)],
  [30, 'house', mv('town', [-150, 6, 62], [-151.5, 6, 60], [-180, 5, 42], 48)],
  [38, 'hill', mv('town', [212, 66, -64], [214, 65.6, -67], [228, 61.5, -84], 46)],
  [45, 'richWrist', wristCam('town', RICH_P, 2.6, 'hang')],
  [49, 'market', mv('town', [0, 14, 252], [0, 13, 258], [0, 5, 300], 54)],
  [58, 'sellMinute', wristCam('town', SELLER_P, 0, 'hang')],
  [63, 'zero', mv('town', [-15, 5, 63], [-16, 4.9, 64], [-26, 3.2, 70], 44)],
  [71, 'neverWake', mv('town', [-12, 6, 84], [-12.6, 6, 83], [-26, 3, 70], 48)],
  [76, 'rush', mv('town', [-16.5, 4.2, 48], [-16.8, 4.2, 50], [-22, 4, 80], 50)],
  [81, 'me', mv('town', [-150, 5, -6], [-150.5, 5, -9], [-152, 3.6, -26], 44)],
  [86, 'leoName', mv('town', [-166, 5.2, -38], [-167, 5.1, -38.2], [-176, 4.6, -40], 40)],
  [89, 'sixYears', wristCam('town', LEO_LAWN, Math.PI / 2, 'check')],
  [95, 'mom', mv('room', add(WORK, [3.8, 7.0, 4.5]), add(WORK, [3.5, 6.9, 4]), add(WORK, [0, 5.0, -5]), 46)],
  [103, 'momWeek', wristCam('room', MOM_P, 0, 'check')],
  [107, 'brother', mv('town', [-10, 4.5, 30], [-10.6, 4.4, 29.6], [-19.6, 3, 26], 44)],
  [117, 'birthday', mv('room', add(ROOM, [3, 6.5, 7]), add(ROOM, [2.6, 6.4, 6.2]), add(ROOM, [-0.5, 4.2, 0]), 46)],
  [126, 'gone', wristCam('room', ROOM, 0, 'check')],
  [131, 'symbol', wristCam('room', ROOM, 0, 'check', 1, 30)],
  [137, 'infinity', mv('room', add(ROOM, [0.3, 5, 4]), add(ROOM, [0.3, 5, 3.6]), add(ROOM, [0, 4.7, 0]), 40, {curve: 'crash', fov2: 30})],
  [138, 'buyCandy', mv('room', add(SHOP, [7, 6.2, 5]), add(SHOP, [6.4, 6.1, 4.4]), add(SHOP, [2, 4.3, -2.5]), 46)],
  [143, 'noChange', wristCam('room', SHOP_LEO, Math.PI, 'pay')],
  [147, 'buyTen', mv('room', add(SHOP, [1.5, 6.4, 1.4]), add(SHOP, [1.3, 6.2, 1.0]), add(SHOP, [-1, 3.9, -2.8]), 40)],
  [150, 'stillInf', mv('room', add(SHOP, [-2.2, 5.6, 0.6]), add(SHOP, [-2.0, 5.5, 0.2]), add(SHOP, [0, 4.6, -6]), 44, {bloom: 0.3})],
  [152, 'school', mv('town', [12, 6, -150], [12.6, 6, -148.6], [24, 4, -124], 50)],
  [160, 'lunch', mv('room', add(CAFE, [3, 7.5, -15.2]), add(CAFE, [3, 7.3, -14.8]), add(CAFE, [2, 3.5, -2]), 54)],
  [165, 'rent', mv('town', [-124, 6, 12], [-123, 6, 11], [-98, 4, 0], 46)],
  [168, 'street', mv('town', [0, 8, 112], [0, 7.6, 108], [0, 4, 70], 54)],
  [172, 'cried', mv('town', [-1.5, 5.4, 69], [-1.4, 5.3, 68.6], [1.2, 4.2, 61.5], 50)],
  [174, 'hugged', mv('town', [1.5, 5.4, 80], [1.3, 5.3, 79], [0, 4.2, 70.5], 44)],
  [177, 'strange', mv('town', [1.4, 5, 76.6], [1.3, 5, 76.2], [0, 4.6, 70.6], 40)],
  [182, 'spent', mv('town', [-21.5, 5.8, 103], [-21.4, 5.7, 104.2], [-21.2, 4.0, 111.5], 42)],
  [191, 'busStop', mv('town', [12, 5, 52], [12.8, 5, 52.6], [26, 3.5, 60], 46)],
  [200, 'knees', mv('town', [15, 4, 55], [15.6, 3.9, 55.6], [23, 2.6, 60], 44)],
  [205, 'park', mv('town', [-104, 4.5, -137], [-104.6, 4.4, -138], [-110, 3.2, -150], 42)],
  [217, 'notFree', mv('town', [2.5, 6.5, 74], [2.3, 6.4, 73.4], [-0.4, 4, 71], 40)],
  [221, 'fromThem', mv('town', [18, 15, 98], [17, 14, 95], [0, 3, 66], 52)],
  [226, 'towerNight', mv('night', [30, 10, -190], [28, 12, -196], [0, 90, -360], 56)],
  [231, 'sneak', mv('night', [16, 6, -300], [15.4, 6, -301], [2, 8, -322], 50)],
  [235, 'counted', mv('night', [8, TOWER_H + 14, -290], [7, TOWER_H + 14, -294], [0, TOWER_H + 14, TOWER[2] + 23.2], 40)],
  [241, 'lobby', mv('hall', add(LOBBY, [8, 6, 30]), add(LOBBY, [7.4, 6.2, 28.6]), add(LOBBY, [0, 10, -24]), 52)],
  [248, 'infAcct', lobbyCam()],
  [250, 'paidBy', lobbyCam()],
  [256, 'newOwner', lobbyCam({curve: 'crash', fov2: 38})],
  [259, 'list', lobbyCam()],
  [267, 'mayor', lobbyCam()],
  [273, 'died', lobbyCam()],
  [277, 'chose', mv('hall', add(LOBBY, [2.8, 5, 3]), add(LOBBY, [2.7, 5, 3.4]), add(LOBBY, [2, 4.7, 8]), 40)],
  [283, 'basement', mv('hall', add(BASE, [12, 7, 12]), add(BASE, [11, 6.8, 11]), add(BASE, [0, 5, -4]), 54)],
  [290, 'wires', mv('hall', add(BASE, [9, 3, 6]), add(BASE, [8.6, 3.2, 5.6]), add(BASE, [0, 6, -6]), 58)],
  [294, 'lever', mv('hall', add(BASE, [2.5, 6.4, 9.2]), add(BASE, [2.3, 6.3, 8.8]), add(BASE, [0, 5.6, 6.2]), 40)],
  [299, 'click', mv('hall', add(BASE, [7, 6.2, 10.5]), add(BASE, [6.8, 6.1, 10.2]), add(BASE, [1.2, 4.8, 7.2]), 46, {impacts: [[0.4, 0.8]]})],
  [301, 'reset', mv('night', [40, 150, -150], [38, 152, -160], [0, 205, -360], 50)],
  [306, 'allHands', mv('night', [10, 6, -206], [9.5, 6, -208], [0, 4, -226], 50)],
  [312, 'fifty', wristCam('night', [-3, 0, -216], 0.3, 'check')],
  [314, 'sameTime', mv('night', [26, 16, -192], [24, 15, -196], [0, 4, -228], 52)],
  [323, 'exceptMe', mv('night', [6, 5, -200], [5.6, 5, -201], [2, 4.4, -214], 42)],
  [326, 'tenSec', wristCam('night', [2, 0, -214], 0, 'check')],
  [331, 'nine', wristCam('night', [2, 0, -214], 0, 'check', 1, 28)],
];
export const SHOTS: (Shot & {scene: string})[] = ROWS.map(([wi, scene, c], k) => ({...c, scene, t0: ws(wi), t1: k + 1 < ROWS.length ? ws(ROWS[k + 1][0]) : DURATION} as Shot & {scene: string}));
const shotAt = (t: number) => SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1];
const T0 = Object.fromEntries(SHOTS.map((s) => [s.scene, s.t0])) as Record<string, number>;
SCREENS.push(['time tower screen', T_SCREEN, ...T_SCREEN_SIZE, 'TimeHand'], ['lobby giant screen', LOBBY_SCREEN, ...LOBBY_SCREEN_SIZE, 'TimeHand']);
export const SHOT_PROBLEMS = checkShots(SHOTS, 'TimeHand');

// ---------------------------------------------------------------- captions
const EMPH = new Set(['Infinity.', 'Click!', 'Fifty', 'Eight.']);
const CAPTION_WORDS: Word[] = WJS.map((x) => [x.w, x.s, EMPH.has(x.w)] as Word);

// ---------------------------------------------------------------- screens
const HDR = '#20c6dc', FTR = '#e6e8ea';
const SCR_COUNT = storyScreen('th-count', 'TIME TOWER', [['SECONDS COUNTED', 70, '#ffffff'], ['8,640,000', 120, '#5ff0ff', 30]], false, 'TICKFORD', HDR, FTR);
const SCR_ACCT = storyScreen('th-acct', 'ACCOUNT', [['INFINITE', 130, '#5ff0ff', 30], ['ACCOUNT', 110, '#ffffff']], false, 'TIME TOWER', HDR, FTR);
const SCR_PAID = storyScreen('th-paid', 'ACCOUNT', [['PAID BY', 96, '#ffffff'], ['EVERY HAND', 110, '#5ff0ff', 26], ['IN TOWN', 96, '#ffffff']], false, 'TIME TOWER', HDR, FTR);
const SCR_OWNER = storyScreen('th-owner', 'NEW OWNER', [['LEO', 200, '#5ff0ff', 40]], false, 'AGE 13', HDR, FTR);
const SCR_LIST = storyScreen('th-list', 'OLD OWNERS', [['M. HALE  1961', 62, '#cfd5dc'], ['R. VOSS  1984', 62, '#cfd5dc'], ['J. KANE  2003', 62, '#cfd5dc'], ['MAYOR GRANT  2019', 62, '#ffffff']], false, 'TIME TOWER', HDR, FTR);
const SCR_MAYOR = storyScreen('th-mayor', 'OLD OWNERS', [['J. KANE  2003', 62, '#7a8590'], ['MAYOR GRANT', 104, '#5ff0ff', 26], ['2019 - NOW', 70, '#ffffff']], false, 'LAST OWNER', HDR, FTR);
const SCR_DIED = storyScreen('th-died', 'OLD OWNERS', [['MAYOR GRANT', 104, '#ffffff'], ['EXPIRED', 120, '#ff5468', 30], ['LAST NIGHT', 70, '#ffffff']], true, 'NEXT OWNER: LEO');

const EXTRAS: [string, number, number, number, boolean][] = [
  ['phone', 25, 132, Math.PI, true], ['phone', 21.5, 140, 0, true],
  ['house', -156, 24, Math.PI, true],
  ['hill', 236, -94, 2.4, false], ['hill', 220, -98, 1.0, false],
  ['park', -122, -172, 0.5, true], ['park', -98, -180, -1.0, true], ['park', -116, -194, 0, false],
  ['busStop', 23.5, 40, 0, true], ['busStop', 21.5, 80, Math.PI, true],
  ['brother', -24, 12, 0, true], ['brother', -21.5, 42, Math.PI, true],
  ['me', -126, -38, -1.5, false],
  ['zero', -22, 52, 0, true],
];
// ---------------------------------------------------------------- the scene for the current shot
const Scene: React.FC<{t: number}> = ({t}) => {
  const s = shotAt(t), sc = s.scene, u = t - s.t0, d = s.t1 - s.t0, k = ease(clamp(u / d));
  const at = (...n: string[]) => n.includes(sc);
  const night = s.mood === 'night', town = s.mood === 'town' || night;
  // Leo's wrist through the story
  const leoWrist = t < T0.gone ? '6 YRS' : t < T0.symbol ? ' ' : at('symbol') ? (u > d * 0.45 || Math.sin(u * 40) > 0.3 ? '∞' : ' ')
    : t < T0.click + 0.25 ? '∞' : t < T0.nine ? '0:10' : t < WJS[WJS.length - 1].s ? '0:09' : '0:08';
  const leoRed = t >= T0.click + 0.25;
  const L = {...LEO, wrist: leoWrist, wristRed: leoRed, id: `leo-${leoWrist}-${leoRed}`};
  const reset = t >= T0.reset;
  const crowdL = (i: number) => reset ? {...CROWD[i], wrist: '50 YRS', id: `${CROWD[i].id}-50`} : CROWD[i];
  const towerScreen = night && t >= T0.reset ? storyScreen('th-50', 'TIME TOWER', [['EVERY HAND', 90, '#ffffff'], ['50 YEARS', 140, '#5ff0ff', 30]], false, 'RESET', HDR, FTR) : SCR_COUNT;
  const lobbyScr = at('lobby', 'infAcct') ? SCR_ACCT : at('paidBy') ? SCR_PAID : at('newOwner', 'chose') ? SCR_OWNER : at('list') ? SCR_LIST : at('mayor') ? SCR_MAYOR : at('died') ? SCR_DIED : SCR_ACCT;
  const clock = at('counted') ? 9 + u * 3 : at('reset') ? 1 + u * 30 : 10.15;
  const flash = at('click') && t > WJS[300].s ? Math.max(0, 1 - (t - WJS[300].s) * 2) : 0;
  return <AvatarClock.Provider value={t}>
    <Rig shot={s} t={t} />
    {town && <BlueSky night={night} />}
    <TimeTown night={night} visible={town} screen={towerScreen} clock={clock} />
    {at('candy', 'buyCandy', 'noChange', 'buyTen', 'stillInf') && <CandyShop />}
    {at('birthday', 'gone', 'symbol', 'infinity') && <LeoRoom />}
    {at('lunch') && <Cafeteria />}
    {at('mom', 'momWeek') && <Workshop clock={8 + u * 6} />}
    {at('lobby', 'infAcct', 'paidBy', 'newOwner', 'list', 'mayor', 'died', 'chose') && <Lobby screen={lobbyScr} />}
    {at('basement', 'wires', 'lever', 'pull', 'click') && <Basement t={t} lever={at('click') ? clamp((t - WJS[300].s + 0.1) / 0.15) : 0} flash={flash} />}

    {/* traffic on the avenue (day) */}
    {s.mood === 'town' && at('aerial', 'pay', 'phone', 'neverWake', 'rush', 'spent', 'busStop', 'knees', 'school') &&
      [[4.5, 160, -14, '#e23b3b'], [-4.5, -40, 12, '#f2f2f2'], [12, 60, -10, '#3b6fd8'], [-12, 10, 16, '#2b313b'], [4.5, -120, -12, '#9aa3ad']].map(([x, z0, v, c], i) =>
        <Car key={i} p={[x as number, 0, (z0 as number) + (v as number) * t % 300]} col={c as string} back={(v as number) > 0} />)}

    {/* ---- the rule + world tour */}
    {at('wristIntro') && <Avatar L={CROWD[0]} position={P(TOWN0)} rotY={Math.PI / 2} face="smile" />}
    {at('pay', 'spent') && <>
      <Scanner p={P(KIOSK)} rot={Math.PI / 2} glow={0.5 + 0.5 * Math.sin(t * 8)} />
      <Avatar L={at('spent') ? L : {...KIDS[0], wrist: u > d * 0.5 ? '13 DAYS' : '14 DAYS', id: `kid0-${u > d * 0.5}`}} position={P(KID)} rotY={-Math.PI / 2} pose={PAY} face="smile" />
      {at('spent') && <Avatar L={{...CROWD[3], wrist: u > d * 0.5 ? '1 DAY' : '1 WK', wristRed: u > d * 0.5, id: `c3-${u > d * 0.5}`}} position={[-24, 0.4, 126]} rotY={2.6} face={u > d * 0.5 ? 'scream' : 'laugh'} />}
    </>}
    {at('candy') && <>
      <Avatar L={{...CROWD[1], wrist: u > d * 0.5 ? '50 MIN' : '1 HR', id: `c1-${u > d * 0.5}`}} position={P(SHOP_LEO)} rotY={Math.PI} pose={PAY} />
      <Avatar L={CASHIER} position={P(add(SHOP, [0, 0, -6]))} face="smile" />
      <CandyBar p={P(add(SHOP, [1.2, 3.85, -2.4]))} />
    </>}
    {at('phone') && <>
      <Board p={[29.5, 5.2, 120]} item="NEW PHONE" price="2 YEARS" rot={-Math.PI / 2} w={6} />
      {[-4, 4].map((dz) => <Phone key={dz} p={[29.3, 2.6, 120 + dz]} rot={-Math.PI / 2} />)}
      <Avatar L={CROWD[5]} position={[24, 0.4, 111]} rotY={-Math.PI / 2 - 0.5} face="shock" />
    </>}
    {at('house') && <><SaleSign p={[-174, 0, 46]} rot={Math.PI / 2} /><Avatar L={CROWD[7]} position={[-160, 0, 48]} rotY={-1.9} face="worried" /></>}
    {at('hill', 'richWrist') && <Avatar L={{...RICH, wrist: '500 YRS'}} position={P(RICH_P)} rotY={2.6} face="grin" />}
    {at('market', 'sellMinute') && <>
      {Array.from({length: 8}, (_, i) => { const x = MARKET[0] - 70 + i * 20, z = MARKET[2] + (i % 2 ? 12 : -12);
        return <group key={i}>
          <Board p={[x, 10.4, z - 2.4]} rot={Math.PI} item={['1 MINUTE', '1 HOUR', '10 MIN', '1 DAY'][i % 4]} price={['BREAD', 'SHOES', 'MILK', 'RENT'][i % 4]} w={4} />
          {i !== 3 && <Avatar L={{...CROWD[(i + 4) % 16], id: `ms${i}`}} position={[x, 0, z + 3]} rotY={Math.PI} face={i % 2 ? 'worried' : 'cry'} />}
        </group>; })}
      <Avatar L={{...SELLER, wrist: at('sellMinute') && u > d * 0.5 ? '1:59' : '2 HRS', id: `seller-${at('sellMinute') && u > d * 0.5}`}} position={P(SELLER_P)} rotY={0} face="worried" />
      <Scanner p={[-10, 0, 292.5]} rot={Math.PI} />
      {[0, 1, 2, 3, 4, 5].map((i) => { const ry = Math.PI * (i % 2 ? 0.9 : 1.1); return <Avatar key={i} L={KIDS[i + 1]} position={P(walkTo([-50 + i * 18, 0, 280 - (i % 2) * 4], ry, u, 0.75))} rotY={ry} pose={{walk: t * 0.75 + i}} />; })}
    </>}
    {at('zero', 'neverWake') && <>
      <Bench p={P(BENCH)} rot={Math.PI / 2} />
      <Avatar L={{...OLD, wrist: '0:00', wristRed: true}} position={P(add(BENCH, [0.4, 0.3, 0]))} rotY={Math.PI / 2} pose={{sit: true, headTilt: 0.35, lean: 0.25}} face="sleep" />
      {at('neverWake') && [0, 1, 2].map((i) => <Avatar key={i} L={CROWD[8 + i]} position={P(walkTo([-20.5 - (i % 2) * 2, 0.4, 70 - i * 6], Math.PI, u, 0.9))} rotY={Math.PI} pose={{walk: t * 0.9 + i}} face="worried" />)}
    </>}
    {at('rush') && [0, 1, 2, 3, 4].map((i) => <Avatar key={i} L={CROWD[i + 2]} position={P(walkTo([-20.5 - (i % 3) * 2.6, 0.4, 96 - i * 7], Math.PI, u, 1.3, 1))} rotY={Math.PI} pose={{walk: t * 1.3 + i * 0.3, stride: 1, lean: 0.2}} face="determined" />)}

    {/* ---- Leo */}
    {at('me') && <Avatar L={L} position={P(walkTo([-152, 0, -32], 0, u, 0.8))} rotY={0} pose={{walk: t * 0.8}} face="grin" />}
    {at('leoName', 'sixYears') && <Avatar L={L} position={P(LEO_LAWN)} rotY={Math.PI / 2} pose={at('sixYears') ? CHECK : {}} face={at('sixYears') ? 'worried' : 'laugh'} />}
    {at('mom', 'momWeek') && <Avatar L={{...MOM, wrist: at('momWeek') ? '1 WK' : '3 YRS', id: `mom-${at('momWeek')}`}} position={P(MOM_P)} rotY={0}
      pose={at('mom') ? {armL: [-1.15, 0.1], armR: [-1.15, -0.1], lean: 0.15} : CHECK} face={at('mom') ? 'determined' : 'smile'} />}
    {at('brother') && <><IceCreamCart p={P(ICE_CREAM)} rot={Math.PI / 2} /><Avatar L={{...BRO, wrist: '2 HRS'}} position={P(BRO_P)} rotY={Math.PI / 2} scale={0.72} pose={CHECK} face="worried" /></>}
    {at('birthday', 'gone', 'symbol', 'infinity') && <>
      <Avatar L={L} position={P(ROOM)} rotY={0} pose={at('infinity') ? {} : CHECK} face={at('infinity') ? 'scream' : at('gone', 'symbol') ? 'shock' : 'laugh'} />
      <Cake p={P(add(ROOM, [7, 3.6, -6]))} candles={13} t={t} s={0.7} />
    </>}
    {at('buyCandy', 'noChange', 'buyTen', 'stillInf') && <>
      <Avatar L={L} position={P(SHOP_LEO)} rotY={Math.PI} pose={at('buyCandy', 'noChange') ? PAY : {}} face="laugh" />
      <Avatar L={CASHIER} position={P(add(SHOP, [0, 0, -6]))} face={at('stillInf') ? 'scream' : 'smile'} sweat={at('stillInf')} />
      {(at('buyTen', 'stillInf') ? Array.from({length: 10}, (_, i) => i) : [0]).map((i) => <CandyBar key={i} p={P(add(SHOP, [-1 + (i % 3) * 0.4 - 0.4, 3.85 + Math.floor(i / 3) * 0.17, -2.6 + (i % 2) * 0.3]))} rot={i * 0.4} />)}
    </>}
    {at('school') && <>
      <Avatar L={L} position={P(walkTo([24, 0.4, -126], Math.PI, u, 0.8))} rotY={Math.PI} pose={{walk: t * 0.8}} face="laugh" />
      {KIDS.slice(0, 8).map((K, i) => <Avatar key={i} L={K} position={P(walkTo([21.5 + (i % 3) * 2.6, 0.4, -121 + Math.floor(i / 3) * 4], Math.PI, u, 0.8))} rotY={Math.PI} pose={{walk: t * 0.8 + i * 0.2, cheer: i % 3 === 0 ? 0.6 : 0}} face="laugh" />)}
    </>}
    {at('lunch') && <>
      <Scanner p={P(add(CAFE, [4, 0, -12.6]))} />
      <Avatar L={L} position={P(add(CAFE, [4, 0, -10.6]))} rotY={Math.PI} pose={PAY} face="laugh" />
      {KIDS.map((K, i) => <Avatar key={i} L={K} position={P(add(CAFE, [-12 + (i % 5) * 6 + (i > 4 ? 3 : 0), 0, i > 4 ? -1 : -6]))} rotY={Math.PI * 0.95 + (i % 3 - 1) * 0.25} pose={{cheer: 1}} face="laugh" phase={i} />)}
    </>}
    {at('rent') && <>
      <Scanner p={[-97.5, 0, 4]} rot={-Math.PI / 2} />
      <Avatar L={L} position={[-101.5, 0, 4]} rotY={Math.PI / 2} pose={PAY} face="laugh" />
      <Avatar L={{...MOM, id: 'mom2', shirt: '#cfd5dc', wrist: '9 YRS'}} position={[-99, 0, -2]} rotY={-Math.PI / 2} pose={{cheer: 1}} face="laugh" />
      <Avatar L={{...CROWD[11]}} position={[-99, 0, -5.5]} rotY={-Math.PI / 2} pose={{cheer: 0.7}} face="laugh" />
    </>}
    {at('street', 'cried', 'hugged', 'strange', 'notFree', 'fromThem') && <>
      <Avatar L={L} position={P(STREET)} rotY={0} pose={at('notFree', 'fromThem') ? CHECK : at('street') ? {cheer: 0.7} : {}} face={at('strange', 'notFree', 'fromThem') ? 'worried' : 'laugh'} />
      {CROWD.slice(0, at('street', 'fromThem') ? 16 : 8).map((C, i) => { const a = (i / 16) * Math.PI * 2 + 0.2, rr = (at('hugged') && i < 3) ? 2.6 : 7 + (i % 3) * 3.5;
        const p = [STREET[0] + Math.sin(a) * rr, 0, STREET[2] + Math.cos(a) * rr * (at('cried', 'hugged', 'strange', 'notFree') ? -1 : 1)];
        if (at('cried', 'hugged', 'strange', 'notFree') && p[2] > 70 + 2 && !(at('hugged') && i < 3)) return null;
        if (at('fromThem') && p[2] > STREET[2] + 2 && p[0] > STREET[0] - 3) return null;
        if (at('hugged') && i < 3) { if (i === 2) return null; p[0] = STREET[0] + (i ? 1.9 : -1.9); p[2] = STREET[2] + 0.5; }
        const face = at('cried') && i % 3 === 0 ? 'cry' : at('fromThem') ? 'worried' : 'laugh';
        const ry = Math.atan2(STREET[0] - p[0], STREET[2] - p[2]);
        return <Avatar key={i} L={C} position={P(p)} rotY={ry} pose={at('hugged') && i < 2 ? (i ? {armL: [-1.45, -0.95], armR: [-1.2, 0.1]} : {armL: [-1.2, -0.1], armR: [-1.45, 0.95]}) : at('street') ? {cheer: i % 2 ? 1 : 0.5} : {}} face={face} phase={i} />; })}
      {at('street') && <Confetti p={P(add(STREET, [0, 4, 0]))} t={t} t0={T0.street} w={24} h={16} n={200} />}
      {at('fromThem') && CROWD.map((C, i) => { const a = (i / 16) * Math.PI * 2 + 0.2, rr = 7 + (i % 3) * 3.5, p = [STREET[0] + Math.sin(a) * rr, 0, STREET[2] + Math.cos(a) * rr];
        const ry = Math.atan2(STREET[0] - p[0], STREET[2] - p[2]);
        return <Beam key={i} a={L2W(p, ry, BAND.hang)} b={L2W(STREET, 0, BAND.check)} k={clamp(0.25 + u / (d * 0.5) - i * 0.02)} />; })}
    </>}
    {at('busStop', 'knees') && <>
      <BusShelter p={P(BUS)} rot={-Math.PI / 2} />
      <Avatar L={{...BUSMAN, wrist: (at('knees') || u > d * 0.55) ? '2 YRS' : '4 YRS', wristRed: at('knees') || u > d * 0.55, id: `bus-${at('knees') || u > d * 0.55}`}}
        position={at('knees') ? [23.5, -1.1 + 0.4, 60] : [27.0, 0.7, 60]} rotY={-Math.PI / 2} pose={at('knees') ? {sit: true, lean: 0.45, headTilt: 0.2} : {sit: true}}
        face={at('knees') ? 'cry' : u > d * 0.55 ? 'scream' : 'worried'} />
    </>}
    {at('park') && <><Bench p={P(PBENCH)} /><Avatar L={{...GIRL, wrist: u > d * 0.45 ? '1 HR' : '1 WK', wristRed: u > d * 0.45, id: `girl-${u > d * 0.45}`}}
      position={P(add(PBENCH, [0.5, 0.3, 0.35]))} rotY={0} pose={{sit: true, armL: u > d * 0.45 ? [-1.25, 0.2] : undefined}} face={u > d * 0.45 ? 'scream' : 'laugh'} /></>}

    {/* ---- the tower at night */}
    {at('sneak') && <Avatar L={L} position={P(walkTo([7, 0, -312], Math.atan2(-6, -10), u, 0.7, 0.4))} rotY={Math.atan2(-6, -10)} pose={{lean: 0.25, walk: t * 0.7, stride: 0.4, headTurn: Math.sin(t * 2) * 0.5}} face="worried" />}
    {at('lobby', 'chose') && <Avatar L={L} position={P(add(LOBBY, [2, 0, 8]))} rotY={Math.PI} face={at('chose') ? 'scream' : 'worried'} />}
    {at('chose') && <pointLight position={add(LOBBY, [2, 7, 0])} color="#ffe6cc" intensity={22} distance={16} decay={1.6} />}
    {at('chose') && <pointLight position={P(add(LOBBY, [2, 6, 4]))} color="#5ff0ff" intensity={5} distance={14} decay={1.6} />}
    {at('basement', 'click') && <Avatar L={L} position={P(add(BASE, [1.5, 0, 8.4]))} rotY={Math.PI} pose={at('click') ? {armR: [lerp(-2.3, -1.45, clamp((t - WJS[300].s) / 0.15)), 0.05]} : {}} face={at('click') ? 'shock' : 'determined'} />}
    {at('click') && t > WJS[300].s && <Pulse p={P(add(BASE, [0, 6, -6]))} t={t} t0={WJS[300].s} r={18} dur={0.6} />}

    {/* ---- the reset */}
    {at('allHands', 'fifty', 'sameTime', 'exceptMe', 'tenSec', 'nine') && CROWD.map((C, i) => {
      const p = [-15 + (i % 6) * 6 + (Math.floor(i / 6) % 2) * 3, 0, -231 + Math.floor(i / 6) * 4.2];
      return <Avatar key={i} L={crowdL(i)} position={P(p)} rotY={Math.PI * 0.1 + Math.sin(i) * 0.6} pose={at('allHands') ? CHECK : at('sameTime') ? {cheer: 1} : {cheer: i % 2 ? 0.6 : 0}} face="laugh" phase={i} />; })}
    {at('fifty') && <Avatar L={crowdL(4)} position={[-3, 0, -216]} rotY={0.3} pose={CHECK} face="laugh" />}
    {at('sameTime') && <Confetti p={P(add(PLAZA, [0, 6, 6]))} t={t} t0={T0.sameTime} w={30} h={18} n={240} />}
    {at('exceptMe', 'tenSec', 'nine') && <Avatar L={L} position={[2, 0, -214]} rotY={0} pose={at('exceptMe') ? {} : CHECK} face={at('nine') ? 'scream' : 'scream'} sweat={at('tenSec', 'nine')} />}
    {/* background people so no street shot is empty: [scene, x, z, rotY, walking] */}
    {EXTRAS.filter((x) => x[0] === sc).map(([, x, z, ry, walk], i) => <Avatar key={`ex${i}`} L={CROWD[(i * 5 + 3) % 16]} position={P(walkTo([x as number, sc === 'hill' ? 58 : (Math.abs(x as number) > 18 && Math.abs(x as number) < 31 ? 0.4 : 0), z as number], ry as number, walk ? u : 0, 0.85))}
      rotY={ry as number} pose={walk ? {walk: t * 0.85 + i} : {}} phase={i + 3} />)}
    <Dust t={t} />
  </AvatarClock.Provider>;
};

export const TimeHand: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{backgroundColor: '#8fd6f8'}}>
      <ThreeCanvas width={width} height={height} shadows camera={{fov: 50, near: 0.3, far: 12000}}>
        <Scene t={t} />
      </ThreeCanvas>
      <Captions words={CAPTION_WORDS} t={t} />
    </AbsoluteFill>
  );
};
