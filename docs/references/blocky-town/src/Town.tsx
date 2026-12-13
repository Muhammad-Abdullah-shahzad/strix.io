import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {buildCity, skyTex, bannerTex, CityHandle} from './City';

let handle: CityHandle | null = null;
export const getCity = () => handle ?? (handle = buildCity());

// screen = any texture for the tower's giant screen (storyScreen in City.ts); without it the test's SKY STATUS screens show
// banner = text on the gantry banners over the road (each video sets its own)
export const City: React.FC<{red?: number; night: boolean; homeRed?: boolean; visible?: boolean; screen?: THREE.Texture; banner?: string}> = ({red = 0, night, homeRed, visible = true, screen, banner}) => {
  const c = getCity();
  const bt = bannerTex(banner); if (c.banner.map !== bt) { c.banner.map = bt; c.banner.needsUpdate = true; }
  c.screens[0].visible = !screen && red < 0.5; c.screens[1].visible = !screen && red >= 0.5; c.custom.visible = !!screen;
  if (screen) { const m = c.custom.material as THREE.MeshBasicMaterial; if (m.map !== screen) { m.map = screen; m.needsUpdate = true; } }
  c.setNight(night); c.homeGlow.visible = !!homeRed; c.group.visible = visible;
  return <primitive object={c.group} />;
};

export const Sky: React.FC<{red?: number; night: boolean}> = ({red = 0, night}) => {
  const M = useMemo(() => ({
    b: new THREE.MeshBasicMaterial({map: skyTex('day'), side: THREE.BackSide, fog: false, depthWrite: false}),
    r: new THREE.MeshBasicMaterial({map: skyTex('red'), side: THREE.BackSide, fog: false, transparent: true, depthWrite: false}),
    n: new THREE.MeshBasicMaterial({map: skyTex('night'), side: THREE.BackSide, fog: false, depthWrite: false}),
  }), []);
  M.r.opacity = red;
  return <group>
    <mesh material={night ? M.n : M.b} renderOrder={-2}><sphereGeometry args={[4500, 48, 24]} /></mesh>
    <mesh material={M.r} renderOrder={-1} scale={0.99} visible={!night && red > 0}><sphereGeometry args={[4500, 48, 24]} /></mesh>
  </group>;
};

// boxy car, about as tall as an avatar; front points to -z
const CG = {
  body: new RoundedBoxGeometry(7.4, 2.7, 15, 3, 0.45), cab: new RoundedBoxGeometry(6.7, 2.6, 8.4, 3, 0.4),
  roof: new RoundedBoxGeometry(7, 0.5, 8.8, 2, 0.2), wheel: new THREE.CylinderGeometry(1.35, 1.35, 1.2, 18), hub: new THREE.CylinderGeometry(0.7, 0.7, 1.26, 12),
};
const CM = {
  glass: new THREE.MeshStandardMaterial({color: '#1d2a4d', roughness: 0.15}), tyre: new THREE.MeshStandardMaterial({color: '#22242b', roughness: 0.8}),
  hub: new THREE.MeshStandardMaterial({color: '#dfe3ea', roughness: 0.5}), dark: new THREE.MeshStandardMaterial({color: '#2b3246', roughness: 0.6}),
  head: new THREE.MeshBasicMaterial({color: new THREE.Color(1.3, 1.25, 1.0)}), tail: new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 0.25, 0.25)}),
};
export const Car: React.FC<{p: [number, number, number]; col: string; back?: boolean}> = ({p, col, back}) => {
  const body = useMemo(() => new THREE.MeshStandardMaterial({color: col, roughness: 0.4}), [col]);
  return <group position={p} rotation={[0, back ? Math.PI : 0, 0]}>
    <mesh position={[0, 2.35, 0]} geometry={CG.body} material={body} castShadow receiveShadow />
    <mesh position={[0, 4.75, 0.6]} geometry={CG.cab} material={CM.glass} castShadow />
    <mesh position={[0, 6.15, 0.6]} geometry={CG.roof} material={body} castShadow />
    {[[-3.3, -4.6], [3.3, -4.6], [-3.3, 4.6], [3.3, 4.6]].map(([x, z], i) => <group key={i} position={[x, 1.35, z]} rotation={[0, 0, Math.PI / 2]}>
      <mesh geometry={CG.wheel} material={CM.tyre} castShadow /><mesh geometry={CG.hub} material={CM.hub} /></group>)}
    {[-2.5, 2.5].map((x) => <React.Fragment key={x}>
      <mesh position={[x, 2.6, -7.5]} material={CM.head}><boxGeometry args={[1.5, 0.8, 0.2]} /></mesh>
      <mesh position={[x, 2.6, 7.5]} material={CM.tail}><boxGeometry args={[1.5, 0.8, 0.2]} /></mesh>
    </React.Fragment>)}
    <mesh position={[0, 1.3, 0]} material={CM.dark}><boxGeometry args={[7.5, 0.7, 15.3]} /></mesh>
  </group>;
};
