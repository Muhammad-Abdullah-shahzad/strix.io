import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {Rig, Dust, Shot} from './Rig';
import {City, Sky, Car} from './Town';
import {storyScreen} from './City';
import {Room, ROOM, BED_TOP} from './Room';
import {Avatar, crowdLooks} from './Avatar';
import {Wheel, WHEEL, slotAngle, Bus, PoliceCar, WreckedCar, Pigeon, Flower, Ball, Letters} from './Props';
import {Fire, Smoke, Rain, StormCloud, Pulse, SpeedLines, Impact} from './FX';
import {SchoolFront, Classroom, Gym, SCHOOL_FRONT, CLASSROOM, GYM, STEP, DESKS} from './School';
import {MAX, MAILMAN, TEACHER, RAIN_GIRL, PIGEON_MAN, SISTER, BRUNO, COP, FLY_HERO} from './cast';

// Set check: one frame per new set / prop / effect. Render:
//   npx remotion render src/index.tsx SetLab out/setlab --sequence --frames=0-11 --image-format=jpeg --gl=angle --timeout=240000
const W = WHEEL.pos, HUB = [W[0], WHEEL.hubY, W[2]];
const STAGE = [W[0], 2.4, W[2] + 26];
const S = (mood: Shot['mood'], from: number[], look: number[], fov: number, sc: number[], sr: number, focus = 0, ap = 0): Shot =>
  ({t0: 0, t1: 1, mood, from, to: from, look, fov, focus: focus || 20, ap, sc, sr});
const add = (a: number[], b: number[]) => a.map((v, i) => v + b[i]);
const POOL = crowdLooks(26, 5);
const SPIN = storyScreen('spin', 'POWER DAY', [['MAX', 150, '#62f0ff', 40], ['SPIN THE WHEEL!', 86, '#ffffff']], false, 'AGE 13 TODAY');
const ZERO = storyScreen('zero', 'ALERT', [['SLOT ZERO', 150, '#ff5468', 40], ['ACTIVATED', 110, '#ffffff']], true, 'POWERS SWITCHING OFF');
const FRAMES: Shot[] = [
  S('day', [6, 24, W[2] + 120], add(HUB, [0, -8, 0]), 50, [0, 0, W[2] + 40], 140),
  S('day', [3, HUB[1] + 30, W[2] + 34], add(HUB, [0, WHEEL.R - 4, 0]), 34, [0, 0, W[2]], 80),
  S('night', [5, HUB[1] + 16, W[2] + 14], add(HUB, [0, 19, 0.8]), 30, [0, 0, W[2]], 80),
  S('day', [-14, 7, 64], [-24, 7, 40], 46, [-24, 0, 40], 60, 24, 0.00005),
  S('day', [-8, 5, 92], [-23, 4, 64], 44, [-24, 0, 66], 60, 30, 0.00003),
  S('night', [6, 8, 110], [-2, 12, 60], 52, [0, 0, 70], 90, 50, 0),
  S('night', [10, 5, 82], [-2, 6, 66], 40, [0, 0, 66], 60, 16, 0.0001),
  S('day', add(SCHOOL_FRONT, [16, 9, 78]), add(SCHOOL_FRONT, [0, 12, 10]), 50, add(SCHOOL_FRONT, [0, 0, 20]), 90),
  S('indoor', add(CLASSROOM, [16, 9, 13]), add(CLASSROOM, [-2, 4, -6]), 50, CLASSROOM, 40, 18, 0.00004),
  S('indoor', add(GYM, [26, 8, 22]), add(GYM, [0, 5, 0]), 50, GYM, 60, 28, 0.00003),
  S('night', [10, 18, W[2] + 150], add(HUB, [0, -2, 0]), 46, [0, 0, W[2] + 40], 160),
  S('day', [-14, 5, 52], [-24, 8, 30], 50, [-24, 0, 30], 60),
];

