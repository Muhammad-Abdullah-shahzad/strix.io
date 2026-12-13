"use client";

/**
 * The hero's prompt box: the topic is typed in fire-lit type, as on the app's own Make screen.
 * Its button leads to sign-up with the topic (/signup?topic=…), which carries it into the first video.
 * An empty prompt doesn't navigate: the box takes focus, shakes once and says what it needs, in place.
 * It is a plain GET form underneath, so it works before JavaScript loads too.
 */
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import Magnet from "@/components/reactbits/Magnet";
import { cn } from "@/lib/utils";
import { EXAMPLE_TOPICS } from "./content";
import { fireClass } from "./fire-link";

const MAX = 200;
const PLACEHOLDER = "What should your video be about?";
const EASE = [0.22, 1, 0.36, 1] as const;

/** Shared by the fire-lit copy and the textarea over it, so both wrap the same. */
const TYPE = "display block w-full whitespace-pre-wrap break-words text-[clamp(21px,2.3vw,29px)] leading-[1.25] tracking-[-0.025em] font-semibold";

export function HeroPrompt() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const input = useRef<HTMLTextAreaElement>(null);
  const [topic, setTopic] = useState("");
  const [nudge, setNudge] = useState(false);
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const typing = useRef<number | null>(null);

  useEffect(() => () => void (typing.current && window.clearInterval(typing.current)), []);

  const stopTyping = () => {
    if (typing.current) window.clearInterval(typing.current);
    typing.current = null;
  };

  /** An example topic types itself into the box. */
  const fill = (text: string) => {
    stopTyping();
    setNudge(false);
    input.current?.focus();
    if (reduce) {
      setTopic(text);
      return;
    }
    let i = 0;
    setTopic("");
    typing.current = window.setInterval(() => {
      i += 1;
      setTopic(text.slice(0, i));
      if (i >= text.length) stopTyping();
    }, 22);
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const t = topic.trim();
    if (!t) {
      setNudge(true);
      input.current?.focus();
      if (!reduce && scope.current) void animate(scope.current, { x: [0, -10, 9, -6, 4, 0] }, { duration: 0.42 });
      return;
    }
    router.push(`/signup?topic=${encodeURIComponent(t)}`);
  };

  return (
    <form action="/signup" method="get" onSubmit={submit} noValidate>
      <div
        ref={scope}
        className={cn(
          "ember-edge rounded-[28px] bg-[rgba(28,21,18,.78)] p-2.5 text-left shadow-[0_40px_100px_-40px_rgba(255,77,26,.55),0_0_0_1px_rgba(255,180,140,.1)] backdrop-blur-xl transition-shadow duration-300",
          "focus-within:shadow-[0_40px_110px_-30px_rgba(255,77,26,.8),0_0_0_1px_rgba(255,180,140,.16)]",
        )}
      >
        <label htmlFor="mk-topic" className="sr-only">
          What should your video be about?
        </label>
        <div className="grid px-4 pt-3.5 pb-2 sm:px-5 sm:pt-4">
          <div aria-hidden className={cn(TYPE, "pointer-events-none col-start-1 row-start-1 min-h-[2.5em] select-none")}>
            {topic ? <span className="fire-text">{topic}</span> : <span className="text-muted-foreground/55">{PLACEHOLDER}</span>}
            {"​"}
          </div>
          <textarea
            id="mk-topic"
            ref={input}
            name="topic"
            rows={2}
            value={topic}
            maxLength={MAX}
            placeholder={PLACEHOLDER}
            spellCheck
            aria-describedby={nudge ? "mk-topic-nudge" : undefined}
            aria-invalid={nudge || undefined}
            onChange={(e) => {
              stopTyping();
              setTopic(e.target.value);
              if (e.target.value.trim()) setNudge(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            className={cn(TYPE, "col-start-1 row-start-1 resize-none overflow-hidden bg-transparent text-transparent caret-ember outline-none placeholder:text-transparent")}
          />
        </div>
        <div className="flex items-center justify-between gap-3 pl-4 sm:pl-5">
          <div className="min-h-6 min-w-0 flex-1" aria-live="polite">
            <AnimatePresence initial={false}>
              {nudge && (
                <motion.p
                  id="mk-topic-nudge"
                  key="nudge"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.25, ease: EASE }}
                  className="text-[14.5px] text-glow"
                >
                  Type a topic first, or pick one below.
                </motion.p>
              )}
            </AnimatePresence>
          </div>
          <Magnet padding={60} magnetStrength={5} maxOffset={10} scale={1.03} wrapperClassName="shrink-0">
            <button type="submit" className={fireClass("md")}>
              Make my video
            </button>
          </Magnet>
        </div>
      </div>

      <ul className="mt-4 flex flex-wrap items-center justify-center gap-2" aria-label="Example topics">
        {EXAMPLE_TOPICS.map((t) => (
          <li key={t}>
            <button
              type="button"
              onClick={() => fill(t)}
              className="rounded-full bg-[rgba(42,31,26,.6)] px-3 py-1.5 text-[13.5px] text-muted-foreground ring-1 ring-border transition-[color,background-color,box-shadow] duration-200 hover:bg-raised hover:text-foreground hover:ring-flame/40 focus-visible:outline-2 focus-visible:outline-glow"
            >
              {t}
            </button>
          </li>
        ))}
      </ul>
    </form>
  );
}
