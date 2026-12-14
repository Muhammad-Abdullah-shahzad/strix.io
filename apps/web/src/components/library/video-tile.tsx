"use client";

/**
 * One video on the library wall, at its real aspect ratio. The tile is the thumbnail; hovering plays the
 * video muted. Live state sits on the tile itself: a queued video shows its place in line, a running job
 * runs an orange line along the bottom edge with its percentage, and a finished video that needs a look
 * says so in plain words with a small colour mark.
 */
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MoreHorizontal } from "lucide-react";
import { STEP_LABELS, type StepName, type VideoSummary } from "@strix/shared";
import { api, assetUrl, qk } from "@/lib/api";
import { paywallOf } from "@/lib/paywall";
import { formatDuration, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { VideoStatusBadge, describeStatus, formatOrdinal, isJobActive, isUpdate } from "@/components/video-status-badge";
import { downloadFile, errorText, lengthWords, slugify, styleLabel } from "@/components/editor/video-utils";
import { StyleTag } from "@/components/editor/style-tag";
import type { Box } from "./justify";

type Note = { text: string; tone: "error" | "muted" } | null;

const MOVE = { type: "spring", stiffness: 260, damping: 32, mass: 0.9 } as const;
const EASE = [0.22, 1, 0.36, 1] as const;

export function VideoTile({ video, box, delay = 0 }: { video: VideoSummary; box: Box; delay?: number }) {
  const reduced = useReducedMotion();
  const thumb = assetUrl(video.thumbnailUrl);
  const finished = video.status === "ready" || video.status === "needs-review";
  const job = isJobActive(video.job) ? video.job : null;
  const firstRun = !isUpdate(job) && (video.status === "generating" || video.status === "queued");
  const running = job?.status === "running" || (video.status === "generating" && !job);
  const queued = !running && (job?.status === "queued" || video.status === "queued");
  const progress = running ? Math.round(job?.progress ?? 0) : null;
  const href = `/videos/${encodeURIComponent(video.id)}`;
  const length = lengthWords(video.durationSec);
  const [note, setNote] = useState<Note>(null);
  const wide = box.w > 260;
  const titleCard = !thumb && !(firstRun && (running || queued));

  const label = [
    video.title,
    describeStatus(video.status, video.job),
    `${styleLabel(video.style)}, ${video.format === "short" ? "short" : "long"}${length ? `, ${length}` : ""}`,
    `made ${formatRelative(video.createdAt)}`,
  ].join(". ");

  // Moves and resizes follow the wall as it reflows; entering tiles fade up in a short stagger.
  const move = reduced ? { duration: 0 } : MOVE;
  return (
    <motion.li
      className="group absolute top-0 left-0"
      initial={{ x: box.x, y: box.y, width: box.w, height: box.h, opacity: 0, scale: reduced ? 1 : 0.94 }}
      animate={{ x: box.x, y: box.y, width: box.w, height: box.h, opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: reduced ? 1 : 0.9, transition: { duration: 0.2, ease: EASE } }}
      transition={{
        x: move,
        y: move,
        width: move,
        height: move,
        opacity: { duration: 0.35, delay, ease: EASE },
        scale: { ...MOVE, delay },
      }}
    >
      <div
        className={cn(
          "relative size-full overflow-hidden rounded-[14px] bg-ink shadow-card ring-1 ring-ink/5 transition-[box-shadow,opacity] duration-300 group-hover:shadow-lift",
          running && "ember-halo",
          // A run that was stopped before it made anything steps back.
          video.status === "cancelled" && !thumb && "opacity-60 group-hover:opacity-100 group-focus-within:opacity-100",
        )}
      >
        <Link
          href={href}
          aria-label={label}
          className="absolute inset-0 block rounded-[14px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <TileMedia video={video} thumb={thumb} canPreview={finished && !!video.videoUrl && !job} dim={!!job && !firstRun} />

          {/* A blank frame (still being made, failed or cancelled before a picture existed). */}
          {!thumb && <BlankFrame heat={running ? (progress ?? 0) / 100 : null} />}

          {/* No picture to show: the title becomes a title card. */}
          {titleCard && (
            <p aria-hidden className={cn("display absolute inset-x-4 top-[40%] -translate-y-1/2 line-clamp-4 leading-[1.08] text-pretty text-on-ink/85", wide ? "text-[26px]" : box.w >= 160 ? "text-[20px]" : "text-[17px]")}>
              {video.title}
            </p>
          )}

          {firstRun && (running || queued) && (
            <div className="absolute inset-x-3 top-[38%] -translate-y-1/2 text-center">
              {queued ? (
                <>
                  <span className="display block text-[34px] leading-none text-on-ink">{formatOrdinal(job?.queuePosition ?? 1)}</span>
                  <span className="mt-1 block text-[13px] text-on-ink/70">in line</span>
                </>
              ) : (
                <>
                  <span className="display block text-[20px] leading-tight text-on-ink">Making it</span>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={job?.currentStep ?? "start"}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: EASE }}
                      className="mt-1 block text-[13px] text-on-ink/70"
                    >
                      {job?.currentStep ? (STEP_LABELS[job.currentStep as StepName] ?? job.currentStep) : "Starting"}
                    </motion.span>
                  </AnimatePresence>
                </>
              )}
            </div>
          )}

          {/* The picture stays a dark stage: an ink gradient under the words keeps them readable. */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] bg-[linear-gradient(180deg,transparent,rgba(27,18,12,.7)_38%,rgba(27,18,12,.95)_78%)]" />

          <div className="absolute inset-x-0 bottom-0 px-3 pt-2 pb-3">
            <h3 className={cn("line-clamp-2 leading-[1.25] font-medium text-pretty text-on-ink", wide ? "text-[15px]" : "text-[14px]", titleCard && "sr-only")}>{video.title}</h3>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[12px] text-on-ink/70">
              <StyleTag style={video.style} dotClassName="ring-1 ring-on-ink/50" />
              <span className="shrink-0 tabular-nums">
                {progress !== null ? (
                  <span className="display text-[15px] text-glow">{progress}%</span>
                ) : video.durationSec !== null ? (
                  formatDuration(video.durationSec)
                ) : null}
              </span>
            </div>
          </div>
        </Link>

        {/* Plain words for anything but a quiet "ready". */}
        {!(firstRun && (running || queued)) && (
          <div className="pointer-events-none absolute top-2.5 left-2.5">
            <VideoStatusBadge status={video.status} job={video.job} showReady={false} surface />
          </div>
        )}

        {running && <BurningLine progress={progress ?? 0} />}

        <AnimatePresence>
          {note && (
            <motion.p
              role={note.tone === "error" ? "alert" : "status"}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.22, ease: EASE }}
              className={cn(
                "absolute inset-x-2 bottom-2 rounded-[10px] bg-card/95 px-3 py-2 text-[13px] leading-snug text-pretty shadow-card backdrop-blur-md",
                note.tone === "error" ? "text-destructive" : "text-foreground",
              )}
            >
              {note.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <TileMenu video={video} href={href} onNote={setNote} />
    </motion.li>
  );
}

