/**
 * Actions as short pixel-animation cycles. Time is counted in animation ticks (10 per second, like a
 * 16-bit game's sprite timer); walk and run cycles follow actionTravel().gait. Pure.
 */
import type { CartoonAction, Expression, HandheldProp } from "@strix/shared";
import type { ArmPose, EyeKind, Fx, LegPose, Pose, V2, View } from "./person";

export const ANIM_FPS = 10;
export const tickOf = (frame: number, fps: number, rate = ANIM_FPS): number =>
  Math.floor((frame * rate) / fps);

const arm = (e: V2, h: V2, extra: Partial<ArmPose> = {}): ArmPose => ({ e, h, ...extra });
const leg = (k: V2, f: V2): LegPose => ({ k, f });

/** Arm poses relative to the shoulder; x outward (front view) or forward (side view), y down. */
const F = {
  down: arm([0, 4], [0, 7]),
  carry: arm([0, 4], [1, 4]),
  hip: arm([2, 3], [-1, 6]),
  out: arm([3, 0], [6, 0]),
  point: arm([3, 0], [6, 0], { finger: true }),
  outLow: arm([2, 3], [5, 4]),
  up: arm([0, -4], [0, -8]),
  cheer: arm([1, -4], [2, -8]),
  waveA: arm([3, 0], [3, -4]),
  waveB: arm([3, 0], [5, -3]),
  talkA: arm([1, 4], [3, 1]),
  talkB: arm([1, 4], [4, 3]),
  chin: arm([1, 5], [-2, -2]),
  cross: arm([0, 4], [-6, 3]),
  face: arm([1, 3], [-2, -3]),
  shrug: arm([2, 3], [5, 1]),
  count: arm([1, 4], [-4, 5]),
  countUp: arm([1, 4], [-4, 3]),
  fistUp: arm([2, 1], [2, -3]),
  punch: arm([3, 1], [7, 1]),
  guard: arm([1, 3], [2, 0]),
  raise: arm([1, -3], [1, -7]),
  strike: arm([3, 1], [6, 3]),
  knee: arm([0, 4], [1, 6]),
  swingF: arm([0, 4], [1, 7]),
  swingB: arm([0, 4], [-1, 7]),
  runF: arm([2, 3], [3, 1]),
  runB: arm([1, 4], [2, 6]),
  give: arm([2, 3], [5, 4]),
  bowArm: arm([0, 4], [-5, 2]),
};
const S: Record<keyof typeof F, ArmPose> = {
  down: arm([0, 4], [0, 7]),
  carry: arm([0, 4], [2, 4]),
  swingF: arm([1, 4], [3, 6]),
  swingB: arm([-1, 4], [-3, 6]),
  runF: arm([2, 3], [5, 1]),
  runB: arm([-2, 3], [-4, 5]),
  point: arm([3, 0], [7, 0], { finger: true }),
  out: arm([3, 0], [7, 0]),
  cross: arm([1, 4], [3, 3]),
  outLow: arm([2, 3], [5, 4]),
  give: arm([3, 2], [6, 2]),
  up: arm([4, 0], [7, -6]),
  cheer: arm([4, 0], [7, -6]),
  waveA: arm([4, 0], [7, -5]),
  waveB: arm([4, 0], [8, -2]),
  talkA: arm([1, 4], [4, 2]),
  talkB: arm([1, 4], [5, 4]),
  chin: arm([2, 4], [5, -1]),
  face: arm([4, 0], [7, -4]),
  hip: arm([-2, 3], [0, 6]),
  shrug: arm([1, 3], [4, 1]),
  count: arm([1, 4], [4, 4]),
  countUp: arm([1, 4], [4, 2]),
  fistUp: arm([3, 1], [6, -1]),
  punch: arm([3, 1], [8, 1]),
  guard: arm([2, 3], [4, 0]),
  raise: arm([0, -3], [-1, -7]),
  strike: arm([3, 1], [6, 3]),
  knee: arm([2, 3], [4, 5]),
  bowArm: arm([1, 4], [1, 7]),
};
type ArmSet = Record<keyof typeof F, ArmPose>;

