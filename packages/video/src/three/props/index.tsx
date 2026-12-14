/**
 * Props for the 3D looks: the scene props (scene.tsx) and the hand-held props (held.tsx), with each
 * scene prop's natural size at "medium" and its depth layer. Base centre at the origin, front +z.
 */
import React from "react";
import type { SceneProp } from "@strix/shared";
import { LookCtx } from "../characters/parts";
import type { Prop3DProps } from "../types";
import { SceneItem } from "./scene";
import { ProductStand } from "./product";

export { HeldProp3D } from "./held";

type Size = { width: number; depth: number; height: number };
const S = (width: number, depth: number, height: number): Size => ({ width, depth, height });

/** Natural footprint (width × depth) and height in metres at size "medium" (a person is 1.7 m). */
export const PROP3D_SIZE: Record<SceneProp, Size> = {
  "coin-pile": S(0.45, 0.35, 0.2),
  "money-bag": S(0.45, 0.4, 0.48),
  "treasure-chest": S(0.85, 0.55, 0.85),
  scroll: S(0.6, 0.2, 0.9),
  books: S(0.42, 0.32, 0.43),
  crown: S(0.36, 0.36, 0.4),
  sword: S(0.7, 0.55, 1.05),
  shield: S(0.75, 0.3, 0.8),
  flag: S(1.0, 0.3, 2.7),
  torch: S(0.3, 0.3, 1.8),
  cart: S(2.1, 1.2, 1.0),
  ship: S(5.4, 1.8, 5.2),
  tent: S(2.4, 2.2, 2.5),
  column: S(0.72, 0.72, 3.2),
  statue: S(0.96, 0.96, 2.6),
  throne: S(1.0, 0.9, 1.75),
  tree: S(2.4, 2.2, 4.2),
  rock: S(1.2, 1.0, 0.75),
  house: S(3.5, 3.0, 4.0),
  tower: S(2.5, 2.5, 7.4),
  wall: S(4.0, 0.6, 2.2),
  gate: S(3.2, 0.9, 3.3),
  table: S(1.4, 0.8, 0.75),
  computer: S(1.0, 0.6, 1.4),
  "chart-board": S(1.0, 0.6, 1.75),
  globe: S(0.6, 0.5, 1.0),
  map: S(1.2, 0.5, 1.5),
  rocket: S(1.6, 1.6, 5.7),
  planet: S(2.0, 1.4, 2.2),
  "test-tubes": S(0.8, 0.5, 1.15),
  lightbulb: S(0.6, 0.6, 0.96),
  clock: S(0.66, 0.46, 2.26),
  hourglass: S(0.4, 0.4, 0.7),
  wheat: S(0.9, 0.4, 1.1),
  barrel: S(0.62, 0.62, 0.86),
  fire: S(1.0, 1.0, 0.9),
  desk: S(1.4, 0.7, 1.3),
  sofa: S(2.1, 0.9, 0.95),
  bed: S(2.0, 1.4, 1.2),
  package: S(0.5, 0.4, 0.38),
  "package-pile": S(1.6, 0.6, 1.45),
  "shopping-bags": S(0.95, 0.35, 0.7),
  "shopping-cart": S(1.1, 0.6, 1.05),
  speaker: S(0.5, 0.4, 0.96),
  microphone: S(0.4, 0.4, 1.55),
  camera: S(0.75, 0.75, 1.45),
  tv: S(1.5, 0.45, 1.4),
  plant: S(0.9, 0.9, 1.15),
  lamp: S(0.5, 0.5, 1.7),
  fridge: S(0.8, 0.7, 1.8),
  car: S(3.6, 1.6, 1.4),
  bike: S(1.75, 0.5, 1.0),
  "paper-pile": S(0.5, 0.4, 0.9),
  "trash-bin": S(0.6, 0.5, 0.8),
  whiteboard: S(1.5, 0.5, 1.8),
  dumbbells: S(0.8, 0.5, 0.24),
  product: S(1.0, 1.0, 1.5),
};

/** Where a prop sits relative to the actors: behind them (big set pieces), level with them, or in front (small items). */
export const PROP3D_LAYER: Record<SceneProp, "back" | "mid" | "front"> = {
  "coin-pile": "front",
  "money-bag": "front",
  "treasure-chest": "front",
  scroll: "mid",
  books: "front",
  crown: "front",
  sword: "mid",
  shield: "front",
  flag: "mid",
  torch: "mid",
  cart: "mid",
  ship: "back",
  tent: "back",
  column: "back",
  statue: "back",
  throne: "mid",
  tree: "back",
  rock: "mid",
  house: "back",
  tower: "back",
  wall: "back",
  gate: "back",
  table: "mid",
  computer: "mid",
  "chart-board": "mid",
  globe: "mid",
  map: "mid",
  rocket: "back",
  planet: "back",
  "test-tubes": "mid",
  lightbulb: "mid",
  clock: "mid",
  hourglass: "front",
  wheat: "front",
  barrel: "mid",
  fire: "mid",
  desk: "mid",
  sofa: "mid",
  bed: "back",
  package: "front",
  "package-pile": "mid",
  "shopping-bags": "front",
  "shopping-cart": "mid",
  speaker: "mid",
  microphone: "mid",
  camera: "mid",
  tv: "back",
  plant: "mid",
  lamp: "mid",
  fridge: "back",
  car: "back",
  bike: "mid",
  "paper-pile": "mid",
  "trash-bin": "front",
  whiteboard: "back",
  dumbbells: "front",
  product: "mid",
};

/** One scene prop in the look's style. Base centre at the origin, front toward +z. */
export const Prop3D: React.FC<Prop3DProps> = ({ look, kind, frame, fps, seed, theme, time, fill }) => (
  <LookCtx.Provider value={look}>
    {kind === "product" ? (
      <ProductStand frame={frame} fps={fps} seed={seed} theme={theme} />
    ) : (
      <SceneItem kind={kind} frame={frame} fps={fps} seed={seed} theme={theme} time={time} fill={fill} />
    )}
  </LookCtx.Provider>
);

/** Props that pile up item by item when they "grow", instead of scaling up. */
export const PILE_PROPS: ReadonlySet<SceneProp> = new Set<SceneProp>(["package-pile", "paper-pile"]);
