"use client";

/**
 * The full-screen reel player: one reel per screen, under the channel's picture and name, with the
 * caption and hashtags Strix wrote for it. Scroll, swipe or use the arrow keys to move between reels; the
 * one on screen plays with sound (M mutes, Space pauses), the others wait. The controls down the side are
 * real ones only: sound, download, open in the editor, the reel on YouTube once it is posted, and delete.
 * A finished reel that is not on YouTube yet has "Upload to YouTube" under its caption.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Dialog as DialogPrimitive } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Download,
  PenLine,
  Play,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { VideoSummary } from "@strix/shared";
import { assetUrl } from "@/lib/api";
import { formatDuration, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { VideoStatusBadge } from "@/components/video-status-badge";
import { downloadFile, slugify } from "@/components/editor/video-utils";
import { StyleTag } from "@/components/editor/style-tag";
import { ChannelAvatar, type ChannelIdentity } from "./channel-identity";
import {
  BlankFrame,
  BurningLine,
  EASE,
  FramedPicture,
  MakingWords,
  reelState,
  youtubeLink,
  type Note,
} from "./reel-card";
import { UploadToYouTubeButton, canUpload } from "./upload-youtube";

export function ReelViewer({
  videos,
  open,
  startId,
  onOpenChange,
  identity,
  onDelete,
  onUpload,
}: {
  videos: VideoSummary[];
  open: boolean;
  /** The reel to open on. Kept after closing, so the player can fade out with it. */
  startId: string | null;
  onOpenChange: (open: boolean) => void;
  identity: ChannelIdentity;
  onDelete: (video: VideoSummary) => void;
  onUpload: (video: VideoSummary) => void;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#04060c]/95 backdrop-blur-xl duration-300 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content className="fixed inset-0 z-50 outline-none duration-300 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-[0.98] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.98]">
          <DialogPrimitive.Title className="sr-only">Reels from {identity.name}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Scroll, swipe or use the arrow keys to move between reels. M turns the sound off and on; Space
            pauses.
          </DialogPrimitive.Description>
          {startId && (
            <ReelFeed
              videos={videos}
              startId={startId}
              identity={identity}
              onDelete={onDelete}
              onUpload={onUpload}
            />
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function ReelFeed({
  videos,
  startId,
  identity,
  onDelete,
  onUpload,
}: {
  videos: VideoSummary[];
  startId: string;
  identity: ChannelIdentity;
  onDelete: (video: VideoSummary) => void;
  onUpload: (video: VideoSummary) => void;
}) {
  const reduced = useReducedMotion();
  const scroller = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState(startId);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const index = Math.max(
    0,
    videos.findIndex((v) => v.id === activeId),
  );

  // Open on the reel that was clicked, without scrolling past the others to get there.
  useLayoutEffect(() => {
    const root = scroller.current;
    const el = root?.querySelector<HTMLElement>(`[data-reel="${CSS.escape(startId)}"]`);
    if (root && el) root.scrollTop = el.offsetTop;
  }, [startId]);

  // The reel that fills most of the screen is the one playing.
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.reel;
          if (e.isIntersecting && id) {
            setActiveId(id);
            setPaused(false);
          }
        }
      },
      { root, threshold: 0.6 },
    );
    root.querySelectorAll("[data-reel]").forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [videos]);

  const goTo = (i: number) => {
    const root = scroller.current;
    const el = root?.querySelectorAll<HTMLElement>("[data-reel]")[i];
    if (root && el) root.scrollTo({ top: el.offsetTop, behavior: reduced ? "auto" : "smooth" });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    const typing = t.tagName === "INPUT" || t.tagName === "TEXTAREA";
    if (!typing && (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "j")) {
      e.preventDefault();
      goTo(Math.min(videos.length - 1, index + 1));
    } else if (!typing && (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "k")) {
      e.preventDefault();
      goTo(Math.max(0, index - 1));
    } else if (e.key === "m" || e.key === "M") {
      setMuted((m) => !m);
    } else if (e.key === " " && t.tagName !== "BUTTON" && t.tagName !== "A") {
      e.preventDefault();
      setPaused((p) => !p);
    }
  };

  return (
    <div className="relative size-full" onKeyDown={onKeyDown}>
      <div
        ref={scroller}
        className="relative h-dvh snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {videos.map((v, i) => (
          <ReelSlide
            key={v.id}
            video={v}
            identity={identity}
            position={i + 1}
            count={videos.length}
            active={v.id === activeId}
            near={Math.abs(i - index) <= 1}
            muted={muted}
            paused={paused}
            onMute={() => setMuted((m) => !m)}
            onTogglePause={() => setPaused((p) => !p)}
            onBlocked={() => setMuted(true)}
            onDelete={() => {
              setPaused(true);
              onDelete(v);
            }}
            onUpload={() => {
              setPaused(true);
              onUpload(v);
            }}
          />
        ))}
      </div>

      {/* Top: close, and where you are in the feed. */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-3 pt-3 sm:px-5 sm:pt-5">
        <DialogPrimitive.Close asChild>
          <button
            type="button"
            aria-label="Close reels"
            className="pointer-events-auto grid size-11 place-items-center rounded-full bg-white/10 text-white outline-none backdrop-blur-md transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <X className="size-5" />
          </button>
        </DialogPrimitive.Close>
        <p
          aria-live="polite"
          className="rounded-full bg-white/10 px-3 py-1.5 text-[12.5px] font-semibold text-white/85 tabular-nums backdrop-blur-md"
        >
          {index + 1} of {videos.length}
        </p>
      </div>

      {/* Desktop: previous and next. */}
      <div className="fixed top-1/2 right-5 z-30 hidden -translate-y-1/2 flex-col gap-3 md:flex">
        <NavButton label="Previous reel" disabled={index === 0} onClick={() => goTo(index - 1)}>
          <ChevronUp className="size-5" />
        </NavButton>
        <NavButton label="Next reel" disabled={index >= videos.length - 1} onClick={() => goTo(index + 1)}>
          <ChevronDown className="size-5" />
        </NavButton>
      </div>
    </div>
  );
}

function NavButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-12 place-items-center rounded-full bg-white/10 text-white outline-none backdrop-blur-md transition-[background-color,opacity] hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function ReelSlide({
  video,
  identity,
  position,
  count,
  active,
  near,
  muted,
  paused,
  onMute,
  onTogglePause,
  onBlocked,
  onDelete,
  onUpload,
}: {
  video: VideoSummary;
  identity: ChannelIdentity;
  position: number;
  count: number;
  active: boolean;
  /** On screen or next to it: worth loading. */
  near: boolean;
  muted: boolean;
  paused: boolean;
  onMute: () => void;
  onTogglePause: () => void;
  /** The browser refused to play with sound. */
  onBlocked: () => void;
  onDelete: () => void;
  onUpload: () => void;
}) {
  const reduced = useReducedMotion();
  const st = reelState(video);
  const player = useRef<HTMLVideoElement>(null);
  const [clock, setClock] = useState({ t: 0, d: video.durationSec ?? 0 });
  const [more, setMore] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const src = st.playable && near ? assetUrl(video.videoUrl) : null;
  const wide = video.format === "long";
  const yt = youtubeLink(video);
  const href = `/videos/${encodeURIComponent(video.id)}`;
  const stopped = active && paused && !!src;

  // Only the reel on screen plays; the rest wait at their start.
  useEffect(() => {
    const v = player.current;
    if (!v) return;
    if (active && !paused) {
      v.play().catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "NotAllowedError" && !v.muted) onBlocked();
      });
    } else {
      v.pause();
      if (!active) v.currentTime = 0;
    }
  }, [active, paused, muted, src, onBlocked]);

  const download = async () => {
    const error = await downloadFile(assetUrl(video.videoUrl), `${slugify(video.title)}.mp4`, "video");
    setNote(error ? { text: error, tone: "error" } : { text: "Downloading the MP4.", tone: "muted" });
    window.setTimeout(() => setNote(null), error ? 6000 : 2500);
  };

  const rail = (
    <>
      {src && (
        <RailButton label={muted ? "Sound off" : "Sound on"} onClick={onMute} pressed={!muted}>
          {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
        </RailButton>
      )}
      {video.videoUrl && (
        <RailButton label="Download" onClick={() => void download()}>
          <Download className="size-5" />
        </RailButton>
      )}
      <RailLink label="Edit" href={href}>
        <PenLine className="size-5" />
      </RailLink>
      {yt && (
        <RailLink label="YouTube" href={yt} external>
          <ArrowUpRight className="size-5" />
        </RailLink>
      )}
      {!st.running && (
        <RailButton label="Delete" onClick={onDelete}>
          <Trash2 className="size-5" />
        </RailButton>
      )}
    </>
  );

  return (
    <section
      data-reel={video.id}
      aria-roledescription="reel"
      aria-label={`${position} of ${count}: ${video.title}`}
      className="flex h-dvh snap-start snap-always items-center justify-center gap-5 px-3 py-3 sm:py-6"
    >
      <motion.div
        animate={{ scale: active || reduced ? 1 : 0.94, opacity: active ? 1 : 0.5 }}
        transition={{ duration: 0.4, ease: EASE }}
        className="relative aspect-[9/16] overflow-hidden rounded-[22px] bg-black shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)] ring-1 ring-white/10"
        style={{ height: "min(calc(100dvh - 24px), calc((100vw - 24px) * 16 / 9))" }}
      >
        {st.thumb && <FramedPicture src={st.thumb} wide={wide} dim={!!st.job && !st.firstRun} />}
        {!st.thumb && <BlankFrame heat={st.running ? (st.progress ?? 0) / 100 : null} />}
        {!st.thumb && !st.making && (
          <p
            aria-hidden
            className="display absolute inset-x-6 top-[36%] line-clamp-5 -translate-y-1/2 text-[28px] leading-[1.08] text-pretty text-on-ink/85"
          >
            {video.title}
          </p>
        )}
        {st.making && (
          <MakingWords
            large
            queued={st.queued}
            position={st.job?.queuePosition ?? 1}
            step={st.job?.currentStep ?? null}
          />
        )}

        {src && (
          <video
            ref={player}
            src={src}
            poster={st.thumb ?? undefined}
            muted={muted}
            loop
            playsInline
            preload={active ? "auto" : "metadata"}
            aria-hidden
            tabIndex={-1}
            onLoadedMetadata={(e) => setClock({ t: 0, d: e.currentTarget.duration || clock.d })}
            onTimeUpdate={(e) =>
              setClock({ t: e.currentTarget.currentTime, d: e.currentTarget.duration || clock.d })
            }
            className={cn("absolute inset-0 size-full bg-black", wide ? "object-contain" : "object-cover")}
          />
        )}

        {/* Tap the picture to pause or play. */}
        {src && (
          <button
            type="button"
            aria-label={stopped ? "Play" : "Pause"}
            onClick={onTogglePause}
            tabIndex={active ? 0 : -1}
            className="absolute inset-0 z-[1] size-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-inset"
          />
        )}
        <AnimatePresence>
          {stopped && (
            <motion.span
              aria-hidden
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.15 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="pointer-events-none absolute top-1/2 left-1/2 z-[2] grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur-md"
            >
              <Play className="ml-1 size-9 fill-white" />
            </motion.span>
          )}
        </AnimatePresence>

        <div className="pointer-events-none absolute top-4 left-4 z-[3]">
          <VideoStatusBadge status={video.status} job={video.job} showReady={false} surface />
        </div>

        <AnimatePresence>
          {note && (
            <motion.p
              role={note.tone === "error" ? "alert" : "status"}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: EASE }}
              className={cn(
                "absolute inset-x-4 top-14 z-[4] rounded-[12px] bg-white/95 px-3 py-2 text-[13px] leading-snug shadow-card",
                note.tone === "error" ? "text-destructive" : "text-foreground",
              )}
            >
              {note.text}
            </motion.p>
          )}
        </AnimatePresence>

        {/* Who it's from, and what it says. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] bg-[linear-gradient(180deg,transparent,rgb(3_6_14/0.6)_32%,rgb(3_6_14/0.92))] px-4 pt-20 pr-[76px] pb-6 sm:pr-4">
          <div className="flex items-center gap-2.5">
            <ChannelAvatar identity={identity} size={38} ring live={st.making} />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-white">{identity.name}</p>
              <p className="truncate text-[12px] text-white/65">
                {identity.handle ? `${identity.handle} · ` : ""}
                {formatRelative(video.createdAt)}
              </p>
            </div>
          </div>
          <h2 className="mt-3 text-[15px] leading-snug font-semibold text-pretty text-white">
            {video.title}
          </h2>
          {video.caption && (
            <div className="mt-1">
              <p
                className={cn(
                  "text-[13.5px] leading-snug text-pretty text-white/85",
                  !more && "line-clamp-2",
                )}
              >
                {video.caption}
              </p>
              {video.caption.length > 90 && (
                <button
                  type="button"
                  onClick={() => setMore((m) => !m)}
                  tabIndex={active ? 0 : -1}
                  className="pointer-events-auto mt-0.5 text-[13px] font-semibold text-white/70 outline-none hover:text-white focus-visible:underline"
                >
                  {more ? "less" : "more"}
                </button>
              )}
            </div>
          )}
          {!!video.hashtags?.length && (
            <p className="mt-1.5 truncate text-[13px] font-medium text-[#b9d0ff]">
              {video.hashtags.slice(0, 5).join(" ")}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-white/70">
            <StyleTag style={video.style} dotClassName="ring-1 ring-white/50" />
            {video.durationSec !== null && (
              <span className="tabular-nums">{formatDuration(video.durationSec)}</span>
            )}
            {yt ? (
              <a
                href={yt}
                target="_blank"
                rel="noreferrer"
                tabIndex={active ? 0 : -1}
                className="pointer-events-auto font-semibold text-white underline decoration-white/40 underline-offset-[3px] hover:decoration-white"
              >
                Posted {formatRelative(video.publishedAt)}
              </a>
            ) : (
              <span>Not on YouTube yet</span>
            )}
          </div>
          {canUpload(video) && !yt && (
            <UploadToYouTubeButton
              video={video}
              onUpload={onUpload}
              variant="wide"
              tabIndex={active ? 0 : -1}
              className="pointer-events-auto mt-4"
            />
          )}
        </div>

        {/* Phones: the controls sit on the reel's right edge. */}
        <div className="absolute right-2.5 bottom-24 z-[4] flex flex-col items-center gap-4 sm:hidden">
          {rail}
        </div>

        {src && (
          <SeekBar
            t={clock.t}
            d={clock.d}
            active={active}
            onSeek={(t) => player.current && (player.current.currentTime = t)}
          />
        )}
        {st.running && <BurningLine progress={st.progress ?? 0} />}
      </motion.div>

      {/* Larger screens: the controls stand beside the reel. */}
      <motion.div
        animate={{ opacity: active ? 1 : 0 }}
        transition={{ duration: 0.3 }}
        className={cn(
          "hidden flex-col items-center gap-5 self-end pb-10 sm:flex",
          !active && "pointer-events-none",
        )}
      >
        {rail}
      </motion.div>
    </section>
  );
}

