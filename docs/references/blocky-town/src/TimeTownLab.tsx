import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Rig, Shot} from './Rig';
import {AvatarClock} from './Avatar';
import {Car} from './Town';
import {storyScreen} from './City';
import {TimeTown, BlueSky, PLAZA, TOWER, TOWER_H, T_SCREEN, CANDY, PHONE, LEO_HOUSE, MARKET, HILL, HILL_TOP, BUS_STOP, PARK} from './TimeTown';

// Town check for video 4 (Tickford). Render: npx remotion render src/index.tsx TimeTownLab out/ttlab --sequence --frames=0-7 --image-format=jpeg --gl=angle --timeout=240000
const S = (from: number[], look: number[], fov: number, mood: Shot['mood'] = 'day', sr = 160): Shot => ({t0: 0, t1: 1, mood, from, to: from, look, fov, focus: 40, ap: 0, sc: [look[0], 0, look[2]], sr});
const SCR = storyScreen('tt-count', 'TIME TOWER', [['SECONDS COUNTED', 70, '#ffffff'], ['8,640,000', 120, '#5ff0ff', 30]], false, 'TICKFORD', '#20c6dc', '#e6e8ea');
const FRAMES: Shot[] = [
  S([90, 190, 360], [0, 60, -260], 50, 'day', 500),          // 0 aerial: avenue, plaza, tower, bay
  S([6, 7, 170], [0, 14, 60], 56),                             // 1 street level down the avenue
  S([10, 6, 100], [-30, 7, 120], 48, 'day', 60),               // 2 candy shop front
  S([20, 20, -170], [0, 80, -360], 54, 'day', 220),            // 3 tower from the plaza
  S([-112, 8, 20], [-150, 6, -40], 50, 'day', 80),             // 4 suburb + Leo's house
  S([0, 14, 240], [0, 6, 300], 52, 'day', 100),                // 5 Time Market on the docks
  S([150, 70, -40], [260, 66, -130], 52, 'day', 160),          // 6 Clock Hill villas
  S([90, 190, 360], [0, 60, -260], 50, 'night', 500),          // 7 aerial night
];
const Scene: React.FC<{f: number}> = ({f}) => {
  const night = FRAMES[f].mood === 'night';
  return <AvatarClock.Provider value={2 + f}>
    <Rig shot={FRAMES[f]} t={0.5} />
    <BlueSky night={night} />
    <TimeTown night={night} screen={SCR} />
    {[[4.5, 150, '#e23b3b'], [-4.5, 90, '#f2f2f2'], [12, 40, '#3b6fd8'], [-12, 130, '#2b313b']].map(([x, z, c], i) => <Car key={i} p={[x as number, 0, z as number]} col={c as string} back={(x as number) < 0} />)}
  </AvatarClock.Provider>;
};
export const TimeTownLab: React.FC = () => {
  const f = useCurrentFrame(); const {width, height} = useVideoConfig();
  return <AbsoluteFill style={{backgroundColor: '#8fd6f8'}}><ThreeCanvas width={width} height={height} shadows camera={{fov: 50, near: 1.5, far: 12000}}><Scene f={f} /></ThreeCanvas></AbsoluteFill>;
};
