"use client";

/**
 * /onboarding (docs/decisions/phase-5.md §4, SPEC §10 "fast first win"): full screen, one question
 * at a time in big display type, an orange line across the top for progress. Welcome → niche → weekly
 * goal → style → voice → first video. Each step is saved as it's answered, so a reload resumes; Back
 * always works. The last step opens Make with the topic and the answers filled in.
 */
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ONBOARDING_STEPS, type OnboardingAnswers, type OnboardingStep, type Style } from "@strix/shared";
import { firstName, track, useMe, useSaveOnboarding } from "@/lib/account";
import { StrixMark } from "@/components/shell/strix-mark";
import { Actions, Question } from "./parts";
import { FirstVideoStep, GoalStep, NicheStep, StyleStep, VoiceStep } from "./steps";

/** The steps a person sees ("done" is where they leave). */
const STEPS = ONBOARDING_STEPS.filter((s): s is Exclude<OnboardingStep, "done"> => s !== "done");
type Step = (typeof STEPS)[number];

const EASE = [0.22, 1, 0.36, 1] as const;

/** A topic typed on the landing page rides along through sign-up; kept for this tab in case of a reload. */
const TOPIC_KEY = "strix:landing-topic";

export interface Answers extends OnboardingAnswers {
  niche?: string;
  goalPerWeek?: number;
  style?: Style;
  voiceId?: string;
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
  const [landingTopic] = useState<string | null>(() => {
    const fromUrl = params.get("topic")?.trim();
    if (typeof window === "undefined") return fromUrl || null;
    if (fromUrl) {
      sessionStorage.setItem(TOPIC_KEY, fromUrl);
      return fromUrl;
    }
    return sessionStorage.getItem(TOPIC_KEY);
  });

  // Already onboarded (opened /onboarding again): Home.
  const doneOnArrival = useRef(saved === "done");
  useEffect(() => {
    if (doneOnArrival.current) router.replace("/home");
  }, [router]);

  const index = STEPS.indexOf(step);
  const progress = index / (STEPS.length - 1);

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
    setDir(STEPS.indexOf(next) > index ? 1 : -1);
    setStep(next);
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

  /** Leave onboarding: mark it done, then open Make (with a topic) or Home. */
  const finish = (to: { topic?: string; idea?: boolean } | "home") => {
    if (leaving) return;
    setLeaving(true);
    const a = answers;
    save.mutate(
      { step: "done", answers: a },
      {
        onSettled: () => {
          sessionStorage.removeItem(TOPIC_KEY);
          if (to === "home") {
            router.push("/home");
            return;
          }
          const q = new URLSearchParams();
          if (to.topic) q.set("topic", to.topic);
          if (a.style) q.set("style", a.style);
          if (a.voiceId) q.set("voice", a.voiceId);
          router.push(`/new?${q.toString()}`);
        },
      },
    );
    if (to !== "home" && to.topic && to.idea)
      track("idea_used", { topic: to.topic, niche: a.niche ?? null, from: "onboarding" });
  };

  const name = firstName(me.data);

  const content = (() => {
    switch (step) {
      case "welcome":
        return (
          <Question
            title={name ? `Hi ${name}. Let's make your first video.` : "Let's make your first video."}
            line={
              landingTopic ? (
                <>
                  Four quick choices, then your idea, <span className="text-foreground">{landingTopic}</span>,
                  is ready to make.
                </>
              ) : (
                "Four quick choices, then Strix starts drawing."
              )
            }
          >
            <Actions onNext={() => forward()} nextLabel="Start" />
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

  return (
    <div className="relative min-h-dvh">
      {/* Progress: an orange line across the top. */}
      <div className="fixed inset-x-0 top-0 z-30 h-[3px] bg-ink/[0.06]" aria-hidden>
        <motion.div
          className="fire-bar h-full origin-left rounded-r-full"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: Math.max(0.03, progress) }}
          transition={{ type: "spring", stiffness: 120, damping: 24 }}
        />
      </div>
      <p className="sr-only" aria-live="polite">
        Step {index + 1} of {STEPS.length}
      </p>

      <header className="relative z-20 mx-auto flex max-w-[1280px] items-center justify-between px-6 pt-8 sm:px-12">
        <span className="flex items-center gap-2.5">
          <StrixMark className="size-8" />
          <span className="display text-[18px]">Strix</span>
        </span>
        <AnimatePresence initial={false}>
          {step !== "welcome" && step !== "first-video" && (
            <motion.button
              key="skip"
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => finish("home")}
              className="rounded-[8px] text-[14px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange"
            >
              Skip for now
            </motion.button>
          )}
        </AnimatePresence>
      </header>

      <main className="relative z-10 mx-auto max-w-[1280px] px-6 pt-[11vh] pb-24 sm:px-12">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.section
            key={step}
            custom={dir}
            variants={{
              enter: (d: number) => ({ opacity: 0, y: d * 36, filter: "blur(10px)" }),
              center: { opacity: 1, y: 0, filter: "blur(0px)" },
              exit: (d: number) => ({ opacity: 0, y: d * -28, filter: "blur(8px)" }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.36, ease: EASE }}
            aria-label={`Step ${index + 1} of ${STEPS.length}`}
          >
            {content}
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
              className="mt-10 max-w-[60ch] text-[14px] text-orange-ink"
            >
              That step didn&apos;t save. Your answers are kept here and go with the next one.
            </motion.p>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
