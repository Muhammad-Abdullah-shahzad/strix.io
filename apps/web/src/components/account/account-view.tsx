"use client";

/**
 * /account (docs/decisions/phase-5.md §3), as three white cards like Settings (owner, 2026-12-15: "fix
 * UI"): who you are with Sign out; the plan with what it's using, the billing period, Upgrade on Free,
 * and on Premium the test subscription with a cancel flow that offers to keep it first, asks why
 * (optional), and cancels at the end of the period; then the YouTube card from /channels.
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
import { YouTubeAccounts } from "@/components/channels/youtube-accounts";
import { Page } from "@/components/shell/page-header";
import { withBase } from "@/lib/base-path";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
const SOFT = { type: "spring", stiffness: 260, damping: 30 } as const;

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 18, filter: "blur(8px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } },
  transition: { delay, duration: 0.7, ease: EASE },
});

/** A quiet action: words in a pill that fills on hover, no underline. */
const QUIET =
  "inline-flex h-11 items-center rounded-full px-4 text-[14.5px] font-medium text-muted-foreground outline-none transition-colors hover:bg-sand/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange disabled:opacity-60";
const OUTLINE =
  "inline-flex h-11 items-center rounded-full bg-card px-5 text-[14.5px] font-semibold text-foreground shadow-[0_1px_2px_rgb(11_20_48/0.05)] ring-1 ring-border outline-none transition-[box-shadow,background-color] duration-200 hover:bg-sand/50 focus-visible:ring-2 focus-visible:ring-orange disabled:opacity-60";
/** The white card every part of the page sits on. */
const CARD = "rounded-[26px] bg-card p-6 shadow-card ring-1 ring-border sm:p-8";

export function AccountView() {
  const me = useMe();

  return (
    <Page
      width="narrow"
      title="Account"
      description="Who you are, your plan and what it's using, and the YouTube channels Strix posts to."
    >
      {me.data ? (
        <div className="grid gap-6">
          <Profile me={me.data} />
          <PlanSection me={me.data} />
          {/* It reads ?youtube= (back from Google), which needs a Suspense boundary on a static page. */}
          <Suspense fallback={null}>
            <motion.div {...rise(0.26)}>
              <YouTubeAccounts returnPath="/account" from="account" />
            </motion.div>
          </Suspense>
        </div>
      ) : me.isError ? (
        <p
          role="alert"
          className="max-w-[60ch] rounded-[20px] bg-destructive/5 px-6 py-5 text-[15px] text-destructive"
        >
          Couldn&apos;t load your account. {errorText(me.error)}
        </p>
      ) : (
        <div className="grid gap-6" aria-busy="true" aria-label="Loading your account">
          <div className={cn(CARD, "flex items-center gap-4")}>
            <span className="size-14 skeleton rounded-full bg-sand" />
            <span className="grid gap-2">
              <span className="h-5 w-40 skeleton rounded-md bg-sand" />
              <span className="h-4 w-56 skeleton rounded-md bg-sand/70" />
            </span>
          </div>
          <div className={cn(CARD, "grid gap-4")}>
            <span className="h-10 w-48 skeleton rounded-[10px] bg-sand" />
            <span className="grid gap-3 sm:grid-cols-2">
              <span className="h-24 skeleton rounded-[18px] bg-sand/70" />
              <span className="h-24 skeleton rounded-[18px] bg-sand/70" />
            </span>
          </div>
        </div>
      )}
    </Page>
  );
}

/* ---------- Who you are ---------- */

