/**
 * <World3D>: one of the 18 sets in a look and a time of day, built entirely from code. Static geometry is
 * merged per set into four meshes (ground, solid, shell, glow); ambient motion (clouds, water, flags,
 * smoke, moving parts, lights, stars) is driven by the absolute frame, so it continues across scenes.
 */
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { noise2D } from "@remotion/noise";
import type { World3DProps, Look3D } from "../types";
import { Birds, DynParts, Fireflies, Flags, Smoke, Water } from "./ambient";
import { GlowPoints } from "./glow";
import { glowMaterial, plainMaterial, solidMaterial } from "./materials";
import { lightingFor, type Lighting } from "./palette";
import { buildSetCached } from "./sets";
import { Signs } from "./signs";
import { ShapeKit } from "./builder";
import { Clouds, SkyDome, Stars } from "./sky";
import type { LampSpec } from "./types";

export { lightingFor, INDOOR_SETS } from "./palette";
export { buildSet, buildSetCached, SET_RECIPES, type BuiltSet } from "./sets";
export type { Collider } from "./builder";

/** Light strength per look (toon's banded shading reads brighter; blocky is toy-bright). */
const LOOK_LIGHT: Record<Look3D, { key: number; hemi: number }> = {
  blocky: { key: 0.98, hemi: 1.42 },
  lowpoly: { key: 1.0, hemi: 1.05 },
  toon: { key: 0.82, hemi: 0.95 },
};

const Lights: React.FC<{
  lighting: Lighting;
  look: Look3D;
  sw: number;
  lamps: readonly LampSpec[];
  time: number;
}> = ({ lighting, look, sw, lamps, time }) => {
  const target = useMemo(() => new THREE.Object3D(), []);
  const keyRef = React.useRef<THREE.DirectionalLight>(null);
  const k = LOOK_LIGHT[look];
  const dir = useMemo(() => new THREE.Vector3(...lighting.key.from).normalize(), [lighting]);
  const hx = sw + 4.5;
  useLayoutEffect(() => {
    const l = keyRef.current;
    if (!l) return;
    const cam = l.shadow.camera;
    cam.left = -hx;
    cam.right = hx;
    cam.top = 7;
    cam.bottom = -5;
    cam.near = 1;
    cam.far = 70;
    cam.updateProjectionMatrix();
    l.shadow.mapSize.set(1024, 1024);
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.025;
    l.shadow.radius = lighting.shadow.radius;
    l.shadow.needsUpdate = true;
  }, [hx, lighting]);
  // Nearest two practical lights only (each light costs on every pixel).
  const near = useMemo(
    () => [...lamps].sort((a, b) => Math.hypot(a.x, a.z + 1) - Math.hypot(b.x, b.z + 1)).slice(0, 2),
    [lamps],
  );
  return (
    <>
      <hemisphereLight args={[lighting.hemi.sky, lighting.hemi.ground, lighting.hemi.intensity * k.hemi]} />
      <primitive object={target} position={[0, 0, -0.8]} />
      <directionalLight
        ref={keyRef}
        target={target}
        position={[dir.x * 30, dir.y * 30, dir.z * 30 - 0.8]}
        color={lighting.key.color}
        intensity={lighting.key.intensity * k.key}
        castShadow
      />
      <directionalLight
        position={[0.5, 2.5, 10]}
        color={lighting.fill.color}
        intensity={lighting.fill.intensity}
      />
      {near.map((l, i) => {
        const f = l.flicker ? 0.82 + 0.18 * noise2D(`lamp${i}`, time * 4, 0) : 1;
        return (
          <pointLight
            key={i}
            position={[l.x, l.y, l.z]}
            color={l.color}
            intensity={l.intensity * f}
            distance={l.distance}
            decay={2}
          />
        );
      })}
    </>
  );
};

