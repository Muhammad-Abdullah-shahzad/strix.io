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
import { Actions, QUIET, Question, SECONDARY } from "./parts";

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
    <Question
      title="What's your channel about?"
      line="Strix keeps fresh video ideas ready for it. Pick the closest one, or say it in your own words."
    >
      <div role="radiogroup" aria-label="Niche" className="flex flex-wrap gap-2">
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
                "relative h-10 rounded-full px-4 text-[14.5px] font-medium ring-1 outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-orange",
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

      <div className="mt-7 max-w-[520px]">
        <label htmlFor="ob-niche-own" className="mb-1.5 block text-[13.5px] font-semibold text-foreground">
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
          placeholder="Woodworking, chess openings, a SaaS for dentists…"
          className="h-12 w-full rounded-[14px] border border-input bg-white px-4 text-[15.5px] text-foreground outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground/55 hover:border-ink/25 focus:border-orange focus:ring-4 focus:ring-orange/15"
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
    <Question
      title="How many videos a week?"
      line="Your weekly goal. Analytics keeps count, and the calendar plans around it."
    >
      <div
        role="radiogroup"
        aria-label="Videos a week"
        className="flex flex-wrap items-end gap-2"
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
              className={cn(
                "group relative grid h-[92px] w-[72px] place-items-center rounded-[18px] ring-1 outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-orange",
                on ? "bg-orange-soft/60 ring-orange/30" : "bg-white ring-border hover:ring-orange/35",
              )}
            >
              <motion.span
                className={cn(
                  "display leading-none",
                  on ? "fire-text" : "text-muted-foreground group-hover:text-foreground",
                )}
                animate={{ fontSize: on ? "52px" : "36px" }}
                transition={SPRING}
              >
                {n === 7 ? "7+" : n}
              </motion.span>
              {on && (
                <motion.span
                  layoutId="onboarding-goal"
                  aria-hidden
                  className="absolute bottom-2 left-1/2 -ml-4 h-[3px] w-8 rounded-full bg-orange"
                  transition={SPRING}
                />
              )}
            </motion.button>
          );
        })}
      </div>
      <p className="mt-5 text-[16px] font-medium text-foreground/85" aria-live="polite">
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
    <Question
      title="Pick a look"
      line="The style your videos are drawn in. Any video can use another one later."
    >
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
      <div className="mt-3 min-h-7 text-[14.5px] text-muted-foreground">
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
    <Question
      title="Who tells the story?"
      line="Play a few and pick the narrator. Any video can use another voice."
    >
      <div>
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
      title="Your first video"
      line={`${match ? (match.id === "what-if" ? "What if ideas" : `${match.label} ideas`) : "A few ideas to start with"}. Pick one and Strix opens it, ready to make.`}
    >
      <ol className="grid gap-1.5">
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
              >
                <button
                  type="button"
                  disabled={leaving}
                  onClick={() => pick(it.topic, it.mine)}
                  className={cn(
                    "group relative flex w-full items-center justify-between gap-6 rounded-[16px] px-5 py-4 text-left ring-1 outline-none transition-[background-color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-orange",
                    chosen ? "bg-[#f3f7ff] ring-orange/40" : "bg-white ring-border hover:bg-sand/50",
                  )}
                >
                  <span className="min-w-0">
                    {it.mine && (
                      <span className="mb-0.5 block text-[12.5px] font-semibold text-orange-ink">
                        Your idea
                      </span>
                    )}
                    <span
                      className={cn(
                        "relative block text-[16.5px] leading-snug font-semibold transition-colors duration-200",
                        chosen ? "text-orange-ink" : "text-foreground/85 group-hover:text-foreground",
                      )}
                    >
                      {it.topic}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-3 py-1 text-[13px] font-semibold text-orange-ink transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100",
                      chosen ? "bg-orange-soft opacity-100" : "opacity-0 max-sm:hidden",
                    )}
                  >
                    <SwapText value={chosen ? "Opening" : "Make this"} />
                  </span>
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>

      <Actions
        onBack={leaving ? undefined : onBack}
        extra={
          <>
            <button type="button" disabled={leaving} onClick={() => setRound((r) => r + 1)} className={QUIET}>
              More ideas
            </button>
            <button type="button" disabled={leaving} onClick={onOwn} className={SECONDARY}>
              I&apos;ll write my own
            </button>
          </>
        }
      />
    </Question>
  );
}