function Profile({ me }: { me: MeResponse }) {
  const name = me.user.name.trim() || me.user.email.split("@")[0] || me.user.email;
  const premium = me.usage.plan === "premium";
  return (
    <motion.section
      {...rise(0.12)}
      aria-labelledby="profile-name"
      className={cn(CARD, "flex flex-wrap items-center gap-x-5 gap-y-4")}
    >
      <span
        aria-hidden
        className="grid size-14 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#2350ff,#6d8bff)] text-[22px] font-semibold text-white shadow-[0_8px_20px_-10px_rgb(35_80_255/0.7)]"
      >
        {name.charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="profile-name" className="truncate text-[20px] leading-tight font-semibold text-foreground">
            {name}
          </h2>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[12px] font-semibold",
              premium ? "bg-orange text-white" : "bg-sand text-foreground/80",
            )}
          >
            {PLANS[me.usage.plan].label}
          </span>
        </div>
        <p className="mt-0.5 truncate text-[14.5px] text-muted-foreground">{me.user.email}</p>
        <p className="mt-0.5 text-[13px] text-muted-foreground/80">Joined {formatDate(me.user.createdAt)}</p>
      </div>
      <SignOut />
    </motion.section>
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
    <motion.section {...rise(0.18)} aria-labelledby="plan-name" className={CARD}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-muted-foreground">Your plan</p>
          <h2 id="plan-name" className="mt-1 leading-none">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={u.plan}
                initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -20, filter: "blur(8px)" }}
                transition={SOFT}
                className={cn(
                  "display inline-block pb-1 text-[clamp(36px,3.6vw,46px)]",
                  premium ? "fire-text" : "text-foreground",
                )}
              >
                {PLANS[u.plan].label}
              </motion.span>
            </AnimatePresence>
          </h2>
          <p className="mt-1 max-w-[40ch] text-[15px] text-pretty text-muted-foreground">
            {PLANS[u.plan].pitch}
          </p>
        </div>
        {premium && sub && (
          <p className="rounded-full bg-sand/70 px-3 py-1.5 text-[13px] font-medium text-foreground/80">
            {sub.interval === "year" ? "Yearly" : "Monthly"}, ${PLANS.premium.price[sub.interval]}
          </p>
        )}
      </div>

      <dl className="mt-6 grid gap-3 sm:grid-cols-2">
        <Meter
          label={u.period === "lifetime" ? "Videos" : "Videos this month"}
          used={u.videosUsed}
          limit={u.videosLimit}
          words={u.videosLimit === null ? `${u.videosUsed} made` : `${u.videosUsed} of ${u.videosLimit}`}
          note={
            u.videosLimit === null
              ? "No limit"
              : `${Math.max(0, u.videosLimit - u.videosUsed)} left${u.period === "lifetime" ? " in total" : ""}`
          }
        />
        <Meter
          label="Channels"
          used={u.channelsUsed}
          limit={u.channelsLimit}
          words={
            u.channelsLimit === null ? String(u.channelsUsed) : `${u.channelsUsed} of ${u.channelsLimit}`
          }
          note={
            u.channelsLimit === null
              ? "No limit on Premium"
              : `${Math.max(0, u.channelsLimit - u.channelsUsed)} left`
          }
        />
      </dl>

      <div className="mt-6 text-[14.5px] text-muted-foreground">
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
                <span className="text-foreground">Premium until {formatDate(sub.periodEnd)}.</span> Then this
                account moves to Free.
              </>
            ) : sub ? (
              <>
                Renews on <span className="font-medium text-foreground">{formatDate(sub.periodEnd)}</span>,
                billed {sub.interval === "year" ? "yearly" : "monthly"} at $
                {PLANS.premium.price[sub.interval]}.
              </>
            ) : (
              <>Premium, with no billing on this computer.</>
            )}
          </motion.p>
        </AnimatePresence>
        {premium && sub?.provider === "test" && (
          <p className="mt-0.5">A test subscription. No payment is taken.</p>
        )}
      </div>

      <AutoHeight className="mt-6">
        {!premium ? (
          <motion.button
            type="button"
            onClick={() => upgrade.open("upgrade", { from: "account" })}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            className="fire h-12 rounded-full px-7 text-[16px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-4 focus-visible:ring-offset-background"
          >
            Upgrade to Premium
          </motion.button>
        ) : cancelling ? (
          <ResumeButton />
        ) : sub ? (
          <CancelFlow me={me} />
        ) : null}
      </AutoHeight>
    </motion.section>
  );
}

