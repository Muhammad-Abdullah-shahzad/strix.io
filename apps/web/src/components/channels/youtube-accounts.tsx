"use client";

/**
 * The YouTube card on /channels and /account: the YouTube channels Strix can post to. Each one with its picture, name and how
 * the connection is doing (Reconnect, Disconnect with its confirm in place), and "Connect YouTube" with
 * YouTube's mark. Hidden when YouTube posting isn't set up on this computer.
 */
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { YouTubeStatus } from "@strix/shared";
import { cn } from "@/lib/utils";
import { atConnectionLimit, connectYouTube, useYouTubeStatus } from "@/lib/youtube";
import { SwapText } from "@/components/motion/swap-text";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { ConnectionRow } from "@/components/youtube/youtube-section";
import { useYouTubeReturn, type YouTubeReturn } from "@/components/youtube/use-youtube-return";
import { YouTubeLogo } from "@/components/youtube/youtube-logo";
import { connectErrorWords } from "@/components/youtube/words";

const EASE = [0.22, 1, 0.36, 1] as const;

export function YouTubeAccounts({
  returnPath = "/channels",
  from = "channels",
  className,
}: {
  /** The page Google sends you back to. */
  returnPath?: string;
  /** Which page asked, for the upgrade popup's record. */
  from?: string;
  className?: string;
}) {
  const status = useYouTubeStatus();
  const returned = useYouTubeReturn(from);
  const s = status.data;

  if (status.isPending) {
    return (
      <div
        aria-hidden
        className={cn("rounded-[24px] bg-card p-6 shadow-card ring-1 ring-border sm:p-7", className)}
      >
        <div className="flex items-center gap-3.5">
          <span className="size-11 skeleton rounded-[14px] bg-sand" />
          <span className="grid gap-2">
            <span className="h-4 w-28 skeleton rounded-full bg-sand" />
            <span className="h-3.5 w-64 skeleton rounded-full bg-sand/70" />
          </span>
        </div>
      </div>
    );
  }
  if (!s || s.mode === "off") return null;

  const count = s.connections.length;
  const line =
    count === 0
      ? "Connect your channel and post any finished video straight from the Library."
      : `${count === 1 ? "One channel" : `${count} channels`} Strix can post to.${
          s.connectionsLimit === null
            ? ""
            : ` Free connects ${s.connectionsLimit === 1 ? "one" : s.connectionsLimit}.`
        }`;

  return (
    <motion.section
      aria-labelledby="youtube-heading"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
      className={cn("rounded-[24px] bg-card p-6 shadow-card ring-1 ring-border sm:p-7", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 sm:flex-nowrap">
        <div className="flex min-w-0 items-center gap-3.5 max-sm:basis-full sm:flex-1">
          <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[#ff0033]/8 ring-1 ring-[#ff0033]/15">
            <YouTubeLogo className="h-[18px] w-auto" />
          </span>
          <div className="min-w-0">
            <h2 id="youtube-heading" className="text-[18px] leading-tight font-semibold text-foreground">
              YouTube
            </h2>
            <p className="mt-0.5 text-[14px] text-pretty text-muted-foreground">{line}</p>
          </div>
        </div>
        <ConnectButton status={s} returnPath={returnPath} from={from} />
      </div>
      {s.mode === "fake" && (
        <p className="mt-3 text-[13px] text-muted-foreground">Test mode: nothing goes to YouTube.</p>
      )}
      <Returned returned={returned} connected={count > 0} />
      {count > 0 && (
        <ul className="mt-5 grid gap-3 md:grid-cols-2">
          <AnimatePresence initial={false}>
            {s.connections.map((c) => (
              <motion.li
                key={c.id}
                layout="position"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.3, ease: EASE }}
                className="rounded-[18px] bg-background/60 ring-1 ring-border"
              >
                <ConnectionRow connection={c} returnPath={returnPath} className="px-4 py-3.5" />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </motion.section>
  );
}

function ConnectButton({
  status,
  returnPath,
  from,
}: {
  status: YouTubeStatus;
  returnPath: string;
  from: string;
}) {
  const upgrade = useUpgrade();
  const [going, setGoing] = useState(false);
  const none = status.connections.length === 0;
  const go = () => {
    if (atConnectionLimit(status)) {
      upgrade.open("youtube-channel", { from, onUpgraded: () => connectYouTube(returnPath) });
      return;
    }
    setGoing(true);
    connectYouTube(returnPath);
  };
  return (
    <motion.button
      type="button"
      onClick={go}
      disabled={going}
      whileTap={{ scale: 0.97 }}
      className={cn(
        "inline-flex h-11 shrink-0 items-center gap-2.5 rounded-full px-5 text-[14.5px] font-semibold outline-none transition-[background-color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2 disabled:opacity-80",
        none
          ? "bg-[#0f0f0f] text-white hover:bg-[#272727]"
          : "bg-card text-foreground ring-1 ring-border hover:bg-sand/70",
      )}
    >
      <YouTubeLogo className="h-4 w-auto" />
      <SwapText value={going ? "Opening Google" : none ? "Connect YouTube" : "Connect another channel"} />
    </motion.button>
  );
}

/** Just back from Google: said in place, then gone (an error stays until you leave). */
function Returned({ returned, connected }: { returned: YouTubeReturn | null; connected: boolean }) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    if (!returned || returned.result === "error") return;
    const t = setTimeout(() => setShown(false), 9000);
    return () => clearTimeout(t);
  }, [returned]);
  const text =
    !returned || !shown
      ? null
      : returned.result === "connected"
        ? connected
          ? "YouTube is connected. Finished videos in the Library can go straight to it."
          : null
        : returned.result === "limit"
          ? "Free posts to one YouTube channel. Premium connects as many as you like."
          : connectErrorWords(returned.reason);
  return (
    <AnimatePresence initial={false}>
      {text && (
        <motion.p
          role={returned?.result === "error" ? "alert" : "status"}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
          className={cn(
            "overflow-hidden pt-4 text-[14px] text-pretty",
            returned?.result === "error" ? "text-destructive" : "text-foreground",
          )}
        >
          {text}
        </motion.p>
      )}
    </AnimatePresence>
  );
}
