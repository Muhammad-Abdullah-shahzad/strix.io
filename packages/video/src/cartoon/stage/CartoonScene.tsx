import React, { useId, useMemo } from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import type { CastMember, Expression, Stage, Theme, VideoScene, WordTiming } from "@strix/shared";
import type { CartoonLayout, Rect, StageFrame } from "../../layout";
import { useSceneFrame } from "../../lib/frame";
import { fadeIn, lerp, springAt } from "../../lib/motion";
import { blinkAt, voiceLevelAt } from "../../host/HostLayer";
import { Chip, chipHeight } from "../../ui/surfaces";
import type { ArtPack, Camera, SetProps } from "../types";
import { planShots, type Framing, type ShotPace } from "../shots";
import { cameraAt, keepInView, STATIC_CAMERA, toScreen, type CameraContext } from "./camera";
import { guardShot, shotCamera, type ShotCameraInput, type ShotView, type StageShot } from "./shotCamera";
import { faceRect, planStage, seedOf, type ActorPlan, type StagePlan } from "./plan";
import { actorNow, travelFrames, World } from "./World";
import {
  BubbleView,
  bubbleGeom,
  chooseBubble,
  measureBubble,
  type HeadAnchor,
  type Obstacle,
} from "./Bubble";
import { chipText, OverlayCard, SkyDim } from "./OverlayCard";
import { setLighting } from "../sets";

/** Pixel sprites are ~32 art pixels tall: past this zoom a close-up is a handful of blocks. */
const PIXEL_MAX_ZOOM = 2.4;

/** The set's light on actors and props, scaled by how much the look wants it (ArtPack.lightTint). */
function lightingFor(pack: ArtPack, stage: Stage): { multiply: string; strength: number } | null {
  if (!pack.lightTint) return null;
  const l = setLighting(stage.time, stage.set);
  return l.strength > 0 ? { multiply: l.multiply, strength: l.strength * pack.lightTint } : null;
}

const rectToScreen = (r: Rect, cam: Camera, w: number, h: number): Rect => {
  const a = toScreen(cam, w, h, r.x, r.y);
  const b = toScreen(cam, w, h, r.x + r.width, r.y + r.height);
  return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
};

function headAnchor(
  a: ActorPlan,
  x: number,
  facing: string,
  cam: Camera,
  w: number,
  h: number,
  groundY: number,
): HeadAnchor {
  const dir = facing === "left" ? -1 : facing === "right" ? 1 : 0;
  const p = toScreen(cam, w, h, x + dir * a.geo.x, groundY + a.geo.top);
  const c = toScreen(cam, w, h, x, groundY + a.geo.cy);
  return {
    x: p.x,
    top: p.y,
    cy: c.y,
    r: a.geo.r * cam.zoom,
    lean: dir !== 0 ? (dir as -1 | 1) : p.x < w / 2 ? 1 : -1,
  };
}

/** Camera context of a scene's establishing shot (focus follows the first speaking actor, else the first with a bubble). */
function cameraContext(stage: Stage, plan: StagePlan, width: number, height: number): CameraContext {
  const focus = plan.actors.find((a) => a.actor.speaking) ?? plan.actors.find((a) => a.actor.bubble);
  const sideCard = stage.overlay && plan.band.x1 < width * 0.75;
  return {
    keep: plan.keep,
    view: sideCard ? { x0: 0, x1: plan.band.x1 + width * 0.02 } : undefined,
    width,
    height,
    groundY: plan.groundY,
    personPx: plan.personPx,
    centreX: plan.centreX,
    focusX: focus ? focus.markX : null,
    panAmp: sideCard ? 0.022 : 0.045,
  };
}

