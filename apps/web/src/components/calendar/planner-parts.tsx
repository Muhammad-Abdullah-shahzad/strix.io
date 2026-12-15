"use client";

/**
 * The calendar planner's pieces: the big field and what Strix read on the product's page, and the row of
 * style cards. The step-by-step box in product-planner.tsx puts them together.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  autoPlanStyles,
  planAllowsStyle,
  type Format,
  type PlanId,
  type PlanStyles,
  type ProductBrief,
  type Style,
} from "@strix/shared";
import { api, assetUrl, qk } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProductPreview } from "@/components/new-video/product-source";
import { PremiumMark } from "@/components/upgrade/premium-mark";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { STYLE_CHOICES, styleLabel } from "./calendar-model";

export const EASE = [0.22, 1, 0.36, 1] as const;

export const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** "Auto", "Cartoon story" or "3 styles". */
export function stylesWord(value: PlanStyles): string {
  if (value === "auto") return "Auto";
  return value.length === 1 ? styleLabel(value[0]!) : `${value.length} styles`;
}

/** Height-and-fade in/out, so the rows below glide instead of jumping. */
export function Reveal({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
      animate={
        reduced ? { opacity: 1 } : { opacity: 1, height: "auto", transitionEnd: { overflow: "visible" } }
      }
      exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0, overflow: "hidden" }}
      transition={{ duration: 0.38, ease: EASE }}
      style={{ overflow: "hidden" }}
    >
      {children}
    </motion.div>
  );
}

/**
 * The big field, dashed like a drop zone while empty: its edge says what is happening (reading glows,
 * read is solid, a problem is red).
 */
export function BigField({
  state,
  children,
}: {
  state: "idle" | "reading" | "ready" | "error";
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative flex h-[72px] items-center overflow-hidden rounded-[20px] border-[1.5px] bg-[#f7f9ff] transition-[border-color,box-shadow,background-color] duration-300 focus-within:border-solid focus-within:bg-white sm:h-[84px]",
        state === "error"
          ? "border-destructive"
          : state === "ready"
            ? "border-orange/70 bg-white"
            : state === "reading"
              ? "border-orange/50 bg-white"
              : "border-dashed border-[#c5d2ee] focus-within:border-orange focus-within:shadow-[0_0_0_4px_rgb(35_80_255/0.12)] hover:border-orange/50",
      )}
    >
      {children}
      {state === "reading" && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left bg-orange"
          initial={{ scaleX: 0.05, opacity: 0.9 }}
          animate={{ scaleX: [0.05, 0.7, 0.92], opacity: 1 }}
          transition={{ duration: 3.2, ease: "easeOut" }}
        />
      )}
    </div>
  );
}

