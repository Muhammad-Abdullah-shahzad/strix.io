"use client";

/**
 * The plan's styles: "Auto" lets Strix rotate the styles the account can make that suit the format; "Pick"
 * lets the person choose which ones the days rotate through. Each style is its own still from the engine
 * (a skeleton until it arrives). A style the plan can't make opens the upgrade popup.
 */
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { autoPlanStyles, planAllowsStyle, type Format, type PlanId, type PlanStyles, type Style } from "@strix/shared";
import { api, assetUrl, qk } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { PremiumMark } from "@/components/upgrade/premium-mark";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { STYLE_CHOICES, styleLabel } from "./calendar-model";
import { Choice } from "./fields";

/** "Auto", "Cartoon story" or "3 styles". */
export function stylesWord(value: PlanStyles): string {
  if (value === "auto") return "Auto";
  return value.length === 1 ? styleLabel(value[0]!) : `${value.length} styles`;
}

export function StylePopover({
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
  const rotating = auto ? autoPlanStyles(plan, format) : value;
  const still = (s: Style) => assetUrl(cards.data?.find((c) => c.id === s)?.stillUrl);

  const toggle = (s: Style) => {
    if (!planAllowsStyle(plan, s)) {
      upgrade.open("locked-style", { style: s, from: "calendar" });
      return;
    }
    const cur = auto ? [] : value;
    const next = cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s];
    // At least one style stays picked.
    if (next.length) onChange(STYLE_CHOICES.filter((x) => next.includes(x)));
  };

  return (
    <Popover>
      <PopoverTrigger
        disabled={disabled}
        aria-label={`Styles: ${stylesWord(value)}`}
        className="flex h-9 min-w-0 flex-1 items-center justify-between gap-2 rounded-[10px] border border-input bg-white px-3 text-[13px] text-foreground outline-none transition-[border-color,box-shadow] duration-200 hover:border-orange/40 focus-visible:border-orange focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.18)] disabled:opacity-60 data-[state=open]:border-orange"
      >
        <span className="truncate">
          <span className="text-muted-foreground">Styles </span>
          <span className="font-semibold">{stylesWord(value)}</span>
        </span>
        <span aria-hidden className="size-[7px] shrink-0 -translate-y-[2px] rotate-45 border-r-[1.75px] border-b-[1.75px] border-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" side="top" sideOffset={8} className="w-[380px] rounded-[18px] border-border p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="display text-[16px] text-foreground">Styles for these days</p>
          <Choice<"auto" | "pick">
            name="plan-styles"
            label="How styles are chosen"
            value={auto ? "auto" : "pick"}
            options={[
              { value: "auto", label: "Auto" },
              { value: "pick", label: "Pick" },
            ]}
            onChange={(v) => onChange(v === "auto" ? "auto" : autoPlanStyles(plan, format).slice(0, 2))}
          />
        </div>
        <p className="mt-1.5 text-[12.5px] leading-snug text-muted-foreground">
          {auto
            ? `Strix rotates the ${rotating.length} styles lit below, the ones your plan makes that suit ${format === "short" ? "Shorts" : "long-form"}.`
            : "Pick one or more. The days take turns through them, never the same two days running."}
        </p>
        <ul className="mt-3 grid grid-cols-4 gap-2">
          {STYLE_CHOICES.map((s, i) => {
            const on = rotating.includes(s);
            const locked = !planAllowsStyle(plan, s);
            const src = still(s);
            return (
              <motion.li key={s} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.025, duration: 0.25 }}>
                <button
                  type="button"
                  aria-pressed={on}
                  disabled={auto && !locked}
                  onClick={() => toggle(s)}
                  className={cn(
                    "group relative block w-full overflow-hidden rounded-[10px] border text-left outline-none transition-[border-color,box-shadow,opacity] duration-200 focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.3)]",
                    on ? "border-orange shadow-[0_0_0_1.5px_var(--orange)]" : "border-border opacity-60 hover:opacity-100",
                    auto && !locked && "cursor-default",
                  )}
                >
                  <span className="relative block aspect-[4/5] bg-sand">
                    {cards.isPending ? (
                      <Skeleton className="absolute inset-0 rounded-none" />
                    ) : src ? (
                      <img src={src} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                    ) : null}
                    {on && (
                      <span aria-hidden className="absolute top-1 right-1 grid size-[18px] place-items-center rounded-full bg-orange">
                        <svg viewBox="0 0 12 12" className="size-[10px]" fill="none" stroke="#0b0b0c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m2.5 6.2 2.3 2.3 4.7-5" />
                        </svg>
                      </span>
                    )}
                  </span>
                  <span className="flex min-h-[34px] items-center px-1.5 py-1 text-[11px] leading-[1.15] font-medium text-foreground">
                    {styleLabel(s)}
                  </span>
                  {locked && <PremiumMark className="absolute top-1 left-1" />}
                </button>
              </motion.li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