const Scene: React.FC<{f: number}> = ({f}) => {
  const shot = FRAMES[f] ?? FRAMES[0], t = 2.4 + f * 0.37, night = shot.mood === 'night', indoor = shot.mood === 'indoor';
  const city = f <= 6 || f >= 10;
  return <>
    <Rig shot={shot} t={0.5} />
    <Sky night={night} />
    <City night={night} visible={city && !indoor} screen={f === 10 ? ZERO : SPIN} />
    {(f <= 2 || f === 10) && <Wheel angle={f === 0 ? 0.6 : slotAngle(0)} t={t} night={night} panel={f === 2 ? 1 : 0} screen="b" lever={f === 0 ? 1 : 0} ladder={night} />}
    {f === 0 && <>
      <Avatar L={MAX} position={add(STAGE, [3.5, 0, -4]) as any} rotY={Math.PI * 0.85} pose={{armR: [-1.8, 0.2]}} face="worried" />
      {POOL.slice(0, 24).map((L, i) => <Avatar key={i} L={L} position={[-27 + (i % 12) * 4.6, 0, W[2] + 52 + Math.floor(i / 12) * 5]} rotY={Math.PI} pose={{cheer: i % 3 === 0 ? 1 : 0, lookUp: 0.3}} />)}
    </>}
    {f === 2 && <Avatar L={MAX} position={add(STAGE, [-2, 0, -12]) as any} rotY={Math.PI} face="shock" pose={{lookUp: 0.6}} />}
    {f === 3 && <>
      <Avatar L={MAILMAN} position={[-24, 9, 40]} rotY={1.2} pose={{fly: 1}} face="grin" />
      <Letters p={[-24, 8, 40]} t={t} n={10} r={4} />
      <SpeedLines p={[-24, 8.5, 40]} t={t} />
      <Avatar L={PIGEON_MAN} position={[-27, 0.4, 32]} rotY={0.6} face="worried" pose={{armR: [-1.2, 0.3]}} />
      {[[-25, 0.4, 31, 1], [-28.5, 0.4, 30, -1], [-26, 4.4, 30.2, 0.5], [-24.2, 0.4, 33.2, 2]].map(([x, y, z, r], i) => <Pigeon key={i} p={[x, y, z]} rotY={r} talk={i % 2 === 0} flap={i === 2 ? 0.8 : 0} scale={1.5} />)}
    </>}
    {f === 4 && <>
      <Avatar L={TEACHER} position={[-28, 0.4, 62]} rotY={0.5} opacity={0.35} face="smile" />
      <Avatar L={SISTER} position={[-23, 0.4, 66]} rotY={0.3} scale={0.8} face="grin" pose={{armL: [-1.4, -0.2], armR: [-1.4, 0.2]}}>
        <Flower p={[-1.5, 2.6, 1.9]} grow={1} col="#ff5a8a" rot={[1.2, 0, 0.2]} /><Flower p={[1.5, 2.6, 1.9]} grow={1} col="#ffd23f" rot={[1.2, 0, -0.2]} />
        <Flower p={[-1.2, 2.5, 2.1]} grow={0.8} col="#8a5cf6" rot={[1.0, 0, 0.5]} />
      </Avatar>
      <Avatar L={RAIN_GIRL} position={[-19, 0.4, 60]} rotY={-0.2} pose={{cheer: 1}} aura="#ffe28a" face="grin" />
    </>}
    {(f === 5 || f === 6) && <>
      <Avatar L={BRUNO} position={[-2, 0, 60]} rotY={0.15} scale={2.3} pose={{lift: f === 5 ? 1 : 0.9}} face={f === 6 ? 'shock' : 'grin'}>
        <Fire p={[-1.5, 6.2, 0]} t={t} size={2.4} power={f === 6 ? 0 : 1} /><Fire p={[1.5, 6.2, 0]} t={t + 0.3} size={2.4} power={f === 6 ? 0 : 1} />
      </Avatar>
      <Bus p={[-2, 19.5, 60]} rot={[0, Math.PI / 2, 0.08]} />
      {f === 6 && <><Smoke p={[-5, 13, 60]} t={1} t0={0.6} size={4} /><Smoke p={[1, 13, 60]} t={1} t0={0.6} size={4} /><Pulse p={[2, 0, 66]} t={1} t0={0.7} r={16} /></>}
      <WreckedCar p={[12, 1.6, 74]} col="#19c3c9" rotY={0.5} /><WreckedCar p={[-14, 2.2, 52]} col="#ffd23f" roll={Math.PI} rotY={-0.3} />
      <PoliceCar p={[10, 0, 94]} t={t} rotY={0.6} /><PoliceCar p={[-12, 0, 98]} t={t + 0.2} rotY={-0.5} />
      <Avatar L={MAX} position={f === 5 ? [3, 0, 86] : [2, 0, 66]} rotY={Math.PI} pose={f === 5 ? {walk: 0.3, stride: 1} : {armR: [-1.6, 0.1]}} />
      <Avatar L={FLY_HERO} position={[14, 16, 66]} rotY={-0.8} pose={{fly: 0.8}} face="worried" />
      <Avatar L={COP} position={[-8, 0, 92]} rotY={Math.PI * 0.9} face="worried" pose={{armR: [-1.5, 0.1]}} />
      <Impact p={[-2, 0, 60]} t={1} t0={0.4} />
    </>}
    {f === 7 && <>
      <SchoolFront />
      {[[-14, 20, 14, 0.6], [10, 26, 12, -0.4], [-30, 16, 16, 0.9], [28, 22, 18, -0.6]].map(([x, y, z, r], i) => <Avatar key={i} L={POOL[i * 3]} position={add(SCHOOL_FRONT, [x, y, z + 12]) as any} rotY={Math.PI + r} pose={{fly: 1}} />)}
      <Avatar L={MAX} position={add(SCHOOL_FRONT, [4, STEP.h * 4, STEP.z0 - STEP.d * 3.5]) as any} rotY={Math.PI} pose={{walk: 0.2}} face="neutral" />
    </>}
    {f === 8 && <>
      <Classroom />
      <Avatar L={TEACHER} position={add(CLASSROOM, [-4, 0, -11.5]) as any} rotY={0.3} pose={{point: 1}} opacity={1} face="smile" />
      {DESKS.map(([x, z], i) => <Avatar key={i} L={i === 5 ? MAX : POOL[i + 2]} position={add(CLASSROOM, [x, 1.9, z + 1.4]) as any} rotY={Math.PI} pose={{sit: true, armL: [-1.4, 0], armR: [-1.4, 0]}} face={i === 5 ? 'neutral' : 'smile'} />)}
    </>}
    {f === 9 && <>
      <Gym />
      <Avatar L={POOL[4]} position={add(GYM, [-6, 0, -4]) as any} rotY={0.4} pose={{lift: 1}} face="grin" />
      <Car p={add(GYM, [-6, 7.6, -4]) as any} col="#ff5a6e" />
      <Car p={add(GYM, [8, 0, -8]) as any} col="#3ec7c2" />
      <Avatar L={MAX} position={add(GYM, [10, 0, 6]) as any} rotY={-0.6} pose={{armR: [-1.6, 0.1], armL: [-1.6, -0.1]}} face="worried">
        <Ball p={[0, 3.9, 2.1]} />
      </Avatar>
    </>}
    {f === 11 && <>
      <StormCloud p={[-24, 26, 30]} scale={6} />
      <Rain p={[-24, 0, 30]} t={t} w={30} h={24} d={30} />
      <Avatar L={RAIN_GIRL} position={[-24, 0.4, 32]} rotY={0.4} pose={{cheer: 0.6}} face="worried" />
    </>}
    <Dust t={t} />
  </>;
};

export const SetLab: React.FC = () => {
  const f = useCurrentFrame(); const {width, height} = useVideoConfig();
  return <AbsoluteFill style={{backgroundColor: '#8fd6f8'}}>
    <ThreeCanvas width={width} height={height} shadows camera={{fov: 50, near: 1.5, far: 12000}}><Scene f={f} /></ThreeCanvas>
  </AbsoluteFill>;
};
