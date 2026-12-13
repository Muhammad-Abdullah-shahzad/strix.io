"use client";

/**
 * What the video is about: the giant topic prompt typed straight onto the page (fire-lit), or a large
 * script editor when the user brings their own script.
 */
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { AnimatedNumber } from "./controls";
import { describedBy, FieldError } from "./field";
import { EASE } from "./motion";

const TOPIC_MAX = 200;
const TOPIC_PLACEHOLDER = "What should the video be about?";

/** Shared by the visible fire-lit text and the textarea on top of it, so both wrap identically. */
const PROMPT_TYPE =
  "display block w-full whitespace-pre-wrap break-words text-[clamp(38px,4.4vw,64px)] leading-[1.08]";

export function TopicPrompt({
  id,
  value,
  onChange,
  error,
  shake,
  onFocusChange,
  onBlurField,
  onSubmitShortcut,
  inputRef,
}: {
  id: string;
  value: string;
  onChange: (topic: string) => void;
  error: string | undefined;
  /** Bumped to shake the underline when the topic needs fixing. */
  shake: number;
  onFocusChange: (focused: boolean) => void;
  onBlurField: () => void;
  onSubmitShortcut: () => void;
  inputRef: React.Ref<HTMLTextAreaElement>;
}) {
  const [focused, setFocused] = useState(false);
  const left = TOPIC_MAX - value.length;
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        What the video is about
      </label>
      {/* The textarea's own text is transparent; the copy underneath carries the fire light and sets the height. */}
      <div className="grid">
        <div aria-hidden className={cn(PROMPT_TYPE, "pointer-events-none col-start-1 row-start-1 select-none")}>
          {value ? (
            <span className="fire-text">{value}</span>
          ) : (
            <span className="text-muted-foreground/40">{TOPIC_PLACEHOLDER}</span>
          )}
          {"​"}
        </div>
        <textarea
          id={id}
          ref={inputRef}
          rows={1}
          value={value}
          maxLength={TOPIC_MAX}
          placeholder={TOPIC_PLACEHOLDER}
          spellCheck
          aria-invalid={!!error || undefined}
          aria-describedby={describedBy(id, { error })}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => {
            setFocused(true);
            onFocusChange(true);
          }}
          onBlur={() => {
            setFocused(false);
            onFocusChange(false);
            onBlurField();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              onSubmitShortcut();
            }
          }}
          className={cn(
            PROMPT_TYPE,
            "col-start-1 row-start-1 resize-none overflow-hidden bg-transparent text-transparent caret-ember outline-none placeholder:text-transparent",
          )}
        />
      </div>

      <motion.div
        key={shake}
        className="relative mt-4 h-[2px] rounded-full bg-[rgba(255,180,140,.18)]"
        animate={shake ? { x: [0, -10, 9, -6, 4, 0] } : undefined}
        transition={{ duration: 0.4 }}
      >
        <motion.div
          className={cn("absolute inset-0 origin-left rounded-full", !error && "fire-bar")}
          style={error ? { background: "var(--destructive)", boxShadow: "0 0 12px rgba(255,59,92,.6)" } : undefined}
          initial={false}
          animate={{ scaleX: error || focused || value ? 1 : 0 }}
          transition={{ duration: 0.45, ease: EASE }}
        />
      </motion.div>

      <div className="flex items-start justify-between gap-6">
        <FieldError id={`${id}-error`}>{error}</FieldError>
        <AnimatePresence initial={false}>
          {left <= 40 && (
            <motion.span
              key="left"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: EASE }}
              className={cn("ml-auto shrink-0 pt-1.5 text-[13px] tabular-nums", left <= 10 ? "text-glow" : "text-muted-foreground")}
            >
              <SwapText value={`${left} left`} />
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function ScriptEditor({
  id,
  value,
  onChange,
  error,
  shake,
  words,
  seconds,
  onBlurField,
  onFocusChange,
  inputRef,
}: {
  id: string;
  value: string;
  onChange: (script: string) => void;
  error: string | undefined;
  shake: number;
  words: number;
  /** How long it reads aloud at the chosen voice speed. */
  seconds: number;
  onBlurField: () => void;
  onFocusChange: (focused: boolean) => void;
  inputRef: React.Ref<HTMLTextAreaElement>;
}) {
  // Shake in place (no remount, so the caret and scroll position stay).
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!shake || reduce || !scope.current) return;
    void animate(scope.current, { x: [0, -10, 9, -6, 4, 0] }, { duration: 0.4 });
  }, [shake, reduce, animate, scope]);
  return (
    <div>
      <div
        ref={scope}
        className={cn(
          "ember-edge rounded-[24px] bg-card/85 shadow-[0_30px_80px_-40px_rgba(255,77,26,.55)] backdrop-blur-md transition-shadow duration-200",
          "focus-within:shadow-[0_30px_80px_-30px_rgba(255,77,26,.7)]",
          error && "ring-1 ring-destructive/70",
        )}
      >
        <label htmlFor={id} className="sr-only">
          Your script
        </label>
        <textarea
          id={id}
          ref={inputRef}
          value={value}
          maxLength={20000}
          placeholder="Paste or write your script. It's read exactly as written, and Strix plans the scenes around it."
          aria-invalid={!!error || undefined}
          aria-describedby={describedBy(id, { hint: true, error })}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => onFocusChange(true)}
          onBlur={() => {
            onFocusChange(false);
            onBlurField();
          }}
          className="block max-h-[54vh] min-h-[260px] w-full resize-none bg-transparent px-7 pt-6 pb-4 text-[19px] leading-[1.7] text-foreground caret-ember outline-none field-sizing-content placeholder:text-muted-foreground/45"
        />
        <div
          id={`${id}-hint`}
          className="flex flex-wrap items-baseline justify-between gap-3 border-t border-border/70 px-7 py-3.5 text-[14px] text-muted-foreground"
        >
          <span>
            <AnimatedNumber value={words} className="text-foreground" /> {words === 1 ? "word" : "words"}
          </span>
          <AnimatePresence mode="popLayout" initial={false}>
            {words > 0 ? (
              <motion.span
                key="reads"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: EASE }}
              >
                Reads in about <SwapText value={formatDuration(seconds)} className="text-foreground" />
              </motion.span>
            ) : (
              <motion.span
                key="empty"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: EASE }}
              >
                The length follows your script
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}
