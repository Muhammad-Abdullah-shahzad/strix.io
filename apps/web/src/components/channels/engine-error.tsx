"use client";

import { motion } from "motion/react";
import { ApiRequestError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CommandBlock } from "@/components/settings/command-block";
import { EASE, SwapText } from "@/components/settings/feedback";

/** True when the error means the engine server isn't running. */
export function isOffline(error: unknown): boolean {
  return error instanceof ApiRequestError && error.offline;
}

/**
 * A failed load, in place: offline engine → the command that starts it; anything else → the server's
 * message. Both offer a retry.
 */
export function EngineErrorState({
  error,
  onRetry,
  retrying,
  what = "this page",
  className,
}: {
  error: unknown;
  onRetry: () => void;
  retrying?: boolean;
  /** What failed to load, for the sentence ("your channels", "settings"). */
  what?: string;
  className?: string;
}) {
  const offline = isOffline(error);
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
      className={cn("relative max-w-[640px] py-2 pl-6", className)}
    >
      <span
        aria-hidden
        className="absolute inset-y-1 left-0 w-[2px] rounded-full bg-destructive shadow-[0_0_14px_1px_rgba(255,59,92,.55)]"
      />
      <p className="display text-[24px] leading-tight">
        {offline ? "The Strix engine isn't running" : `Couldn't load ${what}`}
      </p>
      <p className="mt-2 text-[15px] text-pretty text-muted-foreground">
        {offline
          ? "Start everything from the Strix folder in a terminal, then try again."
          : error instanceof Error
            ? error.message
            : "Something went wrong."}
      </p>
      {offline && <CommandBlock command="pnpm dev" className="mt-4 max-w-[360px]" />}
      <Button variant="outline" onClick={onRetry} disabled={retrying} className="mt-5 h-10 min-w-28 rounded-[10px]">
        <SwapText>{retrying ? "Trying again" : "Try again"}</SwapText>
      </Button>
    </motion.div>
  );
}
