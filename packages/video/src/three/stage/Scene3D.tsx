/**
 * One cartoon-story scene drawn in 3D (blocky, lowpoly or toon): the same storyboard stage as the 2D
 * CartoonScene, as a real set with actors and props, covered in shots (../../cartoon/shots.ts) with a 3D
 * camera per framing and hard cuts between shots. Bubbles, the overlay card and the on-screen chip are 2D
 * layers on top, anchored to the projected heads; the caption band (below the ground line) stays clear of
 * faces. Pixels depend only on this scene, its words, the voice levels, global props and the absolute frame.
 */
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, useVideoConfig } from "remotion";
import type {
  CartoonAction,
  CastMember,
  Expression,
  Stage,
  Theme,
  TimeOfDay,
  VideoScene,
  WordTiming,
} from "@strix/shared";
import type { CartoonLayout, Rect, StageFrame } from "../../layout";
import { useSceneFrame } from "../../lib/frame";
import { fadeIn, lerp, springAt } from "../../lib/motion";
import { blinkAt, voiceLevelAt } from "../../host/HostLayer";
import { Chip, chipHeight } from "../../ui/surfaces";
import { planShots, shotAt, type Shot, type ShotPace } from "../../cartoon/shots";
import {
  BubbleView,
  bubbleGeom,
  chooseBubble,
  measureBubble,
  type HeadAnchor,
  type Obstacle,
} from "../../cartoon/stage/Bubble";
import { chipText, OverlayCard, SkyDim } from "../../cartoon/stage/OverlayCard";
import { headMetrics3D, KITS_3D } from "../kits";
import { KIND_HEIGHT_3D, type Kit3D, type Look3D } from "../types";
import { buildSetCached, World3D } from "../world";
import { Canvas3D } from "./Canvas3D";
import { figure3D, headExtra } from "./figure";
import { frameEdges, project, stageCamera, type Rig, type StageCamera } from "./camera";
import { ContactShadow, Dust } from "./effects";
import {
  actorAt,
  planStage3D,
  seedOf,
  TRAVEL_ACTIONS,
  travelFrames,
  type ActorPlan3D,
  type Facing,
  type PropPlan3D,
  type StagePlan3D,
} from "./plan";
import { shotRigAt, solveShot, type Blocker, type ShotRig, type ShotView, type Subject } from "./shots3d";
import { ScreenShot3D } from "./ScreenShot3D";
import { ProductContext, useProduct } from "../../product/context";

/** Head-top height (m) of a cast member doing an action, in a look (matches the 3D characters). */
export function headTop3D(look: Look3D, member: CastMember, action: CartoonAction): number {
  return figure3D(look, member, action).headTop;
}

/**
 * Wide-shot scale per look: blocky people are ~1.3 m across the arms (vs ~0.6 m), so the blocky stage
 * camera stands further back (people a little smaller in wides, the five marks further apart).
 */
const SPREAD: Record<Look3D, { tall: number; wide: number }> = {
  blocky: { tall: 1.25, wide: 1.12 },
  lowpoly: { tall: 1, wide: 1 },
  toon: { tall: 1, wide: 1 },
};
const spreadOf = (look: Look3D, width: number, height: number): number =>
  width > height * 1.2 ? SPREAD[look].wide : SPREAD[look].tall;
const spreadFrame = <T extends StageFrame>(sf: T, k: number): T =>
  k === 1 ? sf : { ...sf, personPx: sf.personPx / k };

/** Half the stage width (m) the world keeps clear: the plain stage band at the plain camera. */
function stageHalfWidthOf(cl: CartoonLayout, width: number, height: number, look: Look3D): number {
  const cam = stageCamera(width, height, spreadFrame(cl.plain, spreadOf(look, width, height)));
  return (cl.plain.band.x1 - cl.plain.band.x0) / 2 / cam.ppm;
}

/** Stage camera + actor band (m) for a stage frame. 16:9 with the side card keeps the plain camera. */
function stageGeometry(
  stage: Stage,
  cl: CartoonLayout | null,
  sf0: StageFrame,
  width: number,
  height: number,
  look: Look3D,
): { cam: StageCamera; band: { x0: number; x1: number } } {
  const sf = spreadFrame(sf0, spreadOf(look, width, height));
  const sideCard = Boolean(cl && stage.overlay && cl.withOverlay.side === "right");
  const cam = stageCamera(width, height, sf, sideCard && cl ? cl.plain.band : sf.band);
  return { cam, band: { x0: cam.worldX(sf.band.x0), x1: cam.worldX(sf.band.x1) } };
}

