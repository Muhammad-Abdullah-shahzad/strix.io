"use client";

/**
 * The plan, after the last onboarding step (skipped by someone already on Premium): Free beside Premium,
 * with the real prices and limits from PLANS. "Continue with Free" goes straight on. "Go Premium" opens the
 * app's one upgrade popup (its test checkout), and onboarding goes on once the account is on Premium;
 * closing the popup leaves this choice open.
 */
import { motion } from "motion/react";
import { PLANS, type PlanInfo } from "@strix/shared";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { Actions, PRIMARY, Question, SECONDARY } from "./parts";

const SPRING = { type: "spring", stiffness: 320, damping: 32 } as const;

const usd = (n: number) => `$${n}`;

/** Months the yearly price saves, rounded ("two months free"). */
const MONTHS_FREE = Math.round(
  (PLANS.premium.price.month * 12 - PLANS.premium.price.year) / PLANS.premium.price.month,
);
const MONTH_WORDS = ["", "one month", "two months", "three months"];

export function PlanStep({
  leaving,
  suggestPremium,
  onContinue,
  onBack,
}: {
  leaving: boolean;
  /** They came from the pricing card's Premium button (signup?plan=premium). */
  suggestPremium: boolean;
  /** On to Make, on either plan. */
  onContinue: () => void;
  onBack: () => void;
}) {
  const upgrade = useUpgrade();
  const free = PLANS.free;
  const premium = PLANS.premium;
  const yearly =
    MONTHS_FREE > 0
      ? `or ${usd(premium.price.year)} a year, ${MONTH_WORDS[MONTHS_FREE] ?? `${MONTHS_FREE} months`} free`
      : `or ${usd(premium.price.year)} a year`;

  return (
    <Question
      title="Choose your plan"
      line="Start free and upgrade whenever you like. Premium runs a whole channel."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <PlanCard
          plan={free}
          index={0}
          price={usd(free.price.month)}
          per="no card needed"
          note={free.pitch}
          action={
            <button type="button" disabled={leaving} onClick={onContinue} className={cn(SECONDARY, "w-full")}>
              <SwapText value={leaving ? "Opening Strix" : "Continue with Free"} />
            </button>
          }
        />
        <PlanCard
          plan={premium}
          index={1}
          dark
          picked={suggestPremium}
          price={usd(premium.price.month)}
          per="a month"
          note={yearly}
          action={
            <motion.button
              type="button"
              disabled={leaving}
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              onClick={() => upgrade.open("upgrade", { from: "onboarding", onUpgraded: onContinue })}
              className={cn(PRIMARY, "w-full focus-visible:ring-offset-ink")}
            >
              Go Premium
            </motion.button>
          }
        />
      </div>
      <Actions onBack={leaving ? undefined : onBack} />
    </Question>
  );
}

function PlanCard({
  plan,
  index,
  price,
  per,
  note,
  action,
  dark,
  picked,
}: {
  plan: PlanInfo;
  index: number;
  price: string;
  per: string;
  note: string;
  action: React.ReactNode;
  dark?: boolean;
  picked?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
      transition={{ ...SPRING, delay: 0.08 + index * 0.08 }}
      className={cn(
        "relative flex flex-col overflow-hidden rounded-[22px] p-6",
        dark
          ? "bg-ink text-on-ink shadow-[0_30px_60px_-30px_rgb(11_26_69/70%)]"
          : "bg-white ring-1 ring-border",
        picked && "ring-2 ring-orange ring-offset-2 ring-offset-white",
      )}
    >
      {dark && (
        // The brand blue rising from the foot of the Premium card.
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(70%_80%_at_50%_100%,rgb(35_80_255/38%),transparent)]"
        />
      )}
      <div className="relative flex items-center justify-between gap-3">
        <h2 className="display text-[22px] leading-none">{plan.label}</h2>
        {picked && (
          <span className="rounded-full bg-white/12 px-2.5 py-1 text-[12px] font-medium text-white">
            Your pick
          </span>
        )}
      </div>
      <p className="relative mt-4 flex items-baseline gap-1.5">
        <span className="display text-[40px] leading-none">{price}</span>
        <span className={cn("text-[14px]", dark ? "text-white/65" : "text-muted-foreground")}>{per}</span>
      </p>
      <p
        className={cn(
          "relative mt-2 text-[13.5px] leading-snug",
          dark ? "text-white/65" : "text-muted-foreground",
        )}
      >
        {note}
      </p>
      <ul className="relative mt-5 grid gap-2 text-[14.5px]">
        {plan.features.map((f, i) => (
          <motion.li
            key={f}
            className="flex items-baseline gap-2.5"
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...SPRING, delay: 0.2 + index * 0.08 + i * 0.04 }}
          >
            <span
              aria-hidden
              className={cn(
                "size-[5px] shrink-0 translate-y-[-2px] rounded-full",
                dark ? "bg-[#8aa6ff]" : "bg-orange",
              )}
            />
            {f}
          </motion.li>
        ))}
      </ul>
      <div className="relative mt-auto pt-7">{action}</div>
    </motion.div>
  );
}
