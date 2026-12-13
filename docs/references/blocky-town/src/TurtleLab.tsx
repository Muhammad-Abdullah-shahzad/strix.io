import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Rig, Shot} from './Rig';
import {AvatarClock} from './Avatar';
import {Turtle, PLAT_Y, STADIUM, DOOR, KAI_HOME, NECK} from './Turtle';
import {World, TurtleSky, Clouds} from './TurtleWorld';

// Turtle + town check (video 5). Render: npx remotion render src/index.tsx TurtleLab out/turtlelab --sequence --frames=0-7 --image-format=jpeg --gl=angle --timeout=240000
const S = (from: number[], look: number[], fov: number, mood: Shot['mood'] = 'town', sr = 400): Shot => {
  const d = Math.hypot(from[0] - look[0], from[1] - look[1], from[2] - look[2]);
  return {t0: 0, t1: 1, mood, from, to: from, look, fov, focus: d, ap: 0, sc: [look[0], 0, look[2]], sr};
};
const FRAMES: Shot[] = [
  S([640, 420, 820], [0, 30, 60], 46),                                  // 0 aerial 3/4 front
  S([430, 30, 120], [0, 40, 60], 48, 'town', 400),                      // 1 low side: flippers, shell, head
  S([150, 70, 420], [0, 50, 330], 44, 'town', 200),                     // 2 head: villas + closed eye
  S([150, 52, 392], [60, 46, 360], 30, 'town', 60),                     // 3 eye close-up (open)
  S([4, PLAT_Y + 6, 150], [0, PLAT_Y + 8, 40], 54, 'town', 140),        // 4 street level on the plateau (main lane)
  S([DOOR[0] + 16, PLAT_Y + 6, DOOR[2] + 4], [DOOR[0], PLAT_Y + 4, DOOR[2]], 50, 'town', 100), // 5 stadium + the old door
  S([70, 70, -250], [10, 40, -320], 50, 'town', 160),                   // 6 tail shacks
  S([520, 330, 620], [0, 40, 0], 46, 'night'),                          // 7 night aerial
];
const Scene: React.FC<{f: number}> = ({f}) => {
  const night = FRAMES[f].mood === 'night', t = 2 + f;
  return <AvatarClock.Provider value={t}>
    <Rig shot={FRAMES[f]} t={0.5} />
    <TurtleSky night={night} />
    <World offset={0} />
    <Turtle t={t} pose={{night, eyeR: f === 3 ? 1 : 0, eyeL: 0, walk: f === 1 ? 0.15 : undefined, smile: f === 0 ? 1 : 0}} />
  </AvatarClock.Provider>;
};
export const TurtleLab: React.FC = () => {
  const f = useCurrentFrame(); const {width, height} = useVideoConfig();
  return <AbsoluteFill style={{backgroundColor: '#8fd6f8'}}><ThreeCanvas width={width} height={height} shadows camera={{fov: 50, near: 1, far: 9000}}><Scene f={f} /></ThreeCanvas></AbsoluteFill>;
};
