"use client";

/**
 * One connected YouTube channel, as the YouTube card on /channels and /account lists it (that card is
 * channels/youtube-accounts.tsx): picture, name, how the connection is doing, Reconnect for one that
 * stopped working, and Disconnect with its confirm in place.
 */
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { YouTubeConnection } from "@strix/shared";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/account";
import { connectYouTube, useDisconnectYouTube } from "@/lib/youtube";
import { SwapText } from "@/components/motion/swap-text";
import { errorText } from "@/components/editor/video-utils";
import { ChannelPicture } from "./channel-picture";

const EASE = [0.22, 1, 0.36, 1] as const;
const RETURN = "/account";

const OUTLINE =
  "inline-flex h-9 items-center rounded-full bg-card px-4 text-[13.5px] font-semibold text-foreground shadow-[0_1px_2px_rgb(11_20_48/0.05)] ring-1 ring-border outline-none transition-[box-shadow,background-color] duration-200 hover:bg-sand/50 focus-visible:ring-2 focus-visible:ring-orange disabled:opacity-60";
/** Words in a pill that fills on hover, no underline. */
const QUIET =
  "inline-flex h-9 items-center rounded-full px-3.5 text-[13.5px] font-medium text-muted-foreground outline-none transition-colors hover:bg-sand/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange disabled:opacity-60";

/** One connected channel: picture, name, how it's doing, Reconnect when needed, Disconnect with its confirm. */
export function ConnectionRow({
  connection: c,
  returnPath = RETURN,
  className = "py-5",
}: {
  connection: YouTubeConnection;
  /** Where Reconnect comes back to. */
  returnPath?: string;
  className?: string;
}) {
  const disconnect = useDisconnectYouTube();
  const [confirming, setConfirming] = useState(false);
  const working = c.status === "active";

  return (
    <div className={className}>
      <div className="flex items-center gap-4">
        <ChannelPicture title={c.title} src={c.thumbnailUrl} size={44} dim={!working} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-medium text-foreground">{c.title}</p>
          <p className={cn("mt-0.5 text-[14px]", working ? "text-muted-foreground" : "text-warning")}>
            {working
              ? `Connected ${formatDate(c.connectedAt)}`
              : c.status === "expired"
                ? "The connection expired. Reconnect to post again."
                : "Access was removed at Google. Reconnect to post again."}
          </p>
        </div>
        <AnimatePresence mode="popLayout" initial={false}>
          {!confirming && (
            <motion.div
              key="actions"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.18, ease: EASE }}
              className="flex shrink-0 items-center gap-1.5"
            >
              {!working && (
                <button
                  type="button"
                  onClick={() => connectYouTube(returnPath)}
                  className={cn(OUTLINE, "ring-orange/45")}
                >
                  Reconnect
                </button>
              )}
              <button type="button" onClick={() => setConfirming(true)} className={QUIET}>
                Disconnect
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence initial={false}>
        {confirming && (
          <motion.div
            key="confirm"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="mt-3.5 rounded-[16px] bg-white p-4 ring-1 ring-border">
              <p className="text-[15px] text-pretty text-foreground">
                Disconnect {c.title}? Strix stops posting to it. Videos already on YouTube stay there.
              </p>
              <div className="mt-3.5 flex flex-wrap items-center gap-x-1.5 gap-y-3">
                <button
                  type="button"
                  onClick={() => disconnect.mutate(c.id)}
                  disabled={disconnect.isPending}
                  className="inline-flex h-9 items-center rounded-full px-4 text-[13.5px] font-semibold text-destructive ring-1 ring-destructive/40 outline-none transition-colors hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-destructive disabled:opacity-60"
                >
                  <SwapText value={disconnect.isPending ? "Disconnecting" : "Disconnect"} />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  disabled={disconnect.isPending}
                  className={QUIET}
                >
                  Keep it
                </button>
              </div>
              <AnimatePresence initial={false}>
                {disconnect.isError && (
                  <motion.p
                    role="alert"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden pt-3 text-[14px] text-destructive"
                  >
                    Couldn&apos;t disconnect. {errorText(disconnect.error)}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
