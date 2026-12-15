"use client";

/**
 * /onboarding (docs/decisions/phase-5.md §4, SPEC §10 "fast first win"): a set-up wizard on the white half
 * of the split screen (the app shell draws the frame, auth/split-frame.tsx). A compact bar of six segments
 * shows where you are; a step already passed opens again from its segment. Welcome → niche → weekly goal →
 * style → voice → first video, then the plan (Free or Premium, skippable) unless the account is already on
 * Premium. Each step is saved as it's answered, so a reload resumes; Back always works. Leaving opens Make
 * with the topic and the answers filled in.
 */
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ONBOARDING_STEPS,
  STYLE_INFO,
  type OnboardingAnswers,
  type OnboardingStep,
  type Style,
} from "@strix/shared";
import { firstName, track, useMe, useSaveOnboarding } from "@/lib/account";
import { api, qk } from "@/lib/api";
import { NICHES } from "@/lib/ideas";
import { SampleShortsRow } from "@/components/samples/sample-shorts";
import { voiceNameOf } from "@/components/voice-picker";
import { Actions, Question } from "./parts";
import { PlanStep } from "./plan-step";
import { FirstVideoStep, GoalStep, NicheStep, StyleStep, VoiceStep } from "./steps";

/** The steps a person sees ("done" is where they leave). */
const STEPS = ONBOARDING_STEPS.filter((s): s is Exclude<OnboardingStep, "done"> => s !== "done");
type Step = (typeof STEPS)[number];

const EASE = [0.22, 1, 0.36, 1] as const;

/** Each step's name in the step bar. */
const NAMES: Record<Step, string> = {
  welcome: "Welcome",
  niche: "Your channel",
  goal: "Weekly goal",
  style: "Look",
  voice: "Voice",
  "first-video": "First video",
};

/** A topic typed on the landing page rides along through sign-up; kept for this tab in case of a reload. */
const TOPIC_KEY = "strix:landing-topic";

export interface Answers extends OnboardingAnswers {
  niche?: string;
  goalPerWeek?: number;
  style?: Style;
  voiceId?: string;
}

/** Where onboarding leaves to: Make's address, and the idea-bank topic picked (for its event). */
interface Exit {
  url: string;
  idea?: string;
}

const DEFAULTS = { goalPerWeek: 3, style: "cartoon-story" as Style, voiceId: "af_heart", language: "en" };