const L = {
  stand: leg([0, 0], [0, 0]),
  fwd: leg([1, 0], [2, 0]),
  back: leg([-1, 0], [-2, 0]),
  lift: leg([1, 1], [0, 2]),
  runF: leg([3, 2], [4, 1]),
  runB: leg([-1, 0], [-4, 2]),
  runLift: leg([2, 3], [0, 3]),
  tuck: leg([1, 2], [0, 2]),
  spread: leg([1, 0], [1, 0]),
  march: leg([0, 2], [0, 2]),
  lunge: leg([2, 0], [3, 0]),
  brace: leg([-1, 0], [-2, 0]),
};

/** Expression the face shows: the storyboard's, nudged by the action when the storyboard left it neutral. */
export function effectiveExpression(action: CartoonAction, expression: Expression): Expression {
  if (expression !== "neutral") return expression;
  switch (action) {
    case "cheer":
      return "happy";
    case "shocked":
      return "surprised";
    case "sad":
      return "sad";
    case "angry":
      return "angry";
    case "shrug":
      return "worried";
    case "count-money":
      return "smug";
    case "wave":
      return "happy";
    default:
      return "neutral";
  }
}

const LONG: ReadonlySet<HandheldProp> = new Set(["sword", "spear", "torch", "flag"]);

/**
 * Pose for an action at an animation tick. `t` is in ticks (10/s), `phase` a per-actor offset in ticks,
 * `gait` comes from actionTravel.
 */
