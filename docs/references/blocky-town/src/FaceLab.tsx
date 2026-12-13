import React from 'react';
import {AbsoluteFill, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Rig, Shot} from './Rig';
import {Avatar, HERO, Look, Face} from './Avatar';
// Expression check: all faces on the hero, 4 x 3. Render: npx remotion still src/index.tsx FaceLab out/facelab.png --gl=angle
const S: Shot = {t0: 0, t1: 1, mood: 'class', from: [0, 7.6, 30], to: [0, 7.6, 30], look: [0, 7.6, 0], fov: 22, focus: 30, ap: 0, sc: [0, 0, 0], sr: 30};
const FACES: Face[] = ['smile', 'laugh', 'grin', 'neutral', 'shock', 'scream', 'worried', 'cry', 'angry', 'determined', 'sleep', 'smile'];
const L: Look = {...HERO, id: 'fl', shirt: '#2f6fb3', pants: '#2b3246', top: 'hoodie'};
export const FaceLab: React.FC = () => { const {width, height} = useVideoConfig();
  return <AbsoluteFill style={{backgroundColor: '#cfe3f2'}}><ThreeCanvas width={width} height={height} camera={{fov: 34, near: 1, far: 500}}>
    <Rig shot={S} t={0.5} />
    {FACES.map((f, i) => <Avatar key={i} L={L} face={f} sweat={i === 11} position={[-5.1 + (i % 4) * 3.4, 6.6 - Math.floor(i / 4) * 2.6 - 4.6 + 4.6 - 3.2, 0]} scale={1} />)}
    <pointLight position={[0, 9, 14]} intensity={260} distance={60} decay={1.6} />
  </ThreeCanvas></AbsoluteFill>; };
