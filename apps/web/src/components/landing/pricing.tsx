/**
 * Pricing (after akai.run): "Simple pricing" over three plan cards: the free trial (the Free plan: a few
 * videos, no card), Premium billed monthly, and Premium billed yearly (featured, shown per month with what
 * it saves). Every price and feature comes from PLANS (@strix/shared); nothing is hard-coded.
 * Server-rendered.
 */
import Link from "next/link";
import { PLANS } from "@strix/shared";
import { cn } from "@/lib/utils";
import { Screen } from "./screen";
import { SplitChars } from "./split-chars";
import "./pricing.css";

const free = PLANS.free;
const premium = PLANS.premium;
/** How many months the yearly price saves, from the plan's own prices. */
const monthsFree = Math.max(
  0,
  Math.round((premium.price.month * 12 - premium.price.year) / premium.price.month),
);

interface Plan {
  key: string;
  name: string;
  pitch: string;
  price: number;
  per: string;
  note: string;
  features: readonly string[];
  href: string;
  cta: string;
  featured?: boolean;
}

/** Premium billed yearly, per month, rounded down to whole dollars. */
const yearlyPerMonth = Math.floor(premium.price.year / 12);
const yearlySaves = premium.price.month * 12 - premium.price.year;

const CARDS: Plan[] = [
  {
    key: "trial",
    name: "Free trial",
    pitch: free.pitch,
    price: free.price.month,
    per: "to start",
    note: "No card needed.",
    features: free.features,
    href: "/signup",
    cta: "Start free trial",
  },
  {
    key: "monthly",
    name: `${premium.label} monthly`,
    pitch: premium.pitch,
    price: premium.price.month,
    per: "a month",
    note: "Billed monthly. Stop any time.",
    features: premium.features,
    href: "/signup?plan=premium",
    cta: "Go monthly",
  },
  {
    key: "yearly",
    name: `${premium.label} yearly`,
    pitch: premium.pitch,
    price: yearlyPerMonth,
    per: "a month",
    note:
      monthsFree > 0
        ? `$${premium.price.year} billed yearly. ${monthsFree} months free, you save $${yearlySaves}.`
        : `$${premium.price.year} billed yearly.`,
    features: premium.features,
    href: "/signup?plan=premium",
    cta: "Go yearly",
    featured: true,
  },
];

export function Pricing() {
  return (
    <Screen id="pricing" label="pricing-title">
      <div className="mx-auto flex w-full max-w-[1180px] flex-col items-center">
        <p className="lp-mono lp-reveal">Pricing</p>
        <h2 id="pricing-title" className="lp-h2 lp-title lp-reveal mt-4 text-center">
          <SplitChars text="Simple pricing" />
        </h2>
        <ul className="lp-price-grid">
          {CARDS.map((c, i) => (
            <li
              key={c.key}
              className="lp-reveal flex"
              style={{ "--reveal-delay": `${0.15 + i * 0.12}s` } as React.CSSProperties}
            >
              <PlanCard plan={c} />
            </li>
          ))}
        </ul>
      </div>
    </Screen>
  );
}

function PlanCard({ plan: c }: { plan: Plan }) {
  return (
    <article
      aria-labelledby={`plan-${c.key}`}
      className={cn("lp-card lp-price-card", c.featured && "lp-price-featured")}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id={`plan-${c.key}`} className={cn("lp-mono", c.featured && "lp-accent")}>
          {c.name}
        </h3>
        {c.featured && <span className="lp-price-badge">Best value</span>}
      </div>
      <p className="lp-price-amount">
        <span>${c.price}</span>
        <span className="lp-price-per">{c.per}</span>
      </p>
      <p className="lp-price-pitch">{c.pitch}</p>
      <p className="lp-price-note">{c.note}</p>
      <ul className="lp-price-features">
        {c.features.map((f) => (
          <li key={f}>
            <svg viewBox="0 0 16 16" aria-hidden className="lp-price-check">
              <path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
            </svg>
            {f}
          </li>
        ))}
      </ul>
      <Link
        href={c.href}
        className={cn("lp-btn mt-auto w-full", c.featured ? "lp-btn-primary" : "lp-btn-ghost")}
      >
        {c.cta}
      </Link>
    </article>
  );
}
