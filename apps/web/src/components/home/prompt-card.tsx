"use client";

/**
 * Home's main action: the prompt for the next video, on the same white card as the landing's hero
 * prompt, with five fresh ideas as rows underneath. "Use this" puts an idea in the prompt; "Make my
 * video" opens Make with the topic filled in (the usual /new?topic= hand-off, plus the person's style
 * and voice when the plan allows them). An empty prompt doesn't navigate: it shakes once and says why.
 */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import type { Style } from "@strix/shared";
import { track } from "@/lib/account";
import { daySeed, freshIdeas, nicheFor } from "@/lib/ideas";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";

const MAX = 200;
const SPRING = { type: "spring", stiffness: 380, damping: 32 } as const;
const EASE = [0.22, 1, 0.36, 1] as const;

/** Shared by the visible copy and the textarea over it, so both wrap the same. */
const TYPE =
  "display block w-full whitespace-pre-wrap break-words text-[clamp(22px,2.3vw,30px)] leading-[1.22] tracking-[-0.025em] font-semibold";

export function PromptCard({
  niche,
  made,
  seed,
  style,
  voiceId,
  first,
}: {
  niche: string | undefined;
  /** Topics and titles already made, so ideas stay fresh. */
  made: ReadonlyArray<string | null>;
  seed: string;
  /** Applied to Make when the plan allows it. */
  style?: Style;
  voiceId?: string;
  /** No videos yet: the prompt asks about the first one. */
  first?: boolean;
}) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const input = useRef<HTMLTextAreaElement>(null);
  const [topic, setTopic] = useState("");
  // Bumped when an idea fills the prompt, so the words arrive with a little motion (typing doesn't).
  const [filled, setFilled] = useState(0);
  const [nudge, setNudge] = useState(false);
  const [form, animate] = useAnimate<HTMLFormElement>();
  const [opening, setOpening] = useState(false);
  const [round, setRound] = useState(0);

  const ideas = freshIdeas(niche, 5, { made, seed: daySeed(`${seed}:${round}`) });
  const match = nicheFor(niche);
  const heading = match
    ? match.id === "what-if"
      ? "What if ideas for you"
      : `Fresh ${match.label.toLowerCase()} ideas`
    : "Fresh ideas";
  const question = first ? "What should your first video be about?" : "What should your next video be about?";
  const current = topic.trim();

  const use = (idea: string) => {
    setTopic(idea);
    setFilled((n) => n + 1);
    setNudge(false);
    track("idea_used", { topic: idea, niche: niche ?? null, from: "home" });
    const el = input.current;
    if (!el) return;
    el.closest("form")?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
    // A phone keyboard would cover the button, so only a pointer device gets the caret.
    if (window.matchMedia("(pointer: fine)").matches) {
      el.focus({ preventScroll: true });
      requestAnimationFrame(() => el.setSelectionRange(idea.length, idea.length));
    }
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (opening) return;
    if (!current) {
      setNudge(true);
      input.current?.focus();
      if (!reduce) void animate(form.current, { x: [0, -10, 9, -6, 4, 0] }, { duration: 0.42, ease: "easeOut" });
      return;
    }
    setOpening(true);
    const q = new URLSearchParams({ topic: current.slice(0, MAX) });
    if (style) q.set("style", style);
    if (voiceId) q.set("voice", voiceId);
    router.push(`/new?${q.toString()}`);
  };

  return (
    <div className="overflow-hidden rounded-[28px] border border-border bg-card shadow-[0_30px_70px_-30px_rgb(120_45_0/45%),var(--shadow-lift)] transition-shadow duration-300 has-[textarea:focus]:shadow-[0_0_0_2px_rgb(237_114_7/55%),0_30px_70px_-30px_rgb(120_45_0/45%)]">
      <form ref={form} onSubmit={submit} noValidate className="p-2">
        <label htmlFor="home-topic" className="sr-only">
          {question}
        </label>
        <div className="grid px-4 pt-4 pb-2 sm:px-6 sm:pt-6">
          <div aria-hidden className={cn(TYPE, "pointer-events-none col-start-1 row-start-1 min-h-[2.44em] select-none")}>
            {topic ? (
              <motion.span
                key={filled}
                initial={filled ? { opacity: 0, y: 8, filter: "blur(4px)" } : false}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 0.32, ease: EASE }}
                className="inline text-foreground"
              >
                {topic}
              </motion.span>
            ) : (
              <span className="text-foreground/40">{question}</span>
            )}
            {"​"}
          </div>
          <textarea
            id="home-topic"
            ref={input}
            name="topic"
            rows={2}
            value={topic}
            maxLength={MAX}
            placeholder={question}
            spellCheck
            aria-describedby={nudge ? "home-topic-nudge" : undefined}
            aria-invalid={nudge || undefined}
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
            className={cn(
              TYPE,
              "col-start-1 row-start-1 resize-none overflow-hidden bg-transparent text-transparent caret-orange outline-none placeholder:text-transparent",
            )}
          />
        </div>
        <div className="flex items-center justify-between gap-3 pl-4 sm:pl-6">
          <p id="home-topic-nudge" aria-live="polite" className="min-h-6 min-w-0 flex-1 text-[14.5px] text-orange-ink">
            <AnimatePresence initial={false}>
              {nudge && (
                <motion.span
                  key="nudge"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={SPRING}
                  className="block"
                >
                  Type a topic, or use an idea below.
                </motion.span>
              )}
            </AnimatePresence>
          </p>
          <button
            type="submit"
            className="fire inline-flex h-12 shrink-0 items-center rounded-full px-6 text-[16px] font-semibold transition-[transform,filter] duration-200 hover:brightness-105 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange sm:h-[52px] sm:px-7"
          >
            <SwapText value={opening ? "Opening Make" : "Make my video"} />
          </button>
        </div>
      </form>

      {/* ----- Ideas: full rows, each one can go in the prompt ----- */}
      <section aria-labelledby="home-ideas" className="border-t border-border bg-background/70">
        <div className="flex items-baseline justify-between gap-6 px-6 pt-5 pb-2 sm:px-8">
          <h2 id="home-ideas" className="text-[14.5px] text-muted-foreground">
            {heading}
          </h2>
          <button
            type="button"
            onClick={() => setRound((r) => r + 1)}
            className="rounded-[6px] text-[14.5px] font-medium text-foreground underline decoration-ink/25 underline-offset-[5px] outline-none transition-colors hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange"
          >
            More ideas
          </button>
        </div>
        <ul className="pb-2">
          <AnimatePresence mode="popLayout" initial={false}>
            {ideas.map((idea, i) => {
              const on = current === idea;
              return (
                <motion.li
                  key={`${round}:${idea}`}
                  layout="position"
                  initial={{ opacity: 0, y: 14, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -10, filter: "blur(4px)", transition: { duration: 0.16 } }}
                  transition={{ ...SPRING, delay: 0.035 * i }}
                  className="border-t border-border first:border-t-0"
                >
                  <button
                    type="button"
                    onClick={() => use(idea)}
                    aria-pressed={on}
                    className={cn(
                      "group flex w-full items-center gap-5 px-6 py-3.5 text-left outline-none transition-colors duration-200 focus-visible:bg-sand/60 sm:px-8 sm:py-4",
                      on ? "bg-orange-soft/45" : "hover:bg-sand/50",
                    )}
                  >
                    <span className="min-w-0 flex-1 text-[16px] leading-snug text-pretty text-foreground sm:text-[17px]">{idea}</span>
                    <span
                      className={cn(
                        "shrink-0 text-[14.5px] font-medium text-orange-ink underline-offset-[5px] transition-[text-decoration-color] duration-200",
                        on ? "no-underline" : "underline decoration-transparent group-hover:decoration-orange/60 group-focus-visible:decoration-orange",
                      )}
                    >
                      <SwapText value={on ? "In the prompt" : "Use this"} />
                    </span>
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </section>
    </div>
  );
}