/** Right end of the field: what Strix is doing with the link, in words. */
export function ReadState({ preview, badLink }: { preview: ProductPreview; badLink: boolean }) {
  const word = badLink
    ? null
    : preview.status === "reading"
      ? "Reading the page"
      : preview.status === "ready"
        ? hostOf(preview.brief.finalUrl)
        : null;
  return (
    <span className="mr-4 hidden shrink-0 sm:block">
      <AnimatePresence mode="wait" initial={false}>
        {word && (
          <motion.span
            key={word}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -6 }}
            transition={{ duration: 0.22, ease: EASE }}
            className={cn(
              "inline-flex h-8 items-center rounded-full px-3 text-[12.5px] font-semibold",
              preview.status === "ready" ? "bg-orange/10 text-orange-ink" : "text-muted-foreground",
            )}
          >
            {preview.status === "ready" ? `Read ${word}` : word}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/** What Strix found on the page: picture, name, price, the line under it, and what it does. */
export function BriefStrip({ brief }: { brief: ProductBrief }) {
  const picture = brief.images[0];
  const features = brief.features.slice(0, 4);
  return (
    <Reveal>
      <div className="flex flex-col gap-3 pt-3 md:flex-row md:items-center">
        <div className="flex min-w-0 items-center gap-3 md:max-w-[44%] md:flex-none">
          {picture ? (
            <img
              src={assetUrl(picture.src) ?? ""}
              alt={picture.alt ?? ""}
              className="size-12 shrink-0 rounded-[12px] border border-border bg-white object-cover"
            />
          ) : (
            <span
              aria-hidden
              className="grid size-12 shrink-0 place-items-center rounded-[12px] text-[19px] font-bold text-white"
              style={{ background: brief.brandColor ?? "var(--orange)" }}
            >
              {brief.name.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="flex items-baseline gap-2">
              <span className="display truncate text-[17px] leading-tight text-foreground">{brief.name}</span>
              {brief.price && (
                <span className="shrink-0 text-[13px] font-semibold text-orange-ink tabular-nums">
                  {brief.price}
                </span>
              )}
            </p>
            <p className="mt-0.5 line-clamp-1 text-[12.5px] leading-snug text-muted-foreground">
              {brief.tagline ?? brief.summary}
            </p>
          </div>
        </div>
        {features.length > 0 && (
          <ol aria-label="What it does" className="flex min-w-0 flex-1 flex-wrap gap-1.5 md:justify-end">
            {features.map((f, i) => (
              <motion.li
                key={`${i}-${f.title}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.1 + i * 0.05, ease: EASE }}
                title={f.detail ?? undefined}
                className="max-w-[240px] truncate rounded-full bg-[#eef3ff] px-3 py-1.5 text-[12.5px] font-medium text-foreground"
              >
                {f.title}
              </motion.li>
            ))}
            {brief.features.length > features.length && (
              <li className="px-1 py-1.5 text-[12.5px] text-muted-foreground tabular-nums">
                +{brief.features.length - features.length} more
              </li>
            )}
          </ol>
        )}
      </div>
    </Reveal>
  );
}

/** The strip's own shape while the page is read. */
export function ReadingStrip() {
  return (
    <Reveal>
      <div role="status" aria-label="Reading the product's page" className="flex items-center gap-3 pt-3">
        <Skeleton className="size-12 shrink-0 rounded-[12px]" />
        <div className="w-[min(320px,50%)]">
          <Skeleton className="h-4 w-[70%] rounded-full" />
          <Skeleton className="mt-2 h-3 w-full rounded-full" />
        </div>
        <div className="ml-auto hidden gap-1.5 md:flex">
          {[90, 120, 104, 80].map((w, i) => (
            <Skeleton key={i} className="h-[30px] rounded-full" style={{ width: w }} />
          ))}
        </div>
      </div>
    </Reveal>
  );
}

/**
 * The styles as a row of 9:16 cards: Auto first (Strix mixes the styles your plan makes that suit the
 * format), then every style with its own still; hovering a card plays its preview. Picking styles turns
 * Auto off; un-picking the last one turns it back on. A style the plan can't make opens the upgrade popup.
 */
export function StyleRow({
  value,
  onChange,
  plan,
  format,
  disabled,
}: {
  value: PlanStyles;
  onChange: (v: PlanStyles) => void;
  plan: PlanId;
  format: Format;
  disabled?: boolean;
}) {
  const upgrade = useUpgrade();
  const cards = useQuery({ queryKey: qk.styles, queryFn: api.styles, staleTime: 10 * 60_000 });
  const auto = value === "auto";
  const mixed = autoPlanStyles(plan, format);
  const card = (s: Style) => cards.data?.find((c) => c.id === s);

  const toggle = (s: Style) => {
    if (!planAllowsStyle(plan, s)) {
      upgrade.open("locked-style", { style: s, from: "calendar" });
      return;
    }
    const cur = auto ? [] : value;
    const next = cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s];
    onChange(next.length ? STYLE_CHOICES.filter((x) => next.includes(x)) : "auto");
  };

  return (
    <ul
      aria-label="Styles"
      className="-mx-1 mt-3 flex gap-2.5 overflow-x-auto px-1 pt-1 pb-2 [scrollbar-width:thin]"
    >
      <li className="shrink-0">
        <StyleButton
          on={auto}
          disabled={disabled}
          label="Auto"
          sub={`${mixed.length} styles mixed`}
          onClick={() => onChange("auto")}
          index={0}
        >
          <span className="grid size-full grid-cols-2 grid-rows-2 gap-px bg-white">
            {mixed.slice(0, 4).map((s) => {
              const src = assetUrl(card(s)?.stillUrl);
              return src ? (
                <img key={s} src={src} alt="" loading="lazy" className="size-full object-cover" />
              ) : (
                <span key={s} className="bg-sand" />
              );
            })}
          </span>
        </StyleButton>
      </li>
      {STYLE_CHOICES.map((s, i) => {
        const c = card(s);
        const locked = !planAllowsStyle(plan, s);
        return (
          <li key={s} className="shrink-0">
            <StyleButton
              on={!auto && value.includes(s)}
              disabled={disabled}
              label={styleLabel(s)}
              sub={
                c?.bestFor === "long"
                  ? "Best for long videos"
                  : c?.bestFor === "short"
                    ? "Best for Shorts"
                    : null
              }
              locked={locked}
              still={assetUrl(c?.stillUrl)}
              preview={assetUrl(c?.previewUrl)}
              loading={cards.isPending}
              onClick={() => toggle(s)}
              index={i + 1}
            />
          </li>
        );
      })}
    </ul>
  );
}

function StyleButton({
  on,
  disabled,
  label,
  sub,
  locked,
  still,
  preview,
  loading,
  onClick,
  index,
  children,
}: {
  on: boolean;
  disabled?: boolean;
  label: string;
  sub?: string | null;
  locked?: boolean;
  still?: string | null;
  preview?: string | null;
  loading?: boolean;
  onClick: () => void;
  index: number;
  children?: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const [hover, setHover] = useState(false);
  return (
    <motion.button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => setHover(false)}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: Math.min(index * 0.035, 0.4), ease: EASE }}
      whileTap={reduced ? undefined : { scale: 0.97 }}
      className="group block w-[104px] text-left outline-none disabled:opacity-60 sm:w-[112px]"
    >
      <span
        className={cn(
          "relative block aspect-[9/16] overflow-hidden rounded-[14px] bg-sand ring-1 transition-[box-shadow,transform] duration-200 group-hover:-translate-y-0.5 group-focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.35)]",
          on ? "shadow-[0_0_0_2.5px_var(--orange)] ring-transparent" : "ring-border",
        )}
      >
        {children ??
          (loading ? (
            <Skeleton className="absolute inset-0 rounded-none" />
          ) : still ? (
            <img src={still} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
          ) : null)}
        {preview && hover && !reduced && (
          <video
            src={preview}
            muted
            autoPlay
            loop
            playsInline
            aria-hidden
            tabIndex={-1}
            className="absolute inset-0 size-full object-cover"
          />
        )}
        <AnimatePresence>
          {on && (
            <motion.span
              aria-hidden
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={{ type: "spring", stiffness: 520, damping: 30 }}
              className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-orange shadow-[0_0_0_2px_white]"
            >
              <svg
                viewBox="0 0 12 12"
                className="size-[11px]"
                fill="none"
                stroke="#fff"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m2.5 6.2 2.3 2.3 4.7-5" />
              </svg>
            </motion.span>
          )}
        </AnimatePresence>
        {locked && <PremiumMark className="absolute top-1.5 left-1.5" />}
      </span>
      <span
        className={cn(
          "mt-1.5 block truncate text-[12.5px] leading-tight font-semibold",
          on ? "text-orange-ink" : "text-foreground",
        )}
      >
        {label}
      </span>
      {sub && <span className="block truncate text-[11px] leading-tight text-muted-foreground">{sub}</span>}
    </motion.button>
  );
}