export function poseOf(
  action: CartoonAction,
  view: View,
  t: number,
  phase: number,
  gait: "walk" | "run" | null,
  holding: HandheldProp | undefined,
  gaitTick: number,
): Pose {
  const A: ArmSet = view === "side" ? S : F;
  const tt = t + phase;
  const breathe = Math.floor(tt / 6) % 2;
  const fx: Fx[] = [];
  let p: Pose;

  if (gait) {
    if (view === "front") {
      const k = Math.floor(gaitTick) % 4;
      p = {
        near: A.swingF ?? A.down,
        far: A.down,
        ln: k === 1 ? L.march : L.stand,
        lf: k === 3 ? L.march : L.stand,
        bob: k % 2 === 1 ? 0 : 0,
        crouch: k % 2 === 0 ? 0 : 0,
      };
      p = { ...p, near: F.down, far: F.down };
    } else if (gait === "walk") {
      const k = Math.floor(gaitTick) % 4;
      const contact = k % 2 === 0;
      const a = k === 0;
      p = {
        near: contact ? (a ? S.swingB : S.swingF) : S.down,
        far: contact ? (a ? S.swingF : S.swingB) : S.down,
        ln: contact ? (a ? L.fwd : L.back) : k === 1 ? L.stand : L.lift,
        lf: contact ? (a ? L.back : L.fwd) : k === 1 ? L.lift : L.stand,
        crouch: contact ? 1 : 0,
      };
    } else {
      const k = Math.floor(gaitTick) % 4;
      const contact = k % 2 === 0;
      const a = k === 0;
      p = {
        near: a ? S.runB : k === 2 ? S.runF : S.swingF,
        far: a ? S.runF : k === 2 ? S.runB : S.swingB,
        ln: contact ? (a ? L.runF : L.runB) : k === 1 ? L.stand : L.runLift,
        lf: contact ? (a ? L.runB : L.runF) : k === 1 ? L.runLift : L.stand,
        crouch: contact ? 1 : 0,
        dy: contact ? 0 : -1,
        lean: 1,
      };
    }
    return withHold(p, holding, view, action);
  }

  switch (action) {
    case "idle":
    case "walk-in":
    case "walk-out":
    case "run":
      p = { near: A.down, far: A.down, bob: breathe };
      break;
    case "talk": {
      const k = Math.floor(tt / 4) % 4;
      p = {
        near: k === 0 ? A.talkA : k === 1 ? A.talkB : k === 2 ? A.talkA : A.down,
        far: A.down,
        bob: breathe,
      };
      break;
    }
    case "explain": {
      const k = Math.floor(tt / 5) % 4;
      const nearA = [A.talkA, A.point, A.talkB, A.outLow][k] ?? A.talkA;
      const farA = view === "front" ? ([A.talkB, A.down, A.talkA, A.talkB][k] ?? A.down) : A.down;
      p = { near: { ...nearA, finger: false }, far: farA, bob: breathe };
      break;
    }
    case "point":
      p = { near: A.point, far: A.down, bob: breathe, hx: view === "side" ? 0 : 0 };
      break;
    case "wave": {
      const k = Math.floor(tt / 2) % 2;
      p = { near: k ? A.waveA : A.waveB, far: A.down, bob: breathe };
      break;
    }
    case "cheer": {
      const k = tt % 8;
      const seq: Pose[] = [
        { near: A.fistUp, far: A.fistUp, crouch: 2 },
        { near: A.cheer, far: A.cheer, dy: -2, ln: L.tuck, lf: L.tuck },
        { near: A.cheer, far: A.cheer, dy: -4, ln: L.tuck, lf: L.tuck },
        { near: A.cheer, far: A.cheer, dy: -4, ln: L.tuck, lf: L.tuck },
        { near: A.cheer, far: A.cheer, dy: -2 },
        { near: A.fistUp, far: A.fistUp, crouch: 2 },
        { near: A.fistUp, far: A.fistUp, crouch: 0 },
        { near: A.fistUp, far: A.fistUp, crouch: 0 },
      ];
      p = { ...(seq[k] ?? seq[0]!), eyes: "happy" };
      fx.push("sparkle");
      break;
    }
    case "shocked": {
      if (t < 2) p = { near: A.out, far: A.out, dy: -2, eyes: "wide" };
      else {
        const burst = tt % 16 < 4;
        p = { near: A.face, far: A.face, dx: burst ? (tt % 2 ? 1 : 0) : 0, eyes: "wide", bob: 0 };
        if (view === "side") p = { ...p, near: arm([4, 0], [7, -4]), far: arm([3, -1], [6, -6]), lean: -1 };
      }
      fx.push("shock");
      break;
    }
    case "sad":
      p = {
        near: A.down,
        far: A.down,
        bob: 1 + (Math.floor(tt / 9) % 2),
        hy: 1,
        eyes: "down",
        lean: view === "side" ? 1 : 0,
      };
      fx.push("tear");
      break;
    case "angry": {
      const burst = tt % 12 < 4;
      p = {
        near: A.hip,
        far: A.hip,
        dx: burst ? (tt % 2 ? 1 : -1) : 0,
        crouch: tt % 12 === 0 ? 1 : 0,
        bob: 0,
      };
      if (view === "side") p = { ...p, near: S.fistUp, far: S.hip };
      fx.push("anger");
      if (tt % 24 < 8) fx.push("steam");
      break;
    }
    case "think": {
      const tap = Math.floor(tt / 4) % 2;
      const ch = view === "side" ? S.chin : F.chin;
      p = {
        near: { ...ch, h: [ch.h[0], ch.h[1] + tap] },
        far: view === "side" ? S.down : holding ? F.carry : F.cross,
        eyes: "up",
        bob: breathe,
      };
      break;
    }
    case "shrug": {
      const k = tt % 16;
      const up = k >= 3 && k <= 12;
      p = up
        ? { near: A.shrug, far: A.shrug, bob: -1, hx: view === "front" ? 0 : 0, eyes: "open" }
        : { near: A.down, far: A.down };
      break;
    }
    case "nod": {
      const k = tt % 14;
      const hy = k === 1 || k === 2 || k === 5 || k === 6 ? 1 : 0;
      p = { near: A.down, far: A.down, hy, bob: 0, eyes: hy ? "closed" : undefined };
      break;
    }
    case "give": {
      const k = Math.min(t, 6);
      p = { near: k < 3 ? A.carry : view === "side" ? S.give : F.outLow, far: A.down, bob: breathe };
      break;
    }
    case "fight": {
      const k = tt % 8;
      const armed = holding && (LONG.has(holding) || holding === "shield");
      if (armed && holding !== "shield") {
        const seq: Pose[] = [
          { near: A.raise, far: A.guard, ln: L.stand, lf: L.brace, hold: { arm: "near", dir: "back" } },
          { near: A.raise, far: A.guard, ln: L.stand, lf: L.brace, hold: { arm: "near", dir: "up" } },
          {
            near: A.strike,
            far: A.guard,
            dx: 1,
            ln: L.lunge,
            lf: L.brace,
            crouch: 1,
            hold: { arm: "near", dir: "down" },
          },
          {
            near: A.strike,
            far: A.guard,
            dx: 1,
            ln: L.lunge,
            lf: L.brace,
            crouch: 1,
            hold: { arm: "near", dir: "fwd" },
          },
          { near: A.guard, far: A.guard, ln: L.stand, lf: L.brace, hold: { arm: "near", dir: "diag" } },
          { near: A.guard, far: A.guard, ln: L.stand, lf: L.brace, hold: { arm: "near", dir: "diag" } },
          {
            near: A.guard,
            far: A.guard,
            ln: L.stand,
            lf: L.brace,
            bob: 1,
            hold: { arm: "near", dir: "diag" },
          },
          {
            near: A.guard,
            far: A.guard,
            ln: L.stand,
            lf: L.brace,
            bob: 1,
            hold: { arm: "near", dir: "diag" },
          },
        ];
        p = seq[k] ?? seq[0]!;
      } else {
        const a = k < 2 || (k >= 4 && k < 6);
        const left = k >= 4;
        p = {
          near: a && !left ? A.punch : A.guard,
          far: a && left ? A.punch : A.guard,
          dx: a ? 1 : 0,
          ln: L.lunge,
          lf: L.brace,
          crouch: 1,
          hold: holding === "shield" ? { arm: "far", dir: "up" } : undefined,
        };
      }
      if (!p.mouth) p = { ...p, mouth: "grit" };
      return { ...p, fx };
    }
    case "bow": {
      const k = tt % 24;
      const down = k >= 4 && k <= 15;
      if (view === "side")
        p = down
          ? { near: S.bowArm, far: S.down, lean: 3, hx: 1, hy: 3, eyes: "closed", bob: 1 }
          : { near: S.down, far: S.down };
      else
        p = down
          ? { near: F.cross, far: F.down, hy: 2, bob: 1, eyes: "closed" }
          : { near: F.down, far: F.down };
      break;
    }
    case "sit":
      p = { near: A.knee, far: A.knee, sit: true, bob: breathe };
      break;
    case "count-money": {
      const k = Math.floor(tt / 3) % 2;
      p = { near: k ? A.countUp : A.count, far: view === "front" ? F.count : S.down, bob: 0, eyes: "down" };
      if (k) fx.push("sparkle");
      if (view === "front") p = { ...p, far: { ...F.count, h: [F.count.h[0], F.count.h[1] + 1] } };
      break;
    }
    default:
      p = { near: A.down, far: A.down };
  }
  if (fx.length) p = { ...p, fx: [...(p.fx ?? []), ...fx] };
  return withHold(p, holding, view, action);
}

