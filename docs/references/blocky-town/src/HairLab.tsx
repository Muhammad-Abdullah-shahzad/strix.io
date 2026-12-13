import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {Avatar, Look, Hair, HERO} from './Avatar';
import {MOODS, GradeShader} from './look';

// Hair check: frame 0-3 = hero head front / 3-4 / side / from above; frame 4-5 = the other styles. Render with:
//   npx remotion render src/index.tsx HairLab out/hairlab --sequence --frames=0-5 --image-format=jpeg --gl=angle
const HEROL: Look = {...HERO, id: 'leo', shirt: '#ff8a3d', pants: '#2f4a7a', top: 'hoodie'};
const STY: [Hair, string][] = [['spiky', '#2a2423'], ['volume', '#9a6a3c'], ['swoop', '#e0b055'], ['flat', '#5c3a28'], ['bob', '#b5583a'], ['ponytail', '#e0b055'], ['bun', '#2a2423'], ['cap', '#3b82f6']];
const CAMS: [number[], number[], number][] = [
  [[0, 4.75, 4.2], [0, 4.72, 0], 30], [[2.9, 4.95, 3.1], [0, 4.72, 0], 30], [[4.3, 4.8, 0], [0, 4.72, 0], 30], [[1.6, 6.9, 3.2], [0, 4.6, 0], 30],
  [[1.6, 5.0, 9.5], [0, 4.6, 0], 34], [[1.6, 5.0, 9.5], [0, 4.6, 0], 34],
];
const Rig: React.FC<{f: number}> = ({f}) => {
  const {camera, gl, scene} = useThree();
  const post = useMemo(() => {
    const v = gl.getDrawingBufferSize(new THREE.Vector2());
    gl.toneMapping = THREE.NeutralToneMapping;
    const c = new EffectComposer(gl, new THREE.WebGLRenderTarget(v.x, v.y, {type: THREE.HalfFloatType, samples: 4}));
    c.addPass(new RenderPass(scene, camera)); c.addPass(new OutputPass());
    const g = new ShaderPass(GradeShader); const G = MOODS.day.grade;
    g.uniforms.lift.value.set(...G.lift); g.uniforms.gain.value = G.gain; g.uniforms.sat.value = G.sat; g.uniforms.gamma.value = G.gamma; c.addPass(g);
    scene.background = new THREE.Color('#c9dcef');
    return c;
  }, []);
  const [p, l, fov] = CAMS[f] ?? CAMS[0];
  useFrame(() => { camera.position.set(...(p as [number, number, number])); camera.lookAt(...(l as [number, number, number])); (camera as THREE.PerspectiveCamera).fov = fov; (camera as THREE.PerspectiveCamera).updateProjectionMatrix(); });
  useFrame(() => post.render(), 1);
  const sun = useMemo(() => { const s = new THREE.DirectionalLight('#fff4e0', 1.6); s.position.set(3, 10, 8); return s; }, []);
  return <><primitive object={sun} /><hemisphereLight args={['#f2f8ff', '#e9eef7', 2.2]} /></>;
};
export const HairLab: React.FC = () => {
  const f = useCurrentFrame(); const {width, height} = useVideoConfig();
  const set = f === 4 ? STY.slice(0, 4) : STY.slice(4);
  return (
    <AbsoluteFill>
      <ThreeCanvas width={width} height={height} camera={{fov: 30, near: 0.1, far: 200}}>
        <Rig f={f} />
        {f < 4 ? <Avatar L={HEROL} face="smile" /> :
          set.map(([h, c], i) => <Avatar key={h} L={{id: `lab-${h}`, shirt: '#3b82f6', pants: '#2f4a7a', skin: '#f3d3b1', hair: h, hairCol: c, top: 'tee'}}
            position={[(i - 1.5) * 1.75, (i % 2) * 0, -(i % 2) * 0.6]} face="smile" />)}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
