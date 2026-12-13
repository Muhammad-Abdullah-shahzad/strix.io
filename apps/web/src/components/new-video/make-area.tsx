"use client";

/**
 * "Make the video": a big fire button that morphs into a small progress panel while the engine takes
 * the job, then the page moves on to the video's progress stage. Problems show next to the button.
 */
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { SwapText } from "@/components/motion/swap-text";
import { EASE, SOFT, SPRING } from "./motion";

export function MakeArea({
  phase,
  estimate,
  title,
  error,
  fixCount,
}: {
  /** idle: the button; sending: the engine is taking it; leaving: accepted, the progress stage is loading. */
  phase: "idle" | "sending" | "leaving";
  estimate: string;
  /** The topic (or the script's first words), shown on the panel while it starts. */
  title: string;
  error: string | null;
  /** Things to fix after a submit attempt. */
  fixCount: number;
}) {
  return (
    <LayoutGroup>
      <AnimatePresence mode="popLayout" initial={false}>
        {phase === "idle" ? (
          <motion.div
            key="idle"
            className="flex flex-wrap items-center gap-x-6 gap-y-3"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <motion.button
              layoutId="nv-make"
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              style={{ borderRadius: 18 }}
              className="fire display h-[62px] px-9 text-[20px] outline-none focus-visible:ring-2 focus-visible:ring-glow focus-visible:ring-offset-4 focus-visible:ring-offset-background"
            >
              Make the video
            </motion.button>
            <div className="min-w-0 text-[14px]">
              <AnimatePresence mode="popLayout" initial={false}>
                {error ? (
                  <motion.p
                    key="error"
                    role="alert"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className="max-w-[40ch] text-destructive"
                  >
                    {error}
                  </motion.p>
                ) : fixCount > 0 ? (
                  <motion.p
                    key="fix"
                    role="status"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className="text-destructive"
                  >
                    <SwapText value={fixCount === 1 ? "1 thing to fix first" : `${fixCount} things to fix first`} />
                  </motion.p>
                ) : (
                  <motion.p
                    key="estimate"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className="text-muted-foreground"
                  >
                    {estimate}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="sending"
            layoutId="nv-make"
            transition={SOFT}
            style={{ borderRadius: 22 }}
            className="ember-edge w-full max-w-[600px] overflow-hidden bg-card p-5 shadow-[0_30px_70px_-30px_rgba(255,77,26,.6)]"
            role="status"
            aria-live="polite"
          >
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.12, duration: 0.2 }}>
              <div className="text-[13px] text-muted-foreground">
                <SwapText value={phase === "sending" ? "Starting" : "Started"} />
              </div>
              <div className="mt-0.5 truncate text-[19px] text-foreground">
                <SwapText value={phase === "sending" ? "Handing it to the engine" : "Opening its progress"} />
              </div>
              <p className="mt-1 truncate text-[14px] text-muted-foreground">{title}</p>
              <div className="relative mt-4 h-[6px] overflow-hidden rounded-full bg-raised">
                <motion.div
                  className="fire-bar absolute inset-y-0 left-0 w-2/5 rounded-full"
                  initial={{ x: "-100%" }}
                  animate={{ x: "260%" }}
                  transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </LayoutGroup>
  );
}
