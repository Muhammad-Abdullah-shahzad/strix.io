import React from "react";
import { Folder } from "remotion";
import { CharactersPreviews } from "./characters/previews";
import { PropsPreviews } from "./props/previews";
import { SetsPreviews } from "./sets/previews";
import { StagePreviews } from "./stage/previews";
import { PixelPreviews } from "./packs/pixel/previews";
import { StickPreviews } from "./packs/stick/previews";

/** All cartoon-story Studio previews. Each folder's agent owns its own previews.tsx. */
export const CartoonPreviews: React.FC = () => (
  <Folder name="Cartoon">
    <Folder name="Cartoon-Characters">
      <CharactersPreviews />
    </Folder>
    <Folder name="Cartoon-Props">
      <PropsPreviews />
    </Folder>
    <Folder name="Cartoon-Sets">
      <SetsPreviews />
    </Folder>
    <Folder name="Cartoon-Stage">
      <StagePreviews />
    </Folder>
    <Folder name="Cartoon-Stick">
      <StickPreviews />
    </Folder>
    <Folder name="Cartoon-Pixel">
      <PixelPreviews />
    </Folder>
  </Folder>
);
