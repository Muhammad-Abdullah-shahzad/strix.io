"use client";

/**
 * "Upload to YouTube" from the Library (owner, 2026-12-15: a button with YouTube's logo on it). The
 * button sits on every finished reel, in its menu and in the reel player; it opens a panel from the
 * right with the editor's own publish flow (the same fields, filled in, and the same "Post to YouTube"
 * press as the approval: nothing uploads before it). Connecting a channel from here comes back to the
 * Library with the panel open again (?upload=<id>).
 */
import { useQuery } from "@tanstack/react-query";
import { Dialog as DialogPrimitive } from "radix-ui";
import { motion } from "motion/react";
import { X } from "lucide-react";
import type { VideoSummary } from "@strix/shared";
import { api, assetUrl, qk } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PublishPanel } from "@/components/editor/publish-panel";
import { StyleTag } from "@/components/editor/style-tag";
import { errorText } from "@/components/editor/video-utils";
import { YouTubeLogo } from "@/components/youtube/youtube-logo";

/** The Library page that reopens the panel for `id` (where Google sends you back after connecting). */
export const uploadReturnPath = (id: string) => `/library?upload=${encodeURIComponent(id)}`;

/** A finished video that can go to YouTube. */
export const canUpload = (v: VideoSummary) =>
  (v.status === "ready" || v.status === "needs-review") && !!v.videoUrl;

/**
 * The button: YouTube's mark and a word. `card` is the small white pill on a reel; `wide` the full
 * button in the reel player's caption.
 */
export function UploadToYouTubeButton({
  video,
  onUpload,
  variant = "card",
  className,
  tabIndex,
}: {
  video: VideoSummary;
  onUpload: (video: VideoSummary) => void;
  variant?: "card" | "wide";
  className?: string;
  tabIndex?: number;
}) {
  const posted = !!video.publishedAt;
  return (
    <motion.button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onUpload(video);
      }}
      whileTap={{ scale: 0.96 }}
      tabIndex={tabIndex}
      aria-label={`${posted ? "Post again to YouTube" : "Upload to YouTube"}: ${video.title}`}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full bg-white font-semibold text-[#0f0f0f] shadow-[0_6px_18px_-8px_rgb(0_0_0/0.55)] outline-none transition-[background-color,box-shadow] duration-200 hover:bg-[#f2f2f2] focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/40",
        variant === "card" ? "h-8 px-3 text-[12.5px]" : "h-11 px-5 text-[14.5px]",
        className,
      )}
    >
      <YouTubeLogo className={variant === "card" ? "h-[13px] w-auto" : "h-4 w-auto"} />
      {variant === "card"
        ? posted
          ? "Post again"
          : "Upload"
        : posted
          ? "Post again to YouTube"
          : "Upload to YouTube"}
    </motion.button>
  );
}

/** The panel from the right: the video at the top, then the publish flow. */
export function UploadSheet({
  video,
  open,
  onOpenChange,
}: {
  /** Kept after closing, so the panel can slide out with it. */
  video: VideoSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-[#0b1430]/45 backdrop-blur-[3px] duration-300 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-[60] flex w-full max-w-[500px] flex-col bg-card shadow-[-30px_0_80px_-40px_rgb(11_20_48/0.6)] outline-none duration-300 ease-out data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:animate-in data-[state=open]:slide-in-from-right sm:rounded-l-[28px]">
          <div className="flex items-center justify-between gap-3 px-6 pt-5">
            <DialogPrimitive.Title className="flex items-center gap-2.5 text-[17px] font-semibold text-foreground">
              <YouTubeLogo className="h-5 w-auto" />
              {video?.publishedAt ? "Post again to YouTube" : "Upload to YouTube"}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="grid size-10 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-sand hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange"
              >
                <X className="size-5" />
              </button>
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className="sr-only">
            Check the title, description and privacy, then post the video to your YouTube channel.
          </DialogPrimitive.Description>
          {video && <VideoLine video={video} />}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-8">
            {video && <Body video={video} enabled={open} />}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function VideoLine({ video }: { video: VideoSummary }) {
  const thumb = assetUrl(video.thumbnailUrl);
  return (
    <div className="mx-6 mt-4 flex items-center gap-3.5 rounded-[16px] bg-sand/60 p-2.5 ring-1 ring-border">
      <span
        className={cn(
          "relative shrink-0 overflow-hidden rounded-[10px] bg-ink",
          video.format === "short" ? "h-[68px] w-[38px]" : "h-[38px] w-[68px]",
        )}
      >
        {thumb && <img src={thumb} alt="" className="absolute inset-0 size-full object-cover" />}
      </span>
      <span className="min-w-0">
        <span className="line-clamp-2 text-[14px] leading-snug font-semibold text-foreground">
          {video.title}
        </span>
        <span className="mt-1 flex items-center gap-2.5 text-[12.5px] text-muted-foreground">
          <StyleTag style={video.style} />
          {video.durationSec !== null && (
            <span className="tabular-nums">{formatDuration(video.durationSec)}</span>
          )}
          <span>{video.format === "short" ? "Short" : "Video"}</span>
        </span>
      </span>
    </div>
  );
}

function Body({ video, enabled }: { video: VideoSummary; enabled: boolean }) {
  const detail = useQuery({ queryKey: qk.video(video.id), queryFn: () => api.video(video.id), enabled });
  if (detail.data) {
    return (
      <PublishPanel
        videoId={video.id}
        meta={detail.data.meta}
        format={video.format}
        thumbnail={assetUrl(detail.data.files.thumbnail)}
        fallbackTitle={video.title}
        returnPath={uploadReturnPath(video.id)}
      />
    );
  }
  if (detail.isError) {
    return (
      <div role="alert" className="px-6 pt-8">
        <p className="text-[15px] text-foreground">Couldn&apos;t open this video.</p>
        <p className="mt-1 text-[14px] text-muted-foreground">{errorText(detail.error)}</p>
        <button
          type="button"
          onClick={() => void detail.refetch()}
          className="mt-4 h-10 rounded-full px-4 text-[14px] font-semibold ring-1 ring-border hover:bg-sand"
        >
          Try again
        </button>
      </div>
    );
  }
  return (
    <div aria-busy="true" aria-label="Loading" className="grid gap-3 px-6 pt-6">
      <div className="h-12 skeleton rounded-[14px] bg-sand/80" />
      <div className="h-11 skeleton rounded-[12px] bg-sand/60" />
      <div className="h-36 skeleton rounded-[12px] bg-sand/45" />
    </div>
  );
}
