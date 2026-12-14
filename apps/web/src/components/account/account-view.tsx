"use client";

/**
 * /account (docs/decisions/phase-5.md §3): the plan in big type beside what it's using, the billing
 * period, Upgrade on Free, and on Premium the test subscription with a cancel flow that offers to keep
 * it first, asks why (optional), and cancels at the end of the period. Then the YouTube channels Strix
 * posts to (phase-5.md §7), and sign out at the foot.
 */
import { Suspense, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { PLANS, type MeResponse } from "@strix/shared";
import { formatDate, useCancelSubscription, useMe, useResumeSubscription } from "@/lib/account";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { AutoHeight } from "@/components/channels/auto-height";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { errorText } from "@/components/editor/video-utils";
import { YouTubeSection } from "@/components/youtube/youtube-section";
import { Page } from "@/components/shell/page-header";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
const SOFT = { type: "spring", stiffness: 260, damping: 30 } as const;

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 18, filter: "blur(8px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } },
  transition: { delay, duration: 0.7, ease: EASE },
});

const QUIET =
  "rounded-[8px] text-[15px] text-muted-foreground underline decoration-ink/20 underline-offset-[5px] outline-none transition-colors hover:text-foreground hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange disabled:opacity-60";
const OUTLINE =
  "inline-flex h-12 items-center rounded-[14px] bg-card px-6 text-[15px] font-medium text-foreground shadow-[0_1px_2px_rgb(11_20_48/0.05)] ring-1 ring-border outline-none transition-[box-shadow] duration-200 hover:ring-orange/50 focus-visible:ring-2 focus-visible:ring-orange disabled:opacity-60";

export function AccountView() {
  const me = useMe();

  return (
    <Page title="Account" description="Your plan, what it's using, and the YouTube channels Strix posts to.">
      {me.data ? (
        <>
          <PlanSection me={me.data} />
          {/* It reads ?youtube= (back from Google), which needs a Suspense boundary on a static page. */}
          <Suspense fallback={null}>
            <YouTubeSection />
          </Suspense>
          <SignOut email={me.data.user.email} />
        </>
      ) : me.isError ? (
        <p role="alert" className="max-w-[60ch] text-[16px] text-destructive">
          Couldn&apos;t load your account. {errorText(me.error)}
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" aria-busy="true" aria-label="Loading">
          <div className="h-24 w-64 skeleton rounded-[16px] bg-sand" />
          <div className="h-40 skeleton rounded-[16px] bg-sand/70" />
        </div>
      )}
    </Page>
  );
}

/* ---------- The plan ---------- */

