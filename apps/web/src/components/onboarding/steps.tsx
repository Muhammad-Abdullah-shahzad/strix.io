"use client";

/** The onboarding questions. Each keeps its own draft and hands the answer up on Continue. */
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { IMPLEMENTED_STYLES, STYLE_INFO, StyleSchema, type Style, type StyleCard } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { canUseStyle, useMe } from "@/lib/account";
import { freshIdeas, nicheFor, NICHES } from "@/lib/ideas";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { StylePicker } from "@/components/new-video/style-picker";
import { stopVoiceSample, VoiceRows } from "@/components/voice-picker";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { Actions, Question } from "./parts";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

/** Enter continues, from anywhere in the step except a text box that wants its own Enter. */
function useEnter(onEnter: () => void) {
  const ref = useRef(onEnter);
  useEffect(() => {
    ref.current = onEnter;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      // A focused button or choice answers Enter itself.
      if (
        t &&
        (t.tagName === "TEXTAREA" ||
          t.tagName === "BUTTON" ||
          t.tagName === "A" ||
          t.getAttribute("role") === "radio")
      )
        return;
      if (document.querySelector("[role=dialog]")) return;
      e.preventDefault();
      ref.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/* ---------- Niche ---------- */

export function NicheStep({
  value,
  onNext,
  onBack,
}: {
  value?: string;
  onNext: (niche: string) => void;
  onBack: () => void;
}) {
  const known = NICHES.some((n) => n.id === value);
  const [chip, setChip] = useState<string | null>(known ? (value ?? null) : null);
  const [own, setOwn] = useState(known ? "" : (value ?? ""));
  const [note, setNote] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const answer = chip ?? (own.trim() || null);

  const next = () => {
    if (!answer) {
      setNote("Pick one, or say it in your own words.");
      return;
    }
    onNext(answer.slice(0, 80));
  };
  useEnter(next);

  return (
    <Question title="What's your channel about?" line="Strix keeps fresh ideas ready for it." wide>
      <div role="radiogroup" aria-label="Niche" className="flex max-w-[1000px] flex-wrap gap-2.5">
        {NICHES.map((n, i) => {
          const on = chip === n.id;
          return (
            <motion.button
              key={n.id}
              type="button"
              role="radio"
              aria-checked={on}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING, delay: 0.1 + i * 0.025 }}
              onClick={() => {
                setChip(on ? null : n.id);
                setOwn("");
                setNote(null);
              }}
              className={cn(
                "relative h-12 rounded-full px-5 text-[17px] ring-1 outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-orange",
                on
                  ? "text-foreground ring-transparent"
                  : "bg-card text-muted-foreground shadow-[0_1px_2px_rgb(11_20_48/0.05)] ring-border hover:text-foreground hover:ring-orange/40",
              )}
            >
              {on && (
                <motion.span
                  layoutId="onboarding-niche"
                  className="ember-halo absolute inset-0 rounded-full bg-orange-soft"
                  transition={SPRING}
                />
              )}
              <span className="relative">{n.label}</span>
            </motion.button>
          );
        })}
      </div>

      <div className="relative mt-9 max-w-[560px]">
        <label htmlFor="ob-niche-own" className="sr-only">
          Or in your own words
        </label>
        <input
          id="ob-niche-own"
          value={own}
          maxLength={80}
          onChange={(e) => {
            setOwn(e.target.value);
            if (e.target.value) setChip(null);
            setNote(null);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Or in your own words, like woodworking or chess openings"
          className="h-12 w-full bg-transparent text-[19px] text-foreground outline-none placeholder:text-muted-foreground/60"
        />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-ink/10" />
        <motion.span
          aria-hidden
          className="fire-bar absolute inset-x-0 bottom-0 h-px origin-left"
          initial={false}
          animate={{ scaleX: focused || own ? 1 : 0 }}
          transition={{ duration: 0.4, ease: EASE }}
        />
      </div>

      <Actions onNext={next} onBack={onBack} disabled={!answer} note={note} />
    </Question>
  );
}

/* ---------- Weekly goal ---------- */

const GOALS = [1, 2, 3, 4, 5, 6, 7] as const;
const GOAL_WORDS: Record<number, string> = {
  1: "One a week. A calm start.",
  2: "Two a week. Room to breathe.",
  3: "Three a week. A steady channel.",
  4: "Four a week. Serious about it.",
  5: "Five a week. Most weekdays.",
  6: "Six a week. Nearly every day.",
  7: "A video a day, or more.",
};

export function GoalStep({
  value,
  onNext,
  onBack,
}: {
  value: number;
  onNext: (goal: number) => void;
  onBack: () => void;
}) {
  const [goal, setGoal] = useState(Math.min(7, Math.max(1, value)));
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  useEnter(() => onNext(goal));

  return (
    <Question title="How many videos a week?" line="Your weekly goal. Home keeps count and your streak.">
      <div
        role="radiogroup"
        aria-label="Videos a week"
        className="flex flex-wrap items-end gap-x-2 gap-y-4"
        onKeyDown={(e) => {
          const d =
            e.key === "ArrowRight" || e.key === "ArrowUp"
              ? 1
              : e.key === "ArrowLeft" || e.key === "ArrowDown"
                ? -1
                : 0;
          if (!d) return;
          e.preventDefault();
          const n = Math.min(7, Math.max(1, goal + d));
          setGoal(n);
          refs.current[n - 1]?.focus();
        }}
      >
        {GOALS.map((n, i) => {
          const on = goal === n;
          return (
            <motion.button
              key={n}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={n === 7 ? "7 or more" : String(n)}
              tabIndex={on ? 0 : -1}
              onClick={() => setGoal(n)}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING, delay: 0.1 + i * 0.04 }}
              className="group relative grid h-[118px] w-[96px] place-items-center rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-orange"
            >
              <motion.span
                className={cn(
                  "display leading-none",
                  on ? "fire-text" : "text-muted-foreground group-hover:text-foreground",
                )}
                animate={{ fontSize: on ? "80px" : "52px" }}
                transition={SPRING}
              >
                {n === 7 ? "7+" : n}
              </motion.span>
              {on && (
                <motion.span
                  layoutId="onboarding-goal"
                  aria-hidden
                  className="absolute bottom-1 left-1/2 -ml-6 h-[3px] w-12 rounded-full bg-orange"
                  transition={SPRING}
                />
              )}
            </motion.button>
          );
        })}
      </div>
      <p className="mt-6 text-[19px] text-foreground/85" aria-live="polite">
        <SwapText value={GOAL_WORDS[goal] ?? ""} />
      </p>
      <Actions onNext={() => onNext(goal)} onBack={onBack} />
    </Question>
  );
}

/* ---------- Style ---------- */

/** Style cards from the shared table, for when the engine can't be reached (no stills then). */
const FALLBACK: StyleCard[] = StyleSchema.options.map((id) => ({
  id,
  label: STYLE_INFO[id].label,
  description: "",
  family: STYLE_INFO[id].family,
  look: STYLE_INFO[id].look ?? null,
  built: IMPLEMENTED_STYLES.includes(id),
  defaultCaptions: STYLE_INFO[id].captions,
  bestFor: STYLE_INFO[id].bestFor,
  previewUrl: null,
  stillUrl: null,
}));

export function StyleStep({
  value,
  onNext,
  onBack,
}: {
  value: Style;
  onNext: (style: Style) => void;
  onBack: () => void;
}) {
  const me = useMe();
  const upgrade = useUpgrade();
  const styles = useQuery({ queryKey: qk.styles, queryFn: api.styles, staleTime: 5 * 60_000 });
  const cards = styles.data ?? (styles.isError ? FALLBACK : undefined);
  const [style, setStyle] = useState<Style>(canUseStyle(me.data, value) ? value : "cartoon-story");
  const card = cards?.find((c) => c.id === style);
  useEnter(() => onNext(style));

  return (
    <Question title="Pick a look." line="Every video can use another one later." wide>
      <StylePicker
        id="ob-style"
        styles={cards}
        loading={!cards}
        value={style}
        onChange={setStyle}
        format="short"
        size="lg"
        locked={(s) => !canUseStyle(me.data, s)}
        onLocked={(s) =>
          upgrade.open("locked-style", { style: s, from: "onboarding", onUpgraded: () => setStyle(s) })
        }
      />
      <div className="mt-3 min-h-7 text-[16px] text-muted-foreground">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={style}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE }}
          >
            <span className="text-foreground">{STYLE_INFO[style].label}.</span> {card?.description}
          </motion.p>
        </AnimatePresence>
      </div>
      <Actions onNext={() => onNext(style)} onBack={onBack} />
    </Question>
  );
}

