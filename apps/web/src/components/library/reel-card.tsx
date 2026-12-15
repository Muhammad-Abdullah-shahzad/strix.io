"use client";

/**
 * One video in the library's reel grid (owner, 2026-12-15: the library as reels, under the channel's own
 * picture and name). Every card is 9:16 like a reel; a widescreen video sits in the middle on a blurred
 * copy of itself. Hovering a finished one plays it muted; clicking opens the full-screen reel player. Live
 * state sits on the card: its place in line, a blue line along the bottom with the percentage while it is
 * made, plain words when it needs a look. In Select mode a click picks the card instead (a ring and a tick
 * show it), for deleting several at once.
 */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, MoreHorizontal } from "lucide-react";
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
import {
  VideoStatusBadge,
  describeStatus,
  formatOrdinal,
  isJobActive,
  isUpdate,
} from "@/components/video-status-badge";
import { downloadFile, errorText, lengthWords, slugify, styleLabel } from "@/components/editor/video-utils";
import { StyleTag } from "@/components/editor/style-tag";
import { YouTubeLogo } from "@/components/youtube/youtube-logo";
import { ChannelAvatar, type ChannelIdentity } from "./channel-identity";
import { UploadToYouTubeButton, canUpload } from "./upload-youtube";

export type Note = { text: string; tone: "error" | "muted" } | null;

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Where a video stands, worked out once for the card and the player. */
export function reelState(video: VideoSummary) {
  const thumb = assetUrl(video.thumbnailUrl);
  const job = isJobActive(video.job) ? video.job : null;
  const finished = video.status === "ready" || video.status === "needs-review";
  const firstRun = !isUpdate(job) && (video.status === "generating" || video.status === "queued");
  const running = job?.status === "running" || (video.status === "generating" && !job);
  const queued = !running && (job?.status === "queued" || video.status === "queued");
  const progress = running ? Math.round(job?.progress ?? 0) : null;
  const playable = finished && !!video.videoUrl && !job;
  return {
    thumb,
    job,
    finished,
    firstRun,
    running,
    queued,
    progress,
    playable,
    making: firstRun && (running || queued),
  };
}

/** The video's page on YouTube, once it is posted there. */
export function youtubeLink(video: VideoSummary): string | null {
  if (!video.youtubeVideoId) return null;
  const id = encodeURIComponent(video.youtubeVideoId);
  return video.format === "short"
    ? `https://www.youtube.com/shorts/${id}`
    : `https://www.youtube.com/watch?v=${id}`;
}