function PlanSection({ me }: { me: MeResponse }) {
  const upgrade = useUpgrade();
  const u = me.usage;
  const sub = me.subscription;
  const premium = u.plan === "premium";
  const cancelling = premium && sub?.status === "cancelling";

  return (
    <motion.section
      {...rise(0.18)}
      aria-labelledby="plan-name"
      className="paper grid gap-x-16 gap-y-10 rounded-[28px] p-7 sm:p-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
    >
      <div>
        <p className="text-[15px] text-muted-foreground">Your plan</p>
        <h2 id="plan-name" className="mt-1 leading-none">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={u.plan}
              initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -20, filter: "blur(8px)" }}
              transition={SOFT}
              className={cn(
                "display inline-block pb-2 text-[clamp(44px,4.6vw,64px)]",
                premium ? "fire-text" : "text-foreground",
              )}
            >
              {PLANS[u.plan].label}
            </motion.span>
          </AnimatePresence>
        </h2>
        <p className="mt-2 max-w-[34ch] text-[16px] text-pretty text-muted-foreground">
          {PLANS[u.plan].pitch}
        </p>
      </div>

      <div className="min-w-0">
        <Meter
          label="Videos"
          used={u.videosUsed}
          limit={u.videosLimit}
          words={
            u.videosLimit === null
              ? `${u.videosUsed} made`
              : u.period === "lifetime"
                ? `${u.videosUsed} of ${u.videosLimit} used`
                : `${u.videosUsed} of ${u.videosLimit} this month`
          }
        />
        <Meter
          label="Channels"
          used={u.channelsUsed}
          limit={u.channelsLimit}
          words={
            u.channelsLimit === null
              ? `${u.channelsUsed}, no limit`
              : `${u.channelsUsed} of ${u.channelsLimit}`
          }
          thin
        />

        <div className="mt-8 text-[16px] text-muted-foreground">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={`${u.plan}:${sub?.status ?? "none"}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE }}
            >
              {!premium ? (
                <>Free counts {u.videosLimit} videos in total, and they carry the Strix watermark.</>
              ) : cancelling && sub ? (
                <>
                  <span className="text-foreground">Premium until {formatDate(sub.periodEnd)}.</span> Then
                  this account moves to Free.
                </>
              ) : sub ? (
                <>
                  Renews on <span className="text-foreground">{formatDate(sub.periodEnd)}</span>, billed{" "}
                  {sub.interval === "year" ? "yearly" : "monthly"} at ${PLANS.premium.price[sub.interval]}.
                </>
              ) : (
                <>Premium, with no billing on this computer.</>
              )}
            </motion.p>
          </AnimatePresence>
          {premium && sub?.provider === "test" && (
            <p className="mt-1">A test subscription. No payment is taken.</p>
          )}
        </div>

        <AutoHeight className="mt-8">
          {!premium ? (
            <motion.button
              type="button"
              onClick={() => upgrade.open("upgrade", { from: "account" })}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              className="fire display h-14 rounded-[16px] px-9 text-[19px] outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-4 focus-visible:ring-offset-background"
            >
              Upgrade
            </motion.button>
          ) : cancelling ? (
            <ResumeButton />
          ) : sub ? (
            <CancelFlow me={me} />
          ) : null}
        </AutoHeight>
      </div>
    </motion.section>
  );
}

/** A thick orange bar for what's used; "no limit" shows a calm full-width line instead. */
function Meter({
  label,
  used,
  limit,
  words,
  thin,
}: {
  label: string;
  used: number;
  limit: number | null;
  words: string;
  thin?: boolean;
}) {
  const share = limit === null ? null : limit === 0 ? 1 : Math.min(1, used / limit);
  const full = share !== null && share >= 1;
  return (
    <div className={cn(thin ? "mt-7" : "")}>
      <div className="flex items-baseline justify-between gap-6">
        <span className={cn("text-muted-foreground", thin ? "text-[15px]" : "text-[16px]")}>{label}</span>
        <span
          className={cn(
            "tabular-nums",
            thin ? "text-[15px]" : "display text-[24px]",
            full ? "text-orange-ink" : "text-foreground",
          )}
        >
          <SwapText value={words} />
        </span>
      </div>
      <div
        className={cn("relative mt-3 overflow-hidden rounded-full bg-sand", thin ? "h-[4px]" : "h-[10px]")}
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit ?? used}
        aria-valuenow={used}
        aria-valuetext={words}
      >
        {share !== null && (
          <motion.div
            className="fire-bar absolute inset-y-0 left-0 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(share * 100, used > 0 ? 3 : 0)}%` }}
            transition={{ ...SOFT, delay: 0.35 }}
          />
        )}
      </div>
    </div>
  );
}

function ResumeButton() {
  const resume = useResumeSubscription();
  return (
    <div>
      <motion.button
        type="button"
        onClick={() => resume.mutate()}
        disabled={resume.isPending}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        transition={SPRING}
        className="fire display h-14 rounded-[16px] px-9 text-[19px] outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-4 focus-visible:ring-offset-background disabled:opacity-80"
      >
        <SwapText value={resume.isPending ? "Resuming" : "Resume Premium"} />
      </motion.button>
      <InlineError message={resume.isError ? `Couldn't resume. ${errorText(resume.error)}` : null} />
    </div>
  );
}

/* ---------- Cancelling: keep it first, then why, then cancel at period end ---------- */

const REASONS = [
  "It costs too much",
  "I'm not making videos right now",
  "Something I need is missing",
  "The videos aren't what I want",
  "Something else",
];

type CancelStep = "closed" | "offer" | "reason";

