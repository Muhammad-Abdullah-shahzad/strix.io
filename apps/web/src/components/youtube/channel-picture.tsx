"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** A YouTube channel's picture, or its first letter on warm ground when there isn't one (or it won't load). */
export function ChannelPicture({
  title,
  src,
  size = 32,
  dim = false,
  className,
}: {
  title: string;
  src: string | null;
  size?: number;
  dim?: boolean;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const letter = title.trim().charAt(0).toUpperCase() || "Y";
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.round(size * 0.44) }}
      className={cn(
        "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-sand text-foreground/80 ring-1 ring-border transition-opacity duration-200",
        dim && "opacity-55 grayscale",
        className,
      )}
    >
      {src && !broken ? (
        // Google's picture host: a plain img keeps it out of Next's image optimizer.
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="size-full object-cover"
        />
      ) : (
        <span className="display leading-none">{letter}</span>
      )}
    </span>
  );
}
