import React from "react";
import { Easing } from "remotion";
import { baseHandheld, type CartoonAction, type Expression, type Theme, type TimeOfDay } from "@strix/shared";
import { lerp, springAt } from "../../lib/motion";
import { actionTravel, type ArtPack, type Camera, type Facing } from "../types";
import { cameraTransform, toWorld } from "./camera";
import type { ActorPlan, PropPlan, StagePlan } from "./plan";

export const INK = "#2B2233";

/** Per-channel multipliers for a multiply tint at a strength (1 = no change). */
function multiplyOf(hex: string, strength: number): [string, string, string] {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return ch.map((c) => (1 + strength * (c / 255 - 1)).toFixed(4)) as [string, string, string];
}

/** Where an actor is this frame (travel applied) and which way it faces. */
export function actorNow(
  a: ActorPlan,
  frame: number,
  fps: number,
  durationInFrames: number,
  cam: Camera,
  width: number,
  height: number,
) {
  const travel = actionTravel(a.actor.action, frame, fps, durationInFrames);
  if (travel.offset <= 0) return { x: a.markX, facing: a.facing, offset: 0, visible: true };
  const margin = a.shadowRx * 2.2 + a.heightPx * 0.3;
  const edge =
    a.side < 0
      ? toWorld(cam, width, height, 0, 0).x - margin
      : toWorld(cam, width, height, width, 0).x + margin;
  const x = a.markX + (edge - a.markX) * travel.offset;
  const leaving = a.actor.action === "walk-out";
  const facing: Facing = leaving ? (a.side < 0 ? "left" : "right") : a.side < 0 ? "right" : "left";
  return { x, facing, offset: travel.offset, visible: travel.offset < 1 };
}

/** First frame a walk-out starts moving, and the frame a walk-in/run arrives (null if neither). */
export function travelFrames(
  action: CartoonAction,
  fps: number,
  durationInFrames: number,
): { arrive: number | null; leave: number | null } {
  if (action === "walk-in" || action === "run") {
    for (let f = 0; f < durationInFrames; f++)
      if (actionTravel(action, f, fps, durationInFrames).offset <= 0.001) return { arrive: f, leave: null };
    return { arrive: durationInFrames, leave: null };
  }
  if (action === "walk-out") {
    for (let f = 0; f < durationInFrames; f++)
      if (actionTravel(action, f, fps, durationInFrames).offset > 0) return { arrive: null, leave: f };
    return { arrive: null, leave: null };
  }
  return { arrive: null, leave: null };
}

type Motion = {
  dx: number;
  dy: number;
  sx: number;
  sy: number;
  rot: number;
  shadow: number;
  visible: boolean;
};