export function OnboardingFlow() {
  const router = useRouter();
  const params = useSearchParams();
  const me = useMe();
  const save = useSaveOnboarding();

  const saved = me.data?.user.onboardingStep;
  const [step, setStep] = useState<Step>(() => (saved && saved !== "done" ? saved : "welcome"));
  const [dir, setDir] = useState(1);
  const [answers, setAnswers] = useState<Answers>(() => ({
    ...DEFAULTS,
    ...(me.data?.user.onboarding ?? {}),
  }));
  const [saveError, setSaveError] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** Set once the steps are through: the plan is showing, and this is where it leads. */
  const [exit, setExit] = useState<Exit | null>(null);
  const [landingTopic] = useState<string | null>(() => {
    const fromUrl = params.get("topic")?.trim();
    if (typeof window === "undefined") return fromUrl || null;
    if (fromUrl) {
      sessionStorage.setItem(TOPIC_KEY, fromUrl);
      return fromUrl;
    }
    return sessionStorage.getItem(TOPIC_KEY);
  });

  // Already onboarded (opened /onboarding again): where the app opens, New video.
  const doneOnArrival = useRef(saved === "done");
  useEffect(() => {
    if (doneOnArrival.current) router.replace("/new");
  }, [router]);

  const index = STEPS.indexOf(step);
  const reduced = useReducedMotion();
  const voices = useQuery({ queryKey: qk.voices, queryFn: api.voices, staleTime: 5 * 60_000 });

  const persist = (next: OnboardingStep, a: Answers) => {
    setSaveError(false);
    save.mutate(
      { step: next, answers: a },
      {
        onError: () => setSaveError(true),
      },
    );
  };

  const go = (next: Step, patch: Partial<Answers> = {}) => {
    const a = { ...answers, ...patch };
    setAnswers(a);
    setDir(STEPS.indexOf(next) > index && !exit ? 1 : -1);
    setStep(next);
    setExit(null);
    window.scrollTo({ top: 0 });
    if (STEPS.indexOf(next) > index) persist(next, a);
  };
  const forward = (patch: Partial<Answers> = {}) => {
    const next = STEPS[index + 1];
    if (next) go(next, patch);
  };
  const back = () => {
    const prev = STEPS[index - 1];
    if (prev) go(prev);
  };

  /** The steps are through: show the plan, or leave straight away for someone already on Premium. */
  const finish = (to: { topic?: string; idea?: boolean } | "home") => {
    if (leaving) return;
    const q = new URLSearchParams();
    if (to !== "home") {
      if (to.topic) q.set("topic", to.topic);
      if (answers.style) q.set("style", answers.style);
      if (answers.voiceId) q.set("voice", answers.voiceId);
    }
    const next: Exit = {
      url: to === "home" ? "/new" : `/new?${q.toString()}`,
      idea: to !== "home" && to.idea ? to.topic : undefined,
    };
    if (me.data?.usage.plan === "premium") {
      leave(next);
      return;
    }
    setDir(1);
    setExit(next);
    window.scrollTo({ top: 0 });
    track("paywall_viewed", { reason: "upgrade", from: "onboarding" });
  };

  /** Leave onboarding: mark it done, then open Make. */
  const leave = (to: Exit) => {
    if (leaving) return;
    setLeaving(true);
    const a = answers;
    save.mutate(
      { step: "done", answers: a },
      {
        onSettled: () => {
          sessionStorage.removeItem(TOPIC_KEY);
          router.push(to.url);
        },
      },
    );
    if (to.idea) track("idea_used", { topic: to.idea, niche: a.niche ?? null, from: "onboarding" });
  };

  const name = firstName(me.data);

  /** What was answered at a step, for its segment's label. */
  const answerOf = (s: Step): string | null => {
    switch (s) {
      case "niche":
        return answers.niche ? (NICHES.find((n) => n.id === answers.niche)?.label ?? answers.niche) : null;
      case "goal":
        return answers.goalPerWeek ? `${answers.goalPerWeek >= 7 ? "7+" : answers.goalPerWeek} a week` : null;
      case "style":
        return answers.style ? STYLE_INFO[answers.style].label : null;
      case "voice":
        return answers.voiceId ? voiceNameOf(answers.voiceId, voices.data) : null;
      default:
        return null;
    }
  };

  const content = (() => {
    switch (step) {
      case "welcome":
        return (
          <Question
            title={name ? `Welcome to Strix, ${name}` : "Welcome to Strix"}
            line={
              landingTopic ? (
                <>
                  Four quick choices about your channel, then your idea,{" "}
                  <span className="font-medium text-foreground">{landingTopic}</span>, is ready to make.
                </>
              ) : (
                "Four quick choices about your channel, then your first video is ready to make. It takes about a minute."
              )
            }
          >
            <SampleShortsRow className="max-w-[600px]" />
            <Actions onNext={() => forward()} nextLabel="Get started" />
          </Question>
        );
      case "niche":
        return <NicheStep value={answers.niche} onNext={(niche) => forward({ niche })} onBack={back} />;
      case "goal":
        return (
          <GoalStep
            value={answers.goalPerWeek ?? DEFAULTS.goalPerWeek}
            onNext={(goalPerWeek) => forward({ goalPerWeek })}
            onBack={back}
          />
        );
      case "style":
        return (
          <StyleStep
            value={answers.style ?? DEFAULTS.style}
            onNext={(style) => forward({ style })}
            onBack={back}
          />
        );
      case "voice":
        return (
          <VoiceStep
            value={answers.voiceId ?? DEFAULTS.voiceId}
            onNext={(voiceId) => forward({ voiceId, language: "en" })}
            onBack={back}
          />
        );
      case "first-video":
        return (
          <FirstVideoStep
            niche={answers.niche}
            landingTopic={landingTopic}
            seed={me.data?.user.id ?? "strix"}
            leaving={leaving}
            onPick={(topic, idea) => finish({ topic, idea })}
            onOwn={() => finish({})}
            onBack={back}
          />
        );
    }
  })();

  const place = exit ? "Your plan" : NAMES[step];
  const canSkip = !exit && step !== "welcome" && step !== "first-video";

  return (
    <div className="mx-auto w-full max-w-[600px]">
      <p className="sr-only" aria-live="polite">
        {exit ? "Last step: Your plan" : `Step ${index + 1} of ${STEPS.length}: ${NAMES[step]}`}
      </p>

      {/* Where you are: one segment per step; a passed one opens that step again. */}
      <motion.nav
        aria-label="Set-up steps"
        className="mb-9 flex items-end gap-6"
        initial={{ opacity: 0, y: reduced ? 0 : -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE }}
      >
        <div className="min-w-0 flex-1">
          <p className="mb-2.5 text-[13px] text-muted-foreground">
            {exit ? "Last step" : `Step ${index + 1} of ${STEPS.length}`}{" "}
            <span className="font-medium text-foreground">· {place}</span>
          </p>
          <ol className="flex gap-1.5">
            {STEPS.map((s, i) => {
              const done = exit ? true : i < index;
              const answer = done ? answerOf(s) : null;
              return (
                <li key={s} className="flex-1">
                  <button
                    type="button"
                    disabled={!done || leaving}
                    onClick={() => go(s)}
                    aria-current={!exit && i === index ? "step" : undefined}
                    aria-label={`${NAMES[s]}${answer ? `: ${answer}` : ""}${done ? ", change" : ""}`}
                    title={done ? `${NAMES[s]}${answer ? `: ${answer}` : ""}` : undefined}
                    className="group block w-full rounded-full py-2 outline-none focus-visible:ring-2 focus-visible:ring-orange disabled:cursor-default"
                  >
                    <span className="block h-1 overflow-hidden rounded-full bg-ink/10">
                      <motion.span
                        className="block h-full origin-left bg-orange transition-opacity group-enabled:group-hover:opacity-70"
                        initial={false}
                        animate={{ scaleX: done || i === index ? 1 : 0 }}
                        transition={{ duration: 0.4, ease: EASE }}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        <AnimatePresence initial={false}>
          {canSkip && (
            <motion.button
              key="skip"
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => finish("home")}
              className="-mr-3 shrink-0 rounded-full px-3 py-1.5 text-[14px] font-medium text-muted-foreground outline-none transition-colors hover:bg-sand hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange"
            >
              Skip for now
            </motion.button>
          )}
        </AnimatePresence>
      </motion.nav>

      <AnimatePresence mode="wait" initial={false} custom={dir}>
        <motion.section
          key={exit ? "plan" : step}
          custom={dir}
          variants={{
            enter: (d: number) => ({ opacity: 0, x: reduced ? 0 : d * 36, filter: "blur(8px)" }),
            center: { opacity: 1, x: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } },
            exit: (d: number) => ({ opacity: 0, x: reduced ? 0 : d * -28, filter: "blur(6px)" }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.34, ease: EASE }}
          aria-label={exit ? "Your plan" : `Step ${index + 1} of ${STEPS.length}: ${NAMES[step]}`}
          className="flex flex-col"
        >
          {exit ? (
            <PlanStep
              leaving={leaving}
              suggestPremium={params.get("plan") === "premium"}
              onContinue={() => leave(exit)}
              onBack={() => {
                setDir(-1);
                setExit(null);
              }}
            />
          ) : (
            content
          )}
        </motion.section>
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {saveError && (
          <motion.p
            role="status"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="mt-5 max-w-[60ch] text-[14px] text-orange-ink"
          >
            That step didn&apos;t save. Your answers are kept here and go with the next one.
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
