"use client";

/**
 * Make's one bar (owner, 2026-12-15), at the foot of the page like Gemini's: a product link or a prompt
 * in the same box (a lone address is read as a link, form-model.ts readComposer), the mode picker where
 * Gemini keeps its model picker, and the send button. One video can also take the person's own script.
 * On narrower screens the settings fold into a sheet that opens inside the bar.
 * Enter sends (Shift+Enter for a new line); a script keeps Enter for new lines.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { FieldError } from "./field";
import { readComposer } from "./form-model";
import { EASE, reveal } from "./motion";
import { ModePicker, type MakeMode } from "./mode-switch";
import { COMPOSER_ID } from "./use-video-form";

const PILL =
  "inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-[13.5px] font-medium text-muted-foreground outline-none transition-colors hover:bg-sand hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 aria-expanded:bg-sand aria-expanded:text-foreground aria-pressed:bg-sand aria-pressed:text-foreground";

/** Shake in place (no remount, so the caret and what's typed stay). */
function useShake(shake: number) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!shake || reduce || !scope.current) return;
    void animate(scope.current, { x: [0, -10, 9, -6, 4, 0] }, { duration: 0.4 });
  }, [shake, reduce, animate, scope]);
  return scope;
}

function placeholderOf(mode: MakeMode, script: boolean) {
  if (script) return "Paste or write your script. It's read exactly as written.";
  return mode === "calendar"
    ? "Paste your product's link, or a theme for the month"
    : "Describe a video, or paste a product link";
}

/** What the bar will do with what's in it, in a few words over the text. */
function intentOf(mode: MakeMode, text: string, script: boolean): string | null {
  const read = readComposer(text);
  if (read.kind === "empty") return null;
  if (script) return "Your script";
  if (read.kind === "link") {
    const host = new URL(read.url).hostname.replace(/^www\./, "");
    return mode === "calendar" ? `A month for ${host}` : `One video about ${host}`;
  }
  return mode === "calendar" ? "A month around this theme" : null;
}

export function Composer({
  mode,
  onMode,
  text,
  onText,
  script,
  onScript,
  onSend,
  canSend,
  sending,
  sendLabel,
  error,
  errorId,
  shake,
  settings,
  settingsOpen,
  onSettingsOpen,
}: {
  mode: MakeMode;
  onMode: (m: MakeMode) => void;
  text: string;
  onText: (v: string) => void;
  /** One video from the person's own script (null: the mode has no script, Calendar). */
  script: boolean | null;
  onScript: (on: boolean) => void;
  onSend: () => void;
  canSend: boolean;
  sending: boolean;
  /** What the send button does, for screen readers ("Make the video"). */
  sendLabel: string;
  /** What's wrong with the text, under it. */
  error?: string;
  errorId?: string;
  shake: number;
  /** The settings, folded into the bar on narrower screens (null on wide ones: they're in the column). */
  settings: ReactNode | null;
  settingsOpen: boolean;
  onSettingsOpen: (open: boolean) => void;
}) {
  const scope = useShake(shake);
  const field = useRef<HTMLTextAreaElement>(null);
  const intent = intentOf(mode, text, !!script);

  // A new mode: the text stays, the keyboard goes back to it.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    field.current?.focus({ preventScroll: true });
  }, [mode]);

  return (
    <div
      ref={scope}
      className="rounded-[28px] bg-white p-2 shadow-[0_1px_2px_rgb(11_20_48/6%),0_0_0_1px_rgb(11_20_48/9%),0_24px_60px_-30px_rgb(35_80_255/45%)] transition-shadow duration-300 focus-within:shadow-[0_1px_2px_rgb(11_20_48/6%),0_0_0_1.5px_rgb(35_80_255/55%),0_28px_70px_-30px_rgb(35_80_255/60%)]"
    >
      <AnimatePresence initial={false}>
        {settings && settingsOpen && (
          <motion.div key="sheet" {...reveal} className="overflow-clip">
            <div
              id="nv-settings-sheet"
              role="region"
              aria-label="Settings"
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  onSettingsOpen(false);
                  document.getElementById("nv-settings-toggle")?.focus();
                }
              }}
              className="max-h-[min(56dvh,520px)] overflow-y-auto overscroll-contain rounded-[22px] bg-[#f6f8ff] p-4"
            >
              {settings}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {intent && (
          <motion.p
            key="intent"
            {...reveal}
            aria-live="polite"
            className="overflow-clip px-4 text-[12.5px] font-semibold text-orange-ink"
          >
            <span className="block pt-2.5">
              <SwapText value={intent} />
            </span>
          </motion.p>
        )}
      </AnimatePresence>

      <label htmlFor={COMPOSER_ID} className="sr-only">
        {script ? "Your script" : "A prompt or a product link"}
      </label>
      <textarea
        id={COMPOSER_ID}
        ref={field}
        rows={1}
        value={text}
        maxLength={script ? 20000 : 2000}
        placeholder={placeholderOf(mode, !!script)}
        spellCheck={readComposer(text).kind !== "link"}
        // Ready to type with a keyboard; on touch screens the keyboard waits for a tap.
        autoFocus={typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches}
        aria-invalid={!!error || undefined}
        aria-describedby={error && errorId ? errorId : undefined}
        onChange={(e) => onText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !script && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (canSend) onSend();
          }
        }}
        className={cn(
          "block w-full resize-none bg-transparent px-4 pt-3 pb-2 text-[16px] leading-[1.5] text-foreground caret-orange outline-none field-sizing-content placeholder:text-muted-foreground/70 sm:text-[17px]",
          script ? "max-h-[38dvh] min-h-[120px]" : "max-h-[30dvh] min-h-[56px]",
        )}
      />
      <FieldError id={errorId} className="px-4 text-[13px]">
        {error}
      </FieldError>

      <div className="flex items-center gap-1 px-1 pt-1">
        <ModePicker value={mode} onChange={onMode} disabled={sending} />
        <AnimatePresence initial={false}>
          {script !== null && (
            <motion.button
              key="script"
              type="button"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -6 }}
              transition={{ duration: 0.2, ease: EASE }}
              aria-pressed={script}
              disabled={sending}
              onClick={() => onScript(!script)}
              className={PILL}
            >
              My script
            </motion.button>
          )}
        </AnimatePresence>
        {settings && (
          <button
            id="nv-settings-toggle"
            type="button"
            aria-expanded={settingsOpen}
            aria-controls="nv-settings-sheet"
            onClick={() => onSettingsOpen(!settingsOpen)}
            className={PILL}
          >
            Settings
          </button>
        )}
        <motion.button
          type="button"
          onClick={onSend}
          disabled={!canSend || sending}
          aria-label={sendLabel}
          whileTap={{ scale: 0.94 }}
          className="fire ml-auto grid size-10 shrink-0 place-items-center rounded-full text-white outline-none transition-[filter,opacity] duration-200 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange disabled:opacity-40"
        >
          <ArrowUp aria-hidden className="size-[18px]" strokeWidth={2.4} />
        </motion.button>
      </div>
    </div>
  );
}