/** Set + props + actors, behind everything else. Shared by the video and the thumbnail. */
export const StageLayers: React.FC<{
  stage: Stage;
  plan: StagePlan;
  pack: ArtPack;
  cam: Camera;
  /** The establishing camera (travel and falls are measured against it). Default: `cam`. */
  worldCam?: Camera;
  sf: StageFrame;
  theme: Theme;
  seed: number;
  frame: number;
  absFrame: number;
  fps: number;
  durationInFrames: number;
  width: number;
  height: number;
  mouthOf: (a: ActorPlan) => number;
  blinkOf: (a: ActorPlan) => number;
  expressionOf?: (a: ActorPlan) => Expression;
  /** Drawn between the backdrop and the actors (e.g. the sky dim behind an overlay card). */
  behind?: React.ReactNode;
}> = ({
  stage,
  plan,
  pack,
  cam,
  worldCam,
  sf,
  theme,
  seed,
  frame,
  absFrame,
  fps,
  durationInFrames,
  width,
  height,
  mouthOf,
  blinkOf,
  expressionOf,
  behind,
}) => {
  const shadowId = `stage-shadow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const { SetBackdrop, SetForeground } = pack;
  const setProps: SetProps = {
    set: stage.set,
    time: stage.time,
    width,
    height,
    groundY: sf.groundY,
    personPx: sf.personPx,
    camera: cam,
    frame,
    fps,
    absFrame,
    seed,
    theme,
  };
  return (
    <>
      <SetBackdrop {...setProps} />
      {behind}
      <World
        plan={plan}
        pack={pack}
        cam={cam}
        worldCam={worldCam}
        width={width}
        height={height}
        frame={frame}
        fps={fps}
        durationInFrames={durationInFrames}
        theme={theme}
        time={stage.time}
        shadowId={shadowId}
        lighting={lightingFor(pack, stage)}
        mouthOf={mouthOf}
        blinkOf={blinkOf}
        expressionOf={expressionOf}
      />
      <SetForeground {...setProps} />
    </>
  );
};

export type CartoonSceneProps = {
  scene: VideoScene;
  stage: Stage;
  cast: readonly CastMember[];
  pack: ArtPack;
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
 * One cartoon-story scene: set (with camera) → back props → actors and mid props by depth → front props →
 * set foreground → bubbles → overlay card. The scene is covered in shots (../shots.ts: wide, medium,
 * close, insert, low) with hard cuts between them; each shot is a 2D camera on the same world. Pixels
 * depend only on this scene (and whether the previous one shares its set), its words, the voice levels,
 * global props and the absolute frame.
 */
export const CartoonScene: React.FC<CartoonSceneProps> = ({
  scene,
  stage,
  cast,
  pack,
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
  const dur = scene.durationInFrames;
  const abs = scene.startFrame + frame;
  const u = cl.layout.scale;
  const sf: StageFrame = stage.overlay ? cl.withOverlay : cl.plain;
  const plan = useMemo(
    () => planStage(stage, cast, sf, seed, scene.index, fps, pack),
    [stage, cast, sf, seed, scene.index, fps, pack],
  );
  const landscape = cl.layout.orientation === "landscape";
  const pace: ShotPace = landscape ? "calm" : "fast";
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
        allowInserts: !pack.pixelGrid,
      }),
    [stage, dur, fps, scene.startFrame, words, newSet, pace, seed, scene.index, pack.pixelGrid],
  );
  const level = voiceLevelAt(abs, fps, voiceLevels, words);

  // onScreenText chip: inside the card with an overlay; otherwise at the top of the stage when there's room.
  const text = chipText(scene);
  const chipRect = useMemo((): Rect | null => {
    if (stage.overlay || !text) return null;
    const ch = chipHeight(u);
    const w = Math.min(sf.bubbleSafe.width, text.length * 22 * u * 0.8 + 90 * u);
    const tallest = Math.min(...plan.actors.map((a) => plan.groundY + a.geo.top), plan.groundY);
    const y = sf.bubbleSafe.y + 12 * u;
    if (tallest - (y + ch) < 150 * u) return null;
    return { x: plan.centreX - w / 2, y, width: w, height: ch };
  }, [stage.overlay, text, u, sf, plan]);

  // Cameras: the establishing camera (the stage's own move) and the shot camera on screen.
  const camCtx = useMemo(() => cameraContext(stage, plan, width, height), [stage, plan, width, height]);
  const [view, tightView] = useMemo((): [ShotView, ShotView] => {
    const side = stage.overlay && cl.withOverlay.side === "right";
    const tight = {
      x0: 0,
      x1: side ? cl.withOverlay.card.x - height * 0.012 : width,
      y0: sf.bubbleSafe.y,
      y1: plan.groundY,
    };
    return [chipRect ? { ...tight, y0: chipRect.y + chipRect.height + 10 * u } : tight, tight];
  }, [stage.overlay, cl.withOverlay, chipRect, sf, plan, width, height, u]);
  // The chip (onScreenText without a card) shows on wide, medium and low shots; close-ups and inserts drop it.
  const chipShown = (fr: Framing) => fr !== "close" && fr !== "insert";
  const worldCamAt = (f: number) => cameraAt(stage.camera, f, dur, camCtx);
  const shotInput: ShotCameraInput = {
    stage,
    plan,
    width,
    height,
    view,
    tightView,
    maxZoom: pack.pixelGrid ? PIXEL_MAX_ZOOM : undefined,
    keep: camCtx,
    wideCamera: worldCamAt,
    actorAt: (a, ff) => actorNow(a, ff, fps, dur, worldCamAt(ff), width, height),
  };
  // Every shot is checked once: no face under the card, the chip or the captions (see guardShot).
  const stageShots = useMemo(
    () =>
      shots.map((shot) =>
        guardShot(shot, shotInput, {
          obstacles: (fr) => [
            cl.caption,
            ...(stage.overlay ? [cl.withOverlay.card] : []),
            ...(chipRect && chipShown(fr) ? [chipRect] : []),
          ],
        }),
      ),
    // shotInput's functions are pure in the deps below.
    [shots, plan, view, tightView, camCtx, chipRect, cl, stage, width, height, fps, dur, pack.pixelGrid],
  );
  const shotOn = (f: number): StageShot =>
    stageShots.find((s) => f >= s.from && f < s.to) ?? (stageShots[stageShots.length - 1] as StageShot);
  const chipOn = (f: number) => chipShown(shotOn(f).framing);
  const camAt = (f: number) => shotCamera(shotOn(f), f, shotInput);
  const worldCam = worldCamAt(frame);
  const cam = camAt(frame);

  // Bubbles: each picks a placement once (when it is fully in), then follows its actor's head.
  const bubbleActors = useMemo(
    () =>
      plan.actors
        .filter((a) => a.actor.bubble)
        .sort((a, b) => Number(b.actor.speaking) - Number(a.actor.speaking) || a.markX - b.markX),
    [plan],
  );
  const tail = Math.max(24 * u, plan.personPx * 0.06);
  const bubbleSizes = useMemo(
    () =>
      bubbleActors.flatMap((a) => {
        const b = a.actor.bubble;
        if (!b) return [];
        const size = measureBubble(b.text, b.kind, theme, {
          maxWidth: Math.min(sf.bubbleSafe.width * 0.92, width * (landscape ? 0.26 : 0.5)),
          maxFontSize: (landscape ? 46 : 52) * u,
          u,
          fontFamily: pack.bubbleFont,
        });
        const tf = travelFrames(a.actor.action, fps, dur);
        const popAt = Math.max(Math.round(0.3 * fps), tf.arrive !== null ? tf.arrive + 3 : 0);
        return [{ a, size, popAt, leaveAt: tf.leave }];
      }),
    [bubbleActors, theme, sf, width, landscape, u, pack.bubbleFont, fps, dur],
  );
  // Each shot places its bubbles once (a little after they pop, or at the cut), then they follow the heads.
  // Bubbles whose speaker is out of the shot (and all bubbles on inserts) are hidden for that shot.
  const placements = useMemo(
    () =>
      stageShots.map((shot) => {
        const placed: ({ candidate: number } | null)[] = [];
        const boxes: Rect[] = [];
        for (const { a, size, popAt } of bubbleSizes) {
          const ref = Math.min(shot.to - 1, Math.max(shot.from, popAt + 6));
          const camRef = camAt(ref);
          const wc = worldCamAt(ref);
          const now = actorNow(a, ref, fps, dur, wc, width, height);
          const head = headAnchor(a, now.x, now.facing, camRef, width, height, plan.groundY);
          const cy = head.cy ?? head.top + head.r;
          if (shot.framing === "insert" || head.x < view.x0 || head.x > view.x1 || cy < 0 || cy > view.y1) {
            placed.push(null);
            continue;
          }
          const obstacles: Obstacle[] = boxes.map((rect) => ({ rect, weight: 5 }));
          if (chipRect && chipOn(shot.from)) obstacles.push({ rect: chipRect, weight: 4 });
          if (stage.overlay) obstacles.push({ rect: cl.withOverlay.card, weight: 6 });
          for (const o of plan.actors) {
            const on = actorNow(o, ref, fps, dur, wc, width, height);
            obstacles.push({
              rect: rectToScreen(
                faceRect({ ...o, markX: on.x, facing: on.facing }, plan.groundY),
                camRef,
                width,
                height,
              ),
              weight: o === a ? 3 : 2,
            });
          }
          const g = chooseBubble(size, head, sf.bubbleSafe, tail, obstacles);
          boxes.push(g.box);
          placed.push({ candidate: g.candidate });
        }
        return placed;
      }),
    // camAt/worldCamAt are pure functions of the deps below.
    [
      stageShots,
      bubbleSizes,
      view,
      tightView,
      camCtx,
      chipRect,
      stage,
      plan,
      cl.withOverlay.card,
      sf,
      tail,
      fps,
      dur,
      width,
      height,
    ],
  );
  const shotIndex = Math.max(0, stageShots.indexOf(shotOn(frame)));

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <StageLayers
        stage={stage}
        plan={plan}
        pack={pack}
        cam={cam}
        worldCam={worldCam}
        sf={sf}
        theme={theme}
        seed={seed}
        frame={frame}
        absFrame={abs}
        fps={fps}
        durationInFrames={dur}
        width={width}
        height={height}
        mouthOf={(a) => (a.actor.speaking ? level : 0)}
        blinkOf={(a) => blinkAt(abs, fps, seedOf(`blink:${seed}:${a.member.id}`))}
        behind={
          stage.overlay ? (
            <SkyDim card={cl.withOverlay.card} side={cl.withOverlay.side} width={width} height={height} />
          ) : null
        }
      />
      {bubbleSizes.map(({ a, size, popAt, leaveAt }, bi) => {
        const placement = placements[shotIndex]?.[bi];
        if (frame < popAt || !placement) return null;
        const out = leaveAt !== null ? lerp(frame, [leaveAt, leaveAt + 5], [1, 0]) : 1;
        if (out <= 0) return null;
        const now = actorNow(a, frame, fps, dur, worldCam, width, height);
        const g = bubbleGeom(
          placement.candidate,
          size,
          headAnchor(a, now.x, now.facing, cam, width, height, plan.groundY),
          sf.bubbleSafe,
          tail,
        );
        const kind = a.actor.bubble?.kind ?? "say";
        return (
          <BubbleView
            key={a.key}
            kind={kind}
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
      ) : chipRect && text && chipOn(frame) ? (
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
 * A frozen, expressive moment of a stage (thumbnails): no bubbles, captions or card; eyes open, neutral
 * faces turned to surprise so they read at thumbnail size.
 */
export const CartoonStill: React.FC<{
  stage: Stage;
  cast: readonly CastMember[];
  pack: ArtPack;
  theme: Theme;
  sf: StageFrame;
  seed: number;
  width: number;
  height: number;
  /** Frame of a 5 s scene to freeze (walk-ins have arrived, walk-outs haven't left). */
  at?: number;
}> = ({ stage, cast, pack, theme, sf, seed, width, height, at = 54 }) => {
  const fps = 30;
  const dur = 150;
  const plan = useMemo(
    () => planStage({ ...stage, overlay: false }, cast, sf, seed, 0, fps, pack),
    [stage, cast, sf, seed, pack],
  );
  // Frame the actors inside the stage band (landscape: clear of the title on the left).
  const cam = keepInView(STATIC_CAMERA, {
    width,
    keep: plan.keep,
    view: { x0: Math.max(0, sf.band.x0), x1: Math.min(width, sf.band.x1) },
  });
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <StageLayers
        stage={stage}
        plan={plan}
        pack={pack}
        cam={cam}
        sf={sf}
        theme={theme}
        seed={seed}
        frame={at}
        absFrame={at}
        fps={fps}
        durationInFrames={dur}
        width={width}
        height={height}
        mouthOf={(a) => (a.actor.speaking || a.actor.bubble?.kind === "say" ? 0.6 : 0)}
        blinkOf={() => 0}
        expressionOf={(a) => (a.actor.expression === "neutral" ? "surprised" : a.actor.expression)}
      />
    </AbsoluteFill>
  );
};
