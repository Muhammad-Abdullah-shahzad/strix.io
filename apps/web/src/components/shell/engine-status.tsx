"use client";

/**
 * The engine's live state in plain words, for the sidebar's foot: which AI is in use and whether it's
 * ready, what it's making, or that the engine is offline.
 */
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { api, ApiRequestError, qk } from "@/lib/api";
import { cn } from "@/lib/utils";
import ShinyText from "@/components/reactbits/ShinyText";

const SPRING = { type: "spring", stiffness: 460, damping: 36 } as const;

export type EngineTone = "idle" | "busy" | "down";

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
  if (!status.data) return { tone: "idle", text: "Connecting", title: "" };
  const { harness, queue } = status.data;
  if (queue.running) {
    return { tone: "busy", text: queue.queued ? `Making a video, ${queue.queued} waiting` : "Making a video", title: harness.label };
  }
  return {
    tone: "idle",
    text: harness.installed && harness.loggedIn !== false ? `Ready on ${harness.label}` : `${harness.label} needs setup`,
    title: harness.label,
  };
}

/** The state's dot: orange, pulsing while busy; red when the engine is down. */
export function EngineDot({ tone, className }: { tone: EngineTone; className?: string }) {
  // Reduced motion: a still ring instead of the pulse.
  const reduce = useReducedMotion();
  const pulse = tone === "busy" && !reduce;
  return (
    <motion.span
      aria-hidden
      className={cn("size-2 shrink-0 rounded-full", className)}
      initial={false}
      animate={{
        backgroundColor: tone === "down" ? "#D42A1E" : "#ED7207",
        boxShadow: pulse
          ? ["0 0 0 0 rgba(237,114,7,.5)", "0 0 0 7px rgba(237,114,7,0)"]
          : tone === "busy"
            ? "0 0 0 2.5px rgba(237,114,7,.25)"
            : "0 0 0 0 rgba(237,114,7,0)",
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
            <ShinyText text={state.text} color="#6B5747" shineColor="#A84B00" speed={2.6} glow={0} />
          ) : (
            state.text
          )}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
