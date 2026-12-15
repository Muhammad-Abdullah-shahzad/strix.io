"use client";

/**
 * Live progress of a video's current job, staged: the title lit by the fire, a huge live percentage,
 * a thick fire bar, the steps as a burning fuse, and a calm live log underneath.
 * Shown on /videos/[id] while a job is queued or running, and as a slim strip in the editor's banner
 * during an edit. When the job ends, useVideoEvents invalidates the video's query, so the page
 * re-renders on its own.
 *
 * Feedback stays in place (owner's rules): buttons change their own label, cancel confirms where it
 * is, errors sit next to the control that failed, and state changes animate.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { STYLE_INFO, type Format, type Style } from "@strix/shared";
import type { JobState, ProgressEvent } from "@strix/shared";
import { api, ApiRequestError, assetUrl, qk } from "@/lib/api";
import { useVideoEvents } from "@/lib/events";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SwapText } from "@/components/motion/swap-text";
import { EngineOffline } from "@/components/new-video/engine-offline";
import { AnimatedNumber } from "@/components/new-video/controls";
import { formatPhrase, tidy } from "@/components/new-video/style-words";
import { LiveLog } from "./live-log";
import { StepTimeline } from "./step-timeline";
import {
  applyEvents,
  KIND_LABELS,
  logLines,
  overallProgress,
  phaseOf,
  plainStepMessage,
  queueLabel,
  runningStep,
  stepLabel,
  stepLabelsFor,
  timelineRows,
  type Phase,
} from "./progress-model";

export interface ProgressViewProps {
  id: string;
  /** Slim version for the editor's banner during scene edits. */
  compact?: boolean;
  className?: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const SOFT = { type: "spring", stiffness: 220, damping: 30 } as const;
const reveal = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: "auto" },
  exit: { opacity: 0, height: 0 },
  transition: { duration: 0.28, ease: EASE },
} as const;

export function ProgressView(props: ProgressViewProps) {
  // A retry starts a new job; a fresh session re-subscribes to the video's event stream.
  const [session, setSession] = useState(0);
  return (
    <MotionConfig reducedMotion="user">
      <ProgressSession key={`${props.id}:${session}`} {...props} onRestart={() => setSession((n) => n + 1)} />
    </MotionConfig>
  );
}

/** Ticks once a second while `active`. */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [active]);
  return now;
}

