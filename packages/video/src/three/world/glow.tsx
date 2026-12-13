/**
 * Soft glows as point sprites in one draw call: lamp halos, torch glows, stars, fireflies. A small shader
 * (no texture): per-point size in metres, colour, strength, and an optional twinkle phase.
 */
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";

export type GlowPoint = {
  x: number;
  y: number;
  z: number;
  size: number;
  color: string;
  strength?: number;
  twinkle?: number;
};

const VERT = /* glsl */ `
  attribute float aSize;
  attribute float aStrength;
  attribute float aTwinkle;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uScale;
  uniform float uFixed;
  varying vec3 vColor;
  varying float vStrength;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float tw = aTwinkle > 0.0 ? 0.62 + 0.38 * sin(uTime * (1.3 + aTwinkle * 2.1) + aTwinkle * 40.0) : 1.0;
    vStrength = aStrength * tw;
    vColor = aColor;
    gl_Position = projectionMatrix * mv;
    float px = uFixed > 0.5 ? aSize : aSize * uScale / max(0.1, -mv.z);
    gl_PointSize = clamp(px, 1.0, 900.0);
  }
`;

const FRAG = /* glsl */ `
  uniform float uSoft;
  varying vec3 vColor;
  varying float vStrength;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r = length(d) * 2.0;
    if (r > 1.0) discard;
    float core = smoothstep(1.0, 0.0, r);
    float a = uSoft > 0.5 ? core * core : smoothstep(1.0, 0.55, r);
    gl_FragColor = vec4(vColor * vStrength, a * min(1.0, vStrength));
    #include <colorspace_fragment>
  }
`;

/**
 * @param fixedSize sizes are in px (stars) instead of metres.
 * @param soft additive soft halo (true) or a solid round dot (false: stars).
 */
export const GlowPoints: React.FC<{
  points: readonly GlowPoint[];
  time: number;
  /** Viewport height in px over 2·tan(fov/2): converts metres to px at a distance. */
  scale: number;
  fixedSize?: boolean;
  soft?: boolean;
  renderOrder?: number;
  depthTest?: boolean;
}> = ({ points, time, scale, fixedSize = false, soft = true, renderOrder = 5, depthTest = true }) => {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const n = points.length;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const strength = new Float32Array(n);
    const tw = new Float32Array(n);
    const c = new THREE.Color();
    points.forEach((p, i) => {
      pos.set([p.x, p.y, p.z], i * 3);
      c.set(p.color);
      col.set([c.r, c.g, c.b], i * 3);
      size[i] = p.size;
      strength[i] = p.strength ?? 1;
      tw[i] = p.twinkle ?? 0;
    });
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aStrength", new THREE.BufferAttribute(strength, 1));
    g.setAttribute("aTwinkle", new THREE.BufferAttribute(tw, 1));
    g.computeBoundingSphere();
    return g;
  }, [points]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uFixed: { value: 0 }, uSoft: { value: 1 } },
        transparent: true,
        depthWrite: false,
        depthTest,
        blending: soft ? THREE.AdditiveBlending : THREE.NormalBlending,
      }),
    [soft, depthTest],
  );
  useLayoutEffect(() => {
    const u = material.uniforms as Record<string, { value: number }>;
    (u.uTime as { value: number }).value = time;
    (u.uScale as { value: number }).value = scale;
    (u.uFixed as { value: number }).value = fixedSize ? 1 : 0;
    (u.uSoft as { value: number }).value = soft ? 1 : 0;
  }, [material, time, scale, fixedSize, soft]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  if (points.length === 0) return null;
  return <points geometry={geometry} material={material} renderOrder={renderOrder} frustumCulled={false} />;
};
