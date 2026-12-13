import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Rig, Shot} from './Rig';
import {AvatarClock} from './Avatar';
import {Dragon, TOWN_DRAGONS, MAYOR_DRAGON, MAIL_DRAGON} from './Dragon';
import {DragonTown, ValleySky, HALL_ROOF, BAKERY, TOWER, D_SCREEN, MASON_HOME, RICH_HOME, PLAZA_Z} from './DragonTown';
import {storyScreen} from './City';

// Town check for video 3 (Emberdale). Render:
//   npx remotion render src/index.tsx TownLab out/townlab --sequence --frames=0-7 --image-format=jpeg --gl=angle --timeout=240000
const S = (from: number[], look: number[], fov: number, mood: Shot['mood'] = 'day', sc = [0, 0, 0], sr = 120): Shot =>
  ({t0: 0, t1: 1, mood, from, to: from, look, fov, focus: 40, ap: 0, sc, sr});
const SCR = storyScreen('d-hatch', 'HATCHERY', [['EGGS TODAY', 96, '#ffffff'], ['312', 150, '#ffd23f', 40]], false, 'EMBERDALE');
const FRAMES: Shot[] = [
  S([60, 170, 330], [0, 40, -300], 50, 'day', [0, 0, -100], 400),            // 0 aerial establishing
  S([8, 7, 150], [0, 12, 40], 56, 'day', [0, 0, 80], 120),                    // 1 street level
  S([-4, 7, BAKERY[2] - 22], [-30, 7, BAKERY[2]], 50, 'day', [-30, 0, 70], 60), // 2 bakery front
  S([10, 26, -175], [0, 44, -315], 56, 'day', [0, 0, -280], 120),             // 3 town hall + mayor's dragon on the roof
  S([0, 150, D_SCREEN[2] + 130], [0, 150, D_SCREEN[2]], 50, 'day', [0, 100, TOWER[2]], 160), // 4 tower screen
  S([-70, 14, MASON_HOME[2] + 40], [-115, 9, MASON_HOME[2]], 52, 'day', [-115, 0, 128], 60), // 5 Mason's cottage
  S([60, 40, 60], [150, 40, -40], 52, 'day', [150, 0, -40], 100),             // 6 manor + giant perch
  S([60, 170, 330], [0, 40, -300], 50, 'night', [0, 0, -100], 400),          // 7 aerial night
];
const Scene: React.FC<{f: number}> = ({f}) => {
  const night = FRAMES[f].mood === 'night', t = 2 + f * 0.5;
  return <AvatarClock.Provider value={t}>
    <Rig shot={FRAMES[f]} t={0.5} />
    <ValleySky night={night} />
    <DragonTown night={night} screen={SCR} />
    <Dragon D={MAYOR_DRAGON} scale={3.2} position={HALL_ROOF as any} face="sleep" pose={{lie: 1}} />
    {[[-20, 40, 60], [25, 52, 0], [-10, 60, -80], [30, 45, -150]].map((p, i) => <Dragon key={i} D={TOWN_DRAGONS[i % 5]} position={p as any} rotY={i * 1.3} pose={{fly: 1}} phase={i} />)}
    <Dragon D={MAIL_DRAGON} position={[12, 30, 100]} rotY={Math.PI} pose={{fly: 1}} />
    <Dragon D={TOWN_DRAGONS[1]} position={[RICH_HOME[0] - 2, 76, RICH_HOME[2] + 26]} scale={2.2} rotY={-1.4} />
    <Dragon D={TOWN_DRAGONS[3]} position={[0, 0, PLAZA_Z + 30]} rotY={0.5} />
  </AvatarClock.Provider>;
};
export const TownLab: React.FC = () => {
  const f = useCurrentFrame(); const {width, height} = useVideoConfig();
  return <AbsoluteFill style={{backgroundColor: '#8fd6f8'}}>
    <ThreeCanvas width={width} height={height} shadows camera={{fov: 50, near: 1.5, far: 12000}}><Scene f={f} /></ThreeCanvas>
  </AbsoluteFill>;
};