type Motion3D = { dx: number; dy: number; s: number; rot: number; shadow: number; visible: boolean };

/** Per-frame motion of a prop instance (pop / fall / grow / shrink / shake / float), in metres. */
function propMotion3D(p: PropPlan3D, frame: number, fps: number, durationInFrames: number): Motion3D {
  const id: Motion3D = { dx: 0, dy: 0, s: 1, rot: 0, shadow: 1, visible: true };
  const phase = (p.seed % 1000) / 1000;
  switch (p.prop.motion) {
    case "pop": {
      const s = springAt(frame, fps, Math.round(0.2 * fps) + p.delay, "pop");
      return { ...id, s, shadow: Math.min(1, s), visible: s > 0.01 };
    }
    case "fall": {
      const start = Math.round(0.15 * fps) + p.delay;
      const len = Math.max(6, Math.round(0.5 * fps));
      const t = Math.max(0, Math.min(1, (frame - start) / len));
      const q = frame - start - len;
      const squash = q >= 0 && q < 9 ? Math.sin((q / 9) * Math.PI) * (1 - q / 9) : 0;
      return {
        ...id,
        dy: 3.2 * (1 - t * t),
        s: 1 - 0.1 * squash,
        shadow: 0.25 + 0.75 * t,
        visible: frame >= start,
      };
    }
    case "grow": {
      const s = lerp(
        frame,
        [
          Math.round(0.15 * fps) + p.delay,
          Math.max(Math.round(0.6 * fps), Math.round(durationInFrames * 0.6)),
        ],
        [0.2, 1],
        Easing.inOut(Easing.cubic),
      );
      return { ...id, s, shadow: s };
    }
    case "shrink": {
      const s = lerp(
        frame,
        [Math.round(durationInFrames * 0.35), Math.round(durationInFrames * 0.88)],
        [1, 0],
        Easing.in(Easing.cubic),
      );
      return { ...id, s, shadow: s, visible: s > 0.02 };
    }
    case "shake": {
      const period = Math.round(1.6 * fps);
      const burst = Math.round(0.6 * fps);
      const c = (frame + Math.round(phase * period)) % period;
      const amp = c < burst ? Math.sin((c / burst) * Math.PI) : 0;
      // A 3 Hz rattle in seconds (per-frame angles alias into flicker at 30 fps).
      const w = (frame / fps) * Math.PI * 2 * 3;
      return { ...id, rot: amp * 0.06 * Math.sin(w), dx: amp * p.w * 0.012 * Math.sin(w + 1.1) };
    }
    case "float": {
      const t = frame / fps;
      const bob = Math.sin(t * Math.PI * 0.85 + phase * 6.28);
      const back = p.layer === "back";
      const lift = back ? 0 : 0.22;
      return {
        ...id,
        dy: lift + bob * (back ? Math.min(0.04, p.h * 0.03) : 0.06),
        rot: Math.sin(t * 1.7 + phase * 6.28) * (back ? 0.025 : 0.05),
        shadow: lift > 0 ? 0.6 + bob * 0.08 : 1,
      };
    }
    default:
      return id;
  }
}

const DUST: Record<Look3D, { opacity: number; count: number }> = {
  blocky: { opacity: 0.85, count: 80 },
  lowpoly: { opacity: 0.55, count: 55 },
  toon: { opacity: 0.6, count: 60 },
};

const dustColor = (time: TimeOfDay): string =>
  time === "night" ? "#BFD4FF" : time === "sunset" ? "#FFD9A0" : "#FFF6DC";

