"use client";

/**
 * The pipeline steps as an ember fuse: one node per step on a line that burns from left to right.
 * Finished steps glow ember, the running one pulses glow and its segment burns by its percentage,
 * reused steps say so, a failed step turns destructive red.
 */
import { AnimatePresence, motion } from "motion/react";
import type { StepState } from "@strix/shared";
import { formatMs } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TimelineRow } from "./progress-model";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 220, damping: 30 } as const;

const STATUS_TEXT: Record<StepState["status"], string> = {
  waiting: "waiting",
  running: "in progress",
  cached: "reused from an earlier run",
  done: "done",
  failed: "failed",
  skipped: "not needed",
};

const burnt = (s: StepState["status"]) => s === "done" || s === "cached" || s === "skipped";

export function StepTimeline({ rows, className }: { rows: TimelineRow[]; className?: string }) {
  return (
    <div className={cn("-mx-2 overflow-x-auto px-2 pb-2", className)}>
      <ol
        aria-label="Steps"
        className="grid min-w-[980px] gap-0"
        style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }}
      >
        {rows.map((row, i) => (
          <StepItem key={row.step} row={row} index={i} next={rows[i + 1] ?? null} />
        ))}
      </ol>
    </div>
  );
}

function StepItem({ row, index, next }: { row: TimelineRow; index: number; next: TimelineRow | null }) {
  const running = row.status === "running";
  const pct = row.pct ?? 0;
  const last = next === null;
  // The fuse burns towards the next step: fully once that step has been reached (a step that wasn't
  // needed only passes the flame on), by percentage while this one runs.
  const reachedNext = !!next && next.status !== "waiting" && !(next.status === "skipped" && row.status === "skipped");
  const fill =
    row.status === "done" || row.status === "cached"
      ? 100
      : row.status === "skipped"
        ? reachedNext
          ? 100
          : 0
        : running
          ? pct
          : 0;
  const sub = running
    ? `${pct}%`
    : row.status === "done"
      ? formatMs(row.durationMs)
      : row.status === "cached"
        ? "Reused"
        : row.status === "skipped"
          ? "Not needed"
          : row.status === "failed"
            ? "Failed"
            : null;
  const meta =
    row.meta?.status === "running"
      ? "Writing titles"
      : row.meta?.status === "failed"
        ? "Titles failed"
        : null;

  return (
    <motion.li
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 + index * 0.03, duration: 0.4, ease: EASE }}
      className="relative min-w-0 pr-3"
    >
      {/* The fuse: from this node to the next one. */}
      <div className="relative flex h-6 items-center">
        {!last && (
          <span aria-hidden className="absolute top-1/2 right-0 left-3 h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-raised">
            <motion.span
              className={cn("absolute inset-y-0 left-0 rounded-full", row.status === "failed" ? "bg-destructive/70" : "fire-bar")}
              initial={false}
              animate={{ width: `${row.status === "failed" ? 0 : fill}%` }}
              transition={SPRING}
            />
          </span>
        )}
        <span className="relative z-10 flex size-6 items-center justify-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={row.status}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.4 }}
              transition={{ duration: 0.18, ease: EASE }}
              className="flex items-center justify-center"
            >
              <Node status={row.status} />
            </motion.span>
          </AnimatePresence>
        </span>
      </div>

      <div className="mt-2.5 min-w-0">
        <p
          className={cn(
            "truncate text-[14px] transition-colors duration-300",
            row.status === "failed"
              ? "text-destructive"
              : running
                ? "font-medium text-foreground"
                : burnt(row.status) && row.status !== "skipped"
                  ? "text-foreground/85"
                  : "text-muted-foreground/70",
          )}
        >
          {row.label}
          <span className="sr-only">, {STATUS_TEXT[row.status]}</span>
        </p>
        <div className="h-5 text-[13px] text-muted-foreground tabular-nums" aria-hidden>
          <AnimatePresence mode="popLayout" initial={false}>
            {sub && (
              <motion.span
                key={running ? "running" : row.status}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: EASE }}
                className={cn(
                  "block truncate",
                  running && "text-glow",
                  row.status === "cached" && "text-flame",
                  row.status === "failed" && "text-destructive/90",
                )}
              >
                {sub}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        {meta && <p className="truncate text-[12.5px] text-muted-foreground">{meta}</p>}
      </div>
    </motion.li>
  );
}

/** Status by shape and colour; the label and the line under it carry the words. */
function Node({ status }: { status: StepState["status"] }) {
  switch (status) {
    case "running":
      return (
        <motion.span
          aria-hidden
          className="block size-3.5 rounded-full bg-glow"
          animate={{
            boxShadow: [
              "0 0 0 0 rgba(255,194,75,.75), 0 0 14px 2px rgba(255,138,43,.7)",
              "0 0 0 8px rgba(255,194,75,0), 0 0 22px 4px rgba(255,138,43,.9)",
            ],
          }}
          transition={{ duration: 1.3, repeat: Infinity, ease: "easeOut" }}
        />
      );
    case "done":
      return <span aria-hidden className="block size-3 rounded-full bg-ember shadow-[0_0_10px_1px_rgba(255,77,26,.7)]" />;
    case "cached":
      return <span aria-hidden className="block size-3 rounded-full border-2 border-flame shadow-[0_0_8px_rgba(255,138,43,.5)]" />;
    case "failed":
      return <span aria-hidden className="block size-3.5 rounded-full bg-destructive shadow-[0_0_14px_2px_rgba(255,59,92,.65)]" />;
    case "skipped":
      return <span aria-hidden className="block h-[3px] w-3 rounded-full bg-muted-foreground/40" />;
    default:
      return <span aria-hidden className="block size-2.5 rounded-full border-[1.5px] border-[rgba(247,237,230,.28)] bg-background" />;
  }
}