function BlankFrame({ heat }: { heat: number | null }) {
  return (
    <div aria-hidden className="absolute inset-0 bg-[linear-gradient(165deg,#1f2128,#0b0b0c_62%)]">
      {heat !== null && (
        <motion.div
          className="absolute inset-0"
          style={{ background: "radial-gradient(90% 60% at 50% 100%, rgba(237,114,7,.45), rgba(199,90,0,.12) 55%, transparent 80%)" }}
          initial={{ opacity: 0.25 }}
          animate={{ opacity: 0.25 + heat * 0.75 }}
          transition={{ duration: 0.8, ease: EASE }}
        />
      )}
    </div>
  );
}

/** The orange line running across the bottom edge while a job runs. */
function BurningLine({ progress }: { progress: number }) {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-on-ink/15"
      role="progressbar"
      aria-label="Progress"
      aria-valuenow={progress}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <motion.div
        className="fire-bar relative h-full"
        initial={false}
        animate={{ width: `${Math.max(3, progress)}%` }}
        transition={{ type: "spring", stiffness: 110, damping: 24 }}
      />
    </div>
  );
}

function TileMedia({ video, thumb, canPreview, dim }: { video: VideoSummary; thumb: string | null; canPreview: boolean; dim: boolean }) {
  const reduced = useReducedMotion();
  const [hover, setHover] = useState(false);
  const [playing, setPlaying] = useState(false);
  const src = canPreview && !reduced && hover ? assetUrl(video.videoUrl) : null;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  return (
    <div
      className="absolute inset-0"
      // Move, not just enter: the pointer may already be inside when a menu over the tile closes.
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || hover || timer.current) return;
        // A short delay so sweeping the mouse across the wall doesn't start a dozen videos.
        timer.current = setTimeout(() => setHover(true), 220);
      }}
      onPointerLeave={() => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        setHover(false);
        setPlaying(false);
      }}
    >
      <AnimatePresence initial={false}>
        {thumb && (
          // The thumbnail fades in when a video finishes (and when a re-render replaces it).
          <motion.img
            key={thumb}
            src={thumb}
            alt=""
            loading="lazy"
            draggable={false}
            initial={{ opacity: 0 }}
            animate={{ opacity: dim ? 0.55 : 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0 size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        )}
      </AnimatePresence>
      {src && (
        <video
          src={src}
          muted
          autoPlay
          loop
          playsInline
          preload="auto"
          aria-hidden
          tabIndex={-1}
          onPlaying={() => setPlaying(true)}
          className={cn("absolute inset-0 size-full object-cover transition-opacity duration-300", playing ? "opacity-100" : "opacity-0")}
        />
      )}
    </div>
  );
}