function CancelFlow({ me }: { me: MeResponse }) {
  const upgrade = useUpgrade();
  const cancel = useCancelSubscription();
  const [step, setStep] = useState<CancelStep>("closed");
  const [reason, setReason] = useState<string | null>(null);
  const [detail, setDetail] = useState("");
  const sub = me.subscription;
  if (!sub) return null;
  const monthly = sub.interval === "month";
  const yearlySaving = PLANS.premium.price.month * 12 - PLANS.premium.price.year;

  const confirm = () => {
    const text = [reason, detail.trim()].filter(Boolean).join(": ").slice(0, 500);
    cancel.mutate(text || undefined, { onSuccess: () => setStep("closed") });
  };

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {step === "closed" ? (
        <motion.div
          key="closed"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="flex flex-wrap items-center gap-x-7 gap-y-3"
        >
          {monthly && (
            <button
              type="button"
              className={OUTLINE}
              onClick={() => upgrade.checkout("year", { from: "account" })}
            >
              Switch to yearly, 2 months free
            </button>
          )}
          <button type="button" className={QUIET} onClick={() => setStep("offer")}>
            Cancel Premium
          </button>
        </motion.div>
      ) : step === "offer" ? (
        <motion.div
          key="offer"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={SOFT}
          className="ember-edge rounded-[22px] bg-sand/55 p-7"
        >
          <h3 className="display text-[28px] leading-tight">Before you go</h3>
          <p className="mt-2 max-w-[52ch] text-[16px] text-pretty text-muted-foreground">
            {monthly
              ? `Yearly is $${PLANS.premium.price.year}, two months free: $${yearlySaving} less than paying monthly. Or keep Premium as it is.`
              : "Premium stays until the end of this period either way. Keep it, and nothing changes."}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3">
            {monthly && (
              <motion.button
                type="button"
                onClick={() => {
                  setStep("closed");
                  upgrade.checkout("year", { from: "cancel-offer" });
                }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={SPRING}
                className="fire display h-12 rounded-[14px] px-6 text-[17px] outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-4 focus-visible:ring-offset-card"
              >
                Switch to yearly
              </motion.button>
            )}
            <button
              type="button"
              className={monthly ? OUTLINE : cn(OUTLINE, "fire ring-0")}
              onClick={() => setStep("closed")}
            >
              Keep Premium
            </button>
            <button type="button" className={QUIET} onClick={() => setStep("reason")}>
              Continue to cancel
            </button>
          </div>
        </motion.div>
      ) : (
        <motion.div
          key="reason"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={SOFT}
          className="rounded-[22px] bg-sand/55 p-7"
        >
          <h3 className="display text-[28px] leading-tight">What made you cancel?</h3>
          <p className="mt-2 text-[15px] text-muted-foreground">Optional. It helps us make Strix better.</p>
          <div role="radiogroup" aria-label="Reason" className="mt-5 flex flex-wrap gap-2">
            {REASONS.map((r) => {
              const on = reason === r;
              return (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setReason(on ? null : r)}
                  className={cn(
                    "relative h-10 rounded-full px-4 text-[14px] ring-1 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-orange",
                    on
                      ? "text-foreground ring-transparent"
                      : "bg-card text-muted-foreground ring-border hover:text-foreground",
                  )}
                >
                  {on && (
                    <motion.span
                      layoutId="cancel-reason"
                      className="absolute inset-0 rounded-full bg-orange-soft ring-1 ring-orange/50"
                      transition={SPRING}
                    />
                  )}
                  <span className="relative">{r}</span>
                </button>
              );
            })}
          </div>
          <label htmlFor="cancel-detail" className="sr-only">
            Anything else
          </label>
          <textarea
            id="cancel-detail"
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            maxLength={400}
            rows={2}
            placeholder="Anything else (optional)"
            className="mt-5 w-full resize-none rounded-[12px] bg-card px-3.5 py-3 text-[15px] text-foreground ring-1 ring-border outline-none placeholder:text-muted-foreground/60 focus:ring-2 focus:ring-orange/60"
          />
          <InlineError message={cancel.isError ? `Couldn't cancel. ${errorText(cancel.error)}` : null} />
          <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3">
            <button
              type="button"
              onClick={confirm}
              disabled={cancel.isPending}
              className="inline-flex h-12 items-center rounded-[14px] px-6 text-[15px] text-destructive ring-1 ring-destructive/50 outline-none transition-colors hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-destructive disabled:opacity-60"
            >
              <SwapText value={cancel.isPending ? "Cancelling" : "Cancel at period end"} />
            </button>
            <button
              type="button"
              className={QUIET}
              onClick={() => setStep("closed")}
              disabled={cancel.isPending}
            >
              Keep Premium
            </button>
          </div>
          <p className="mt-4 text-[14px] text-muted-foreground">
            Premium stays until {formatDate(sub.periodEnd)}. You can resume any time before then.
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function InlineError({ message }: { message: string | null }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.p
          role="alert"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.22, ease: EASE }}
          className="overflow-clip pt-3 text-[14px] text-destructive"
        >
          {message}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

/* ---------- Sign out ---------- */

function SignOut({ email }: { email: string }) {
  const qc = useQueryClient();
  const [state, setState] = useState<"idle" | "pending" | "error">("idle");
  const signOut = async () => {
    setState("pending");
    try {
      const res = await authClient.signOut();
      if (res.error) throw new Error(res.error.message);
      qc.clear();
      window.location.assign("/");
    } catch {
      setState("error");
    }
  };
  return (
    <motion.section
      {...rise(0.3)}
      aria-label="Sign out"
      className="mt-12 flex flex-wrap items-center justify-between gap-6 px-1"
    >
      <p className="text-[16px] text-muted-foreground">
        Signed in as <span className="text-foreground">{email}</span>.
      </p>
      <div className="flex items-center gap-5">
        <AnimatePresence initial={false}>
          {state === "error" && (
            <motion.span
              role="alert"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="text-[14px] text-destructive"
            >
              Couldn&apos;t sign out. Try again.
            </motion.span>
          )}
        </AnimatePresence>
        <button type="button" onClick={signOut} disabled={state === "pending"} className={OUTLINE}>
          <SwapText value={state === "pending" ? "Signing out" : "Sign out"} />
        </button>
      </div>
    </motion.section>
  );
}
