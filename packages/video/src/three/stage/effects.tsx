/**
 * Small stage effects: floating dust / sparkle motes around the stage (a little life in every shot) and
 * soft contact shadows under actors and props. Deterministic: positions come from the absolute time.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { random } from "remotion";

const DUST_VERT = /* glsl */ `
uniform float uTime;
uniform float uScale;
uniform vec3 uBox;
uniform vec3 uCentre;
attribute float aPhase;
attribute float aSize;
varying float vAlpha;
void main() {
  vec3 p = position;
  p.y = mod(p.y + uTime * (0.05 + 0.05 * aPhase), uBox.y);
  p.x += sin(uTime * (0.3 + 0.4 * aPhase) + aPhase * 30.0) * 0.25;
  p.z += cos(uTime * (0.25 + 0.3 * aPhase) + aPhase * 17.0) * 0.2;
  vec3 world = uCentre + vec3(p.x - uBox.x * 0.5, p.y, p.z - uBox.z * 0.5);
  vec4 mv = modelViewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = max(0.3, -mv.z);
  gl_PointSize = clamp(aSize * uScale / d, 1.5, 40.0);
  float edge = smoothstep(0.0, 0.6, p.y) * smoothstep(uBox.y, uBox.y - 0.8, p.y);
  float tw = 0.55 + 0.45 * sin(uTime * (1.3 + aPhase * 2.0) + aPhase * 40.0);
  vAlpha = edge * tw * smoothstep(0.25, 1.2, d);
}
`;
const DUST_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c) * 2.0;
  float a = smoothstep(1.0, 0.0, r);
  a = a * a * vAlpha * uOpacity;
  gl_FragColor = vec4(uColor * a, a);
}
`;

/** Floating motes in a box around the stage (metres). */
export const Dust: React.FC<{
  time: number;
  scale: number;
  color: string;
  opacity: number;
  count?: number;
  seed: number;
  halfWidth: number;
}> = ({ time, scale, color, opacity, count = 70, seed, halfWidth }) => {
  const box = useMemo(() => new THREE.Vector3(halfWidth * 2 + 4, 3.6, 7), [halfWidth]);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = (k: string) => random(`dust:${seed}:${i}:${k}`);
      pos[i * 3] = r("x") * box.x;
      pos[i * 3 + 1] = r("y") * box.y;
      pos[i * 3 + 2] = r("z") * box.z;
      phase[i] = r("p");
      size[i] = r("s") < 0.15 ? 0.09 : 0.035 + r("t") * 0.03;
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    return g;
  }, [count, seed, box]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: DUST_VERT,
        fragmentShader: DUST_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uScale: { value: 1 },
          uBox: { value: box },
          uCentre: { value: new THREE.Vector3(0, 0, -1.2) },
          uColor: { value: new THREE.Color(color) },
          uOpacity: { value: opacity },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    [box, color, opacity],
  );
  (material.uniforms.uTime as THREE.IUniform<number>).value = time;
  (material.uniforms.uScale as THREE.IUniform<number>).value = scale;
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={8} />;
};

let blobTexture: THREE.DataTexture | null = null;
/** Radial falloff (code-generated), for contact shadows. */
function blobTex(): THREE.DataTexture {
  if (blobTexture) return blobTexture;
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = (x + 0.5) / n - 0.5;
      const dy = (y + 0.5) / n - 0.5;
      const r = Math.min(1, Math.hypot(dx, dy) * 2);
      const a = Math.pow(1 - r, 1.6);
      const i = (y * n + x) * 4;
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
      data[i + 3] = Math.round(a * 255);
    }
  }
  blobTexture = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  blobTexture.magFilter = THREE.LinearFilter;
  blobTexture.minFilter = THREE.LinearFilter;
  blobTexture.needsUpdate = true;
  return blobTexture;
}

const blobGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/** Soft dark ellipse on the ground. */
export const ContactShadow: React.FC<{ x: number; z: number; w: number; d: number; opacity: number }> = ({
  x,
  z,
  w,
  d,
  opacity,
}) => {
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: blobTex(),
        transparent: true,
        depthWrite: false,
        opacity: 1,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [],
  );
  material.opacity = opacity;
  return (
    <mesh
      geometry={blobGeometry}
      material={material}
      position={[x, 0.012, z]}
      scale={[w, 1, d]}
      renderOrder={1}
    />
  );
};
