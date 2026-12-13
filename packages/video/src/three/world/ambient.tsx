/**
 * Ambient motion of a set, all from absolute time: water waves, waving flags, rising smoke, moving parts
 * (windmill blades, cars, gears, boats), birds, fireflies.
 */
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { random } from "remotion";
import type { Look3D } from "../types";
import { ShapeKit } from "./builder";
import { GlowPoints, type GlowPoint } from "./glow";
import { glowMaterial, plainMaterial, solidMaterial } from "./materials";
import type { Dyn, FlagSpec, SmokeSpec, WaterSpec } from "./types";

/* ---------------- water ---------------- */

export const Water: React.FC<{ look: Look3D; spec: WaterSpec; time: number; sky: string }> = ({
  look,
  spec,
  time,
  sky,
}) => {
  const { geometry, base, cells } = useMemo(() => {
    const xMax = spec.xMax ?? 170;
    const zMin = spec.zMin ?? -230;
    // Fine cells near the stage, coarse far.
    const xs: number[] = [];
    const zs: number[] = [];
    const step = look === "blocky" ? 1 : 1.4;
    for (let x = -xMax; x <= xMax + 1e-6;) {
      xs.push(x);
      const d = Math.abs(x);
      x += d < 26 ? step : Math.min(12, step + (d - 26) * 0.25);
    }
    for (let z = spec.zMax; z >= zMin - 1e-6;) {
      zs.push(z);
      const d = Math.abs(z);
      z -= d < 30 ? step : Math.min(14, step + (d - 30) * 0.25);
    }
    const pos: number[] = [];
    const col: number[] = [];
    const cellsOut: { x: number; z: number }[] = [];
    const near = new THREE.Color(spec.color);
    const deep = new THREE.Color(spec.deep);
    const skyC = new THREE.Color(sky);
    const c = new THREE.Color();
    for (let j = 0; j < zs.length - 1; j++) {
      for (let i = 0; i < xs.length - 1; i++) {
        const x0 = xs[i] as number;
        const x1 = xs[i + 1] as number;
        const z0 = zs[j] as number;
        const z1 = zs[j + 1] as number;
        const quad = [
          [x0, z0],
          [x0, z1],
          [x1, z1],
          [x0, z0],
          [x1, z1],
          [x1, z0],
        ];
        const cz = (z0 + z1) / 2;
        const depth = Math.min(1, (spec.zMax - cz) / 40);
        c.copy(near).lerp(deep, depth);
        // Far water picks up the sky colour (cheap fresnel).
        c.lerp(skyC, Math.min(0.55, Math.max(0, (-cz - 30) / 160)));
        for (const [x, z] of quad) {
          pos.push(x as number, spec.level, z as number);
          col.push(c.r, c.g, c.b);
        }
        cellsOut.push({ x: (x0 + x1) / 2, z: cz });
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
    return { geometry: g, base: Float32Array.from(pos), cells: cellsOut };
  }, [look, spec, sky]);

  useLayoutEffect(() => {
    const p = geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = p.array as Float32Array;
    const wave = (x: number, z: number) => {
      const fade = Math.min(1, Math.max(0.25, (spec.zMax - z) / 6));
      return (
        (Math.sin(x * 0.45 + time * 1.3 + z * 0.2) * 0.09 +
          Math.sin(z * 0.7 - time * 1.7) * 0.07 +
          Math.sin((x + z) * 0.23 + time * 0.8) * 0.06) *
        fade
      );
    };
    if (look === "blocky") {
      // Each tile bobs as a flat block of water.
      cells.forEach((cell, i) => {
        const y = spec.level + Math.round(wave(cell.x, cell.z) / 0.06) * 0.06;
        for (let v = 0; v < 6; v++) arr[(i * 6 + v) * 3 + 1] = y;
      });
    } else {
      for (let i = 0; i < arr.length; i += 3)
        arr[i + 1] = spec.level + wave(base[i] as number, base[i + 2] as number);
    }
    p.needsUpdate = true;
    geometry.computeVertexNormals();
  }, [geometry, base, cells, time, look, spec]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  const material = useMemo(() => solidMaterial(look), [look]);
  return <mesh geometry={geometry} material={material} receiveShadow />;
};

/* ---------------- flags ---------------- */

const Flag: React.FC<{ look: Look3D; f: FlagSpec; time: number; hang: boolean }> = ({
  look,
  f,
  time,
  hang,
}) => {
  const nx = look === "blocky" ? 6 : 10;
  const ny = look === "blocky" ? 3 : 5;
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(f.w, f.h, nx, ny);
    // Attached edge at x = 0 (pole flags) or y = 0 (hanging banners).
    if (hang) g.translate(0, -f.h / 2, 0);
    else g.translate(f.w / 2, 0, 0);
    return g.toNonIndexed();
  }, [f.w, f.h, nx, ny, hang]);
  const base = useMemo(() => Float32Array.from(geometry.getAttribute("position").array), [geometry]);
  useLayoutEffect(() => {
    const p = geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = p.array as Float32Array;
    const ph = f.phase ?? 0;
    for (let i = 0; i < arr.length; i += 3) {
      const x = base[i] as number;
      const y = base[i + 1] as number;
      if (hang) {
        const d = -y / f.h;
        arr[i + 2] = Math.sin(time * 2.2 + y * 2 + x * 1.5 + ph) * 0.06 * d;
        arr[i] = x + Math.sin(time * 1.4 + ph) * 0.03 * d;
      } else {
        const d = x / f.w;
        arr[i + 2] =
          Math.sin(x * 3.2 - time * 6 + ph) * 0.12 * d + Math.sin(y * 2 - time * 3.1 + ph) * 0.04 * d;
        arr[i + 1] = y - d * d * 0.06;
      }
    }
    p.needsUpdate = true;
    geometry.computeVertexNormals();
  }, [geometry, base, time, f, hang]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  const material = useMemo(() => {
    const m = plainMaterial(look, f.color, { emissive: f.color, emissiveIntensity: 0.12 });
    m.side = THREE.DoubleSide;
    return m;
  }, [look, f.color]);
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={[f.x, f.y, f.z]}
      rotation={[0, f.ry ?? 0, 0]}
      castShadow
    />
  );
};

export const Flags: React.FC<{ look: Look3D; flags: readonly FlagSpec[]; time: number }> = ({
  look,
  flags,
  time,
}) => (
  <>
    {flags.map((f, i) => (
      <Flag key={i} look={look} f={f} time={time} hang={Boolean(f.hang)} />
    ))}
  </>
);

/* ---------------- smoke ---------------- */

const PUFFS = 7;

export const Smoke: React.FC<{
  look: Look3D;
  sources: readonly SmokeSpec[];
  time: number;
  color: string;
  fade: string;
}> = ({ look, sources, time, color, fade }) => {
  const geometry = useMemo(() => {
    const k = new ShapeKit(look, "smoke");
    k.blob(0, -0.5, 0, 1, 1, 1, "#FFFFFF", { noAo: true });
    return k.solid.build();
  }, [look]);
  const material = useMemo(() => {
    const m = plainMaterial(look, "#FFFFFF", { emissive: "#FFFFFF", emissiveIntensity: 0.25 });
    (m as THREE.MeshLambertMaterial).vertexColors = false;
    return m;
  }, [look]);
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geometry, material, Math.max(1, sources.length * PUFFS));
    m.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(Math.max(1, sources.length * PUFFS) * 3),
      3,
    );
    m.frustumCulled = false;
    return m;
  }, [geometry, material, sources.length]);
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    const c0 = new THREE.Color(color);
    const c1 = new THREE.Color(fade);
    const c = new THREE.Color();
    sources.forEach((s, si) => {
      for (let i = 0; i < PUFFS; i++) {
        const rate = s.rate ?? 0.16;
        const age = (((time * rate + i / PUFFS + si * 0.37) % 1) + 1) % 1;
        const idx = si * PUFFS + i;
        const sz = s.size * (0.45 + age * 1.6) * (age > 0.85 ? (1 - age) / 0.15 : 1);
        o.position.set(
          s.x + Math.sin(age * 3 + si) * 0.25 + age * 1.4,
          s.y + age * 4.5 * s.size,
          s.z - age * 0.6,
        );
        o.scale.setScalar(Math.max(0.001, sz));
        o.rotation.set(0, age * 2 + i, 0);
        o.updateMatrix();
        mesh.setMatrixAt(idx, o.matrix);
        c.copy(s.color ? new THREE.Color(s.color) : c0).lerp(c1, Math.min(1, age * 1.1));
        mesh.setColorAt(idx, c);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [mesh, sources, time, color, fade]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  if (sources.length === 0) return null;
  return <primitive object={mesh} />;
};

/* ---------------- moving parts ---------------- */

const DynPart: React.FC<{ look: Look3D; dyn: Dyn; time: number }> = ({ look, dyn, time }) => {
  const { solid, glow } = useMemo(() => {
    const k = new ShapeKit(look, `dyn:${dyn.key}`);
    dyn.build(k);
    return {
      solid: k.solid.vertexCount ? k.solid.build() : null,
      glow: k.glowCount ? k.glowB.build() : null,
    };
  }, [look, dyn]);
  useLayoutEffect(
    () => () => {
      solid?.dispose();
      glow?.dispose();
    },
    [solid, glow],
  );
  const tr = dyn.at(time);
  if (tr.visible === false) return null;
  const s = tr.s ?? 1;
  const scale: [number, number, number] = typeof s === "number" ? [s, s, s] : s;
  return (
    <group position={tr.p ?? [0, 0, 0]} rotation={tr.r ?? [0, 0, 0]} scale={scale}>
      {solid ? (
        <mesh geometry={solid} material={solidMaterial(look)} castShadow={dyn.cast !== false} receiveShadow />
      ) : null}
      {glow ? <mesh geometry={glow} material={glowMaterial()} /> : null}
    </group>
  );
};

export const DynParts: React.FC<{ look: Look3D; parts: readonly Dyn[]; time: number }> = ({
  look,
  parts,
  time,
}) => (
  <>
    {parts.map((d) => (
      <DynPart key={d.key} look={look} dyn={d} time={time} />
    ))}
  </>
);

/* ---------------- birds & fireflies ---------------- */

export const Birds: React.FC<{ look: Look3D; count: number; time: number; seed: number; color: string }> = ({
  look,
  count,
  time,
  seed,
  color,
}) => {
  const wing = useMemo(() => {
    const k = new ShapeKit(look, "bird");
    k.boxC(0.3, 0, 0, 0.6, 0.04, 0.22, "#FFFFFF", { noAo: true });
    return k.solid.build();
  }, [look]);
  const material = useMemo(() => {
    const m = plainMaterial(look, color, { emissive: color, emissiveIntensity: 0.3 });
    (m as THREE.MeshLambertMaterial).vertexColors = false;
    m.side = THREE.DoubleSide;
    return m;
  }, [look, color]);
  useLayoutEffect(() => () => wing.dispose(), [wing]);
  const birds = Array.from({ length: count }, (_, i) => {
    const r = (k: string) => random(`bird:${seed}:${i}:${k}`);
    const span = 120;
    const speed = 2.2 + r("v") * 1.2;
    const dir = r("d") > 0.5 ? 1 : -1;
    const x = ((((r("x") * span + time * speed * dir) % span) + span) % span) - span / 2;
    const y = 11 + r("y") * 8 + Math.sin(time * 0.7 + i) * 0.6;
    const z = -28 - r("z") * 30;
    const flap = Math.sin(time * 9 + i * 1.7) * 0.6;
    return { x, y, z, flap, dir };
  });
  return (
    <>
      {birds.map((b, i) => (
        <group key={i} position={[b.x, b.y, b.z]} rotation={[0, b.dir > 0 ? 0 : Math.PI, 0]} scale={1.3}>
          <mesh geometry={wing} material={material} rotation={[Math.PI / 2, 0, b.flap]} />
          <mesh geometry={wing} material={material} rotation={[Math.PI / 2, Math.PI, b.flap]} />
        </group>
      ))}
    </>
  );
};

export const Fireflies: React.FC<{
  count: number;
  time: number;
  seed: number;
  scale: number;
  sw: number;
}> = ({ count, time, seed, scale, sw }) => {
  const pts: GlowPoint[] = Array.from({ length: count }, (_, i) => {
    const r = (k: string) => random(`ff:${seed}:${i}:${k}`);
    const side = r("s") > 0.5 ? 1 : -1;
    const x0 = side * (sw + 0.5 + r("x") * 6);
    const z0 = -1.5 - r("z") * 8;
    return {
      x: x0 + Math.sin(time * (0.4 + r("a") * 0.5) + i) * 0.6,
      y: 0.4 + r("y") * 2.2 + Math.sin(time * (0.7 + r("b")) + i * 2) * 0.3,
      z: z0 + Math.cos(time * (0.35 + r("c") * 0.4) + i) * 0.5,
      size: 0.32,
      color: "#D8FF7A",
      strength: 0.5 + 0.5 * Math.max(0, Math.sin(time * (1.5 + r("f") * 2) + i * 3)),
    };
  });
  return <GlowPoints points={pts} time={time} scale={scale} />;
};