function ProgressSession({
  id,
  compact,
  className,
  onRestart,
}: ProgressViewProps & { onRestart: () => void }) {
  const qc = useQueryClient();
  const stream = useVideoEvents(id);
  const { job, summary, log, done } = stream;

  // Events newer than the latest job snapshot are folded onto it, so the view moves between `job` updates.
  const [mark, setMark] = useState<{ job: JobState | null; last: ProgressEvent | undefined }>({
    job: null,
    last: undefined,
  });
  if (mark.job !== job) setMark({ job, last: log[log.length - 1] });
  const steps = useMemo(() => {
    if (!job) return [];
    // (The stream is per video and per session; engine events carry the run id, not the job id.)
    const from = mark.last ? log.lastIndexOf(mark.last) + 1 : 0;
    return applyEvents(job.steps, log.slice(from));
  }, [job, log, mark.last]);

  // Product videos call their first step "Reading the product page" (the input says which kind this is).
  const detail = useQuery({ queryKey: qk.video(id), queryFn: () => api.video(id), staleTime: 60_000 });
  const labels = stepLabelsFor(detail.data?.input);

  const phase = phaseOf(job, summary, done, stream.state === "error");
  const rows = useMemo(() => timelineRows(steps, labels), [steps, labels]);
  const current = runningStep(job, steps);
  const failedStep = steps.find((s) => s.status === "failed") ?? null;
  const pct = phase === "done" ? 100 : overallProgress(steps, job?.progress ?? 0);
  const lines = useMemo(() => logLines(log, labels), [log, labels]);

  const live = phase === "running" || phase === "queued";
  const now = useNow(live && !!job?.startedAt);
  const started = job?.startedAt ? Date.parse(job.startedAt) : null;
  const ended = job?.finishedAt ? Date.parse(job.finishedAt) : null;
  const elapsedSec = started ? ((ended ?? now) - started) / 1000 : null;

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: qk.video(id) });
    void qc.invalidateQueries({ queryKey: qk.videos });
    void qc.invalidateQueries({ queryKey: qk.status });
  };

  const [confirming, setConfirming] = useState(false);
  const cancel = useMutation({
    mutationFn: () => api.cancel(id),
    onSuccess: () => {
      setConfirming(false);
      invalidate();
    },
  });
  const retry = useMutation({
    mutationFn: () => api.retry(id),
    onSuccess: () => {
      invalidate();
      onRestart();
    },
  });
  const actionError = cancel.error ?? retry.error;
  const actionErrorText = actionError
    ? actionError instanceof ApiRequestError && actionError.offline
      ? "Can't reach the engine. Start it with pnpm dev."
      : `${cancel.error ? "Couldn't cancel" : "Couldn't start it again"}: ${actionError.message}`
    : null;
  // Once cancelled, the button keeps saying so until the stream reports the job has stopped.
  const cancelling = cancel.isPending || (cancel.isSuccess && live);

  const cancelControl = (
    <CancelControl
      open={confirming}
      onOpenChange={(o) => {
        setConfirming(o);
        if (!o) cancel.reset();
      }}
      cancelling={cancelling}
      error={cancel.error ? actionErrorText : null}
      onConfirm={() => cancel.mutate()}
      compact={compact}
    />
  );

  /* ----- Screen-reader announcements: phase and step changes only, not every percent ----- */
  const announcement =
    phase === "queued"
      ? `Queued. ${queueLabel(job?.queuePosition ?? null)}.`
      : phase === "running"
        ? current
          ? `${stepLabel(current.step, labels)} in progress.`
          : "Working."
        : phase === "done"
          ? "Done. Your video is ready."
          : phase === "failed"
            ? `Stopped${failedStep ? ` at ${stepLabel(failedStep.step, labels)}` : ""}.`
            : phase === "cancelled"
              ? "Cancelled."
              : "";

  const statusQuery = useQuery({ queryKey: qk.status, queryFn: api.status, enabled: phase === "lost" });
  const engineOffline =
    phase === "lost" && statusQuery.error instanceof ApiRequestError && statusQuery.error.offline;

  const retryLabel =
    retry.isPending || retry.isSuccess ? "Starting again" : phase === "failed" ? "Try again" : "Resume";

  /* ----- Compact: one slim line for the editor's banner ----- */
  if (compact) {
    const detail =
      phase === "queued"
        ? queueLabel(job?.queuePosition ?? null)
        : phase === "running"
          ? current
            ? (plainStepMessage(current.step, current.message) ?? stepLabel(current.step, labels))
            : "Starting"
          : phase === "done"
            ? "Loading the new version"
            : phase === "failed"
              ? tidy(job?.error ?? "Something went wrong.")
              : phase === "cancelled"
                ? "Finished steps are kept"
                : phase === "lost"
                  ? "Can't reach the engine"
                  : "Connecting";
    return (
      <motion.div layout transition={SOFT} className={cn("flex flex-col gap-2", className)}>
        <span className="sr-only" aria-live="polite">
          {announcement}
        </span>
        <div className="flex min-h-9 items-center gap-3">
          <AnimatePresence initial={false}>{phase === "running" && <LiveDot key="dot" />}</AnimatePresence>
          <span className="flex min-w-0 flex-1 items-baseline gap-2.5 text-[15px]">
            <span
              className={cn(
                "shrink-0 font-medium",
                phase === "failed" ? "text-destructive" : "text-foreground",
              )}
            >
              <SwapText
                value={
                  phase === "failed"
                    ? "Stopped"
                    : phase === "cancelled"
                      ? "Cancelled"
                      : phase === "done"
                        ? "Finished"
                        : job
                          ? KIND_LABELS[job.kind]
                          : "Working"
                }
              />
            </span>
            <SwapLine
              value={detail}
              className={cn(phase === "failed" ? "text-destructive" : "text-muted-foreground")}
            />
          </span>
          {live && (
            <span className="display w-14 shrink-0 text-right text-[20px] leading-none text-orange-ink">
              <AnimatedNumber value={pct} format={(n) => `${Math.round(n)}%`} />
            </span>
          )}
          {live && cancelControl}
          {(phase === "failed" || phase === "cancelled") && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => retry.mutate()}
              disabled={retry.isPending || retry.isSuccess}
              className="min-w-24 rounded-[10px]"
            >
              <SwapText value={retryLabel} />
            </Button>
          )}
          {phase === "lost" && (
            <Button variant="outline" size="sm" onClick={onRestart} className="rounded-[10px]">
              Reconnect
            </Button>
          )}
        </div>
        {live && <FireBar value={pct} label="Progress" size="slim" running={phase === "running"} />}
        <ActionError text={retry.error ? actionErrorText : null} />
      </motion.div>
    );
  }

  /* ----- Full view ----- */
  if (phase === "lost" && !summary) {
    return engineOffline ? (
      <EngineOffline
        className={cn("max-w-[680px]", className)}
        onRetry={onRestart}
        title="Can't follow this video: the engine isn't running"
      />
    ) : (
      <div role="alert" className={cn("flex max-w-[680px] flex-col items-start gap-4 pt-6", className)}>
        <h2 className="display text-[clamp(28px,3vw,40px)] leading-tight">
          Can&apos;t follow this video right now
        </h2>
        <p className="text-[16px] text-muted-foreground">
          The connection to the engine dropped. It may be restarting.
        </p>
        <Button variant="outline" onClick={onRestart} className="h-11 rounded-[12px] px-5">
          Reconnect
        </Button>
      </div>
    );
  }

  if (!summary) return <ProgressSkeleton className={className} />;

  const styleLabel = STYLE_INFO[summary.style]?.label ?? summary.style;
  const stepIndex = current ? rows.findIndex((r) => r.step === current.step) : -1;
  const heat =
    phase === "running"
      ? 1
      : phase === "done"
        ? 1
        : phase === "queued"
          ? 0.55
          : phase === "failed"
            ? 0.25
            : 0.35;

  return (
    <motion.section
      layout="position"
      aria-label="Progress"
      className={cn("relative isolate w-full", className)}
    >
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>

      {/* The sunrise behind the stage: warmer while it works, cooler when it stops. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -top-40 -left-40 -z-10 h-[720px] w-[min(1200px,100vw)] bg-[radial-gradient(50%_45%_at_35%_50%,rgb(35_80_255/14%),rgb(134_180_255/6%)_55%,transparent_75%)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: heat }}
        transition={{ duration: 1.2, ease: EASE }}
      />

      <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 flex-col">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <PhaseLine
              phase={phase}
              kind={job?.kind ?? "generate"}
              reconnecting={stream.state === "error" && live}
            />
            <h1 className="display fire-text mt-3 max-w-[24ch] pb-1 text-[clamp(34px,4.2vw,62px)] leading-[1.04] text-balance">
              {summary.title}
            </h1>
            <p className="mt-3 text-[17px] text-muted-foreground">
              {styleLabel}, made as {formatPhrase(summary.format)}.
            </p>
          </motion.div>

          {/* The number and what is happening now. */}
          <div className="mt-10 flex flex-wrap items-end gap-x-10 gap-y-3">
            <BigFigure phase={phase} pct={pct} queuePosition={job?.queuePosition ?? null} />
            <div className="min-w-[220px] flex-1 pb-[0.9em] text-[17px]">
              <NowLine
                phase={phase}
                title={
                  phase === "running"
                    ? current
                      ? stepLabel(current.step, labels)
                      : steps.some((s) => s.status !== "waiting" && s.status !== "skipped")
                        ? "Working"
                        : "Starting"
                    : phase === "queued"
                      ? "Waiting for the video ahead"
                      : phase === "done"
                        ? "Your video is ready"
                        : phase === "failed"
                          ? failedStep
                            ? `Stopped at ${stepLabel(failedStep.step, labels).toLowerCase()}`
                            : "Stopped before finishing"
                          : phase === "cancelled"
                            ? "Cancelled"
                            : "Connecting"
                }
                message={
                  phase === "running"
                    ? current?.message
                      ? plainStepMessage(current.step, current.message)
                      : stepIndex >= 0
                        ? `Step ${stepIndex + 1} of ${rows.length}`
                        : null
                    : phase === "queued"
                      ? "It starts as soon as that one is done."
                      : phase === "done"
                        ? "Opening the editor"
                        : null
                }
              />
            </div>
          </div>

          <FireBar
            value={pct}
            label="Overall progress"
            className="mt-5"
            tone={phase === "failed" ? "error" : phase === "cancelled" ? "muted" : "live"}
            running={phase === "running"}
            flash={phase === "done"}
          />
          <div className="mt-3 flex min-h-6 flex-wrap items-center justify-between gap-x-6 gap-y-1 text-[15px] text-muted-foreground tabular-nums">
            <span>
              {elapsedSec === null || (!live && elapsedSec < 1)
                ? phase === "queued"
                  ? queueLabel(job?.queuePosition ?? null)
                  : ""
                : phase === "done"
                  ? `Took ${formatDuration(elapsedSec)}`
                  : live
                    ? `${formatDuration(elapsedSec)} so far`
                    : `Ran for ${formatDuration(elapsedSec)}`}
            </span>
            {phase === "running" && stepIndex >= 0 && current?.message && (
              <span>
                Step {stepIndex + 1} of {rows.length}
              </span>
            )}
          </div>

          {/* What to do next: cancel while it works, try again when it stopped. */}
          <AnimatePresence initial={false} mode="popLayout">
            {live && (
              <motion.div key="live" {...reveal} className="overflow-clip">
                <div className="pt-7">{cancelControl}</div>
              </motion.div>
            )}
            {phase === "failed" && (
              <motion.div key="failed" {...reveal} className="overflow-clip">
                <div
                  role="alert"
                  className="mt-8 flex max-w-[680px] flex-col gap-5 rounded-[22px] bg-card p-6 shadow-card ring-1 ring-destructive/30"
                >
                  <p className="text-[16px] leading-relaxed break-words text-foreground/90">
                    {tidy(job?.error ?? failedStep?.message ?? "Something went wrong.")}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                    <Button
                      onClick={() => retry.mutate()}
                      disabled={retry.isPending || retry.isSuccess}
                      className="display h-12 min-w-36 rounded-[14px] px-6 text-[17px]"
                    >
                      <SwapText value={retryLabel} />
                    </Button>
                    <span className="text-[15px] text-muted-foreground">
                      Finished steps are kept, so it picks up where it stopped.
                    </span>
                  </div>
                  <ActionError text={retry.error ? actionErrorText : null} />
                </div>
              </motion.div>
            )}
            {phase === "cancelled" && (
              <motion.div key="cancelled" {...reveal} className="overflow-clip">
                <div className="mt-8 flex max-w-[680px] flex-col gap-4">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                    <Button
                      variant="outline"
                      onClick={() => retry.mutate()}
                      disabled={retry.isPending || retry.isSuccess}
                      className="h-11 min-w-32 rounded-[12px] px-5"
                    >
                      <SwapText value={retryLabel} />
                    </Button>
                    <span className="text-[15px] text-muted-foreground">
                      Finished steps are kept, so you can pick it up later.
                    </span>
                  </div>
                  <ActionError text={retry.error ? actionErrorText : null} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <StyleGlimpse style={summary.style} format={summary.format} pct={pct} phase={phase} />
      </div>

      <StepTimeline rows={rows} className="mt-16" />

      {/* The stream doesn't replay a finished job's events, so a stopped job opened later has no log. */}
      {(live || lines.length > 0) && (
        <LiveLog lines={lines} defaultOpen={phase === "failed"} className="mt-10 max-w-[900px]" />
      )}
    </motion.section>
  );
}

/* ---------- Pieces ---------- */

function PhaseLine({
  phase,
  kind,
  reconnecting,
}: {
  phase: Phase;
  kind: JobState["kind"];
  reconnecting: boolean;
}) {
  const text: Record<Phase, string> = {
    connecting: "Connecting",
    queued: "In line",
    running: KIND_LABELS[kind],
    done: "Finished",
    failed: "Stopped",
    cancelled: "Cancelled",
    lost: "Connection lost",
  };
  return (
    <p
      className={cn(
        "flex items-center gap-2.5 text-[15px] transition-colors duration-300",
        phase === "failed"
          ? "text-destructive"
          : phase === "done"
            ? "text-orange-ink"
            : "text-muted-foreground",
      )}
    >
      <AnimatePresence initial={false}>{phase === "running" && <LiveDot key="dot" />}</AnimatePresence>
      <SwapText value={text[phase]} />
      <AnimatePresence initial={false}>
        {reconnecting && (
          <motion.span
            key="reconnecting"
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -6 }}
            className="text-muted-foreground"
          >
            , reconnecting
          </motion.span>
        )}
      </AnimatePresence>
    </p>
  );
}