export function ReelCard({
  video,
  identity,
  index,
  onOpen,
  onDelete,
  onUpload,
  selecting = false,
  selected = false,
  onToggle,
}: {
  video: VideoSummary;
  identity: ChannelIdentity;
  index: number;
  onOpen: (id: string) => void;
  onDelete: (video: VideoSummary) => void;
  onUpload: (video: VideoSummary) => void;
  /** Select mode: a click picks the card instead of playing it. */
  selecting?: boolean;
  selected?: boolean;
  onToggle?: (id: string) => void;
}) {
  const reduced = useReducedMotion();
  const st = reelState(video);
  const [note, setNote] = useState<Note>(null);
  const length = lengthWords(video.durationSec);
  const label = [
    video.title,
    describeStatus(video.status, video.job),
    `${styleLabel(video.style)}, ${video.format === "short" ? "short" : "long"}${length ? `, ${length}` : ""}`,
    video.publishedAt ? "posted on YouTube" : null,
    `made ${formatRelative(video.createdAt)}`,
  ]
    .filter(Boolean)
    .join(". ");

  return (
    <motion.li
      layout={reduced ? false : "position"}
      initial={{ opacity: 0, y: reduced ? 0 : 18, scale: reduced ? 1 : 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: reduced ? 1 : 0.94, transition: { duration: 0.18, ease: EASE } }}
      transition={{
        duration: 0.45,
        delay: Math.min(index * 0.035, 0.42),
        ease: EASE,
        layout: { type: "spring", stiffness: 300, damping: 34 },
      }}
      className="group relative"
    >
      <motion.div
        animate={{ scale: selecting && selected && !reduced ? 0.95 : 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        className={cn(
          "relative aspect-[9/16] overflow-hidden rounded-[18px] bg-ink shadow-card ring-1 ring-ink/5 transition-[box-shadow,transform] duration-300",
          !selecting && "group-hover:-translate-y-0.5 group-hover:shadow-lift",
          selecting && selected && "ring-[3px] ring-orange",
          st.running && "ember-halo",
          video.status === "cancelled" && !st.thumb && "opacity-60 group-hover:opacity-100",
        )}
      >
        <button
          type="button"
          onClick={() => (selecting ? onToggle?.(video.id) : onOpen(video.id))}
          aria-label={selecting ? label : `Play: ${label}`}
          aria-pressed={selecting ? selected : undefined}
          aria-haspopup={selecting ? undefined : "dialog"}
          className="absolute inset-0 block size-full cursor-pointer rounded-[18px] text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <CardMedia video={video} thumb={st.thumb} canPreview={st.playable} dim={!!st.job && !st.firstRun} />
          {!st.thumb && <BlankFrame heat={st.running ? (st.progress ?? 0) / 100 : null} />}
          {!st.thumb && !st.making && (
            <span
              aria-hidden
              className="display absolute inset-x-4 top-[38%] line-clamp-4 block -translate-y-1/2 text-[19px] leading-[1.1] text-pretty text-on-ink/85"
            >
              {video.title}
            </span>
          )}
          {st.making && (
            <MakingWords
              queued={st.queued}
              position={st.job?.queuePosition ?? 1}
              step={st.job?.currentStep ?? null}
            />
          )}

          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 block h-[56%] bg-[linear-gradient(180deg,transparent,rgb(5_9_20/0.66)_40%,rgb(5_9_20/0.94)_82%)]"
          />

          <span className="absolute inset-x-0 bottom-0 block px-3 pt-2 pb-3">
            <span className="flex min-w-0 items-center gap-2">
              <ChannelAvatar identity={identity} size={22} className="ring-1 ring-white/40" />
              <span className="truncate text-[12.5px] font-semibold text-white">{identity.name}</span>
            </span>
            <span
              className={cn(
                "mt-1.5 line-clamp-2 text-[13px] leading-[1.3] text-pretty text-white/90",
                !st.thumb && !st.making && "sr-only",
              )}
            >
              {video.title}
            </span>
            <span className="mt-1.5 flex items-center justify-between gap-2 text-[11.5px] text-white/70">
              <StyleTag style={video.style} dotClassName="ring-1 ring-white/50" />
              <span className="shrink-0 tabular-nums">
                {st.progress !== null ? (
                  <span className="display text-[14px] text-glow">{st.progress}%</span>
                ) : video.durationSec !== null ? (
                  formatDuration(video.durationSec)
                ) : null}
              </span>
            </span>
          </span>
        </button>

        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-col items-start gap-1.5">
          {!st.making && <VideoStatusBadge status={video.status} job={video.job} showReady={false} surface />}
          {video.publishedAt && (
            <span className="rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
              On YouTube
            </span>
          )}
        </div>

        {st.running && <BurningLine progress={st.progress ?? 0} />}

        <AnimatePresence>
          {note && (
            <motion.p
              role={note.tone === "error" ? "alert" : "status"}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.22, ease: EASE }}
              className={cn(
                "absolute inset-x-2 bottom-2 rounded-[10px] bg-card/95 px-3 py-2 text-[12.5px] leading-snug text-pretty shadow-card backdrop-blur-md",
                note.tone === "error" ? "text-destructive" : "text-foreground",
              )}
            >
              {note.text}
            </motion.p>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false} mode="popLayout">
          {selecting ? (
            <motion.span
              key="tick"
              aria-hidden
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.18, ease: EASE }}
              className={cn(
                "pointer-events-none absolute top-2.5 right-2.5 grid size-7 place-items-center rounded-full border-2 shadow-card transition-colors duration-150",
                selected
                  ? "border-white bg-orange text-white"
                  : "border-white/90 bg-black/25 text-transparent backdrop-blur-sm",
              )}
            >
              <Check className="size-4" strokeWidth={3} />
            </motion.span>
          ) : (
            <motion.div
              key="menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="absolute top-2 right-2 flex items-center gap-1.5"
            >
              <ReelMenu
                video={video}
                onNote={setNote}
                onDelete={() => onDelete(video)}
                onUpload={canUpload(video) ? () => onUpload(video) : null}
              />
              {canUpload(video) && !video.publishedAt && (
                <UploadToYouTubeButton video={video} onUpload={onUpload} />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.li>
  );
}

/** "3rd in line" or "Making it / Writing the script", in the middle of a card that has no picture yet. */
export function MakingWords({
  queued,
  position,
  step,
  large = false,
}: {
  queued: boolean;
  position: number;
  step: string | null;
  large?: boolean;
}) {
  return (
    <span className="absolute inset-x-3 top-[40%] block -translate-y-1/2 text-center">
      {queued ? (
        <>
          <span
            className={cn("display block leading-none text-on-ink", large ? "text-[52px]" : "text-[34px]")}
          >
            {formatOrdinal(position)}
          </span>
          <span className={cn("mt-1 block text-on-ink/70", large ? "text-[15px]" : "text-[13px]")}>
            in line
          </span>
        </>
      ) : (
        <>
          <span
            className={cn("display block leading-tight text-on-ink", large ? "text-[30px]" : "text-[20px]")}
          >
            Making it
          </span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={step ?? "start"}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE }}
              className={cn("mt-1 block text-on-ink/70", large ? "text-[15px]" : "text-[13px]")}
            >
              {step ? (STEP_LABELS[step as StepName] ?? step) : "Starting"}
            </motion.span>
          </AnimatePresence>
        </>
      )}
    </span>
  );
}

export function BlankFrame({ heat }: { heat: number | null }) {
  return (
    <span aria-hidden className="absolute inset-0 block bg-[linear-gradient(165deg,#1b2233,#0b0b0c_62%)]">
      {heat !== null && (
        <motion.span
          className="absolute inset-0 block"
          style={{
            background:
              "radial-gradient(90% 60% at 50% 100%, rgb(35 80 255 / 0.5), rgb(29 80 192 / 0.14) 55%, transparent 80%)",
          }}
          initial={{ opacity: 0.25 }}
          animate={{ opacity: 0.25 + heat * 0.75 }}
          transition={{ duration: 0.8, ease: EASE }}
        />
      )}
    </span>
  );
}

/** The line running along the bottom edge while a job runs. */
export function BurningLine({ progress }: { progress: number }) {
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

/** A picture in a 9:16 frame: a short fills it, a widescreen one sits in the middle on a blurred copy. */
export function FramedPicture({ src, wide, dim = false }: { src: string; wide: boolean; dim?: boolean }) {
  return (
    <AnimatePresence initial={false}>
      <motion.span
        key={src}
        className="absolute inset-0 block"
        initial={{ opacity: 0 }}
        animate={{ opacity: dim ? 0.55 : 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35 }}
      >
        {wide && (
          <img
            src={src}
            alt=""
            aria-hidden
            draggable={false}
            className="absolute inset-0 size-full scale-125 object-cover opacity-70 blur-2xl"
          />
        )}
        <img
          src={src}
          alt=""
          loading="lazy"
          draggable={false}
          className={cn(
            "absolute inset-0 size-full transition-transform duration-500 ease-out group-hover:scale-[1.03]",
            wide ? "object-contain" : "object-cover",
          )}
        />
      </motion.span>
    </AnimatePresence>
  );
}

function CardMedia({
  video,
  thumb,
  canPreview,
  dim,
}: {
  video: VideoSummary;
  thumb: string | null;
  canPreview: boolean;
  dim: boolean;
}) {
  const reduced = useReducedMotion();
  const [hover, setHover] = useState(false);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const src = canPreview && !reduced && hover ? assetUrl(video.videoUrl) : null;
  const wide = video.format === "long";
  return (
    <span
      className="absolute inset-0 block"
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || hover || timer.current) return;
        // A short wait, so sweeping the mouse across the grid doesn't start a dozen videos.
        timer.current = setTimeout(() => setHover(true), 220);
      }}
      onPointerLeave={() => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        setHover(false);
        setPlaying(false);
      }}
    >
      {thumb && <FramedPicture src={thumb} wide={wide} dim={dim} />}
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
          className={cn(
            "absolute inset-0 size-full transition-opacity duration-300",
            wide ? "object-contain" : "object-cover",
            playing ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </span>
  );
}

