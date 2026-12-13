/**
 * Sky dome (gradient + sun/moon disc in one shader), stars, and drifting clouds.
 */
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { random } from "remotion";
import type { Look3D } from "../types";
import { ShapeKit } from "./builder";
import { GlowPoints, type GlowPoint } from "./glow";
import { plainMaterial } from "./materials";
import type { Lighting } from "./palette";

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uBottom;
  uniform vec3 uDiscDir;
  uniform vec3 uDiscColor;
  uniform float uDiscSize;
  uniform float uDiscGlow;
  uniform float uMoon;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col;
    if (h >= 0.0) {
      col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
      col = mix(col, uTop, smoothstep(0.18, 0.75, h));
    } else {
      col = mix(uHorizon, uBottom, smoothstep(0.0, 0.08, -h));
    }
    if (uDiscSize > 0.0) {
      float c = dot(d, normalize(uDiscDir));
      float r = cos(radians(uDiscSize));
      float edge = cos(radians(uDiscSize * 0.92));
      float disc = smoothstep(r, edge, c);
      float glow = pow(max(c, 0.0), 18.0) * 0.55 + pow(max(c, 0.0), 160.0) * 0.6;
      vec3 discCol = uDiscColor;
      if (uMoon > 0.5) {
        // A few soft maria on the moon.
        vec3 t = normalize(cross(normalize(uDiscDir), vec3(0.0, 1.0, 0.0)));
        vec3 b = cross(t, normalize(uDiscDir));
        vec2 q = vec2(dot(d, t), dot(d, b)) / max(0.001, sin(radians(uDiscSize)));
        float m = smoothstep(0.32, 0.18, length(q - vec2(0.25, 0.2))) + smoothstep(0.26, 0.12, length(q - vec2(-0.3, -0.15))) * 0.8 + smoothstep(0.18, 0.08, length(q - vec2(0.1, -0.42))) * 0.7;
        discCol *= 1.0 - 0.16 * clamp(m, 0.0, 1.0);
      }
      col = mix(col, discCol, disc);
      col += uDiscColor * glow * uDiscGlow * (1.0 - disc);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const lin = (hex: string) => new THREE.Color(hex);

export const SkyDome: React.FC<{ lighting: Lighting }> = ({ lighting }) => {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: new THREE.Color() },
          uMid: { value: new THREE.Color() },
          uHorizon: { value: new THREE.Color() },
          uBottom: { value: new THREE.Color() },
          uDiscDir: { value: new THREE.Vector3(0, 1, 0) },
          uDiscColor: { value: new THREE.Color() },
          uDiscSize: { value: 0 },
          uDiscGlow: { value: 0 },
          uMoon: { value: 0 },
        },
      }),
    [],
  );
  const geometry = useMemo(() => new THREE.SphereGeometry(300, 32, 16), []);
  useLayoutEffect(() => {
    const u = material.uniforms as Record<string, { value: unknown }>;
    (u.uTop!.value as THREE.Color).copy(lin(lighting.sky.top));
    (u.uMid!.value as THREE.Color).copy(lin(lighting.sky.mid));
    (u.uHorizon!.value as THREE.Color).copy(lin(lighting.sky.horizon));
    (u.uBottom!.value as THREE.Color).copy(lin(lighting.sky.bottom));
    const disc = lighting.disc;
    if (disc) {
      (u.uDiscDir!.value as THREE.Vector3).set(...disc.dir).normalize();
      (u.uDiscColor!.value as THREE.Color).copy(lin(disc.color));
      u.uDiscSize!.value = disc.size;
      u.uDiscGlow!.value = disc.glow;
      u.uMoon!.value = disc.kind === "moon" ? 1 : 0;
    } else u.uDiscSize!.value = 0;
  }, [material, lighting]);
  return <mesh geometry={geometry} material={material} renderOrder={-10} frustumCulled={false} />;
};

