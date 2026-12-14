"use client";

/**
 * /account's YouTube ledger: the connected channels (picture, name, how the connection is doing),
 * Reconnect for one that stopped working, Disconnect with its confirm in place, and Connect YouTube.
 * Hidden when YouTube posting isn't set up on this computer.
 */
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { YouTubeConnection, YouTubeStatus } from "@strix/shared";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/account";
import { atConnectionLimit, connectYouTube, useDisconnectYouTube, useYouTubeStatus } from "@/lib/youtube";
import { SwapText } from "@/components/motion/swap-text";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { errorText } from "@/components/editor/video-utils";
import { ChannelPicture } from "./channel-picture";
import { useYouTubeReturn, type YouTubeReturn } from "./use-youtube-return";
import { connectErrorWords } from "./words";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
const RETURN = "/account";

const OUTLINE =
  "inline-flex h-10 items-center rounded-[12px] bg-card px-4 text-[14px] font-medium text-foreground shadow-[0_1px_2px_rgb(27_18_12/0.05)] ring-1 ring-border outline-none transition-[box-shadow] duration-200 hover:ring-orange/50 focus-visible:ring-2 focus-visible:ring-orange disabled:opacity-60";
const QUIET =
  "rounded-[8px] text-[14px] text-muted-foreground underline decoration-ink/20 underline-offset-[5px] outline-none transition-colors hover:text-foreground hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange disabled:opacity-60";

export function YouTubeSection() {
  const status = useYouTubeStatus();
  const returned = useYouTubeReturn("account");
  const s = status.data;
  if (!s || s.mode === "off") return null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 18, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.7, ease: EASE }}
      aria-labelledby="youtube-heading"
      className="paper mt-6 grid gap-x-16 gap-y-8 rounded-[28px] p-7 sm:p-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
    >
      <div>
        <h2 id="youtube-heading" className="display text-[clamp(26px,2.6vw,32px)] leading-none">
          YouTube
        </h2>
        <p className="mt-3 max-w-[34ch] text-[16px] text-pretty text-muted-foreground">
          {s.connections.length === 0
            ? "Connect a channel and post straight from the video page."
            : s.connectionsLimit === null
              ? "Channels Strix can post to. Premium connects as many as you like."
              : `Channels Strix can post to. ${s.connectionsLimit === 1 ? "Free connects one." : `Free connects ${s.connectionsLimit}.`}`}
        </p>
        {s.mode === "fake" && <p className="mt-2 text-[14px] text-muted-foreground/80">Test mode: nothing goes to YouTube.</p>}
      </div>

      <div className="min-w-0">
        <Returned returned={returned} connected={s.connections.length > 0} />
        <ul className="grid">
          <AnimatePresence initial={false}>
            {s.connections.map((c) => (
              <motion.li
                key={c.id}
                layout="position"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3, ease: EASE }}
                className="overflow-hidden border-b border-border"
              >
                <ConnectionRow connection={c} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <ConnectButton status={s} />
      </div>
    </motion.section>
  );
}

/** Just back from Google: said in place, and gone after a while (an error stays until you leave). */
function Returned({ returned, connected }: { returned: YouTubeReturn | null; connected: boolean }) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    if (!returned || returned.result === "error") return;
    const t = setTimeout(() => setShown(false), 9000);
    return () => clearTimeout(t);
  }, [returned]);
  const text = !returned || !shown
    ? null
    : returned.result === "connected"
      ? connected
        ? "YouTube is connected."
        : null
      : returned.result === "limit"
        ? "Free posts to one YouTube channel. Premium connects as many as you like."
        : connectErrorWords(returned.reason);
  return (
    <AnimatePresence initial={false}>
      {text && (
        <motion.p
          role={returned?.result === "error" ? "alert" : "status"}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
          className={cn("mb-5 text-[15px] text-pretty", returned?.result === "error" ? "text-destructive" : "text-foreground")}
        >
          {text}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

function ConnectionRow({ connection: c }: { connection: YouTubeConnection }) {
  const disconnect = useDisconnectYouTube();
  const [confirming, setConfirming] = useState(false);
  const working = c.status === "active";

  return (
    <div className="py-5">
      <div className="flex items-center gap-4">
        <ChannelPicture title={c.title} src={c.thumbnailUrl} size={44} dim={!working} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] text-foreground">{c.title}</p>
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
              className="flex shrink-0 items-center gap-5"
            >
              {!working && (
                <button type="button" onClick={() => connectYouTube(RETURN)} className={cn(OUTLINE, "ring-orange/45")}>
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
            <div className="mt-4 rounded-[18px] bg-sand/55 p-5">
              <p className="text-[15px] text-pretty text-foreground">
                Disconnect {c.title}? Strix stops posting to it. Videos already on YouTube stay there.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
                <button
                  type="button"
                  onClick={() => disconnect.mutate(c.id)}
                  disabled={disconnect.isPending}
                  className="inline-flex h-10 items-center rounded-[12px] px-4 text-[14px] text-destructive ring-1 ring-destructive/50 outline-none transition-colors hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-destructive disabled:opacity-60"
                >
                  <SwapText value={disconnect.isPending ? "Disconnecting" : "Disconnect"} />
                </button>
                <button type="button" onClick={() => setConfirming(false)} disabled={disconnect.isPending} className={QUIET}>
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

function ConnectButton({ status }: { status: YouTubeStatus }) {
  const upgrade = useUpgrade();
  const [going, setGoing] = useState(false);
  const none = status.connections.length === 0;
  const full = atConnectionLimit(status);
  const go = () => {
    if (full) {
      upgrade.open("youtube-channel", { from: "account", onUpgraded: () => connectYouTube(RETURN) });
      return;
    }
    setGoing(true);
    connectYouTube(RETURN);
  };
  return (
    <div className={cn(none ? "" : "pt-6")}>
      <motion.button
        type="button"
        onClick={go}
        disabled={going}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        transition={SPRING}
        className={cn(
          "outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-4 focus-visible:ring-offset-card disabled:opacity-80",
          // The plan card above holds the page's orange action; this one is the ink pill with an orange dot.
          none ? "ink inline-flex h-14 items-center gap-3 rounded-full px-8 text-[17px] font-medium" : OUTLINE,
        )}
      >
        {none && <span aria-hidden className="size-2 rounded-full bg-orange" />}
        <SwapText value={going ? "Opening Google" : none ? "Connect YouTube" : "Connect another channel"} />
      </motion.button>
    </div>
  );
}