/** Per-frame motion of a prop instance (pop / fall / grow / shrink / shake / float). */
function propMotion(
  p: PropPlan,
  frame: number,
  fps: number,
  durationInFrames: number,
  fallFrom: number,
  personPx: number,
): Motion {
  const id: Motion = { dx: 0, dy: 0, sx: 1, sy: 1, rot: 0, shadow: 1, visible: true };
  const phase = (p.seed % 1000) / 1000;
  switch (p.prop.motion) {
    case "pop": {
      const s = springAt(frame, fps, Math.round(0.2 * fps) + p.delay, "pop");
      return { ...id, sx: s, sy: s, shadow: Math.min(1, s), visible: s > 0.01 };
    }
    case "fall": {
      const start = Math.round(0.15 * fps) + p.delay;
      const len = Math.max(6, Math.round(0.5 * fps));
      const t = Math.max(0, Math.min(1, (frame - start) / len));
      const q = frame - start - len;
      const squash = q >= 0 && q < 9 ? Math.sin((q / 9) * Math.PI) * (1 - q / 9) : 0;
      return {
        ...id,
        dy: -fallFrom * (1 - t * t),
        sx: 1 + 0.12 * squash,
        sy: 1 - 0.16 * squash,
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
      return { ...id, sx: s, sy: s, shadow: s };
    }
    case "shrink": {
      const s = lerp(
        frame,
        [Math.round(durationInFrames * 0.35), Math.round(durationInFrames * 0.88)],
        [1, 0],
        Easing.in(Easing.cubic),
      );
      return { ...id, sx: s, sy: s, shadow: s, visible: s > 0.02 };
    }
    case "shake": {
      const period = Math.round(1.6 * fps);
      const burst = Math.round(0.6 * fps);
      const c = (frame + Math.round(phase * period)) % period;
      const amp = c < burst ? Math.sin((c / burst) * Math.PI) : 0;
      // A 3 Hz rattle in seconds (per-frame angles alias into flicker at 30 fps).
      const w = (frame / fps) * Math.PI * 2 * 3;
      return { ...id, rot: amp * 4 * Math.sin(w), dx: amp * p.w * 0.012 * Math.sin(w + 1.1) };
    }
    case "float": {
      // Small things hover above the ground; big back-layer things (ships, buildings) just bob and rock.
      const t = frame / fps;
      const bob = Math.sin(t * Math.PI * 0.85 + phase * 6.28);
      const lift = p.layer === "back" ? 0 : personPx * 0.12;
      const amp = p.layer === "back" ? Math.min(personPx * 0.02, p.h * 0.03) : personPx * 0.03;
      return {
        ...id,
        dy: -lift - bob * amp,
        rot: Math.sin(t * 1.7 + phase * 6.28) * (p.layer === "back" ? 1.5 : 3),
        shadow: lift > 0 ? 0.7 + bob * 0.08 : 1,
      };
    }
    default:
      return id;
  }
}

export type WorldProps = {
  plan: StagePlan;
  pack: ArtPack;
  cam: Camera;
  /**
   * The establishing (wide) camera: walk-ins/outs start and end just outside it and falls start above it,
   * so the world stays the same across cuts to closer shots. Default: `cam`.
   */
  worldCam?: Camera;
  width: number;
  height: number;
  frame: number;
  fps: number;
  durationInFrames: number;
  theme: Theme;
  time: TimeOfDay;
  shadowId: string;
  /** Tint for the set's light (night / sunset), multiplied over actors and props (strength already scaled by the pack). Null: none. */
  lighting?: { multiply: string; strength: number } | null;
  mouthOf: (a: ActorPlan) => number;
  blinkOf: (a: ActorPlan) => number;
  expressionOf?: (a: ActorPlan) => Expression;
};

/** Props and actors in one camera-transformed SVG: back props → actors + mid props by depth → front props. */
export const World: React.FC<WorldProps> = ({
  plan,
  pack,
  cam,
  worldCam = cam,
  width,
  height,
  frame,
  fps,
  durationInFrames,
  theme,
  time,
  shadowId,
  lighting,
  mouthOf,
  blinkOf,
  expressionOf,
}) => {
  const { Character, PropArt } = pack;
  const screenTop = toWorld(worldCam, width, height, 0, 0).y;

  type Item = { key: string; depth: number; shadow: React.ReactNode; body: React.ReactNode };
  const propItem = (p: PropPlan): Item | null => {
    const m = propMotion(p, frame, fps, durationInFrames, p.baseY - screenTop + p.h + 20, plan.personPx);
    if (!m.visible) return null;
    const rx = (p.w / 2) * 0.92 * Math.max(0, m.shadow) * Math.max(0.2, m.sx);
    const shadow =
      pack.contactShadows && rx > 1 ? (
        <ellipse
          cx={p.x + m.dx}
          cy={p.baseY}
          rx={rx}
          ry={Math.max(2, rx * 0.17)}
          fill={`url(#${shadowId})`}
        />
      ) : null;
    const body = (
      <g
        transform={`translate(${p.x + m.dx} ${p.baseY + m.dy}) rotate(${m.rot}) scale(${p.scale * m.sx} ${p.scale * m.sy})`}
      >
        <PropArt kind={p.prop.kind} frame={frame} fps={fps} seed={p.seed} theme={theme} time={time} />
      </g>
    );
    return { key: p.key, depth: p.baseY, shadow, body };
  };

  const actorItems: Item[] = plan.actors.flatMap((a) => {
    const now = actorNow(a, frame, fps, durationInFrames, worldCam, width, height);
    if (!now.visible) return [];
    // Pixel looks: walkers step from art pixel to art pixel, on the same grid as the set.
    if (plan.grid) now.x = Math.round(now.x / plan.grid) * plan.grid;
    const shadow = pack.contactShadows ? (
      <ellipse
        cx={now.x}
        cy={plan.groundY}
        rx={a.shadowRx}
        ry={a.shadowRx * 0.2}
        fill={`url(#${shadowId})`}
      />
    ) : null;
    const body = (
      <g transform={`translate(${now.x} ${plan.groundY}) scale(${a.scale})`}>
        <Character
          member={a.member}
          action={a.actor.action}
          expression={expressionOf ? expressionOf(a) : a.actor.expression}
          facing={now.facing}
          // The 2D packs draw the classic items; an everyday one is drawn as its stand-in (a laptop as a
          // book), or not at all when it has none (a microphone is an empty hand, never a coin).
          holding={baseHandheld(a.actor.holding)}
          mouth={mouthOf(a)}
          blink={blinkOf(a)}
          frame={frame}
          fps={fps}
          durationInFrames={durationInFrames}
          seed={a.seed}
          theme={theme}
          time={time}
        />
      </g>
    );
    return [{ key: a.key, depth: plan.groundY + a.order * 1e-3, shadow, body }];
  });

  const byLayer = (layer: PropPlan["layer"]) =>
    plan.props
      .filter((p) => p.layer === layer)
      .map(propItem)
      .filter((x): x is Item => x !== null);
  const tint = lighting && lighting.strength > 0 ? multiplyOf(lighting.multiply, lighting.strength) : null;
  const groups: Item[][] = [byLayer("back"), [...byLayer("mid"), ...actorItems], byLayer("front")].map((g) =>
    g.sort((a, b) => a.depth - b.depth),
  );

  return (
    <svg width={width} height={height} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <defs>
        <radialGradient id={shadowId}>
          <stop offset="0%" stopColor={INK} stopOpacity={0.42} />
          <stop offset="60%" stopColor={INK} stopOpacity={0.26} />
          <stop offset="100%" stopColor={INK} stopOpacity={0} />
        </radialGradient>
        {tint ? (
          <filter
            id={`${shadowId}-light`}
            x={0}
            y={0}
            width={width}
            height={height}
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feColorMatrix
              type="matrix"
              values={`${tint[0]} 0 0 0 0 0 ${tint[1]} 0 0 0 0 0 ${tint[2]} 0 0 0 0 0 1 0`}
            />
          </filter>
        ) : null}
      </defs>
      {/* The tint filter sits outside the camera transform so it works in screen pixels at any zoom. */}
      <g filter={tint ? `url(#${shadowId}-light)` : undefined}>
        <g transform={cameraTransform(cam, width, height)}>
          {groups.map((g, gi) => (
            <g key={gi}>
              {g.map((it) =>
                it.shadow ? <React.Fragment key={`${it.key}-s`}>{it.shadow}</React.Fragment> : null,
              )}
              {g.map((it) => (
                <React.Fragment key={it.key}>{it.body}</React.Fragment>
              ))}
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
};
