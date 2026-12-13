import React from "react";
import { Folder } from "remotion";
import { Characters3DPreviews } from "./characters/previews";
import { Stage3DPreviews } from "./stage/previews";
import { World3DPreviews } from "./world/previews";

/** All 3D Studio previews. Each folder's agent owns its own previews.tsx. */
export const ThreePreviews: React.FC = () => (
  <Folder name="ThreeD">
    <Folder name="ThreeD-Characters">
      <Characters3DPreviews />
    </Folder>
    <Folder name="ThreeD-World">
      <World3DPreviews />
    </Folder>
    <Folder name="ThreeD-Stage">
      <Stage3DPreviews />
    </Folder>
  </Folder>
);