/** The huge number: the live percentage, or the place in line while it waits. */
function BigFigure({
  phase,
  pct,
  queuePosition,
}: {
  phase: Phase;
  pct: number;
  queuePosition: number | null;
}) {
  const queued = phase === "queued";
  return (
    <div className="relative min-h-[0.86em] text-[clamp(96px,11vw,176px)] leading-[0.86]" aria-hidden>
      <AnimatePresence mode="popLayout" initial={false}>
        {queued ? (
          <motion.span
            key="queue"
            initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -24, filter: "blur(8px)" }}
            transition={{ duration: 0.45, ease: EASE }}
            className="display fire-text block pb-[0.08em] text-[0.56em] leading-[1.02] whitespace-nowrap"
          >
            {queueLabel(queuePosition)}
          </motion.span>
        ) : (
          <motion.span
            key="pct"
            initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -24, filter: "blur(8px)" }}
            transition={{ duration: 0.45, ease: EASE }}
            className={cn(
              "display flex items-start pb-[0.06em] transition-colors duration-500",
              phase === "failed"
                ? "text-destructive"
                : phase === "cancelled" || phase === "connecting"
                  ? "text-muted-foreground"
                  : "fire-text",
            )}
          >
            <AnimatedNumber value={pct} />
            <span className="mt-[0.12em] ml-[0.04em] text-[0.36em] leading-none">%</span>
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

