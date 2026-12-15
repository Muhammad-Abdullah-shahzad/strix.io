"use client";

/**
 * Calendar mode as a conversation (owner, 2026-12-15: "the month plan shows inside the same chat page").
 * What was sent is the first message; Strix answers with the planner's own steps, one question at a
 * time: it reads the page (or takes the theme), asks for the look, then for posting, and once the plan is
 * started the month fills in right here, with a way to the Calendar. An answer folds into a reply with
 * "Change", which takes the conversation back to that question.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CALENDAR_HREF,
  DAYS_SHOWN,
  addDays,
  byDate,
  dayWords,
  styleLabel,
  styleOf,
  timeWords,
} from "@/components/calendar/calendar-model";
import { PausedBanner } from "@/components/calendar/paused-banner";
import { BriefStrip, ReadingStrip, StyleRow, hostOf, stylesWord } from "@/components/calendar/planner-parts";
import { AutoUpload } from "@/components/calendar/product-planner";
import { problemOf, useLatestPlan } from "@/components/calendar/use-calendar";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { SwapText } from "@/components/motion/swap-text";
import { EngineOffline } from "./engine-offline";
import { EASE } from "./motion";
import type { PlannerSession } from "./use-planner-session";

type Step = "source" | "style" | "plan" | "sent";
const ORDER: readonly Step[] = ["source", "style", "plan", "sent"];
const reached = (step: Step, at: Step) => ORDER.indexOf(step) >= ORDER.indexOf(at);

const PRIMARY =
  "fire inline-flex h-10 shrink-0 items-center justify-center rounded-full px-5 text-[14px] font-semibold outline-none transition-[transform,filter,opacity] duration-200 hover:brightness-105 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange disabled:pointer-events-none disabled:opacity-45";
const QUIET =
  "inline-flex h-10 shrink-0 items-center rounded-full px-4 text-[13.5px] font-semibold text-foreground outline-none transition-colors hover:bg-sand focus-visible:ring-2 focus-visible:ring-ring";

/** A message sliding in: the person's from the right, Strix's from the left. */
function Message({
  from,
  children,
  className,
}: {
  from: "you" | "strix";
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.li
      layout={reduced ? false : "position"}
      initial={{ opacity: 0, x: reduced ? 0 : from === "you" ? 18 : -18, y: reduced ? 0 : 8 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      exit={{ opacity: 0, y: reduced ? 0 : -6, transition: { duration: 0.18 } }}
      transition={{ duration: 0.42, ease: EASE }}
      className={cn("flex", from === "you" ? "justify-end" : "justify-start", className)}
    >
      {from === "you" ? (
        <div className="max-w-[min(520px,85%)] rounded-[22px] rounded-br-[8px] bg-[#eef3ff] px-4 py-2.5 text-[15px] leading-snug text-foreground">
          {children}
        </div>
      ) : (
        <div className="flex w-full min-w-0 gap-3">
          <span
            aria-hidden
            className="fire mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold text-white"
          >
            S
          </span>
          <div className="min-w-0 flex-1 text-[15px] leading-relaxed text-foreground">{children}</div>
        </div>
      )}
    </motion.li>
  );
}

/** Strix is working on its answer: three dots that breathe (still under reduced motion). */
function Typing({ label }: { label: string }) {
  const reduced = useReducedMotion();
  return (
    <span role="status" aria-label={label} className="inline-flex h-6 items-center gap-1">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-1.5 rounded-full bg-foreground/40"
          animate={reduced ? undefined : { opacity: [0.3, 1, 0.3], y: [0, -2, 0] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </span>
  );
}

export function CalendarChat({ session }: { session: PlannerSession }) {
  const { source, view, calendar } = session;
  if (!source) return null;
  const sent = source.kind === "link" ? hostOf(source.url) : source.text;
  return (
    <ol aria-label="Planning the month" className="flex flex-col gap-6">
      <Message from="you">
        <span className="break-words">{sent}</span>
      </Message>
      {view ? (
        <Conversation key={source.id} session={session} />
      ) : calendar.isError ? (
        <Message from="strix">
          {session.offline ? (
            <EngineOffline onRetry={() => void calendar.refetch()} retrying={calendar.isFetching} />
          ) : (
            <>
              <p>The calendar didn&apos;t load: {(calendar.error as Error).message}</p>
              <button
                type="button"
                className={cn(QUIET, "mt-2 -ml-4")}
                onClick={() => void calendar.refetch()}
              >
                Try again
              </button>
            </>
          )}
        </Message>
      ) : (
        <Message from="strix">
          <Typing label="Loading the calendar" />
        </Message>
      )}
    </ol>
  );
}

function Conversation({ session }: { session: PlannerSession }) {
  const { flow, choices, preview, source } = session;
  const view = session.view!;
  const reduced = useReducedMotion();
  const [step, setStep] = useState<Step>("source");
  /** The person moved the conversation on (not Strix by itself): the keyboard follows to the new question. */
  const [acted, setActed] = useState(false);
  const end = useRef<HTMLLIElement>(null);
  const product = source?.kind === "link";

  const go = (next: Step) => {
    setActed(true);
    setStep(next);
  };

  // Once the page is read (or the theme is in), Strix asks for the look by itself, after a beat.
  const ready = product ? preview.status === "ready" : true;
  useEffect(() => {
    if (step !== "source" || !ready) return;
    const t = window.setTimeout(() => setStep("style"), product ? 1100 : 600);
    return () => window.clearTimeout(t);
  }, [step, ready, product]);

  // Each new message comes into view.
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "end" });
  }, [step, preview.status, reduced]);

  const s = flow.settings;
  const generate = () => {
    if (flow.generate()) go("sent");
  };

  return (
    <>
      {/* ----- What Strix made of it ----- */}
      <Message from="strix">
        {product ? (
          <div aria-live="polite">
            {preview.status === "ready" ? (
              <p>
                Got it. Here&apos;s what I read on{" "}
                <span className="font-semibold">{hostOf(preview.brief.finalUrl)}</span>.
              </p>
            ) : preview.status === "error" ? (
              <>
                <p role="alert" className="text-destructive">
                  {preview.message}
                </p>
                <p className="mt-1 text-[13.5px] text-muted-foreground">
                  {preview.retry ? (
                    <button
                      type="button"
                      onClick={preview.retry}
                      className="font-semibold text-foreground underline underline-offset-[3px]"
                    >
                      Try again
                    </button>
                  ) : null}
                  {preview.retry ? " or paste" : "Paste"} another link below.
                </p>
              </>
            ) : (
              <p className="flex items-center gap-2 text-muted-foreground">
                Reading the page <Typing label="Reading the page" />
              </p>
            )}
            <AnimatePresence initial={false} mode="popLayout">
              {preview.status === "reading" && <ReadingStrip key="reading" />}
              {preview.status === "ready" && <BriefStrip key={`b-${preview.url}`} brief={preview.brief} />}
            </AnimatePresence>
          </div>
        ) : (
          <p>
            A month around that theme. I&apos;ll write a different topic for each day
            {flow.niche ? `, for ${flow.niche}` : ""}.
          </p>
        )}
      </Message>

      {/* ----- The look ----- */}
      <AnimatePresence initial={false}>
        {reached(step, "style") && (
          <Message key="style-ask" from="strix">
            <p>
              {product && flow.brief
                ? `How should the videos about ${flow.brief.name} look?`
                : "How should they look?"}{" "}
              <span className="text-muted-foreground">Pick one, several, or let Auto mix them.</span>
            </p>
            <AnimatePresence initial={false}>
              {step === "style" && (
                <motion.div
                  key="styles"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  className="overflow-clip"
                >
                  <StyleRow
                    value={choices.styles}
                    onChange={choices.setStyles}
                    plan={flow.account}
                    format={flow.format}
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                    <p className="min-w-0 flex-1 basis-[220px] text-[13px] text-muted-foreground">
                      {flow.styleHint}
                    </p>
                    <FocusButton className={PRIMARY} focus={acted} onClick={() => go("plan")}>
                      Next
                    </FocusButton>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Message>
        )}
        {reached(step, "plan") && (
          <Message key="style-answer" from="you">
            <span className="flex items-center gap-3">
              {stylesWord(choices.styles)}
              {step !== "sent" && (
                <button
                  type="button"
                  aria-label="Change the look"
                  onClick={() => go("style")}
                  className="rounded-full px-2 py-0.5 text-[12.5px] font-semibold text-orange-ink outline-none transition-colors hover:bg-orange/10 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Change
                </button>
              )}
            </span>
          </Message>
        )}

        {/* ----- Posting, then the plan ----- */}
        {reached(step, "plan") && (
          <Message key="plan-ask" from="strix">
            <p>
              <span className="font-semibold">
                {flow.brief ? `A ${flow.span} of ${flow.brief.name}.` : `A ${flow.span} of videos.`}
              </span>{" "}
              {s
                ? `One video a day at ${timeWords(s.postTime)}. I write every topic, then make each video ahead of its day.`
                : "One video a day. I write every topic, then make each video ahead of its day."}
            </p>
            <div className="mt-3 rounded-[18px] bg-[#f6f8ff] p-3.5">
              <AutoUpload flow={flow} />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p
                role={flow.planHintTone === "error" ? "alert" : undefined}
                className={cn(
                  "min-w-0 flex-1 basis-[220px] text-[13px] leading-snug",
                  flow.planHintTone === "error" ? "font-medium text-destructive" : "text-muted-foreground",
                )}
              >
                {flow.planHint} <span className="text-muted-foreground">Days and angle are in Settings.</span>
              </p>
              <AnimatePresence initial={false}>
                {step === "plan" && (
                  <motion.span key="go" initial={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.96 }}>
                    <FocusButton
                      className={PRIMARY}
                      focus={acted}
                      onClick={generate}
                      disabled={flow.full || flow.busy}
                    >
                      <SwapText value={flow.generateLabel} />
                    </FocusButton>
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </Message>
        )}

        {/* ----- The month, right here ----- */}
        {step === "sent" && (
          <Message key="sent" from="you">
            {flow.generateLabel}
          </Message>
        )}
        {step === "sent" && (
          <Message key="month" from="strix">
            <MonthPreview session={session} />
          </Message>
        )}
      </AnimatePresence>

      {view.paused === "engine-only" && (
        <li>
          <PausedBanner paused={view.paused} onSettings={() => session.setSettingsOpen(true)} />
        </li>
      )}
      <li ref={end} aria-hidden className="h-px" />
    </>
  );
}

/**
 * The plan's days as a small month: the days being written show their skeleton, then each rises in with
 * its topic and style. "Open the Calendar" goes to the full month.
 */
function MonthPreview({ session }: { session: PlannerSession }) {
  const run = useLatestPlan();
  const reduced = useReducedMotion();
  const view = session.view!;
  const { today, todayGone, taken } = session;
  const request = run?.request;
  const planning = run?.status === "pending";
  const dates = useMemo(
    () =>
      request
        ? Array.from({ length: request.days ?? DAYS_SHOWN }, (_, i) => addDays(request.startDate, i)).filter(
            (d) => !(d === today && todayGone),
          )
        : [],
    [request, today, todayGone],
  );
  const writing = useMemo(
    () => new Set(planning && request ? dates.filter((d) => request.replace || !taken.has(d)) : []),
    [planning, request, dates, taken],
  );
  const days = byDate(view);
  const made = run?.status === "success" ? (run.made?.length ?? 0) : 0;
  const problem = run?.status === "error" ? (problemOf(run.error) ?? "The plan didn't go through.") : null;

  return (
    <div>
      <p aria-live="polite">
        <SwapText
          value={
            problem
              ? "The plan didn't go through."
              : planning
                ? `Writing ${writing.size} ${writing.size === 1 ? "topic" : "topics"}. The days fill in as they're done.`
                : `Done: ${made} ${made === 1 ? "day" : "days"} planned.`
          }
        />
      </p>
      {problem && (
        <p role="alert" className="mt-1 text-[13.5px] font-medium text-destructive">
          {problem}
        </p>
      )}
      {planning && (
        <span
          aria-hidden
          className="relative mt-2 block h-[3px] w-28 overflow-hidden rounded-full bg-orange/12"
        >
          <motion.span
            className="fire-bar absolute inset-y-0 w-1/3 rounded-full"
            animate={reduced ? { opacity: [0.5, 1, 0.5] } : { x: ["-100%", "300%"] }}
            transition={{ duration: 1.4, ease: "easeInOut", repeat: Infinity }}
          />
        </span>
      )}

      <ul
        aria-label="The planned days"
        className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-5"
      >
        {dates.map((date, i) => {
          const entry = days.get(date);
          const w = dayWords(date);
          return (
            <motion.li
              key={date}
              initial={{ opacity: 0, y: reduced ? 0 : 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: Math.min(i * 0.02, 0.5), ease: EASE }}
              className="min-h-[76px] rounded-[12px] bg-[#f6f8ff] px-2.5 py-2"
            >
              <p className="text-[11px] font-semibold text-muted-foreground">
                {w.short} {w.number}
              </p>
              <AnimatePresence mode="popLayout" initial={false}>
                {writing.has(date) ? (
                  <motion.div key="writing" exit={{ opacity: 0 }} className="mt-1.5">
                    <Skeleton className="h-2.5 w-full rounded-full" />
                    <Skeleton className="mt-1.5 h-2.5 w-2/3 rounded-full" />
                  </motion.div>
                ) : entry ? (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, y: reduced ? 0 : 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: EASE }}
                  >
                    <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-foreground">
                      {entry.topic}
                    </p>
                    <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground">
                      {styleLabel(styleOf(entry, view.settings))}
                    </p>
                  </motion.div>
                ) : (
                  <motion.p key="open" className="mt-0.5 text-[12px] text-muted-foreground/70">
                    Open
                  </motion.p>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link href={CALENDAR_HREF} className={PRIMARY}>
          Open the Calendar
        </Link>
        <button type="button" onClick={session.reset} className={QUIET}>
          Plan another
        </button>
      </div>
    </div>
  );
}

/** A button that takes the keyboard's focus when its question opens because the person moved on. */
function FocusButton({
  focus,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & { focus: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true });
  }, [focus]);
  return (
    <button ref={ref} type="button" className={className} {...props}>
      {children}
    </button>
  );
}
