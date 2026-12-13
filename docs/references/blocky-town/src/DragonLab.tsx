import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Rig, Shot} from './Rig';
import {Sky} from './Town';
import {Avatar, AvatarClock, HERO, Look} from './Avatar';
import {Dragon, DragonEgg, MASON_DRAGON, BAKER_DRAGON, MAIL_DRAGON, FIRE_DRAGON, MAYOR_DRAGON, TOWN_DRAGONS} from './Dragon';

// Dragon check: one frame per dragon / pose. Render:
//   npx remotion render src/index.tsx DragonLab out/dragonlab --sequence --frames=0-7 --image-format=jpeg --gl=angle --timeout=240000
const S = (from: number[], look: number[], fov: number, mood: Shot['mood'] = 'day'): Shot =>
  ({t0: 0, t1: 1, mood, from, to: from, look, fov, focus: 20, ap: 0, sc: [0, 0, 0], sr: 40});
const MASON: Look = {...HERO, id: 'mason', shirt: '#3a3f55', shirt2: '#3a3f55', pants: '#2b3246', top: 'hoodie'};
const FIREMAN: Look = {id: 'fireman', shirt: '#2b3246', pants: '#2b3246', skin: '#c98f62', hair: 'flat', hairCol: '#2a2423', hat: 'fire', hatCol: '#e23b3b'};
const FRAMES: Shot[] = [
  S([3.6, 4.9, 5.6], [0.5, 4.3, 0.3], 40),        // 0 baby on Mason's palm, cute
  S([14, 5, 3], [3, 3.5, 0], 44),                 // 1 baker side, fire
  S([15, 8, 3], [0, 7, 0], 44),                   // 2 mail flying (side)
  S([22, 8, 2], [3, 5, 6], 48),                   // 3 firefighter + rider, water jet
  S([10, 4, 30], [0, 13, 0], 58),                 // 4 mayor huge roar down at Mason
  S([0, 6, 30], [0, 4, 0], 48),                   // 5 lineup front
  S([1.2, 1.6, 4.4], [0, 0.8, 0], 34),            // 6 egg cracking + baby
  S([0, 3, 9], [0, 2.5, -8], 52),                 // 7 bowing toward the camera (= toward Mason)
];
const Ground: React.FC = () => <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[400, 400]} /><meshStandardMaterial color="#9fd27a" roughness={0.9} /></mesh>;

const Scene: React.FC<{f: number}> = ({f}) => {
  const t = 1.3 + f * 0.41;
  return <AvatarClock.Provider value={t}>
    <Rig shot={FRAMES[f]} t={0.5} />
    <Sky night={false} />
    <Ground />
    {f === 0 && <><Avatar L={MASON} position={[-0.6, 0, -0.6]} rotY={0.3} face="smile" pose={{armR: [-1.45, 0.35]}} /><Dragon D={MASON_DRAGON} face="cute" position={[1.31, 4.2, 0.49]} rotY={0.7} scale={0.28} pose={{spread: 0.6}} /></>}
    {f === 1 && <><Dragon D={BAKER_DRAGON} face="happy" rotY={Math.PI / 2} pose={{breath: 0.8}} /><mesh position={[9, 1.5, 0]} castShadow><boxGeometry args={[3, 3, 3]} /><meshStandardMaterial color="#b5653a" /></mesh></>}
    {f === 2 && <Dragon D={MAIL_DRAGON} face="happy" position={[0, 6, 0]} rotY={0.9} pose={{fly: 1}} />}
    {f === 3 && <Dragon D={FIRE_DRAGON} face="angry" rotY={0.25} scale={1.5} position={[0, 4, 0]} pose={{fly: 1, breath: 1, breathKind: 'water', neck: [0.5, 0]}} rider={<Avatar L={FIREMAN} position={[0, -0.96, 0]} pose={{sit: true, armR: [-1.4, 0.2]}} face="determined" scale={0.55} />} />}
    {f === 4 && <><Dragon D={MAYOR_DRAGON} face="roar" scale={3} rotY={0.1} pose={{rear: 0.35, spread: 1, neck: [0.9, 0]}} /><Avatar L={MASON} position={[3, 0, 14]} rotY={2.9} face="scream" /></>}
    {f === 5 && <>
      {[BAKER_DRAGON, MAIL_DRAGON, FIRE_DRAGON, ...TOWN_DRAGONS.slice(0, 3)].map((D, i) => <Dragon key={D.id} D={D} position={[-15 + i * 6, 0, 0]} rotY={0.35} phase={i} face="happy" />)}
      <Avatar L={MASON} position={[19, 0, 0]} /><Dragon D={MASON_DRAGON} position={[17.4, 0, 1]} scale={0.28} face="cute" />
    </>}
    {f === 6 && <><DragonEgg p={[-0.2, 0, 0]} s={0.5} crack={1} open={1} t={2} /><Dragon D={MASON_DRAGON} face="cute" position={[0.9, 0, 0.6]} scale={0.24} rotY={-0.3} /></>}
    {f === 7 && <>
      {[BAKER_DRAGON, MAIL_DRAGON, ...TOWN_DRAGONS].map((D, i) => <Dragon key={D.id} D={D} position={[-10 + (i % 4) * 6.5, 0, -8 - Math.floor(i / 4) * 7]} rotY={0} face="bow" pose={{bow: 1}} phase={i} />)}
    </>}
  </AvatarClock.Provider>;
};
export const DragonLab: React.FC = () => {
  const f = useCurrentFrame(); const {width, height} = useVideoConfig();
  return <AbsoluteFill style={{backgroundColor: '#8fd6f8'}}>
    <ThreeCanvas width={width} height={height} shadows camera={{fov: 50, near: 0.3, far: 12000}}><Scene f={f} /></ThreeCanvas>
  </AbsoluteFill>;
};
