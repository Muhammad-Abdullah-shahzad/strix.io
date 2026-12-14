"use client";

/**
 * The hero's prompt box: white card with a cobalt-to-sky gradient border,
 * displaying the typed topic in display type and a cobalt CTA button.
 */
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Magnet from "@/components/reactbits/Magnet";
import { cn } from "@/lib/utils";
import { ArrowChip, fireClass } from "./buttons";
import { EXAMPLE_TOPICS } from "./media";

const MAX = 200;
const PLACEHOLDER = "What should your video be about?";

const TYPE = "display block w-full whitespace-pre-wrap break-words text-[clamp(20px,2vw,26px)] leading-[1.25] tracking-[-0.02em] font-medium";

function useTypedPlaceholder(paused: boolean): string {
  const [text, setText] = useState(PLACEHOLDER);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let alive = true;
    let timer = 0;
    const wait = (ms: number) => new Promise<void>((r) => (timer = window.setTimeout(r, ms)));
    void (async () => {
      await wait(2600);
      for (let n = 0; alive; n = (n + 1) % EXAMPLE_TOPICS.length) {
        const t = EXAMPLE_TOPICS[n]!;
        for (let i = 1; i <= t.length && alive; i++) {
          setText(t.slice(0, i));
          await wait(38);
        }
        await wait(2200);
        for (let i = t.length; i >= 0 && alive; i -= 2) {
          setText(t.slice(0, i));
          await wait(16);
        }
        await wait(380);
      }
    })();
    return () => {
      alive = false;
      window.clearTimeout(timer);
      setText(PLACEHOLDER);
    };
  }, [paused]);
  return text;
}

export function HeroPrompt({ surfaceRef }: { surfaceRef?: React.RefObject<HTMLDivElement | null> }) {
  const router = useRouter();
  const input = useRef<HTMLTextAreaElement>(null);
  const localBox = useRef<HTMLDivElement>(null);
  const box = surfaceRef ?? localBox;
  const [topic, setTopic] = useState("");
  const [focused, setFocused] = useState(false);
  const [nudge, setNudge] = useState(false);
  const hint = useTypedPlaceholder(focused || topic.length > 0);

  const shake = () => {
    const el = box.current;
    if (!el) return;
    el.classList.remove("mk-shake");
    void el.offsetWidth;
    el.classList.add("mk-shake");
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const t = topic.trim();
    if (!t) {
      setNudge(true);
      input.current?.focus();
      shake();
      return;
    }
    router.push(`/signup?topic=${encodeURIComponent(t)}`);
  };

  return (
    <form action="/signup" method="get" onSubmit={submit} noValidate>
      <div
        ref={box}
        onAnimationEnd={() => box.current?.classList.remove("mk-shake")}
        className="relative rounded-[28px] bg-[linear-gradient(225deg,#38bdf8_0%,#1e3fd8_36%,rgb(165_216_255/55%)_72%,rgb(30_63_216/14%)_100%)] p-[1.5px] text-left shadow-[0_28px_70px_-28px_rgb(30_63_216/35%),var(--shadow-lift)] transition-shadow duration-300 focus-within:shadow-[0_0_0_2px_rgb(56_189_248/55%),0_28px_70px_-28px_rgb(30_63_216/45%)]"
      >
        <div className="rounded-[26.5px] bg-[#ffffff] p-2">
          <label htmlFor="mk-topic" className="sr-only">
            What should your video be about?
          </label>
          <div className="grid px-4 pt-3 pb-1.5 sm:px-5 sm:pt-4">
            <div aria-hidden className={cn(TYPE, "pointer-events-none col-start-1 row-start-1 min-h-[2.5em] select-none")}>
              {topic ? (
                <span className="text-[#09133a]">{topic}</span>
              ) : (
                <span className="text-[#4a639d]">
                  {hint}
                  {hint !== PLACEHOLDER && <span className="mk-caret ml-0.5 inline-block h-[0.95em] w-[2px] translate-y-[0.15em] bg-[#1e3fd8]" />}
                </span>
              )}
              {"\u200B"}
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
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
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
              className={cn(TYPE, "col-start-1 row-start-1 resize-none overflow-hidden bg-transparent text-transparent caret-[#1e3fd8] outline-none placeholder:text-transparent")}
            />
          </div>
          <div className="flex items-center justify-between gap-3 pl-4 sm:pl-5">
            <p id="mk-topic-nudge" aria-live="polite" className="min-h-6 min-w-0 flex-1 text-[14.5px] text-[#1e3fd8]">
              {nudge && <span className="mk-swap block">Type a topic first.</span>}
            </p>
            <Magnet padding={60} magnetStrength={5} maxOffset={10} scale={1.03} wrapperClassName="shrink-0">
              <button type="submit" className={fireClass("md")}>
                <span>Make my video</span>
                <ArrowChip size="md" />
              </button>
            </Magnet>
          </div>
        </div>
      </div>
    </form>
  );
}