function TileMenu({ video, href, onNote }: { video: VideoSummary; href: string; onNote: (note: Note) => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const clear = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = (note: Note, ms?: number) => {
    if (clear.current) clearTimeout(clear.current);
    onNote(note);
    if (ms) clear.current = setTimeout(() => onNote(null), ms);
  };
  const duplicate = useMutation({
    mutationFn: () => api.duplicate(video.id, { fresh: true }),
    onMutate: () => say({ text: "Making a new take…", tone: "muted" }),
    onSuccess: () => {
      // The new take slides in at the top of the wall; this tile says where it went.
      void qc.invalidateQueries({ queryKey: qk.videos });
      say({ text: "New take added under Today.", tone: "muted" }, 4000);
    },
    // A plan refusal opens the upgrade popup (global hook); the tile just stops saying it's working.
    onError: (err) =>
      say(paywallOf(err) ? null : { text: `Couldn't duplicate: ${errorText(err)}`, tone: "error" }, 6000),
  });

  return (
    <div className="absolute top-2 right-2 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100 has-[[data-state=open]]:opacity-100">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="size-8 rounded-full bg-card/90 text-foreground shadow-card backdrop-blur-md hover:bg-card"
            aria-label={`Actions for ${video.title}`}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={() => router.push(href)}>Open</DropdownMenuItem>
          <DropdownMenuItem
            disabled={!video.videoUrl}
            onSelect={async () => {
              const error = await downloadFile(assetUrl(video.videoUrl), `${slugify(video.title)}.mp4`, "video");
              say(error ? { text: error, tone: "error" } : { text: "Downloading the MP4.", tone: "muted" }, error ? 6000 : 2500);
            }}
          >
            Download
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={duplicate.isPending} onSelect={() => duplicate.mutate()}>
            Duplicate as new take
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
