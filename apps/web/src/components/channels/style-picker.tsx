"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IMPLEMENTED_STYLES, STYLE_INFO, type Style, type StyleCard } from "@strix/shared";
import { assetUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { EASE, SPRING } from "@/components/settings/feedback";
import { onRadioKeys } from "./roving";
import { worldColor } from "@/lib/worlds";

export { worldColor };

/** The style's label from the engine's list, else the built-in one. */
export function styleLabel(style: Style, styles?: StyleCard[]): string {
  return styles?.find((s) => s.id === style)?.label ?? STYLE_INFO[style]?.label ?? style;
}

/** The style's still frame (a 360 px JPEG from its preview clip), or null. */
export function styleStill(style: Style, styles?: StyleCard[]): string | null {
  return assetUrl(styles?.find((s) => s.id === style)?.stillUrl);
}

export function WorldDot({ style, className }: { style: Style; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-2 shrink-0 rounded-full", className)}
      style={{ backgroundColor: worldColor(style) }}
    />
  );
}

interface Option {
  id: Style;
  label: string;
  description: string | null;
  still: string | null;
  clip: string | null;
}

/** The built styles, from the engine when it answers, else from the shared list (no stills then). */
function builtStyles(styles?: StyleCard[]): Option[] {
  if (styles?.length) {
    return styles
      .filter((s) => s.built)
      .map((s) => ({
        id: s.id,
        label: s.label,
        description: s.description,
        still: assetUrl(s.stillUrl),
        clip: assetUrl(s.previewUrl),
      }));
  }
  return IMPLEMENTED_STYLES.map((id) => ({
    id,
    label: STYLE_INFO[id].label,
    description: null,
    still: null,
    clip: null,
  }));
}

/**
 * Pick a style from a row of its stills. Hover or focus plays that world's clip; the ember ring
 * slides to the one you pick, and its name and look show underneath.
 */
export function StylePicker({
  id,
  value,
  onChange,
  styles,
  labelledBy,
  describedBy,
  invalid,
  layoutKey,
}: {
  id?: string;
  value: Style;
  onChange: (style: Style) => void;
  styles?: StyleCard[];
  labelledBy?: string;
  describedBy?: string;
  invalid?: boolean;
  /** Unique per page, so two pickers' rings don't fly between each other. */
  layoutKey: string;
}) {
  const options = builtStyles(styles);
  const [hot, setHot] = useState<Style | null>(null);
  const ids = options.map((o) => o.id);
  const valueListed = ids.includes(value);
  const shownId = hot ?? value;
  const shown = options.find((o) => o.id === shownId);

  return (
    <div className="min-w-0">
      <div
        id={id}
        role="radiogroup"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        tabIndex={-1}
        onKeyDown={(e) => onRadioKeys(e, ids, valueListed ? value : undefined, onChange)}
        className="-m-1.5 flex gap-2.5 overflow-x-auto p-1.5 outline-none"
      >
        {options.map((o, i) => {
          const selected = o.id === value;
          const playing = hot === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={o.label}
              tabIndex={selected || (!valueListed && i === 0) ? 0 : -1}
              data-value={o.id}
              onClick={() => onChange(o.id)}
              onMouseEnter={() => setHot(o.id)}
              onMouseLeave={() => setHot(null)}
              onFocus={() => setHot(o.id)}
              onBlur={() => setHot(null)}
              className="relative w-[58px] shrink-0 rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-glow/80 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <motion.span
                className="relative block overflow-hidden rounded-[12px] bg-raised"
                style={{ aspectRatio: "9 / 16" }}
                initial={false}
                animate={{ opacity: selected || playing ? 1 : 0.5 }}
                transition={{ duration: 0.2 }}
              >
                {/* Engine-served stills: plain <img>, nothing for next/image to optimise. */}
                {o.still && <img src={o.still} alt="" className="absolute inset-0 size-full object-cover" />}
                {playing && o.clip && (
                  <video
                    src={o.clip}
                    poster={o.still ?? undefined}
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="absolute inset-0 size-full object-cover"
                  />
                )}
              </motion.span>
              {selected && (
                <motion.span
                  layoutId={`${layoutKey}-ring`}
                  transition={SPRING}
                  className="pointer-events-none absolute -inset-[3px] rounded-[15px] ring-2 ring-ember shadow-[0_0_20px_-2px_rgba(255,77,26,.75)]"
                />
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-3 min-h-[46px]" aria-hidden>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={shownId}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: EASE }}
          >
            <p className="flex items-center gap-2 text-[15px]">
              <WorldDot style={shownId} />
              {shown?.label ?? styleLabel(shownId, styles)}
            </p>
            {shown?.description && (
              <p className="mt-0.5 line-clamp-1 text-[14px] text-muted-foreground">{shown.description}</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
