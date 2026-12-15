"use client";

/**
 * Home's prompt: the question, a box to type the topic in, three fresh ideas that fill it, and the button
 * that opens Make with the topic (and the person's style and voice when the plan allows them). An empty
 * prompt doesn't go anywhere: the box says what it needs, in place.
 */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import type { Style } from "@strix/shared";
import { track } from "@/lib/account";
import { daySeed, freshIdeas } from "@/lib/ideas";
import { cn } from "@/lib/utils";
import { Panel, PillButton } from "@/components/shell/panel";
import { SwapText } from "@/components/motion/swap-text";

const MAX = 200;

export function QuickPrompt({
  niche,
  made,
  seed,
  style,
  voiceId,
  first,
}: {
  niche: string | undefined;
  made: ReadonlyArray<string | null>;
  seed: string;
  style?: Style;
  voiceId?: string;
  first: boolean;
}) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const input = useRef<HTMLTextAreaElement>(null);
  const [topic, setTopic] = useState("");
  const [nudge, setNudge] = useState(false);
  const [opening, setOpening] = useState(false);
  const [round, setRound] = useState(0);
  const [form, animate] = useAnimate<HTMLFormElement>();
  const ideas = freshIdeas(niche, 3, { made, seed: daySeed(`${seed}:${round}`) });
  const current = topic.trim();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (opening) return;
    if (!current) {
      setNudge(true);
      input.current?.focus();
      if (!reduce)
        void animate(form.current, { x: [0, -8, 7, -4, 3, 0] }, { duration: 0.4, ease: "easeOut" });
      return;
    }
    setOpening(true);
    const q = new URLSearchParams({ topic: current.slice(0, MAX) });
    if (style) q.set("style", style);
    if (voiceId) q.set("voice", voiceId);
    router.push(`/new?${q.toString()}`);
  };

  return (
    <Panel
      title={first ? "Make your first video" : "Make a video"}
      titleId="home-make"
      action={<PillButton onClick={() => setRound((r) => r + 1)}>More ideas</PillButton>}
      className="h-full"
      bodyClassName="gap-3 pb-4"
    >
      <ul aria-label="Fresh ideas" className="flex min-h-0 flex-1 flex-col justify-center gap-1.5">
        <AnimatePresence mode="popLayout" initial={false}>
          {ideas.map((idea, i) => {
            const on = current === idea;
            return (
              <motion.li
                key={`${round}:${idea}`}
                layout="position"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8, transition: { duration: 0.14 } }}
                transition={{ type: "spring", stiffness: 380, damping: 32, delay: 0.04 * i }}
              >
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setTopic(idea);
                    setNudge(false);
                    track("idea_used", { topic: idea, niche: niche ?? null, from: "home" });
                  }}
                  className={cn(
                    "block w-full truncate rounded-[11px] border px-3 py-2 text-left text-[13.5px] outline-none transition-[border-color,background-color,box-shadow] duration-200 focus-visible:border-orange focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.22)]",
                    on
                      ? "border-orange/50 bg-orange-soft/45 text-foreground"
                      : "border-border bg-white text-foreground hover:border-orange/40 hover:bg-orange-soft/25",
                  )}
                >
                  {idea}
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      <form
        ref={form}
        onSubmit={submit}
        noValidate
        className={cn(
          "shrink-0 rounded-[16px] border bg-[#f3f7ff] p-2.5 transition-[border-color,box-shadow] duration-200 has-[textarea:focus]:border-orange has-[textarea:focus]:shadow-[0_0_0_3px_rgb(35_80_255/0.18)]",
          nudge ? "border-orange" : "border-border",
        )}
      >
        <label htmlFor="home-topic" className="sr-only">
          {first ? "What should your first video be about?" : "What should your next video be about?"}
        </label>
        <textarea
          id="home-topic"
          ref={input}
          rows={2}
          value={topic}
          maxLength={MAX}
          aria-invalid={nudge || undefined}
          aria-describedby="home-topic-note"
          placeholder={
            first ? "What should your first video be about?" : "What should your next video be about?"
          }
          onChange={(e) => {
            setTopic(e.target.value);
            if (e.target.value.trim()) setNudge(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          className="block w-full resize-none bg-transparent px-1.5 pt-1 text-[14.5px] leading-snug text-foreground caret-orange outline-none placeholder:text-muted-foreground/80"
        />
        <div className="mt-1.5 flex items-center justify-between gap-3 pl-1.5">
          <p
            id="home-topic-note"
            aria-live="polite"
            className={cn(
              "text-[12px] tabular-nums",
              nudge ? "font-medium text-orange-ink" : "text-muted-foreground",
            )}
          >
            <SwapText value={nudge ? "Type a topic, or pick an idea." : `${topic.length}/${MAX}`} />
          </p>
          <button
            type="submit"
            className="fire inline-flex h-9 shrink-0 items-center rounded-full px-4 text-[13.5px] font-semibold outline-none transition-[transform,filter] duration-200 hover:brightness-105 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
          >
            <SwapText value={opening ? "Opening Make" : "Make my video"} />
          </button>
        </div>
      </form>
    </Panel>
  );
}
