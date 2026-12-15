"use client";

/**
 * Who the reels are from: the connected YouTube channel's picture and name (owner, 2026-12-15). With no
 * channel connected, the channel profile's name and brand colour stand in, then the account's own name.
 */
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { api, qk } from "@/lib/api";
import { useMe } from "@/lib/account";
import { useYouTubeStatus } from "@/lib/youtube";
import { cn } from "@/lib/utils";

export type ChannelIdentity = {
  name: string;
  /** "@handle" from the brand kit, when there is one. */
  handle: string | null;
  avatarUrl: string | null;
  /** The avatar's colour when there is no picture. */
  tint: string;
  /** A YouTube channel is connected and working. */
  connected: boolean;
  /** The connection's grant ran out; posting needs a reconnect. */
  expired: boolean;
  /** YouTube posting is switched off on this computer. */
  youtubeOff: boolean;
  /** Still loading the first answers. */
  pending: boolean;
};

export function useChannelIdentity(): ChannelIdentity {
  const yt = useYouTubeStatus();
  const me = useMe();
  const channels = useQuery({ queryKey: qk.channels, queryFn: api.channels });
  const connections = yt.data?.connections ?? [];
  const live = connections.find((c) => c.status === "active") ?? connections[0] ?? null;
  const profile = channels.data?.[0] ?? null;
  const handle = profile?.brandKit?.handle?.trim();
  return {
    name: live?.title ?? profile?.name ?? me.data?.user.name ?? "Your channel",
    handle: handle ? (handle.startsWith("@") ? handle : `@${handle}`) : null,
    avatarUrl: live?.thumbnailUrl ?? null,
    tint: profile?.brandKit?.accent ?? "var(--orange)",
    connected: !!live && live.status === "active",
    expired: !!live && live.status !== "active",
    youtubeOff: yt.data?.mode === "off",
    pending: yt.isPending || me.isPending || channels.isPending,
  };
}

/**
 * The channel's round picture, or its first letter on its colour. `ring` draws the reel ring around it,
 * turning while `live` (a video is being made), like a story waiting to be watched.
 */
export function ChannelAvatar({
  identity,
  size,
  ring = false,
  live = false,
  className,
}: {
  identity: Pick<ChannelIdentity, "name" | "avatarUrl" | "tint">;
  size: number;
  ring?: boolean;
  live?: boolean;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const letter = identity.name.trim().charAt(0).toUpperCase() || "S";
  const face = identity.avatarUrl ? (
    <img
      src={identity.avatarUrl}
      alt=""
      referrerPolicy="no-referrer"
      draggable={false}
      className="size-full rounded-full object-cover"
    />
  ) : (
    <span
      className="grid size-full place-items-center rounded-full font-semibold text-white"
      style={{ background: identity.tint, fontSize: Math.max(10, Math.round(size * 0.42)) }}
    >
      {letter}
    </span>
  );
  if (!ring) {
    return (
      <span
        aria-hidden
        className={cn("block shrink-0 overflow-hidden rounded-full", className)}
        style={{ width: size, height: size }}
      >
        {face}
      </span>
    );
  }
  const pad = Math.max(2, Math.round(size * 0.045));
  return (
    <span
      aria-hidden
      className={cn("relative block shrink-0 rounded-full", className)}
      style={{ width: size, height: size }}
    >
      <motion.span
        className="absolute inset-0 rounded-full"
        style={{
          background: live
            ? "conic-gradient(from 0deg, #86b4ff, #2350ff, #1d50c0, #86b4ff)"
            : "conic-gradient(from 210deg, #d6e4ff, #86b4ff, #2350ff, #d6e4ff)",
        }}
        animate={live && !reduced ? { rotate: 360 } : { rotate: 0 }}
        transition={
          live && !reduced ? { duration: 2.4, ease: "linear", repeat: Infinity } : { duration: 0.4 }
        }
      />
      <span className="absolute rounded-full bg-background" style={{ inset: pad }} />
      <span className="absolute overflow-hidden rounded-full" style={{ inset: pad * 2 }}>
        {face}
      </span>
    </span>
  );
}