/** Props + actors + contact shadows + dust (inside the canvas). Shared by the scene and the still. */
const StageContent: React.FC<{
  plan: StagePlan3D;
  look: Look3D;
  kit: Kit3D;
  stage: Stage;
  theme: Theme;
  frame: number;
  absFrame: number;
  fps: number;
  durationInFrames: number;
  edges: { left: number; right: number };
  glowScale: number;
  sw: number;
  seed: number;
  mouthOf: (a: ActorPlan3D) => number;
  blinkOf: (a: ActorPlan3D) => number;
  expressionOf: (a: ActorPlan3D) => Expression;
}> = ({
  plan,
  look,
  kit,
  stage,
  theme,
  frame,
  absFrame,
  fps,
  durationInFrames,
  edges,
  glowScale,
  sw,
  seed,
  mouthOf,
  blinkOf,
  expressionOf,
}) => {
  const { Character, Prop } = kit;
  return (
    <>
      {plan.props.map((p) => {
        const m = propMotion3D(p, frame, fps, durationInFrames);
        if (!m.visible) return null;
        return (
          <React.Fragment key={p.key}>
            <ContactShadow
              x={p.x + m.dx}
              z={p.z}
              w={p.w * 1.25 * Math.max(0.2, m.s)}
              d={p.d * 1.25 * Math.max(0.2, m.s)}
              opacity={0.32 * m.shadow}
            />
            <group
              position={[p.x + m.dx, m.dy, p.z]}
              rotation={[0, 0, m.rot]}
              scale={p.s * Math.max(0.001, m.s)}
            >
              <Prop
                look={look}
                kind={p.prop.kind}
                frame={frame}
                fps={fps}
                seed={p.seed}
                theme={theme}
                time={stage.time}
              />
            </group>
          </React.Fragment>
        );
      })}
      {plan.actors.map((a) => {
        const now = actorAt(a, frame, fps, durationInFrames, edges);
        if (!now.visible) return null;
        const w =
          a.member.kind === "person"
            ? Math.max(0.75, a.width * 0.6)
            : 0.6 * KIND_HEIGHT_3D[a.member.kind] * 2;
        return (
          <React.Fragment key={a.key}>
            <ContactShadow x={now.x} z={0.02} w={w} d={w * 0.62} opacity={0.38} />
            <group position={[now.x, 0, 0]}>
              <Character
                look={look}
                member={a.member}
                action={a.actor.action}
                expression={expressionOf(a)}
                facing={now.facing}
                holding={a.actor.holding ?? undefined}
                seat={a.actor.seat}
                mouth={mouthOf(a)}
                blink={blinkOf(a)}
                frame={frame}
                fps={fps}
                durationInFrames={durationInFrames}
                seed={a.seed}
                theme={theme}
              />
            </group>
          </React.Fragment>
        );
      })}
      <Dust
        time={absFrame / fps}
        scale={glowScale}
        color={dustColor(stage.time)}
        opacity={DUST[look].opacity}
        count={DUST[look].count}
        seed={seed}
        halfWidth={sw}
      />
    </>
  );
};

/** A posed head in the actor's frame: centre and real top (hair / headwear included). */
type PosedHead = { c: [number, number, number]; top: number };

/** Screen head anchor of an actor under a rig (posed head when given, else the plan's standing head). */
function headAnchor(
  a: ActorPlan3D,
  x: number,
  facing: string,
  rig: Rig,
  width: number,
  head?: PosedHead,
): HeadAnchor & { cy: number } {
  const dir = facing === "left" ? -1 : facing === "right" ? 1 : 0;
  const c: [number, number, number] = head
    ? [x + head.c[0], head.c[1], head.c[2]]
    : [x + dir * a.headR * 0.3, a.height - a.headR, 0.05];
  const top = project(rig, c[0], head ? head.top : a.top, c[2]);
  const centre = project(rig, c[0], c[1], c[2]);
  const r = Math.max(4, (centre.y - top.y) * 0.85);
  return {
    x: centre.x,
    top: top.y,
    r,
    cy: centre.y,
    lean: dir !== 0 ? (dir as -1 | 1) : centre.x < width / 2 ? 1 : -1,
  };
}

/** Face rect on screen (bubble obstacle). */
function faceRectOn(
  a: ActorPlan3D,
  x: number,
  facing: string,
  rig: Rig,
  width: number,
  head?: PosedHead,
): Rect {
  const h = headAnchor(a, x, facing, rig, width, head);
  return { x: h.x - h.r * 1.1, y: h.top, width: h.r * 2.2, height: h.r * 2.3 };
}

export type Scene3DProps = {
  scene: VideoScene;
  stage: Stage;
  cast: readonly CastMember[];
  look: Look3D;
  theme: Theme;
  cl: CartoonLayout;
  seed: number;
  /** The scene's own words (captions timing; lip sync fallback). */
  words: readonly WordTiming[];
  voiceLevels: readonly number[] | null | undefined;
  brandHandle: string | null;
  /** The previous scene is on another set or time (or there is none): the shots open wide. Default true. */
  newSet?: boolean;
};

