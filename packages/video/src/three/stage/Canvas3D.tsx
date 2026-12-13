/**
 * The WebGL canvas every 3D stage draws into: fixed pixel ratio, PCF shadows, no tone mapping (sRGB
 * colours land as picked), and a camera driven by a Rig each frame.
 */
import React, { useLayoutEffect } from "react";
import type * as THREE from "three";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { applyRig, type Rig } from "./camera";

const CameraRig: React.FC<{ rig: Rig }> = ({ rig }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    applyRig(camera, rig);
  }, [camera, rig]);
  return null;
};

/** Antialiasing costs ~10–20% in software GL; keep it on (edges of flat-shaded geometry shimmer without). */
export const CANVAS_ANTIALIAS = true;

export const Canvas3D: React.FC<{ width: number; height: number; rig: Rig; children: React.ReactNode }> = ({
  width,
  height,
  rig,
  children,
}) => (
  <ThreeCanvas
    width={width}
    height={height}
    dpr={1}
    flat
    shadows="percentage"
    gl={{
      antialias: CANVAS_ANTIALIAS,
      powerPreference: "high-performance",
      stencil: false,
      preserveDrawingBuffer: false,
    }}
    camera={{ fov: rig.fov, near: 0.1, far: 600, position: [rig.x, rig.y, rig.z] }}
    style={{ position: "absolute", left: 0, top: 0 }}
  >
    <CameraRig rig={rig} />
    {children}
  </ThreeCanvas>
);
