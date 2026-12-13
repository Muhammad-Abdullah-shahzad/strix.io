"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { SPRING } from "@/components/settings/feedback";
import { baseLanguage, LANGUAGES } from "./languages";
import { onRadioKeys } from "./roving";

/** The narration language as a row of pills; the highlight slides to the one you pick. */
export function LanguagePills({
  id,
  value,
  onChange,
  labelledBy,
  layoutKey,
  className,
}: {
  id?: string;
  value: string;
  onChange: (code: string) => void;
  labelledBy?: string;
  /** Unique per page, so two pickers' highlights don't fly between each other. */
  layoutKey: string;
  className?: string;
}) {
  const base = baseLanguage(value);
  const known = LANGUAGES.some((l) => l.code === base);
  // A language this list doesn't know (an older preset) stays visible and selected.
  const options: Array<{ code: string; label: string }> = known
    ? [...LANGUAGES]
    : [...LANGUAGES, { code: value, label: value }];
  const selectedCode = known ? base : value;
  const codes = options.map((o) => o.code);

  return (
    <div
      id={id}
      role="radiogroup"
      aria-labelledby={labelledBy}
      tabIndex={-1}
      onKeyDown={(e) => onRadioKeys(e, codes, selectedCode, onChange)}
      className={cn("-m-1 flex flex-wrap gap-1 p-1 outline-none", className)}
    >
      {options.map((o) => {
        const on = o.code === selectedCode;
        return (
          <button
            key={o.code}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            data-value={o.code}
            onClick={() => onChange(o.code)}
            className="relative h-9 rounded-full px-3.5 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-glow/70"
          >
            {on && (
              <motion.span
                layoutId={`${layoutKey}-language`}
                transition={SPRING}
                className="absolute inset-0 rounded-full bg-raised shadow-[0_0_0_1px_rgba(255,138,43,.45),0_0_18px_-6px_rgba(255,77,26,.7)]"
              />
            )}
            <span
              className={cn(
                "relative transition-colors duration-200",
                on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
