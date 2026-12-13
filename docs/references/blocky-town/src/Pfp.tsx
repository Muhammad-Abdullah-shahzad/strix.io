import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Rig, Shot} from './Rig';
import {City, Sky} from './Town';
import {storyScreen} from './City';
import {Avatar, Face} from './Avatar';
import {Wheel, WHEEL, slotAngle} from './Props';
import {MAX} from './cast';

// Channel profile picture (1080x1080, shown as a circle): the hero's face in front of the power wheel.
// Frame 0 = grin, day · 1 = shock, day · 2 = determined, night. Render:
//   npx remotion still src/index.tsx Pfp out/pfp_0.png --frame=0 --gl=angle
const W = WHEEL.pos;
const P0 = [-15.5, WHEEL.hubY + 3.5 - 4.72, W[2] + 10];                // Max floats in front of the plain coloured wedges (half way out from the hub, clear of the labels)
const HEAD = [P0[0], P0[1] + 4.72, P0[2]];
const V: {face: Face; sweat: boolean; night: boolean; turn: number; tilt: number}[] = [
  {face: 'grin', sweat: false, night: false, turn: 0.18, tilt: 0.06},
  {face: 'shock', sweat: true, night: false, turn: 0.12, tilt: -0.05},
  {face: 'determined', sweat: false, night: true, turn: 0.2, tilt: 0.0},
];
const SCR = storyScreen('pwDefault', 'POWER WHEEL LIVE', [['100 SLOTS', 150, '#62f0ff', 40], ['WHAT WILL YOU GET?', 70, '#ffffff']], false, 'SPIN AT 13');

export const Pfp: React.FC = () => {
  const f = useCurrentFrame(), {width, height} = useVideoConfig(), v = V[f] ?? V[0];
  const from = [HEAD[0] + 1.2, HEAD[1] + 0.5, HEAD[2] + 5.9];
  const shot: Shot = {t0: 0, t1: 1, mood: v.night ? 'night' : 'day', from, to: from, look: [HEAD[0] + 0.1, HEAD[1] - 0.2, HEAD[2]], fov: 30,
    focus: 6.0, ap: 0.0016, sc: [HEAD[0], 0, HEAD[2]], sr: 40, bloom: v.night ? 0.6 : 0.8};
  return (
    <AbsoluteFill style={{backgroundColor: '#8fd6f8'}}>
      <ThreeCanvas width={width} height={height} shadows camera={{fov: 30, near: 0.5, far: 12000}}>
        <Rig shot={shot} t={0.5} />
        <Sky night={v.night} />
        <City night={v.night} screen={SCR} banner="HAPPY POWER DAY" />
        <Wheel angle={slotAngle(0) + 1.9} t={0.3} night={v.night} />
        <pointLight position={[HEAD[0] + 2.5, HEAD[1] + 1.5, HEAD[2] + 4.5]} color="#fff1e2" intensity={v.night ? 40 : 14} distance={14} decay={2} />
        <Avatar L={MAX} position={P0 as [number, number, number]} rotY={v.turn} face={v.face} sweat={v.sweat} pose={{headTilt: v.tilt}} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
