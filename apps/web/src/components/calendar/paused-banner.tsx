"use client";

/** Why the calendar isn't making or posting by itself right now, and the one step that fixes it. */
import { AnimatePresence, motion } from "motion/react";
import type { CalendarView } from "@strix/shared";
import { Button } from "@/components/ui/button";
import { connectUrl } from "@/lib/youtube";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";

type Paused = NonNullable<CalendarView["paused"]>;

const WORDS: Record<Paused, { title: string; body: string }> = {
  "engine-only": {
    title: "The Strix engine isn't running",
    body: "Strix makes and uploads videos while this computer is on and the engine runs. Start it with pnpm dev; days pick up where they left off.",
  },
  "youtube-off": {
    title: "YouTube posting is off on this computer",
    body: "Videos are still made on time. Turn YouTube on in the engine's settings to post them by themselves.",
  },
  "youtube-reconnect": {
    title: "Reconnect YouTube",
    body: "Google stopped accepting the channel's sign-in. Videos are still made; they post once you reconnect.",
  },
  "no-connection": {
    title: "No YouTube channel to post to",
    body: "Posting is on, but no channel is picked or connected. Videos are still made; connect a channel and pick it in the settings.",
  },
  plan: {
    title: "Automatic making and posting are Premium",
    body: "Your days stay planned. Make each one yourself with Make it now, or upgrade to let Strix do it.",
  },
};

export function PausedBanner({
  paused,
  onSettings,
}: {
  paused: CalendarView["paused"];
  onSettings: () => void;
}) {
  const upgrade = useUpgrade();
  return (
    <AnimatePresence initial={false}>
      {paused && (
        <motion.section
          key={paused}
          role="status"
          aria-label="Automation paused"
          initial={{ opacity: 0, y: -8, height: 0 }}
          animate={{ opacity: 1, y: 0, height: "auto" }}
          exit={{ opacity: 0, y: -8, height: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden"
        >
          <div className="flex flex-col gap-3 rounded-[16px] border border-warning/35 bg-[linear-gradient(100deg,rgb(184_110_0/0.07),rgb(237_114_7/0.04))] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 gap-3">
              <span aria-hidden className="mt-[7px] size-2 shrink-0 rounded-full bg-warning" />
              <div className="min-w-0">
                <p className="text-[14.5px] font-semibold text-foreground">
                  <span className="sr-only">Paused: </span>
                  {WORDS[paused].title}
                </p>
                <p className="mt-0.5 text-[13.5px] leading-snug text-muted-foreground">
                  {WORDS[paused].body}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 gap-2 pl-5 sm:pl-0">
              {paused === "youtube-reconnect" && (
                <Button asChild className="h-10 rounded-[11px] px-4">
                  <a href={connectUrl("/calendar")}>Reconnect YouTube</a>
                </Button>
              )}
              {paused === "no-connection" && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onSettings}
                    className="h-10 rounded-[11px] px-4"
                  >
                    Pick a channel
                  </Button>
                  <Button asChild className="h-10 rounded-[11px] px-4">
                    <a href={connectUrl("/calendar")}>Connect YouTube</a>
                  </Button>
                </>
              )}
              {paused === "plan" && (
                <Button
                  type="button"
                  onClick={() => upgrade.open("schedule", { from: "calendar" })}
                  className="h-10 rounded-[11px] px-4"
                >
                  See Premium
                </Button>
              )}
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
