import React from "react";
import { withEverydayHeld, withEverydayProps } from "@strix/shared";
import type { HandheldProp, SceneProp } from "@strix/shared";
import type { HeldPropProps, PropArtProps } from "../types";
import { HELD_ART } from "./held";
import { type Art, glowFor } from "./paint";
import { Column, Gate, House, Planet, Rocket, Ship, Statue, Tent, Tower, Tree, Wall } from "./scene-big";
import { Books, CoinPile, Crown, MoneyBag, Scroll, Shield, Sword, TreasureChest } from "./scene-small";
import {
  Barrel,
  Cart,
  ChartBoard,
  Clock,
  Computer,
  Fire,
  Flag,
  Globe,
  Hourglass,
  Lightbulb,
  MapBoard,
  Rock,
  TestTubes,
  Throne,
  Table,
  Torch,
  Wheat,
} from "./scene-things";

/**
 * Natural size of each scene prop at size "medium", in stage units (an average adult is 400 tall): the
 * drawn silhouette's bounding box, base centre at (0,0). Ambient effects (smoke, glow, flag wave, sparks)
 * may reach a little beyond it.
 */
export const PROP_SIZE: Record<SceneProp, { width: number; height: number }> = withEverydayProps({
  // small, at the actors' feet
  "coin-pile": { width: 130, height: 56 },
  "money-bag": { width: 96, height: 116 },
  "treasure-chest": { width: 176, height: 150 },
  scroll: { width: 100, height: 126 },
  books: { width: 112, height: 88 },
  crown: { width: 116, height: 92 },
  sword: { width: 84, height: 176 },
  shield: { width: 104, height: 130 },
  "test-tubes": { width: 180, height: 146 },
  hourglass: { width: 116, height: 172 },
  // beside the actors
  flag: { width: 220, height: 520 },
  torch: { width: 90, height: 372 },
  cart: { width: 272, height: 166 },
  throne: { width: 216, height: 342 },
  table: { width: 304, height: 182 },
  computer: { width: 330, height: 340 },
  "chart-board": { width: 276, height: 396 },
  globe: { width: 180, height: 270 },
  map: { width: 300, height: 380 },
  lightbulb: { width: 120, height: 192 },
  clock: { width: 176, height: 494 },
  wheat: { width: 200, height: 256 },
  barrel: { width: 124, height: 158 },
  fire: { width: 176, height: 190 },
  rock: { width: 230, height: 126 },
  // behind the actors
  ship: { width: 700, height: 690 },
  tent: { width: 432, height: 362 },
  column: { width: 156, height: 640 },
  statue: { width: 212, height: 562 },
  tree: { width: 430, height: 630 },
  house: { width: 492, height: 516 },
  tower: { width: 292, height: 872 },
  wall: { width: 712, height: 352 },
  gate: { width: 568, height: 602 },
  rocket: { width: 340, height: 912 },
  planet: { width: 760, height: 440 },
});

/** Depth layer: "back" behind the actors, "mid" beside them, "front" at their feet (drawn over them). */
export const PROP_LAYER: Record<SceneProp, "back" | "mid" | "front"> = withEverydayProps({
  "coin-pile": "front",
  "money-bag": "front",
  "treasure-chest": "front",
  scroll: "front",
  books: "front",
  crown: "front",
  sword: "mid",
  shield: "front",
  "test-tubes": "front",
  hourglass: "mid",
  flag: "mid",
  torch: "mid",
  cart: "mid",
  throne: "mid",
  table: "mid",
  computer: "mid",
  "chart-board": "mid",
  globe: "mid",
  map: "mid",
  lightbulb: "mid",
  clock: "mid",
  wheat: "mid",
  barrel: "mid",
  fire: "mid",
  rock: "mid",
  ship: "back",
  tent: "back",
  column: "back",
  statue: "back",
  tree: "back",
  house: "back",
  tower: "back",
  wall: "back",
  gate: "back",
  rocket: "back",
  planet: "back",
});

const SCENE_ART: Record<SceneProp, Art> = withEverydayProps({
  "coin-pile": CoinPile,
  "money-bag": MoneyBag,
  "treasure-chest": TreasureChest,
  scroll: Scroll,
  books: Books,
  crown: Crown,
  sword: Sword,
  shield: Shield,
  flag: Flag,
  torch: Torch,
  cart: Cart,
  ship: Ship,
  tent: Tent,
  column: Column,
  statue: Statue,
  throne: Throne,
  tree: Tree,
  rock: Rock,
  house: House,
  tower: Tower,
  wall: Wall,
  gate: Gate,
  table: Table,
  computer: Computer,
  "chart-board": ChartBoard,
  globe: Globe,
  map: MapBoard,
  rocket: Rocket,
  planet: Planet,
  "test-tubes": TestTubes,
  lightbulb: Lightbulb,
  clock: Clock,
  hourglass: Hourglass,
  wheat: Wheat,
  barrel: Barrel,
  fire: Fire,
});

/** A scene prop in stage units, base centre at (0,0), y up is negative. Ambient motion comes from `frame`. */
export const PropArt: React.FC<PropArtProps> = ({ kind, frame, fps, seed, theme, time }) => {
  const Comp = SCENE_ART[kind];
  return (
    <Comp
      frame={frame}
      fps={fps}
      seed={seed}
      theme={theme}
      time={time}
      t={frame / Math.max(1, fps)}
      night={time === "night"}
      glow={glowFor(time)}
    />
  );
};

/**
 * A held prop: grip point (centre of the fist) at (0,0), held upright pointing up (−y), sized for a
 * ~28-unit hand. Draw the fist over it — except "shield", whose face covers the hand (draw the hand first).
 */
export const HeldProp: React.FC<HeldPropProps> = (props) => {
  const Comp = HELD_ART[props.kind];
  return <Comp {...props} t={props.frame / Math.max(1, props.fps)} />;
};

/** Held props whose face covers the hand: draw the fist before (behind) the prop. */
export const HELD_HAND_BEHIND: Record<HandheldProp, boolean> = withEverydayHeld({
  coin: false,
  "money-bag": false,
  scroll: false,
  book: false,
  sword: false,
  shield: true,
  spear: false,
  torch: false,
  flag: false,
  crown: false,
  phone: false,
  "test-tube": false,
  lightbulb: false,
  bread: false,
});
