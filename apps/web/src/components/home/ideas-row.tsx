"use client";

/**
 * Fresh ideas for the person's niche, in a row. One click opens Make with the topic (and their
 * style and voice) filled in. "More ideas" deals a new hand.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import type { Style } from "@strix/shared";
import { track } from "@/lib/account";
import { daySeed, freshIdeas, nicheFor } from "@/lib/ideas";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";

const SPRING = { type: "spring", stiffness: 380, damping: 32 } as const;

export function IdeasRow({
  niche,
  made,
  count,
  seed,
  style,
  voiceId,
  big,
  title,
}: {
  niche: string | undefined;
  /** Topics and titles already made, so ideas stay fresh. */
  made: ReadonlyArray<string | null>;
  count: number;
  seed: string;
  /** Applied to Make when the plan allows it. */
  style?: Style;
  voiceId?: string;
  /** Bigger type (the empty and win-back Home, where ideas lead). */
  big?: boolean;
  title?: string;
}) {
  const router = useRouter();
  const [round, setRound] = useState(0);
  const [opening, setOpening] = useState<string | null>(null);
  const ideas = freshIdeas(niche, count, { made, seed: daySeed(`${seed}:${round}`) });
  const match = nicheFor(niche);
  const heading = title ?? (match ? (match.id === "what-if" ? "What if ideas for you" : `Fresh ${match.label.toLowerCase()} ideas`) : "Fresh ideas");

  const open = (topic: string) => {
    if (opening) return;
    setOpening(topic);
    track("idea_used", { topic, niche: niche ?? null, from: "home" });
    const q = new URLSearchParams({ topic });
    if (style) q.set("style", style);
    if (voiceId) q.set("voice", voiceId);
    router.push(`/new?${q.toString()}`);
  };

  return (
    <section aria-labelledby="home-ideas">
      <div className="flex items-baseline justify-between gap-6">
        <h2 id="home-ideas" className="text-[15px] text-muted-foreground">
          {heading}
        </h2>
        <button
          type="button"
          onClick={() => setRound((r) => r + 1)}
          className="rounded-[8px] text-[14px] text-muted-foreground underline decoration-[rgba(255,180,140,.25)] underline-offset-[5px] outline-none transition-colors hover:text-foreground hover:decoration-flame focus-visible:ring-2 focus-visible:ring-glow"
        >
          More ideas
        </button>
      </div>
      <ul
        className={cn(
          "mt-4 grid snap-x grid-flow-col auto-cols-[minmax(210px,1fr)] overflow-x-auto pb-2",
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {ideas.map((topic, i) => {
            const on = opening === topic;
            return (
              <motion.li
                key={`${round}:${topic}`}
                layout
                initial={{ opacity: 0, y: 18, filter: "blur(6px)" }}
                animate={{ opacity: opening && !on ? 0.3 : 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -12, filter: "blur(6px)" }}
                transition={{ ...SPRING, delay: 0.04 * i }}
                className="snap-start border-l border-[rgba(255,180,140,.12)] first:border-l-0"
              >
                <button
                  type="button"
                  onClick={() => open(topic)}
                  className={cn(
                    "group relative flex h-full w-full flex-col justify-between gap-6 text-left outline-none focus-visible:ring-2 focus-visible:ring-glow",
                    big ? "min-h-[190px] px-6 py-5" : "min-h-[150px] px-5 py-4",
                    i === 0 && "pl-0",
                  )}
                >
                  <span
                    className={cn(
                      "display block leading-[1.12] text-pretty transition-colors duration-200",
                      big ? "text-[clamp(21px,1.9vw,28px)]" : "text-[clamp(19px,1.5vw,23px)]",
                      on ? "fire-text" : "text-foreground/80 group-hover:text-foreground",
                    )}
                  >
                    {topic}
                  </span>
                  <span className="relative flex items-center gap-3 text-[14px] text-muted-foreground">
                    <span
                      aria-hidden
                      className={cn(
                        "fire-bar h-[2px] w-8 origin-left rounded-full transition-[transform,opacity] duration-300 ease-out",
                        on ? "scale-x-150 opacity-100" : "scale-x-[.35] opacity-50 group-hover:scale-x-100 group-hover:opacity-100 group-focus-visible:scale-x-100",
                      )}
                    />
                    <span className="opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                      <SwapText value={on ? "Opening" : "Make this"} />
                    </span>
                  </span>
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </section>
  );
}