function ReelMenu({
  video,
  onNote,
  onDelete,
  onUpload,
}: {
  video: VideoSummary;
  onNote: (note: Note) => void;
  onDelete: () => void;
  /** Null when the video can't go to YouTube yet. */
  onUpload: (() => void) | null;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const clear = useRef<ReturnType<typeof setTimeout> | null>(null);
  const href = `/videos/${encodeURIComponent(video.id)}`;
  const say = (note: Note, ms?: number) => {
    if (clear.current) clearTimeout(clear.current);
    onNote(note);
    if (ms) clear.current = setTimeout(() => onNote(null), ms);
  };
  const duplicate = useMutation({
    mutationFn: () => api.duplicate(video.id, { fresh: true }),
    onMutate: () => say({ text: "Making a new take…", tone: "muted" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.videos });
      say({ text: "New take added at the top.", tone: "muted" }, 4000);
    },
    // A plan refusal opens the upgrade popup (global hook); the card just stops saying it's working.
    onError: (err) =>
      say(paywallOf(err) ? null : { text: `Couldn't duplicate: ${errorText(err)}`, tone: "error" }, 6000),
  });

  return (
    <div className="opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100 has-[[data-state=open]]:opacity-100 [@media(hover:none)]:opacity-100">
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
          {onUpload && (
            <DropdownMenuItem onSelect={onUpload} className="gap-2.5">
              <YouTubeLogo className="h-3.5 w-auto" />
              {video.publishedAt ? "Post again to YouTube" : "Upload to YouTube"}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => router.push(href)}>Open in the editor</DropdownMenuItem>
          <DropdownMenuItem
            disabled={!video.videoUrl}
            onSelect={async () => {
              const error = await downloadFile(
                assetUrl(video.videoUrl),
                `${slugify(video.title)}.mp4`,
                "video",
              );
              say(
                error ? { text: error, tone: "error" } : { text: "Downloading the MP4.", tone: "muted" },
                error ? 6000 : 2500,
              );
            }}
          >
            Download
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={duplicate.isPending} onSelect={() => duplicate.mutate()}>
            Duplicate as new take
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