/* ---------- Voice ---------- */

export function VoiceStep({
  value,
  onNext,
  onBack,
}: {
  value: string;
  onNext: (voiceId: string) => void;
  onBack: () => void;
}) {
  const [voiceId, setVoiceId] = useState(value);
  const next = () => {
    stopVoiceSample();
    onNext(voiceId);
  };
  useEnter(next);
  return (
    <Question title="Who tells the story?" line="Play a few. You can pick another voice for any video.">
      <div className="max-w-[760px]">
        <VoiceRows
          id="ob-voice"
          value={{ provider: "kokoro", voiceId, speed: 1 }}
          onChange={(v) => setVoiceId(v.voiceId)}
          language="en"
          showSpeed={false}
        />
      </div>
      <Actions
        onNext={next}
        onBack={() => {
          stopVoiceSample();
          onBack();
        }}
      />
    </Question>
  );
}

/* ---------- First video ---------- */

export function FirstVideoStep({
  niche,
  landingTopic,
  seed,
  leaving,
  onPick,
  onOwn,
  onBack,
}: {
  niche?: string;
  landingTopic: string | null;
  seed: string;
  leaving: boolean;
  /** `idea`: it came from the idea bank (not the person's own topic). */
  onPick: (topic: string, idea: boolean) => void;
  onOwn: () => void;
  onBack: () => void;
}) {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const ideas = freshIdeas(niche, 5, {
    seed: `${seed}:${round}`,
    exclude: landingTopic ? [landingTopic] : [],
  });
  const match = nicheFor(niche);
  const items = [
    ...(landingTopic ? [{ topic: landingTopic, mine: true }] : []),
    ...ideas.map((topic) => ({ topic, mine: false })),
  ];

  const pick = (topic: string, mine: boolean) => {
    if (leaving) return;
    setPicked(topic);
    onPick(topic, !mine);
  };

  return (
    <Question
      title="Your first video."
      line={`${match ? (match.id === "what-if" ? "What if ideas" : `${match.label} ideas`) : "A few ideas to start with"}. Pick one and Strix opens it, ready to make.`}
      wide
    >
      <ol className="max-w-[980px]">
        <AnimatePresence mode="popLayout" initial={false}>
          {items.map((it, i) => {
            const chosen = picked === it.topic;
            const faded = picked !== null && !chosen;
            return (
              <motion.li
                key={`${round}:${it.topic}`}
                layout
                initial={{ opacity: 0, x: -18 }}
                animate={{ opacity: faded ? 0.25 : 1, x: 0 }}
                exit={{ opacity: 0, x: 18 }}
                transition={{ ...SPRING, delay: picked ? 0 : 0.05 + i * 0.05 }}
                className="border-t border-border/60 first:border-t-0"
              >
                <button
                  type="button"
                  disabled={leaving}
                  onClick={() => pick(it.topic, it.mine)}
                  className="group relative flex w-full items-baseline justify-between gap-6 py-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-4 focus-visible:ring-offset-background"
                >
                  <span className="min-w-0">
                    {it.mine && <span className="mb-1 block text-[14px] text-orange-ink">Your idea</span>}
                    <span
                      className={cn(
                        "display relative block text-[clamp(24px,2.4vw,34px)] leading-[1.12] transition-colors duration-200",
                        chosen ? "fire-text" : "text-foreground/85 group-hover:text-foreground",
                      )}
                    >
                      {it.topic}
                    </span>
                  </span>
                  <span className="shrink-0 text-[15px] text-muted-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                    <SwapText value={chosen ? "Opening" : "Make this"} />
                  </span>
                  <motion.span
                    aria-hidden
                    className="fire-bar absolute inset-x-0 -bottom-px h-[2px] origin-left rounded-full"
                    initial={false}
                    animate={{ scaleX: chosen ? 1 : 0 }}
                    transition={{ duration: 0.5, ease: EASE }}
                  />
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>

      <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 text-[16px]">
        <button
          type="button"
          disabled={leaving}
          onClick={() => setRound((r) => r + 1)}
          className="rounded-[8px] text-foreground/85 underline decoration-orange/50 underline-offset-[6px] outline-none transition-colors hover:text-foreground hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange"
        >
          More ideas
        </button>
        <button
          type="button"
          disabled={leaving}
          onClick={onOwn}
          className="rounded-[8px] text-foreground/85 underline decoration-orange/50 underline-offset-[6px] outline-none transition-colors hover:text-foreground hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange"
        >
          I&apos;ll write my own
        </button>
        <button
          type="button"
          disabled={leaving}
          onClick={onBack}
          className="rounded-[8px] text-muted-foreground underline decoration-ink/20 underline-offset-[6px] outline-none transition-colors hover:text-foreground hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange"
        >
          Back
        </button>
      </div>
    </Question>
  );
}