/** What the plan is using, on a tinted tile: the count, a bar when there's a limit, and what's left. */
function Meter({
  label,
  used,
  limit,
  words,
  note,
}: {
  label: string;
  used: number;
  limit: number | null;
  words: string;
  note: string;
}) {
  const share = limit === null ? null : limit === 0 ? 1 : Math.min(1, used / limit);
  const full = share !== null && share >= 1;
  return (
    <div className="rounded-[18px] bg-[#f3f7ff] px-4 py-3.5">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="mt-1">
        <span
          className={cn(
            "display block text-[24px] leading-tight tabular-nums",
            full ? "text-orange-ink" : "text-foreground",
          )}
        >
          <SwapText value={words} />
        </span>
        {share !== null && (
          <span
            className="relative mt-2.5 block h-2 overflow-hidden rounded-full bg-white"
            role="meter"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={limit ?? used}
            aria-valuenow={used}
            aria-valuetext={words}
          >
            <motion.span
              className="fire-bar absolute inset-y-0 left-0 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(share * 100, used > 0 ? 3 : 0)}%` }}
              transition={{ ...SOFT, delay: 0.35 }}
            />
          </span>
        )}
        <span className="mt-2 block text-[13px] text-muted-foreground">{note}</span>
      </dd>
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
        className="fire h-12 rounded-full px-7 text-[16px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-4 focus-visible:ring-offset-background disabled:opacity-80"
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
          className="flex flex-wrap items-center gap-x-2 gap-y-3"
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
          className="rounded-[20px] bg-[#f3f7ff] p-6"
        >
          <h3 className="text-[20px] leading-tight font-semibold">Before you go</h3>
          <p className="mt-1.5 max-w-[52ch] text-[14.5px] text-pretty text-muted-foreground">
            {monthly
              ? `Yearly is $${PLANS.premium.price.year}, two months free: $${yearlySaving} less than paying monthly. Or keep Premium as it is.`
              : "Premium stays until the end of this period either way. Keep it, and nothing changes."}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-3">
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
                className="fire h-11 rounded-full px-6 text-[14.5px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-4 focus-visible:ring-offset-card"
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
          className="rounded-[20px] bg-[#f3f7ff] p-6"
        >
          <h3 className="text-[20px] leading-tight font-semibold">What made you cancel?</h3>
          <p className="mt-1.5 text-[14.5px] text-muted-foreground">
            Optional. It helps us make Strix better.
          </p>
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
          <div className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-3">
            <button
              type="button"
              onClick={confirm}
              disabled={cancel.isPending}
              className="inline-flex h-11 items-center rounded-full bg-card px-5 text-[14.5px] font-semibold text-destructive ring-1 ring-destructive/40 outline-none transition-colors hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-destructive disabled:opacity-60"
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

function SignOut() {
  const qc = useQueryClient();
  const [state, setState] = useState<"idle" | "pending" | "error">("idle");
  const signOut = async () => {
    setState("pending");
    try {
      const res = await authClient.signOut();
      if (res.error) throw new Error(res.error.message);
      qc.clear();
      window.location.assign(withBase("/"));
    } catch {
      setState("error");
    }
  };
  return (
    <div className="flex shrink-0 items-center gap-3 max-sm:w-full">
      <AnimatePresence initial={false}>
        {state === "error" && (
          <motion.span
            role="alert"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            className="text-[13.5px] text-destructive"
          >
            Couldn&apos;t sign out. Try again.
          </motion.span>
        )}
      </AnimatePresence>
      <button type="button" onClick={signOut} disabled={state === "pending"} className={OUTLINE}>
        <SwapText value={state === "pending" ? "Signing out" : "Sign out"} />
      </button>
    </div>
  );
}