/** Which hand holds the item and how the arm carries it. */
function withHold(p: Pose, holding: HandheldProp | undefined, view: View, action: CartoonAction): Pose {
  if (!holding || p.hold) return p;
  const A: ArmSet = view === "side" ? S : F;
  const nearBusy = ["point", "wave", "think", "count-money", "explain", "talk", "shrug"].includes(action);
  const isDown = (a: ArmPose) => a.h[1] >= 6 && Math.abs(a.h[0]) <= 3;
  if (action === "cheer") return { ...p, hold: { arm: "near", dir: "up" } };
  if (action === "give") return { ...p, hold: { arm: "near", dir: LONG.has(holding) ? "diag" : "up" } };
  if (action === "count-money") {
    if (holding === "coin") return { ...p, hold: { arm: "near", dir: "up" } };
    return { ...p, far: isDown(p.far) ? A.carry : p.far, hold: { arm: "far", dir: "up" } };
  }
  if (action === "shrug" || action === "shocked") return { ...p, hold: { arm: "near", dir: "up" } };
  if (view === "front" && p.near.h[0] < 0 && isDown(p.far))
    return { ...p, far: A.carry, hold: { arm: "far", dir: "up" } };
  if (nearBusy)
    return {
      ...p,
      far: isDown(p.far) ? A.carry : p.far,
      hold: { arm: "far", dir: view === "side" && LONG.has(holding) ? "diag" : "up" },
    };
  if (view === "side" && LONG.has(holding) && isDown(p.near))
    return { ...p, near: arm([1, 4], [4, 3]), hold: { arm: "near", dir: "diag" } };
  return { ...p, near: isDown(p.near) ? A.carry : p.near, hold: { arm: "near", dir: "up" } };
}

/** Effective eyes override for a pose (exported for previews/tests). */
export type { EyeKind };
