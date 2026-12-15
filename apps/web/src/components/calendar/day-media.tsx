"use client";

/**
 * A day's picture (owner, 2026-12-15: "make calendar more attractive"): the finished video's own
 * thumbnail and clip once it is made, else its style's still and looping preview, so every planned
 * day already shows the look it will have. A day not made yet sits behind a light veil.
 */
import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import type { CalendarEntry, CalendarSettings } from "@strix/shared";
import { api, assetUrl, qk } from "@/lib/api";
import { cn } from "@/lib/utils";
import { styleOf } from "./calendar-model";

export interface DayMedia {
  still: string | null;
  clip: string | null;
  /** The pictures are the real video's, not its style's. */
  made: boolean;
}

/** What each day looks like, from the style cards and the videos already in the shared cache. */
export function useDayMedia(settings: CalendarSettings | null) {
  const styles = useQuery({ queryKey: qk.styles, queryFn: api.styles, staleTime: 5 * 60_000 });
  const videos = useQuery({ queryKey: qk.videos, queryFn: api.videos });
  return useCallback(
    (entry: CalendarEntry): DayMedia => {
      const video = entry.videoId ? videos.data?.find((v) => v.id === entry.videoId) : undefined;
      const card = styles.data?.find((s) => s.id === styleOf(entry, settings));
      const made = !!video?.thumbnailUrl;
      return {
        still: assetUrl(made ? video?.thumbnailUrl : card?.stillUrl),
        clip: assetUrl(made ? video?.videoUrl : card?.previewUrl),
        made,
      };
    },
    [styles.data, videos.data, settings],
  );
}

/** A small 9:16 picture of the day. */
export function DayThumb({
  media,
  className,
  quiet = false,
}: {
  media: DayMedia;
  className?: string;
  /** Skipped or missed: faded further. */
  quiet?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative block shrink-0 overflow-hidden rounded-[7px] bg-[#e9eef9] shadow-[0_1px_2px_rgb(11_20_48/0.12)]",
        className,
      )}
    >
      {media.still && (
        <img
          src={media.still}
          alt=""
          loading="lazy"
          draggable={false}
          className={cn(
            "absolute inset-0 size-full object-cover transition-transform duration-500 group-hover/day:scale-[1.06]",
            quiet && "grayscale",
          )}
        />
      )}
      {!media.made && <span className="absolute inset-0 bg-white/30" />}
    </span>
  );
}