/** What is happening right now, in a few words; both lines swap in place. */
function NowLine({ phase, title, message }: { phase: Phase; title: string; message: string | null }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <SwapLine
        value={title}
        className={cn(
          "display text-[clamp(22px,2vw,28px)] leading-tight",
          phase === "failed" ? "text-destructive" : "text-foreground",
        )}
      />
      <div className="min-h-[1.6em]">
        <AnimatePresence mode="popLayout" initial={false}>
          {message && <SwapLine key="msg" value={message} className="text-muted-foreground" />}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** One line of text that slides out as the next slides in; long lines truncate. */
function SwapLine({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cn("relative grid min-w-0 overflow-hidden", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          className="truncate"
          title={value}
          initial={{ y: "80%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-80%", opacity: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 34 }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** A small glowing dot that breathes while something runs. */
function LiveDot() {
  return (
    <motion.span
      aria-hidden
      initial={{ opacity: 0, scale: 0.4 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.4 }}
      transition={{ duration: 0.2 }}
      className="relative flex size-2.5 shrink-0"
    >
      <motion.span
        className="absolute inset-0 rounded-full bg-orange/50"
        animate={{ opacity: [0.85, 0.35, 0.85], scale: [1, 1.9, 1] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
      />
      <span className="relative size-2.5 rounded-full bg-orange" />
    </motion.span>
  );
}

/** The thick orange bar. While running a soft light travels along the lit part; when done it flashes once. */
function FireBar({
  value,
  label,
  className,
  tone = "live",
  size = "thick",
  running = false,
  flash = false,
}: {
  value: number;
  label: string;
  className?: string;
  tone?: "live" | "error" | "muted";
  size?: "thick" | "slim";
  running?: boolean;
  flash?: boolean;
}) {
  const reduce = useReducedMotion();
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      className={cn(
        "relative overflow-hidden rounded-full bg-sand ring-1 ring-border",
        size === "thick" ? "h-3.5" : "h-1.5",
        className,
      )}
    >
      <motion.div
        className={cn(
          "relative h-full overflow-hidden rounded-full",
          tone === "live" ? "fire-bar" : tone === "error" ? "bg-destructive" : "bg-muted-foreground/40",
        )}
        initial={false}
        animate={
          flash && !reduce
            ? {
                width: `${v}%`,
                filter: ["brightness(1)", "brightness(1.35)", "brightness(1)"],
                boxShadow: [
                  "0 0 0 0 rgba(237,114,7,0)",
                  "0 0 0 5px rgba(237,114,7,.22)",
                  "0 0 0 0 rgba(237,114,7,0)",
                ],
              }
            : { width: `${v}%` }
        }
        transition={{
          width: SOFT,
          filter: { duration: 1.1, ease: EASE },
          boxShadow: { duration: 1.1, ease: EASE },
        }}
      >
        {running && !reduce && (
          <motion.span
            aria-hidden
            className="absolute inset-y-0 w-1/3 bg-[linear-gradient(90deg,transparent,rgb(255_255_255/55%),transparent)]"
            initial={{ left: "-35%" }}
            animate={{ left: "105%" }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut", repeatDelay: 0.4 }}
          />
        )}
      </motion.div>
    </div>
  );
}

/**
 * The style's own sample, framed like the New Video stage. It develops while the video is made:
 * blurred and dim at the start, sharp by the end. It's a sample of the look, not this video.
 */
function StyleGlimpse({
  style,
  format,
  pct,
  phase,
}: {
  style: Style;
  format: Format;
  pct: number;
  phase: Phase;
}) {
  const reduce = useReducedMotion();
  const styles = useQuery({ queryKey: qk.styles, queryFn: api.styles, staleTime: 5 * 60_000 });
  const card = styles.data?.find((c) => c.id === style);
  const still = assetUrl(card?.stillUrl);
  const clip = assetUrl(card?.previewUrl);
  if (!card || (!still && !clip)) return null;
  const short = format === "short";
  const stopped = phase === "failed" || phase === "cancelled";
  const clarity = phase === "done" ? 1 : Math.max(0, Math.min(1, pct / 100));
  return (
    <motion.figure
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.7, ease: EASE, delay: 0.1 }}
      className="hidden flex-col gap-3 lg:flex"
      aria-hidden
    >
      <div
        className={cn(
          "relative overflow-hidden rounded-[26px] bg-ink shadow-lift ring-1 ring-black/10",
          short ? "h-[460px] w-[259px]" : "h-[253px] w-[450px]",
        )}
      >
        <motion.div
          className="absolute inset-0"
          initial={false}
          animate={{
            filter: `blur(${Math.round((1 - clarity) * 14)}px) saturate(${stopped ? 0.2 : 0.55 + clarity * 0.45})`,
            opacity: stopped ? 0.45 : 0.45 + clarity * 0.55,
            scale: 1.06 - clarity * 0.06,
          }}
          transition={{ duration: 1.2, ease: EASE }}
        >
          {clip && !reduce && !stopped ? (
            <video
              src={clip}
              poster={still ?? undefined}
              autoPlay
              muted
              loop
              playsInline
              className="size-full object-cover"
            />
          ) : (
            still && <img src={still} alt="" className="size-full object-cover" />
          )}
        </motion.div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(transparent,rgb(11_20_48/60%))]" />
      </div>
      <figcaption className="max-w-[300px] text-[14px] text-muted-foreground">
        A sample of {card.label.toLowerCase()}.
        {(phase === "running" || phase === "queued") && " It sharpens as yours is made."}
      </figcaption>
    </motion.figure>
  );
}

/**
 * Cancel that confirms in place: the button opens a short question with "Stop it" and "Keep going".
 * Escape or "Keep going" closes it and gives focus back to the button.
 */
function CancelControl({
  open,
  onOpenChange,
  onConfirm,
  cancelling,
  error,
  compact,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  cancelling: boolean;
  error: string | null;
  compact?: boolean;
}) {
  const openerRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current) keepRef.current?.focus();
    if (!open && wasOpen.current) openerRef.current?.focus();
    wasOpen.current = open;
  }, [open]);
  const showQuestion = open || cancelling;
  return (
    <div className={cn("flex flex-col gap-2", compact && "items-end")}>
      <AnimatePresence mode="popLayout" initial={false}>
        {!showQuestion ? (
          <motion.div
            key="ask"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.2, ease: EASE }}
          >
            <Button
              ref={openerRef}
              type="button"
              variant={compact ? "ghost" : "outline"}
              size={compact ? "sm" : "default"}
              onClick={() => onOpenChange(true)}
              className={cn(compact ? "rounded-[10px]" : "h-11 rounded-[12px] px-5")}
            >
              {compact ? "Cancel" : "Cancel this video"}
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key="confirm"
            role="group"
            aria-label="Cancel this video?"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 8 }}
            transition={{ duration: 0.2, ease: EASE }}
            onKeyDown={(e) => {
              if (e.key === "Escape" && !cancelling) {
                e.stopPropagation();
                onOpenChange(false);
              }
            }}
            className="flex flex-wrap items-center gap-x-3 gap-y-2"
          >
            {!compact && (
              <span className="text-[15px] text-foreground/90">Stop making it? Finished steps are kept.</span>
            )}
            <Button
              type="button"
              variant="destructive"
              size={compact ? "sm" : "default"}
              onClick={onConfirm}
              disabled={cancelling}
              className={cn(compact ? "min-w-24 rounded-[10px]" : "h-11 min-w-28 rounded-[12px] px-5")}
            >
              <SwapText value={cancelling ? "Cancelling" : "Stop it"} />
            </Button>
            {!cancelling && (
              <Button
                ref={keepRef}
                type="button"
                variant="ghost"
                size={compact ? "sm" : "default"}
                onClick={() => onOpenChange(false)}
                className={cn(compact ? "rounded-[10px]" : "h-11 rounded-[12px] px-4")}
              >
                Keep going
              </Button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <ActionError text={error} />
    </div>
  );
}

function ActionError({ text }: { text: string | null }) {
  return (
    <AnimatePresence initial={false}>
      {text && (
        <motion.p key="err" role="alert" {...reveal} className="overflow-clip text-[14px] text-destructive">
          {text}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

function ProgressSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex w-full flex-col", className)} aria-label="Loading progress" aria-busy="true">
      <motion.div
        className="flex flex-col"
        animate={{ opacity: [0.5, 0.85, 0.5] }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
      >
        <span className="h-4 w-36 rounded-full bg-sand" />
        <span className="mt-5 h-12 w-[min(640px,80%)] rounded-[12px] bg-sand" />
        <span className="mt-3 h-5 w-72 rounded-full bg-sand" />
        <span className="mt-12 h-[120px] w-[260px] rounded-[20px] bg-sand" />
        <span className="mt-6 h-3.5 w-full rounded-full bg-sand" />
      </motion.div>
    </div>
  );
}