/**
 * One 3D cartoon-story scene (drop-in for CartoonScene on 3D looks): the actors on their set, or, for a
 * product-screen stage (stage.screen), the device close-up.
 */
export const Scene3D: React.FC<Scene3DProps> = (props) => {
  const { width, height } = useVideoConfig();
  const { cl, look, stage } = props;
  const sw = useMemo(() => stageHalfWidthOf(cl, width, height, look), [cl, width, height, look]);
  return stage.screen ? (
    <ScreenShot3D {...props} screen={stage.screen} stageHalfWidth={sw} />
  ) : (
    <StageScene3D {...props} />
  );
};

const StageScene3D: React.FC<Scene3DProps> = ({
  scene,
  stage,
  cast,
  look,
  theme,
  cl,
  seed,
  words,
  voiceLevels,
  brandHandle,
  newSet = true,
}) => {
  const frame = useSceneFrame();
  const { fps, width, height } = useVideoConfig();
  const product = useProduct();
  const dur = scene.durationInFrames;
  const abs = scene.startFrame + frame;
  const u = cl.layout.scale;
  const kit = KITS_3D[look];
  const sf: StageFrame = stage.overlay ? cl.withOverlay : cl.plain;
  const landscape = cl.layout.orientation === "landscape";
  const pace: ShotPace = landscape ? "calm" : "fast";

  const sw = useMemo(() => stageHalfWidthOf(cl, width, height, look), [cl, width, height, look]);
  const { cam, band } = useMemo(
    () => stageGeometry(stage, cl, sf, width, height, look),
    [stage, cl, sf, width, height, look],
  );
  const plan = useMemo(
    () => planStage3D(stage, cast, band, seed, scene.index, fps, kit, (m, act) => figure3D(look, m, act)),
    [stage, cast, band, seed, scene.index, fps, kit, look],
  );
  const edges = useMemo(() => frameEdges(cam.base), [cam]);
  const shots = useMemo(
    () =>
      planShots({
        stage,
        durationInFrames: dur,
        fps,
        startFrame: scene.startFrame,
        words,
        newSet,
        pace,
        seed,
        sceneIndex: scene.index,
      }),
    [stage, dur, fps, scene.startFrame, words, newSet, pace, seed, scene.index],
  );
  const level = voiceLevelAt(abs, fps, voiceLevels, words);
  const focus = plan.actors.find((a) => a.actor.speaking) ?? plan.actors.find((a) => a.actor.bubble);
  const focusX = focus ? focus.x : null;

  // onScreenText chip: inside the card with an overlay; otherwise at the top of the stage when there's room.
  const text = chipText(scene);
  const chipRect = useMemo((): Rect | null => {
    if (stage.overlay || !text) return null;
    const ch = chipHeight(u);
    const w = Math.min(sf.bubbleSafe.width, text.length * 22 * u * 0.8 + 90 * u);
    const tallest = Math.min(...plan.actors.map((a) => project(cam.base, a.x, a.top, 0).y), sf.groundY);
    const y = sf.bubbleSafe.y + 12 * u;
    if (tallest - (y + ch) < 150 * u) return null;
    return { x: (sf.band.x0 + sf.band.x1) / 2 - w / 2, y, width: w, height: ch };
  }, [stage.overlay, text, u, sf, plan, cam]);

  const view = useMemo((): ShotView => {
    const side = stage.overlay && cl.withOverlay.side === "right";
    return {
      x0: 0,
      x1: side ? cl.withOverlay.card.x - height * 0.012 : width,
      y0: chipRect ? chipRect.y + chipRect.height + 10 * u : sf.bubbleSafe.y,
      y1: sf.groundY,
    };
  }, [stage.overlay, cl.withOverlay, chipRect, sf, width, height, u]);

  // Bubbles: each shot places them once (a little after they pop, or at the cut), then they follow the heads.
  const bubbleActors = useMemo(
    () =>
      plan.actors
        .filter((a) => a.actor.bubble)
        .sort((a, b) => Number(b.actor.speaking) - Number(a.actor.speaking) || a.x - b.x),
    [plan],
  );
  const tail = Math.max(24 * u, sf.personPx * 0.06);
  const bubbleSizes = useMemo(
    () =>
      bubbleActors.flatMap((a) => {
        const b = a.actor.bubble;
        if (!b) return [];
        const size = measureBubble(b.text, b.kind, theme, {
          maxWidth: Math.min(sf.bubbleSafe.width * 0.92, width * (landscape ? 0.26 : 0.5)),
          maxFontSize: (landscape ? 46 : 52) * u,
          u,
          fontFamily: null,
        });
        const tf = travelFrames(a.actor.action, fps, dur);
        const popAt = Math.max(Math.round(0.3 * fps), tf.arrive !== null ? tf.arrive + 3 : 0);
        return [{ a, size, popAt, leaveAt: tf.leave }];
      }),
    [bubbleActors, theme, sf, width, landscape, u, fps, dur],
  );
  // Each shot's camera is solved once, at a reference frame a third of the way in.
  const colliders = useMemo(
    () => buildSetCached(look, stage.set, stage.time, sw, theme, seed).colliders,
    [look, stage.set, stage.time, sw, theme, seed],
  );
  const headAt = (a: ActorPlan3D, f: number, facing: Facing) =>
    headMetrics3D(look, a.member, facing, a.actor.action, {
      frame: f,
      fps,
      durationInFrames: dur,
      seed: a.seed,
      holding: a.actor.holding,
      seat: a.actor.seat,
    });
  const posed = (a: ActorPlan3D, f: number, facing: Facing): PosedHead => {
    const m = headAt(a, f, facing);
    return { c: m.center, top: m.top + headExtra(look, a.member) };
  };
  const solved = useMemo((): ShotRig[] => {
    return shots.map((shot, i) => {
      const ref = Math.min(shot.to - 1, shot.from + Math.round((shot.to - shot.from) * 0.35));
      const subjects: Subject[] = [];
      const blockers: Blocker[] = [];
      for (const a of plan.actors) {
        const now = actorAt(a, ref, fps, dur, edges);
        if (!now.visible) continue;
        // The posed head over the shot (leans, bows, sitting, recoils), from the kit's own pose code.
        const extra = headExtra(look, a.member);
        const heads: [number, number, number][] = [];
        let top = 0;
        const step = Math.max(1, Math.round((shot.to - shot.from) / 8));
        for (let f = shot.from; f < shot.to; f += step) {
          const at = actorAt(a, f, fps, dur, edges);
          if (!at.visible) continue;
          const m = headAt(a, f, at.facing);
          heads.push([at.x + m.center[0], m.center[1], m.center[2]]);
          top = Math.max(top, m.top + extra);
        }
        const mr = headAt(a, ref, now.facing);
        const face: [number, number, number] = [now.x + mr.center[0], mr.center[1], mr.center[2]];
        subjects.push({
          index: a.index,
          x: now.x,
          z: 0,
          headTop: mr.top,
          top: Math.max(top, mr.top + extra),
          face,
          heads,
          bow: a.bow,
          headR: a.member.kind === "person" ? mr.half[1] : mr.radius / 1.25,
          facing: now.facing,
          action: a.actor.action,
          talks: Boolean(a.actor.bubble),
          bubblePx: (() => {
            const b = bubbleSizes.find((x) => x.a === a);
            return b ? b.size.h + tail : 0;
          })(),
          holding: Boolean(a.actor.holding),
        });
        const r = a.member.kind === "person" ? Math.max(0.22, a.width * 0.22) : 0.2;
        blockers.push({ x0: now.x - r, x1: now.x + r, y0: 0, y1: a.height, z0: -r, z1: r, actor: a.index });
      }
      for (const p of plan.props) {
        blockers.push({
          x0: p.x - p.w / 2,
          x1: p.x + p.w / 2,
          y0: 0,
          y1: p.h + (p.prop.motion === "float" && p.layer !== "back" ? 0.3 : 0),
          z0: p.z - p.d / 2,
          z1: p.z + p.d / 2,
          prop: p.index,
        });
      }
      return solveShot(
        shot,
        {
          cam,
          stage,
          durationInFrames: dur,
          view,
          colliders,
          blockers,
          subjects,
          props: plan.props.map((p) => ({ index: p.index, x: p.x, z: p.z, w: p.w, d: p.d, h: p.h })),
          centreX: plan.centreX,
          focusX,
          seed: seedOf(`${seed}:${scene.index}`),
        },
        i,
      );
    });
  }, [
    shots,
    plan,
    fps,
    dur,
    edges,
    cam,
    stage,
    view,
    colliders,
    focusX,
    seed,
    scene.index,
    bubbleSizes,
    tail,
  ]);

  const rigAtFrame = (f: number): { rig: Rig; shot: Shot; index: number } => {
    const shot = shotAt(shots, f);
    const index = Math.max(0, shots.indexOf(shot));
    const faces: [number, number, number][] = [];
    for (const a of plan.actors) {
      if (TRAVEL_ACTIONS.has(a.actor.action)) continue;
      const at = actorAt(a, f, fps, dur, edges);
      const m = headAt(a, f, at.facing);
      faces.push([at.x + m.center[0], m.center[1], m.center[2]]);
    }
    const rig = shotRigAt(
      shot,
      solved[index] ?? { kind: "wide" },
      f,
      { cam, stage, durationInFrames: dur, centreX: plan.centreX, focusX },
      (ai) => {
        const a = plan.actors.find((x) => x.index === ai);
        return a ? actorAt(a, f, fps, dur, edges).x : null;
      },
      faces,
    );
    return { rig, shot, index };
  };
  const { rig, index: shotIndex } = rigAtFrame(frame);

  const placements = useMemo(
    () =>
      shots.map((shot, si) => {
        const placed: ({ candidate: number } | null)[] = [];
        const boxes: Rect[] = [];
        for (const { a, size, popAt } of bubbleSizes) {
          const ref = Math.min(shot.to - 1, Math.max(shot.from, popAt + 6));
          const { rig: r } = rigAtFrame(ref);
          const now = actorAt(a, ref, fps, dur, edges);
          const head = headAnchor(a, now.x, now.facing, r, width, posed(a, ref, now.facing));
          if (
            (solved[si]?.kind === "aim" && solved[si].framing === "insert") ||
            !now.visible ||
            head.x < view.x0 ||
            head.x > view.x1 ||
            head.cy < 0 ||
            head.cy > view.y1
          ) {
            placed.push(null);
            continue;
          }
          const obstacles: Obstacle[] = boxes.map((rect) => ({ rect, weight: 5 }));
          if (chipRect) obstacles.push({ rect: chipRect, weight: 4 });
          if (stage.overlay) obstacles.push({ rect: cl.withOverlay.card, weight: 6 });
          for (const o of plan.actors) {
            const on = actorAt(o, ref, fps, dur, edges);
            if (on.visible)
              obstacles.push({
                rect: faceRectOn(o, on.x, on.facing, r, width, posed(o, ref, on.facing)),
                weight: o === a ? 3 : 2,
              });
          }
          const g = chooseBubble(size, head, sf.bubbleSafe, tail, obstacles);
          boxes.push(g.box);
          placed.push({ candidate: g.candidate });
        }
        return placed;
      }),
    // rigAtFrame is a pure function of the deps below.
    [
      shots,
      solved,
      bubbleSizes,
      view,
      chipRect,
      stage,
      plan,
      cl.withOverlay.card,
      sf,
      tail,
      fps,
      dur,
      width,
      edges,
    ],
  );

  const glowScale = height / (2 * Math.tan(((rig.fov / 2) * Math.PI) / 180));
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Canvas3D width={width} height={height} rig={rig}>
        <ProductContext.Provider value={product}>
          <World3D
            look={look}
            set={stage.set}
            time={stage.time}
            stageHalfWidth={sw}
            frame={frame}
            fps={fps}
            absFrame={abs}
            seed={seed}
            theme={theme}
          />
          <StageContent
            plan={plan}
            look={look}
            kit={kit}
            stage={stage}
            theme={theme}
            frame={frame}
            absFrame={abs}
            fps={fps}
            durationInFrames={dur}
            edges={edges}
            glowScale={glowScale}
            sw={sw}
            seed={seed}
            mouthOf={(a) => (a.actor.speaking ? level : 0)}
            blinkOf={(a) => blinkAt(abs, fps, seedOf(`blink:${seed}:${a.member.id}`))}
            expressionOf={(a) => a.actor.expression}
          />
        </ProductContext.Provider>
      </Canvas3D>
      {stage.overlay ? (
        <SkyDim card={cl.withOverlay.card} side={cl.withOverlay.side} width={width} height={height} />
      ) : null}
      {bubbleSizes.map(({ a, size, popAt, leaveAt }, bi) => {
        const placement = placements[shotIndex]?.[bi];
        if (frame < popAt || !placement) return null;
        const out = leaveAt !== null ? lerp(frame, [leaveAt, leaveAt + 5], [1, 0]) : 1;
        if (out <= 0) return null;
        const now = actorAt(a, frame, fps, dur, edges);
        const g = bubbleGeom(
          placement.candidate,
          size,
          headAnchor(a, now.x, now.facing, rig, width, posed(a, frame, now.facing)),
          sf.bubbleSafe,
          tail,
        );
        return (
          <BubbleView
            key={a.key}
            kind={a.actor.bubble?.kind ?? "say"}
            size={size}
            geom={g}
            theme={theme}
            u={u}
            pop={springAt(frame, fps, popAt, "pop") * out}
            opacity={fadeIn(frame, popAt, 3)}
            width={width}
            height={height}
          />
        );
      })}
      {stage.overlay ? (
        <OverlayCard
          scene={scene}
          theme={theme}
          layout={cl.layout}
          card={cl.withOverlay.card}
          seed={seed}
          brandHandle={brandHandle}
          frame={frame}
          fps={fps}
        />
      ) : chipRect && text ? (
        <div
          style={{
            position: "absolute",
            left: chipRect.x,
            top: chipRect.y,
            width: chipRect.width,
            display: "flex",
            justifyContent: "center",
            opacity: fadeIn(frame, 0, 5),
            transform: `translateY(${(1 - springAt(frame, fps, 0, "pop")) * -16 * u}px)`,
          }}
        >
          <Chip theme={theme} text={text} scale={u} maxWidth={chipRect.width} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/**
 * A frozen, expressive moment of a 3D stage (thumbnails): no bubbles, captions or card; eyes open,
 * neutral faces turned to surprise so they read at thumbnail size. `sf`: getCartoonThumbFrame(width, height).
 */
export const Scene3DStill: React.FC<{
  stage: Stage;
  cast: readonly CastMember[];
  look: Look3D;
  theme: Theme;
  sf: StageFrame;
  seed: number;
  width: number;
  height: number;
  /** Frame of a 5 s scene to freeze (walk-ins have arrived, walk-outs haven't left). */
  at?: number;
  fps?: number;
}> = ({ stage, cast, look, theme, sf, seed, width, height, at = 54, fps = 30 }) => {
  const kit = KITS_3D[look];
  const product = useProduct();
  const dur = 150;
  const { cam, band } = useMemo(
    () => stageGeometry(stage, null, sf, width, height, look),
    [stage, sf, width, height, look],
  );
  const sw = Math.max(1.2, (band.x1 - band.x0) / 2 + Math.abs((band.x0 + band.x1) / 2));
  const plan = useMemo(
    () => planStage3D(stage, cast, band, seed, 0, fps, kit, (m, act) => figure3D(look, m, act)),
    [stage, cast, band, seed, fps, kit, look],
  );
  const edges = useMemo(() => frameEdges(cam.base), [cam]);
  // A slight push and a lower camera than the video's establishing shot: more heroic at thumbnail size.
  const rig: Rig = useMemo(() => {
    const b = cam.base;
    const m = 1.08;
    return {
      ...b,
      z: b.z / m,
      y: 0.35 + (b.y - 0.35) / m - 0.15,
      x: plan.centreX - (plan.centreX - b.x) / m,
    };
  }, [cam, plan.centreX]);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Canvas3D width={width} height={height} rig={rig}>
        <ProductContext.Provider value={product}>
          <World3D
            look={look}
            set={stage.set}
            time={stage.time}
            stageHalfWidth={sw}
            frame={at}
            fps={fps}
            absFrame={at}
            seed={seed}
            theme={theme}
          />
          <StageContent
            plan={plan}
            look={look}
            kit={kit}
            stage={stage}
            theme={theme}
            frame={at}
            absFrame={at}
            fps={fps}
            durationInFrames={dur}
            edges={edges}
            glowScale={height / (2 * Math.tan(((rig.fov / 2) * Math.PI) / 180))}
            sw={sw}
            seed={seed}
            mouthOf={(a) => (a.actor.speaking ? 0.55 : 0)}
            blinkOf={() => 0}
            expressionOf={(a) => (a.actor.expression === "neutral" ? "surprised" : a.actor.expression)}
          />
        </ProductContext.Provider>
      </Canvas3D>
    </AbsoluteFill>
  );
};