/** Star field above the horizon (twinkles with time). */
export const Stars: React.FC<{ amount: number; time: number; seed: number; scale: number }> = ({
  amount,
  time,
  seed,
  scale,
}) => {
  const points = useMemo((): GlowPoint[] => {
    const out: GlowPoint[] = [];
    const n = Math.round(420 * Math.min(1, amount));
    for (let i = 0; i < n; i++) {
      const u = random(`star:${seed}:${i}:u`);
      const v = random(`star:${seed}:${i}:v`);
      const az = u * Math.PI * 2;
      const el = Math.asin(0.04 + v * 0.96);
      const r = 240;
      const big = random(`star:${seed}:${i}:b`);
      out.push({
        x: Math.cos(el) * Math.sin(az) * r,
        y: Math.sin(el) * r,
        z: -Math.abs(Math.cos(el) * Math.cos(az)) * r,
        size: big > 0.93 ? 5.5 : big > 0.7 ? 3.6 : 2.4,
        color: big > 0.9 ? "#FFF1C8" : "#E6EEFF",
        strength: 0.5 + big * 0.5,
        twinkle: random(`star:${seed}:${i}:t`) * 0.9 + 0.1,
      });
    }
    return out;
  }, [amount, seed]);
  return <GlowPoints points={points} time={time} scale={scale} fixedSize soft={false} renderOrder={-9} />;
};

const CLOUD_SHAPES = 3;

function cloudGeometry(look: Look3D, variant: number): THREE.BufferGeometry {
  const k = new ShapeKit(look, `cloud:${variant}`);
  const n = 4 + variant;
  if (look === "blocky") {
    // Flat layered slabs.
    for (let i = 0; i < n; i++) {
      const w = 4 + k.rnd(`w${i}`) * 5;
      const d = 3 + k.rnd(`d${i}`) * 3;
      k.box(
        (i - n / 2) * 2.4 + k.rnd(`x${i}`) * 1.5,
        k.rnd(`y${i}`) > 0.6 ? 1.2 : 0,
        (k.rnd(`z${i}`) - 0.5) * 3,
        w,
        1.2,
        d,
        "#FFFFFF",
        { noAo: true },
      );
    }
  } else {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const s = (1 - Math.abs(t) * 1.1) * (3 + k.rnd(`s${i}`) * 2.2);
      k.blob(
        t * n * 2.1,
        -s * 0.15 + (k.rnd(`y${i}`) - 0.5) * 0.6,
        (k.rnd(`z${i}`) - 0.5) * 2,
        s * 1.5,
        s * (look === "toon" ? 1.1 : 0.95),
        s * 1.1,
        "#FFFFFF",
        { noAo: true },
      );
    }
  }
  const g = k.solid.build();
  // Flat bottoms read as clouds: squash the lower half a little.
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.45);
  g.computeVertexNormals();
  return g;
}

/** Clouds drift slowly; ambient motion continues across scenes (absolute time). */
export const Clouds: React.FC<{
  look: Look3D;
  count: number;
  y: number;
  scale?: number;
  time: number;
  seed: number;
  color: string;
  emissive: string;
  opacity?: number;
}> = ({ look, count, y, scale = 1, time, seed, color, emissive, opacity = 1 }) => {
  const geos = useMemo(() => Array.from({ length: CLOUD_SHAPES }, (_, i) => cloudGeometry(look, i)), [look]);
  const material = useMemo(
    () =>
      plainMaterial(look, color, { emissive, emissiveIntensity: 0.55, transparent: opacity < 1, opacity }),
    [look, color, emissive, opacity],
  );
  const clouds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r = (k: string) => random(`cloud:${seed}:${i}:${k}`);
        const z = -45 - r("z") * 70;
        return {
          x0: (r("x") - 0.5) * 220,
          z,
          y: y + r("y") * 10 + (-z - 45) * 0.12,
          s: (0.8 + r("s") * 0.8) * scale * (1 + (-z - 45) / 90),
          speed: 0.35 + r("v") * 0.4,
          shape: i % CLOUD_SHAPES,
        };
      }),
    [count, seed, y, scale],
  );
  useLayoutEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  return (
    <>
      {clouds.map((c, i) => {
        const span = 240;
        const x = ((((c.x0 + time * c.speed + span / 2) % span) + span) % span) - span / 2;
        return (
          <mesh key={i} geometry={geos[c.shape]} material={material} position={[x, c.y, c.z]} scale={c.s} />
        );
      })}
    </>
  );
};