function SeekBar({
  t,
  d,
  active,
  onSeek,
}: {
  t: number;
  d: number;
  active: boolean;
  onSeek: (t: number) => void;
}) {
  const pct = d > 0 ? Math.min(100, (t / d) * 100) : 0;
  return (
    <div className="group/seek absolute inset-x-0 bottom-0 z-[5] h-3">
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-[3px] bg-white/20 transition-[height] duration-150 group-hover/seek:h-[5px]"
      >
        <div
          className="h-full bg-white transition-[width] duration-200 ease-linear"
          style={{ width: `${pct}%` }}
        />
      </div>
      <input
        type="range"
        min={0}
        max={d || 1}
        step={0.1}
        value={Math.min(t, d || 1)}
        onChange={(e) => onSeek(Number(e.target.value))}
        aria-label="Seek"
        aria-valuetext={`${formatDuration(t)} of ${formatDuration(d)}`}
        tabIndex={active ? 0 : -1}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </div>
  );
}

const RAIL_FACE =
  "grid size-11 place-items-center rounded-full bg-white/12 text-white backdrop-blur-md transition-[background-color,transform] duration-200 group-hover/rail:bg-white/22 group-active/rail:scale-95";

function RailButton({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className="group/rail flex flex-col items-center gap-1 rounded-[14px] outline-none focus-visible:ring-2 focus-visible:ring-white/70"
    >
      <span className={RAIL_FACE}>{children}</span>
      <span className="text-[11px] font-semibold text-white/85">{label}</span>
    </button>
  );
}

function RailLink({
  label,
  href,
  external,
  children,
}: {
  label: string;
  href: string;
  external?: boolean;
  children: React.ReactNode;
}) {
  const cls =
    "group/rail flex flex-col items-center gap-1 rounded-[14px] outline-none focus-visible:ring-2 focus-visible:ring-white/70";
  const inner = (
    <>
      <span className={RAIL_FACE}>{children}</span>
      <span className="text-[11px] font-semibold text-white/85">{label}</span>
    </>
  );
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" aria-label={`${label} (opens a new tab)`} className={cls}>
      {inner}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  );
}
