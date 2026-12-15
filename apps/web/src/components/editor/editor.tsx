"use client";

/**
 * The editor, a timeline-led workspace: the player large on its stage, the scene at the playhead
 * beside it with its own actions, and the scene timeline under both. Voice, Publish and Quality share
 * the side panel through a quiet switch. While a change runs, a fire-lined banner follows it, every
 * action that would start another job waits, and the scene being redone glows in the timeline; when
 * it finishes, the player loads the new file where it was.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { STEP_LABELS, type JobKind, type JobState, type StepName, type VideoDetail } from "@strix/shared";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ProgressView } from "@/components/progress/progress-view";
import { isJobActive, ToneMark } from "@/components/video-status-badge";
import { EditorHeader } from "./editor-header";
import { EASE, InlineMessage, SwapText } from "./feedback";
import { useYouTubeReturn } from "@/components/youtube/use-youtube-return";
import { PublishPanel } from "./publish-panel";
import { QualityPanel } from "./quality-panel";
import { ScenePanel, type Redoing } from "./scene-panel";
import { Stage } from "./stage";
import { Timeline } from "./timeline";
import { usePlayer } from "./use-player";
import { VoicePanel } from "./voice-panel";
import { errorText, withVersion } from "./video-utils";

const FAILED_TEXT: Record<JobKind, string> = {
  generate: "The last run didn't finish",
  "regen-scene": "Re-staging the scene didn't finish",
  "edit-scene": "The scene edit didn't finish",
  "swap-voice": "The voice change didn't finish",
  duplicate: "The copy didn't finish",
};

type Tab = "scene" | "voice" | "publish" | "quality";
const TABS: Array<{ id: Tab; label: string }> = [
  { id: "scene", label: "Scene" },
  { id: "voice", label: "Voice" },
  { id: "publish", label: "Publish" },
  { id: "quality", label: "Quality" },
];

const SPRING = { type: "spring", stiffness: 460, damping: 36 } as const;

export function Editor({
  detail,
  active,
  onJob,
}: {
  detail: VideoDetail;
  active: JobState | null;
  onJob: (job: JobState) => void;
}) {
  const { summary, scenes } = detail;
  const id = summary.id;
  const busy = !!active;
  const player = usePlayer(scenes);
  // Back from connecting YouTube (?youtube=…), or sent here to post (?tab=publish, from Home):
  // open on Publish.
  const youtubeReturn = useYouTubeReturn("video");
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>(youtubeReturn || params.get("tab") === "publish" ? "publish" : "scene");
  const [dir, setDir] = useState(1);
  const [editing, setEditing] = useState<number | null>(null);
  const [working, setWorking] = useState<Redoing | null>(null);
  // The banner pushes the workspace down; the stage gives up that height so the timeline stays in view.
  const [bannerH, setBannerH] = useState(0);

  // The file version only moves when a job has finished, so the player reloads once, with the new file.
  const lastJob = summary.job;
  const finishedAt = lastJob && !isJobActive(lastJob) ? lastJob.finishedAt : null;
  const [version, setVersion] = useState(finishedAt ?? summary.createdAt);
  useEffect(() => {
    if (finishedAt) setVersion(finishedAt);
  }, [finishedAt]);
  const versioned = useCallback(
    (path: string | null) => (path ? withVersion(path, version) : null),
    [version],
  );

  // Our own change knows its scene at once; a change started elsewhere (another tab) comes from the job.
  useEffect(() => {
    if (!busy) setWorking(null);
  }, [busy]);
  const fromJob: Redoing | null =
    active?.sceneIndex != null && (active.kind === "edit-scene" || active.kind === "regen-scene")
      ? { index: active.sceneIndex, kind: active.kind === "edit-scene" ? "edit" : "restage" }
      : null;
  const redoing = busy ? (working ?? fromJob) : null;

  // While editing, the panel stays on the edited scene; otherwise it follows the playhead.
  const shownIndex = editing ?? Math.min(player.active, Math.max(0, scenes.length - 1));
  const scene = scenes[shownIndex] ?? null;
  const ambient = scene?.thumbUrl ? withVersion(scene.thumbUrl, version) : versioned(detail.files.thumbnail);

  const pick = (next: Tab) => {
    setDir(TABS.findIndex((t) => t.id === next) >= TABS.findIndex((t) => t.id === tab) ? 1 : -1);
    setTab(next);
  };
  const startEdit = () => {
    player.pause();
    setEditing(shownIndex);
  };
  const started = (kind: Redoing["kind"], index: number, job: JobState) => {
    setWorking({ index, kind });
    setEditing(null);
    onJob(job);
  };

  const failedQa = detail.qa?.checks.filter((c) => !c.passed).length ?? 0;

  return (
    <div className="mx-auto w-full max-w-[1480px] px-6 sm:px-10">
      <EditorHeader detail={detail} versioned={versioned} />

      <AnimatePresence initial={false}>
        {active && <LiveBanner key="banner" id={id} onHeight={setBannerH} />}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {!active && lastJob && (lastJob.status === "failed" || lastJob.status === "cancelled") && (
          <FailedJob key={lastJob.id} job={lastJob} videoId={id} onJob={onJob} />
        )}
      </AnimatePresence>

      <div
        style={{ "--banner-h": `${bannerH}px` } as React.CSSProperties}
        className="grid gap-5 [--stage-h:min(72vh,640px)] lg:grid-cols-[minmax(0,1fr)_420px] lg:[--stage-h:clamp(380px,calc(100dvh-392px-var(--banner-h)),820px)] xl:grid-cols-[minmax(0,1fr)_460px]"
      >
        <Stage
          player={player}
          src={versioned(detail.files.video)}
          poster={versioned(detail.files.thumbnail)}
          ambient={ambient}
          format={summary.format}
          dimmed={busy}
          className="h-[var(--stage-h)]"
        />

        <aside
          aria-label="Details"
          className="order-3 flex h-[var(--stage-h)] min-h-[520px] flex-col overflow-hidden rounded-[28px] bg-card shadow-card ring-1 ring-border lg:order-none lg:min-h-0"
        >
          <PanelSwitch value={tab} onChange={pick} failedQa={failedQa} />
          <div className="relative min-h-0 flex-1">
            <AnimatePresence initial={false} custom={dir}>
              <motion.div
                key={tab}
                custom={dir}
                variants={{
                  enter: (d: number) => ({ opacity: 0, x: 28 * d }),
                  show: { opacity: 1, x: 0 },
                  leave: (d: number) => ({ opacity: 0, x: -28 * d }),
                }}
                initial="enter"
                animate="show"
                exit="leave"
                transition={{ x: SPRING, opacity: { duration: 0.18 } }}
                className="absolute inset-0"
                role="tabpanel"
                id={`panel-${tab}`}
                aria-labelledby={`tab-${tab}`}
              >
                {tab === "scene" && (
                  <ScenePanel
                    videoId={id}
                    scene={scene}
                    count={scenes.length}
                    editing={editing !== null}
                    busy={busy}
                    redoing={redoing}
                    onEdit={startEdit}
                    onCancelEdit={() => setEditing(null)}
                    onJob={started}
                  />
                )}
                {tab === "voice" && (
                  <VoicePanel
                    videoId={id}
                    current={detail.input.voice}
                    language={detail.input.language}
                    busy={busy}
                    onJob={onJob}
                  />
                )}
                {tab === "publish" && (
                  <PublishPanel
                    videoId={id}
                    meta={detail.meta}
                    format={summary.format}
                    thumbnail={versioned(detail.files.thumbnail)}
                    fallbackTitle={summary.title}
                    returned={youtubeReturn}
                  />
                )}
                {tab === "quality" && <QualityPanel qa={detail.qa} steps={detail.steps} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </aside>

        <Timeline
          player={player}
          scenes={scenes}
          redoing={redoing?.index ?? null}
          thumbVersion={version}
          className="order-2 pt-1 lg:order-none lg:col-span-2"
        />
      </div>
    </div>
  );
}

/** The side panel's switch: a quiet segmented control whose selection slides. */
function PanelSwitch({
  value,
  onChange,
  failedQa,
}: {
  value: Tab;
  onChange: (t: Tab) => void;
  failedQa: number;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  return (
    <div className="shrink-0 px-4 pt-4">
      <div
        role="tablist"
        aria-label="Panels"
        className="grid grid-cols-4 gap-1 rounded-[14px] bg-sand/70 p-1 ring-1 ring-border"
      >
        {TABS.map((t, i) => {
          const on = value === t.id;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls={`panel-${t.id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(t.id)}
              onKeyDown={(e) => {
                const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                const next = (i + d + TABS.length) % TABS.length;
                const target = TABS[next];
                if (!target) return;
                onChange(target.id);
                refs.current[next]?.focus();
              }}
              className="relative flex h-9 items-center justify-center gap-1.5 rounded-[10px] text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {on && (
                <motion.span
                  layoutId="editor-panel"
                  className="absolute inset-0 rounded-[10px] bg-ink shadow-card"
                  transition={SPRING}
                />
              )}
              <span
                className={cn(
                  "relative transition-colors duration-200",
                  on ? "text-on-ink" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </span>
              {t.id === "quality" && failedQa > 0 && (
                <span className="relative">
                  <ToneMark tone="warning" />
                  <span className="sr-only">
                    , {failedQa === 1 ? "1 check failed" : `${failedQa} checks failed`}
                  </span>
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The change in progress, orange-lined, kept in view while it runs. */
function LiveBanner({ id, onHeight }: { id: string; onHeight: (h: number) => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => onHeight(el.offsetHeight));
    ro.observe(el);
    return () => {
      ro.disconnect();
      onHeight(0);
    };
  }, [onHeight]);
  return (
    <motion.section
      ref={ref}
      aria-label="Change in progress"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
      // Clip while it grows and folds away; the padding leaves room for its shadow.
      className="sticky top-0 z-30 -mx-6 overflow-hidden px-6 sm:-mx-10 sm:px-10"
    >
      <div className="pt-3 pb-5">
        <div className="relative overflow-hidden rounded-[18px] bg-card/95 shadow-lift ring-1 ring-border backdrop-blur-xl">
          <div className="px-4 pt-3.5 pb-3">
            <ProgressView id={id} compact className="border-0 bg-transparent px-0 py-0 shadow-none" />
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              Editing is paused until this finishes. The player loads the new version by itself.
            </p>
          </div>
        </div>
      </div>
    </motion.section>
  );
}

/** The last change failed or was cancelled: say so in plain words, offer to resume it. */
function FailedJob({
  job,
  videoId,
  onJob,
}: {
  job: JobState;
  videoId: string;
  onJob: (job: JobState) => void;
}) {
  const [dismissed, setDismissed] = useState(false);
  const retry = useMutation({
    mutationFn: () => api.retry(videoId),
    onSuccess: ({ job: next }) => onJob(next),
  });

  // Engine errors can be raw (SQL, stack traces): show short, readable ones as they are, the rest behind "Details".
  const technical =
    !!job.error && (job.error.length > 160 || /\n|query|stack|ERR_|Error:|at \S+ \(/i.test(job.error));
  const plain = job.error && !technical ? job.error.trim().replace(/([^.!?])$/, "$1.") : null;
  const failedStep = job.steps.find((s) => s.status === "failed")?.step;
  const where = failedStep ? ` at ${STEP_LABELS[failedStep as StepName]?.toLowerCase() ?? failedStep}` : "";
  const title =
    job.status === "cancelled"
      ? "The last change was cancelled"
      : `${FAILED_TEXT[job.kind] ?? "The last change didn't finish"}${where}`;

  return (
    // propagate: the outer AnimatePresence (in Editor) also plays this exit when the alert goes away.
    <AnimatePresence initial={false} propagate>
      {!dismissed && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.25, ease: EASE }}
          className="overflow-hidden"
        >
          <div className="pb-5">
            <div
              role="alert"
              className="flex items-start gap-3 rounded-[18px] bg-destructive/6 p-4 ring-1 ring-destructive/30"
            >
              <ToneMark tone={job.status === "cancelled" ? "muted" : "danger"} className="mt-[7px]" />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] text-foreground">{title}.</p>
                <p className="mt-0.5 text-[14px] text-pretty text-muted-foreground">
                  {job.status === "cancelled" ? "" : `${plain ?? "Something went wrong inside the engine."} `}
                  Nothing was lost: the video below is the last version that finished.
                </p>
                {technical && (
                  <details className="mt-1.5 text-[13px] text-muted-foreground">
                    <summary className="cursor-pointer rounded-sm outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                      Details
                    </summary>
                    <p className="mt-1 max-h-32 overflow-y-auto break-all whitespace-pre-wrap">{job.error}</p>
                  </details>
                )}
                <InlineMessage
                  message={retry.isError ? `Couldn't try again: ${errorText(retry.error)}` : null}
                />
              </div>
              <Button
                variant="outline"
                onClick={() => retry.mutate()}
                disabled={retry.isPending}
                className="h-9 rounded-[12px]"
              >
                <SwapText>{retry.isPending ? "Starting…" : "Try again"}</SwapText>
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={() => setDismissed(true)}
                aria-label="Dismiss"
                className="rounded-[10px]"
              >
                <X />
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
