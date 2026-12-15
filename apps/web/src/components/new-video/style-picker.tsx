"use client";

/**
 * The built styles as a strip of tall cards (a radiogroup: arrow keys move the choice).
 * Each card is a still frame; it plays its clip while hovered, focused or chosen.
 * Styles still being built are mentioned in one line, not shown as cards.
 */
import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { Format, Style, StyleCard } from "@strix/shared";
import { assetUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { PremiumMark } from "@/components/upgrade/premium-mark";
import { SPRING } from "./motion";
import { numberWord, worldColor } from "./style-words";

export interface StylePickerProps {
  styles: StyleCard[] | undefined;
  loading: boolean;
  value: Style;
  onChange: (style: Style) => void;
  format: Format;
  id?: string;
  describedBy?: string;
  invalid?: boolean;
  /** Styles the plan doesn't include: shown with a small "Premium" label; choosing one calls onLocked instead. */
  locked?: (style: Style) => boolean;
  onLocked?: (style: Style) => void;
  /** sm: small cards in rows (the settings column); lg: bigger cards (onboarding). */
  size?: "sm" | "md" | "lg";
}

/** sm: three to a row (the settings column); md and lg: one scrolling strip. */
const LAYOUT = {
  sm: "grid grid-cols-3 gap-2 pt-2 pb-1",
  md: "-mx-3 grid grid-flow-col auto-cols-[minmax(80px,104px)] gap-3 overflow-x-auto px-3 pt-3 pb-4",
  lg: "-mx-3 grid grid-flow-col auto-cols-[minmax(104px,148px)] gap-3 overflow-x-auto px-3 pt-3 pb-4",
} as const;

export function StylePicker({
  styles,
  loading,
  value,
  onChange,
  format,
  id,
  describedBy,
  invalid,
  locked = () => false,
  onLocked,
  size = "md",
}: StylePickerProps) {
  const refs = useRef(new Map<Style, HTMLButtonElement>());
  const built = (styles ?? []).filter((s) => s.built);
  const open = built.filter((s) => !locked(s.id));
  const coming = (styles ?? []).length - built.length;
  // If the chosen style isn't available, the first card takes the tab stop.
  const tabStop = open.some((s) => s.id === value) ? value : open[0]?.id;

  if (loading) {
    return (
      <div className={LAYOUT[size]} aria-label="Loading styles">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i}>
            <Skeleton className="aspect-[9/16] w-full rounded-[16px]" />
            <Skeleton className="mt-2.5 h-3.5 w-3/4" />
          </div>
        ))}
      </div>
    );
  }

  // Arrow keys move between the styles the plan includes; locked ones are their own tab stops.
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).getAttribute("role") !== "radio") return;
    const n = open.length;
    const i = Math.max(
      0,
      open.findIndex((s) => s.id === value),
    );
    const j =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? (i + 1) % n
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? (i - 1 + n) % n
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? n - 1
              : -1;
    const next = open[j];
    if (j < 0 || !next) return;
    e.preventDefault();
    onChange(next.id);
    refs.current.get(next.id)?.focus();
  };

  return (
    <div>
      <div
        id={id}
        role="radiogroup"
        aria-label="Style"
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        onKeyDown={onKey}
        className={LAYOUT[size]}
      >
        {built.map((card, i) => (
          <motion.div
            key={card.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.035, ...SPRING }}
          >
            <StyleOption
              card={card}
              format={format}
              small={size === "sm"}
              checked={card.id === value && !locked(card.id)}
              tabbable={card.id === tabStop}
              locked={locked(card.id)}
              onSelect={() => (locked(card.id) ? onLocked?.(card.id) : onChange(card.id))}
              nodeRef={(el) => {
                if (el) refs.current.set(card.id, el);
                else refs.current.delete(card.id);
              }}
            />
          </motion.div>
        ))}
      </div>
      {coming > 0 && (
        <p className={cn("mt-2 text-muted-foreground", size === "sm" ? "text-[12.5px]" : "text-[14px]")}>
          {numberWord(coming)} more {coming === 1 ? "style is" : "styles are"} on the way.
        </p>
      )}
    </div>
  );
}

function StyleOption({
  card,
  format,
  small,
  checked,
  tabbable,
  locked,
  onSelect,
  nodeRef,
}: {
  card: StyleCard;
  format: Format;
  small: boolean;
  checked: boolean;
  tabbable: boolean;
  locked: boolean;
  onSelect: () => void;
  nodeRef: (el: HTMLButtonElement | null) => void;
}) {
  const reduce = useReducedMotion();
  const [hot, setHot] = useState(false);
  const still = assetUrl(card.stillUrl);
  const clip = assetUrl(card.previewUrl);
  const playing = (hot || checked) && !reduce && !!clip;
  const fits = card.bestFor === "both" || card.bestFor === format;

  return (
    <button
      ref={nodeRef}
      type="button"
      role={locked ? undefined : "radio"}
      aria-checked={locked ? undefined : checked}
      aria-label={`${card.label}. ${locked ? "A Premium style, opens the upgrade. " : ""}${card.description}${fits ? "" : ` Best for ${card.bestFor === "short" ? "shorts" : "long videos"}.`}`}
      tabIndex={locked || tabbable ? 0 : -1}
      onClick={onSelect}
      onPointerEnter={() => setHot(true)}
      onPointerLeave={() => setHot(false)}
      onFocus={() => setHot(true)}
      onBlur={() => setHot(false)}
      className="group relative block w-full rounded-[16px] text-left outline-none"
    >
      <span className="relative block">
        <motion.span
          className="relative block overflow-hidden rounded-[16px] bg-raised ring-1 ring-border group-focus-visible:ring-2 group-focus-visible:ring-orange"
          style={{ aspectRatio: "9 / 16" }}
          initial={false}
          animate={{ opacity: checked || hot ? 1 : locked ? 0.42 : 0.6, y: hot && !checked ? -3 : 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          {still && <img src={still} alt="" className="absolute inset-0 size-full object-cover" />}
          {playing && (
            <video
              src={clip ?? undefined}
              poster={still ?? undefined}
              autoPlay
              muted
              loop
              playsInline
              aria-hidden
              tabIndex={-1}
              className="absolute inset-0 size-full object-cover"
            />
          )}
        </motion.span>
        {locked && <PremiumMark className="absolute top-2 left-2" />}
        {checked && (
          // One orange ring that slides from card to card as the choice changes.
          <motion.span
            layoutId="nv-style-ring"
            className="ember-halo pointer-events-none absolute inset-0 rounded-[16px] ring-2 ring-orange ring-inset"
            transition={SPRING}
            aria-hidden
          />
        )}
      </span>
      <span
        className={cn(
          "flex items-center gap-2 leading-tight",
          small ? "mt-1.5 text-[11.5px]" : "mt-2.5 text-[13px]",
        )}
      >
        <span
          className="size-[7px] shrink-0 rounded-full"
          style={{ background: worldColor(card.id) }}
          aria-hidden
        />
        <span
          className={cn(
            "min-w-0 truncate transition-colors duration-200",
            checked ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
          )}
        >
          {card.label}
        </span>
      </span>
    </button>
  );
}
