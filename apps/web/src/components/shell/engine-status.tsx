"use client";

/**
 * The engine's live state in plain words, for the sidebar's foot: which AI is in use and that it's
 * connected (a green dot, owner 2026-12-15: "Claude Code connected"), what it's making (the dot
 * pulses), that the AI needs setting up (amber), or that the engine is offline (red).
 */
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { api, ApiRequestError, qk } from "@/lib/api";
import { cn } from "@/lib/utils";
import ShinyText from "@/components/reactbits/ShinyText";

const SPRING = { type: "spring", stiffness: 460, damping: 36 } as const;

export type EngineTone = "connecting" | "connected" | "busy" | "setup" | "down";

export interface EngineState {
  tone: EngineTone;
  text: string;
  /** Longer words for a tooltip. */
  title: string;
}

/** The engine's state from the shared status query (polled every 15 seconds). */
export function useEngineState(): EngineState {
  const status = useQuery({ queryKey: qk.status, queryFn: api.status, refetchInterval: 15_000 });
  if (status.isError) {
    const offline = status.error instanceof ApiRequestError && status.error.offline;
    return {
      tone: "down",
      text: offline ? "Engine offline" : "Engine error",
      title: offline ? "Start everything with pnpm dev, then reload." : status.error.message,
    };
  }
  if (!status.data) return { tone: "connecting", text: "Connecting", title: "" };
  const { harness, queue } = status.data;
  if (queue.running) {
    return {
      tone: "busy",
      text: queue.queued ? `Making a video, ${queue.queued} waiting` : "Making a video",
      title: harness.label,
    };
  }
  const ready = harness.installed && harness.loggedIn !== false;
  const ai = aiName(harness.label);
  return ready
    ? { tone: "connected", text: `${ai} connected`, title: `Strix makes your videos with ${harness.label}.` }
    : { tone: "setup", text: `${ai} not connected`, title: `Set up ${harness.label} in Settings.` };
}

/** The AI's own name for the sidebar (owner, 2026-12-15: "Claude connected", not "Claude Code"): "Claude Code" → "Claude", "Codex CLI" → "Codex". */
export function aiName(label: string): string {
  return label.replace(/\s+(Code|CLI)$/i, "").trim() || label;
}

const TONE_COLOR: Record<EngineTone, { dot: string; glow: string }> = {
  connecting: { dot: "rgb(148 163 184)", glow: "rgba(148,163,184,0)" },
  connected: { dot: "#22c55e", glow: "rgba(34,197,94,.28)" },
  busy: { dot: "#22c55e", glow: "rgba(34,197,94,.55)" },
  setup: { dot: "#f5a524", glow: "rgba(245,165,36,.28)" },
  down: { dot: "#D42A1E", glow: "rgba(212,42,30,.25)" },
};

/** The state's dot: green while connected (pulsing while it makes a video), amber to set up, red when down. */
export function EngineDot({ tone, className }: { tone: EngineTone; className?: string }) {
  // Reduced motion: a still ring instead of the pulse.
  const reduce = useReducedMotion();
  const pulse = tone === "busy" && !reduce;
  const { dot, glow } = TONE_COLOR[tone];
  return (
    <motion.span
      aria-hidden
      className={cn("size-2 shrink-0 rounded-full", className)}
      initial={false}
      animate={{
        backgroundColor: dot,
        boxShadow: pulse ? [`0 0 0 0 ${glow}`, "0 0 0 7px rgba(34,197,94,0)"] : `0 0 0 3px ${glow}`,
      }}
      transition={{ duration: 1.2, repeat: pulse ? Infinity : 0 }}
    />
  );
}

/** The words, rolling to the new ones when the state changes (with a slow shine while busy). */
export function EngineWords({ state }: { state: EngineState }) {
  return (
    <span className="relative inline-grid min-w-0 overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={state.text}
          className="truncate"
          initial={{ y: "90%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-90%", opacity: 0 }}
          transition={SPRING}
        >
          {state.tone === "busy" ? (
            // React Bits ShinyText: a slow orange shine runs through the words while a video is being made.
            <ShinyText text={state.text} color="#5a6072" shineColor="#2350ff" speed={2.6} glow={0} />
          ) : (
            state.text
          )}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
