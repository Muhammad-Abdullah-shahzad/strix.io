"use client";

/**
 * Pricing, read from PLANS (packages/shared/src/plans.ts), the one source of truth for labels, prices
 * and features. Yearly is chosen first; switching rolls the price to the other one (React Bits
 * CountUp). The cards carry an ember spotlight that follows the pointer (React Bits SpotlightCard).
 */
import { useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PLANS, type BillingInterval } from "@strix/shared";
import CountUp from "@/components/reactbits/CountUp";
import ShinyText from "@/components/reactbits/ShinyText";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import { cn } from "@/lib/utils";
import { FireLink } from "./fire-link";
import { SectionTitle } from "./section-title";

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
const EASE = [0.22, 1, 0.36, 1] as const;

const free = PLANS.free;
const premium = PLANS.premium;
/** Months the yearly price saves, from the prices themselves (two months, per SPEC §10). */
const monthsFree = Math.round((premium.price.month * 12 - premium.price.year) / premium.price.month);
const MONTH_WORDS = ["no months", "1 month", "2 months", "3 months", "4 months"];

const CARD_STYLE = {
  "--spotlight-card-surface": "#1c1512",
  "--spotlight-card-border": "rgba(255,180,140,.12)",
  "--spotlight-card-shadow": "0 40px 90px -50px rgba(0,0,0,.9)",
} as CSSProperties;

export function Pricing() {
  const [interval, setBilling] = useState<BillingInterval>("year");
  const price = premium.price[interval];

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="relative mx-auto max-w-[1100px] px-5 py-24 sm:px-8 sm:py-36">
      <SectionTitle id="pricing-title" text="Free to start. Premium to run a channel." align="center" className="mx-auto max-w-[18ch] text-center" />

      <div className="mt-10 flex justify-center">
        <div role="radiogroup" aria-label="Billing" className="relative flex gap-1 rounded-full bg-card p-1 ring-1 ring-border">
          {(["year", "month"] as const).map((id) => {
            const on = interval === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                onClick={() => setBilling(id)}
                onKeyDown={(e) => {
                  if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) {
                    e.preventDefault();
                    const next = id === "year" ? "month" : "year";
                    setBilling(next);
                    (e.currentTarget.parentElement?.querySelector(`[data-id="${next}"]`) as HTMLButtonElement | null)?.focus();
                  }
                }}
                data-id={id}
                className="relative flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] focus-visible:outline-2 focus-visible:outline-glow"
              >
                {on && <motion.span layoutId="mk-billing" className="absolute inset-0 rounded-full bg-raised ring-1 ring-[rgba(255,160,100,.25)]" transition={SPRING} />}
                <span className={cn("relative transition-colors", on ? "text-foreground" : "text-muted-foreground")}>{id === "year" ? "Yearly" : "Monthly"}</span>
                {id === "year" && monthsFree > 0 && (
                  <span className="relative text-[13px] font-medium">
                    <ShinyText text={`${MONTH_WORDS[monthsFree] ?? `${monthsFree} months`} free`} color="#ffc24b" shineColor="#fff4d6" trigger="view" speed={1.6} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-2 md:gap-5">
        <SpotlightCard
          spotlightColor="#ff8a2b"
          intensity={0.08}
          borderGlow={0.35}
          className="flex flex-col rounded-[28px] p-7 sm:p-9"
          style={CARD_STYLE}
        >
          <h3 className="display text-[28px] leading-none">{free.label}</h3>
          <p className="mt-3 text-[16px] text-muted-foreground">{free.pitch}</p>
          <p className="mt-8 flex items-baseline gap-2">
            <span className="display text-[64px] leading-none tracking-[-0.04em]">${free.price.month}</span>
            <span className="text-[15px] text-muted-foreground">forever</span>
          </p>
          <Features items={free.features} />
          <div className="mt-auto pt-10">
            <FireLink href="/signup" size="md" variant="quiet" block>
              Start free
            </FireLink>
          </div>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor="#ff8a2b"
          intensity={0.16}
          borderGlow={0.7}
          className="ember-edge flex flex-col rounded-[28px] p-7 shadow-[0_50px_120px_-50px_rgba(255,77,26,.6)] sm:p-9"
          style={{ ...CARD_STYLE, "--spotlight-card-surface": "#221813" } as CSSProperties}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-[radial-gradient(80%_90%_at_50%_100%,rgba(255,77,26,.22),rgba(179,32,15,.08)_55%,transparent_80%)]"
          />
          <h3 className="display fire-text text-[28px] leading-none">{premium.label}</h3>
          <p className="mt-3 text-[16px] text-muted-foreground">{premium.pitch}</p>
          <p className="mt-8 flex items-baseline gap-2">
            <span className="display text-[64px] leading-none tracking-[-0.04em]" aria-hidden>
              <CountUp to={price} from={premium.price.year} prefix="$" mode="roll" easing="spring" duration={0.9} trigger="load" />
            </span>
            <span className="sr-only">
              ${price} {interval === "year" ? "a year" : "a month"}
            </span>
            <span aria-hidden className="relative inline-grid overflow-hidden text-[15px] text-muted-foreground">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={interval}
                  initial={{ y: "100%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: "-100%", opacity: 0 }}
                  transition={SPRING}
                >
                  {interval === "year" ? "a year" : "a month"}
                </motion.span>
              </AnimatePresence>
            </span>
          </p>
          <AnimatePresence initial={false}>
            {interval === "year" && (
              <motion.p
                key="per-month"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.26, ease: EASE }}
                className="overflow-hidden text-[14px] text-muted-foreground"
              >
                <span className="block pt-2">
                  ${Math.round(premium.price.year / 12)} a month, billed yearly
                </span>
              </motion.p>
            )}
          </AnimatePresence>
          <Features items={premium.features} hot />
          <div className="mt-auto pt-10">
            <FireLink href="/signup?plan=premium" size="md" block>
              Go Premium
            </FireLink>
          </div>
        </SpotlightCard>
      </div>
    </section>
  );
}

function Features({ items, hot = false }: { items: readonly string[]; hot?: boolean }) {
  return (
    <ul className="mt-8 grid gap-0 border-t border-border">
      {items.map((f, i) => (
        <motion.li
          key={f}
          className="flex items-center gap-3 border-b border-border py-3.5 text-[16px]"
          initial={{ opacity: 0, x: -10 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.6 }}
          transition={{ delay: i * 0.06, duration: 0.45, ease: EASE }}
        >
          <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", hot ? "bg-ember shadow-[0_0_10px_rgba(255,77,26,.8)]" : "bg-muted-foreground/60")} />
          {f}
        </motion.li>
      ))}
    </ul>
  );
}
