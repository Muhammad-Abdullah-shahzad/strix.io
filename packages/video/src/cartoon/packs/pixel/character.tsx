/**
 * <Character> for the pixel pack: picks a view and pose for the action this frame, builds the sprite grid
 * (memoised per distinct pose) and draws it as one path per colour, scaled so one art pixel is
 * CHARACTER_HEIGHT / 32 stage units. Facing left mirrors the sprite.
 */
import React from "react";
import { actionTravel, CHARACTER_HEIGHT, type CharacterProps } from "../../types";
import { drawAnimal } from "./animals";
import { drawPerson } from "./person";
import { effectiveExpression, poseOf, tickOf } from "./poses";
import { INK_ID } from "./palette";
import { Grid, gridPaths, Lru, PixelPaths, type PathPart } from "./raster";

/** Art pixels per average adult. */
export const PERSON_PX = 32;
/** One art pixel in stage units. */
export const PX = CHARACTER_HEIGHT / PERSON_PX;

const CACHE = new Lru<PathPart[]>(900);
const SHADOWS = new Map<number, PathPart[]>();

/** A flat pixel contact shadow: two rows of dark pixels centred under the feet, straddling the ground line. */
export function pixelShadow(width: number): PathPart[] {
  const w = Math.max(4, Math.round(width / 2) * 2);
  const hit = SHADOWS.get(w);
  if (hit) return hit;
  const g = new Grid(w + 4, 3, Math.floor(w / 2) + 2, 1);
  g.hline(-w / 2, w / 2 - 1, -1, INK_ID);
  g.hline(-w / 2 + 2, w / 2 - 3, 0, INK_ID);
  const parts = gridPaths(g);
  SHADOWS.set(w, parts);
  return parts;
}
const SHADOW_W: Record<string, number> = { person: 14, owl: 14, dog: 20, cat: 14, bird: 8 };
const BUILD_W: Record<string, number> = { slim: -2, average: 0, broad: 2, child: -3, elder: 0 };

export const PixelCharacter: React.FC<CharacterProps> = (p) => {
  const { member, action, facing, frame, fps, durationInFrames, seed, holding } = p;
  const travel = actionTravel(action, frame, fps, durationInFrames);
  const gait = travel.gait;
  const view = facing === "front" && !gait ? "front" : "side";
  const flip = facing === "left" ? -1 : 1;
  const t = tickOf(frame, fps);
  const phase = seed % 7;
  const gaitTick = tickOf(frame, fps, gait === "run" ? 12 : 8);
  const mouth: 0 | 1 | 2 = p.mouth > 0.65 ? 2 : p.mouth > 0.3 ? 1 : 0;
  const blink = p.blink > 0.5;

  let parts: PathPart[];
  if (member.kind === "person") {
    const pose = poseOf(action, view, t, phase, gait, holding, gaitTick);
    const expression = effectiveExpression(action, p.expression);
    const animated = (pose.fx?.length ?? 0) > 0 || holding === "torch" || holding === "flag";
    const key = [
      member.build,
      member.skin,
      member.hair,
      member.hairColor,
      member.outfit,
      member.outfitColor,
      member.headwear,
      member.facialHair,
      member.accessory,
      view,
      JSON.stringify(pose),
      expression,
      mouth,
      blink ? 1 : 0,
      holding ?? "",
      animated ? t % 24 : 0,
      p.theme.accent,
    ].join("|");
    parts =
      CACHE.get(key) ??
      CACHE.set(
        key,
        gridPaths(
          drawPerson({ member, view, pose, expression, mouth, blink, holding, t, accent: p.theme.accent }),
        ),
      );
  } else {
    const key = [
      member.kind,
      member.outfitColor,
      member.hairColor,
      member.accessory,
      member.headwear,
      view,
      action,
      gait ?? "",
      gait ? gaitTick % 4 : t % 48,
      phase,
      p.expression,
      mouth,
      blink ? 1 : 0,
    ].join("|");
    parts =
      CACHE.get(key) ??
      CACHE.set(
        key,
        gridPaths(
          drawAnimal({
            member,
            view,
            action,
            t: t + phase,
            gait,
            gaitTick,
            expression: effectiveExpression(action, p.expression),
            mouth,
            blink,
          }),
        ),
      );
  }
  const sw =
    (SHADOW_W[member.kind] ?? 14) +
    (member.kind === "person" ? (BUILD_W[member.build] ?? 0) + (action === "sit" ? 4 : 0) : 0);
  return (
    <g transform={`scale(${flip * PX} ${PX})`} shapeRendering="crispEdges">
      <g opacity={0.3}>
        <PixelPaths parts={pixelShadow(sw)} />
      </g>
      <PixelPaths parts={parts} />
    </g>
  );
};