/** A ringed planet and a small moon in the sky (space set). */
const Planet: React.FC<{ look: Look3D; time: World3DProps["time"]; accent: string }> = ({
  look,
  time,
  accent,
}) => {
  const geometry = useMemo(() => {
    const k = new ShapeKit(look, "planet");
    const base = time === "sunset" ? "#E89A5A" : time === "night" ? "#7A6AC8" : "#5A9AD8";
    const band = time === "sunset" ? "#F2C48A" : time === "night" ? "#A89AE8" : "#9AD0F0";
    k.blob(0, -1, 0, 2, 2, 2, base, { noAo: true });
    // Bands: thin flattened spheres slightly larger.
    for (const [y, s] of [
      [-0.35, 0.93],
      [0.3, 0.95],
    ] as const)
      k.blob(0, y - 0.07 * 2, 0, 2.02 * s, 0.28, 2.02 * s, band, { noAo: true });
    return k.solid.build();
  }, [look, time]);
  const ring = useMemo(() => new THREE.TorusGeometry(1.8, 0.3, 2, look === "lowpoly" ? 12 : 64), [look]);
  const ringMat = useMemo(
    () => plainMaterial(look, accent, { emissive: accent, emissiveIntensity: 0.25 }),
    [look, accent],
  );
  useLayoutEffect(
    () => () => {
      geometry.dispose();
      ring.dispose();
    },
    [geometry, ring],
  );
  return (
    <group position={[-62, 52, -210]} rotation={[0.35, 0.2, -0.32]} scale={22}>
      <mesh geometry={geometry} material={solidMaterial(look)} />
      <mesh geometry={ring} material={ringMat} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.12]} />
    </group>
  );
};

export const World3D: React.FC<World3DProps> = ({
  look,
  set,
  time,
  stageHalfWidth,
  fps,
  absFrame,
  seed,
  theme,
}) => {
  const lighting = useMemo(() => lightingFor(set, time, look), [set, time, look]);
  const built = useMemo(
    () => buildSetCached(look, set, time, stageHalfWidth, theme, seed),
    [look, set, time, stageHalfWidth, theme, seed],
  );
  // Geometry is cached and shared (buildSetCached): not disposed here; the canvas's GL context goes with it.
  const size = useThree((s) => s.size);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const t = absFrame / fps;
  const glowScale = size.height / (2 * Math.tan(THREE.MathUtils.degToRad((camera.fov ?? 40) / 2)));
  const solid = solidMaterial(look);
  const { spec, out } = built;
  const cloudColor = time === "day" ? "#FFFFFF" : time === "sunset" ? "#F7C0A8" : "#3E4A72";
  const cloudEmissive = time === "day" ? "#D8E8F4" : time === "sunset" ? "#C86A6A" : "#1A2244";
  return (
    <>
      <color attach="background" args={[lighting.sky.horizon]} />
      {lighting.fog ? (
        <fog attach="fog" args={[lighting.fog.color, lighting.fog.near, lighting.fog.far]} />
      ) : null}
      <SkyDome lighting={lighting} />
      {lighting.stars > 0 ? <Stars amount={lighting.stars} time={t} seed={seed} scale={glowScale} /> : null}
      {spec.planet ? <Planet look={look} time={time} accent={theme.accent} /> : null}
      <Lights lighting={lighting} look={look} sw={stageHalfWidth} lamps={out.lamps} time={t} />
      <mesh geometry={built.ground} material={solid} receiveShadow />
      {built.solid ? <mesh geometry={built.solid} material={solid} castShadow receiveShadow /> : null}
      {built.shell ? <mesh geometry={built.shell} material={solid} receiveShadow /> : null}
      {built.glow ? <mesh geometry={built.glow} material={glowMaterial()} /> : null}
      {spec.clouds && spec.clouds.count > 0 ? (
        <Clouds
          look={look}
          count={spec.clouds.count}
          y={spec.clouds.y}
          scale={spec.clouds.scale}
          time={t}
          seed={seed}
          color={cloudColor}
          emissive={cloudEmissive}
        />
      ) : null}
      {spec.water ? <Water look={look} spec={spec.water} time={t} sky={lighting.sky.horizon} /> : null}
      {out.flags.length ? <Flags look={look} flags={out.flags} time={t} /> : null}
      {out.smoke.length ? (
        <Smoke
          look={look}
          sources={out.smoke}
          time={t}
          color={time === "night" ? "#5A607A" : "#8E8A88"}
          fade={lighting.fog?.color ?? lighting.sky.horizon}
        />
      ) : null}
      {out.dyn.length ? <DynParts look={look} parts={out.dyn} time={t} /> : null}
      {spec.birds && time !== "night" ? (
        <Birds
          look={look}
          count={spec.birds}
          time={t}
          seed={seed}
          color={time === "sunset" ? "#3A2A3A" : "#3A3A44"}
        />
      ) : null}
      {spec.fireflies ? (
        <Fireflies count={spec.fireflies} time={t} seed={seed} scale={glowScale} sw={stageHalfWidth} />
      ) : null}
      {out.signs.length ? <Signs signs={out.signs} /> : null}
      {out.halos.length ? <GlowPoints points={out.halos} time={t} scale={glowScale} /> : null}
    </>
  );
};
