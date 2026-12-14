/**
 * Pricing (Landing v2 §7): three cards, Free, Premium yearly in the middle ("Most popular", two months
 * free) and Premium monthly. Every number and feature comes from PLANS (@strix/shared); nothing is
 * hard-coded. Server-rendered; the middle card's "2 months free" shines (React Bits ShinyText). Each card
 * carries a WebGL liquid wave (LiquidWave) in its lower half, higher and brighter on the featured card.
 */
import { PLANS } from "@strix/shared";
import ShinyText from "@/components/reactbits/ShinyText";
import { cn } from "@/lib/utils";
import { FireLink, PaperLink } from "./buttons";
import { LiquidWave } from "./liquid-wave";
import { SectionHead } from "./section-head";

const free = PLANS.free;
const premium = PLANS.premium;
/** How many months the yearly price saves, from the plan's own prices. */
const monthsFree = Math.max(0, Math.round((premium.price.month * 12 - premium.price.year) / premium.price.month));

interface Card {
  key: string;
  name: string;
  pitch: string;
  price: number;
  per: string;
  note?: string;
  features: readonly string[];
  cta: React.ReactNode;
  featured?: boolean;
}

const CARDS: Card[] = [
  {
    key: "free",
    name: free.label,
    pitch: free.pitch,
    price: free.price.month,
    per: "forever",
    note: "No card needed.",
    features: free.features,
    cta: <PaperLink href="/signup" className="w-full justify-center">Start free</PaperLink>,
  },
  {
    key: "year",
    name: `${premium.label} yearly`,
    pitch: premium.pitch,
    price: premium.price.year,
    per: "a year",
    note: `$${Math.round(premium.price.year / 12)} a month, billed yearly.`,
    features: premium.features,
    cta: <FireLink href="/signup?plan=premium" className="w-full justify-between">Go Premium</FireLink>,
    featured: true,
  },
  {
    key: "month",
    name: `${premium.label} monthly`,
    pitch: premium.pitch,
    price: premium.price.month,
    per: "a month",
    note: "Cancel any time.",
    features: premium.features,
    cta: <PaperLink href="/signup?plan=premium" className="w-full justify-center">Go monthly</PaperLink>,
  },
];

export function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="relative isolate mx-auto max-w-[1240px] px-5 py-20 sm:px-8 sm:py-28">
      <SectionHead id="pricing-title" lead="Free to start." hot="Premium" tail="to grow." aside="Make your first videos free. Upgrade when you post every week." />
      <ul className="mt-12 grid gap-4 sm:mt-16 lg:grid-cols-3 lg:items-center lg:gap-5">
        {CARDS.map((c, i) => (
          <li key={c.key} data-reveal style={{ "--d": `${[120, 0, 220][i]}ms` } as React.CSSProperties} className={cn(c.featured && "lg:order-none", i === 1 && "order-first lg:order-none")}>
            <PlanCard card={c} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function PlanCard({ card: c }: { card: Card }) {
  return (
    <article
      aria-labelledby={`plan-${c.key}`}
      className={cn(
        "relative isolate flex flex-col overflow-hidden rounded-[30px] border p-7 sm:p-8",
        c.featured
          ? "mk-dark mk-panel border-[rgb(255_255_255/14%)] shadow-[0_40px_80px_-36px_rgb(8_32_88/70%)] lg:py-11"
          : "border-border bg-card shadow-[var(--shadow-card)]",
      )}
    >
      <LiquidWave tone={c.featured ? "dark" : "light"} level={c.featured ? 0.42 : 0.3} strength={c.featured ? 1 : 0.8} />
      <div className="flex items-center justify-between gap-3">
        <h3 id={`plan-${c.key}`} className="display text-[24px]">
          {c.name}
        </h3>
        {c.featured && <p className="text-[14px] font-semibold text-orange-ink">Most popular</p>}
      </div>
      <p className="mt-2 text-[15px] text-muted-foreground">{c.pitch}</p>
      <p className="mt-7 flex items-end gap-2.5">
        <span className="poster text-[clamp(64px,6vw,88px)] leading-[0.8]">${c.price}</span>
        <span className="pb-1 text-[15px] text-muted-foreground">{c.per}</span>
      </p>
      <p className="mt-3 min-h-[1.5em] text-[14px]">
        {c.featured && monthsFree > 0 && (
          <span className="mr-2 font-semibold">
            <ShinyText text={`${monthsFree} months free`} color="#86b4ff" shineColor="#ffffff" speed={2.8} delay={1.2} />
          </span>
        )}
        <span className="text-muted-foreground">{c.note}</span>
      </p>
      <ul className="mt-6 grid gap-2.5 border-t border-border pt-6">
        {c.features.map((f) => (
          <li key={f} className="flex items-center gap-3 text-[15px]">
            <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", c.key === "free" ? "bg-primary/35" : "bg-primary")} />
            {f}
          </li>
        ))}
      </ul>
      <div className="mt-8">{c.cta}</div>
    </article>
  );
}
