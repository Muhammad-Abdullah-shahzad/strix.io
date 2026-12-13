import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Rig, Shot} from './Rig';
import {Avatar, AvatarClock, HERO, Look} from './Avatar';

// Wrist display check (video 4). Render: npx remotion render src/index.tsx WristLab out/wristlab --sequence --frames=0-5 --image-format=jpeg --gl=angle --timeout=240000
const S = (from: number[], look: number[], fov: number): Shot => ({t0: 0, t1: 1, mood: 'day', from, to: from, look, fov, focus: 8, ap: 0, sc: [0, 0, 0], sr: 30});
const LEO: Look = {...HERO, id: 'leo', shirt: '#2f6fb3', pants: '#2b3246', top: 'hoodie', wrist: '6 YRS'};
const FRAMES: Shot[] = [
  S([0, 4, 9], [0, 3, 0], 40),               // 0 full body front, arm hanging
  S([-1.8, 2.6, 3.2], [-1.5, 2.4, 0.5], 34), // 1 close on the hanging wrist
  S([0.6, 5.2, 3.0], [-0.6, 3.9, 1.2], 38),  // 2 looking at the raised hand (check pose), over the shoulder
  S([-2.4, 4.2, 2.6], [-0.8, 3.9, 1.2], 34), // 3 infinity close-up
  S([-3.4, 2.6, 0.8], [-1.5, 2.4, 0], 34),   // 4 outer side view, red 0:10
  S([0, 4, 12], [0, 3, 0], 40),              // 5 three people, different times
];
const Ground: React.FC = () => <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[200, 200]} /><meshStandardMaterial color="#9aa3ad" /></mesh>;
const CHECK = {armL: [-1.45, 0.75] as [number, number], headTurn: 0.5, lookUp: -0.25};
const Scene: React.FC<{f: number}> = ({f}) => <AvatarClock.Provider value={1 + f * 0.3}>
  <Rig shot={FRAMES[f]} t={0.5} />
  <Ground />
  {f <= 1 && <Avatar L={LEO} />}
  {f === 2 && <Avatar L={LEO} pose={CHECK} face="worried" />}
  {f === 3 && <Avatar L={{...LEO, id: 'leoInf', wrist: '∞'}} pose={CHECK} face="shock" />}
  {f === 4 && <Avatar L={{...LEO, id: 'leoRed', wrist: '0:10', wristRed: true}} face="scream" />}
  {f === 5 && <>
    <Avatar L={LEO} position={[-4, 0, 0]} />
    <Avatar L={{id: 'rich', shirt: '#f4f1ea', pants: '#f4f1ea', skin: '#f3d3b1', hair: 'flat', hairCol: '#c9c9d2', top: 'jacket', tie: '#2b2b3a', wrist: '500 YRS'}} />
    <Avatar L={{id: 'poor', shirt: '#8d7f6c', pants: '#5a4636', skin: '#e9bd94', hair: 'flat', hairCol: '#5a4636', top: 'jacket', wrist: '1 HR', wristRed: true}} position={[4, 0, 0]} />
  </>}
</AvatarClock.Provider>;
export const WristLab: React.FC = () => {
  const f = useCurrentFrame(); const {width, height} = useVideoConfig();
  return <AbsoluteFill style={{backgroundColor: '#8fd6f8'}}><ThreeCanvas width={width} height={height} shadows camera={{fov: 50, near: 0.2, far: 4000}}><Scene f={f} /></ThreeCanvas></AbsoluteFill>;
};
