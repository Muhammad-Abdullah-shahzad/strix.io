"use client";

import { AnimatePresence, motion } from "motion/react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { isHexColor, normalizeHex } from "./color";
import { inputClass } from "./field-styles";

/**
 * Hex colour input with a live swatch that doubles as the native colour picker.
 * Empty means "no accent" (the style's own colours).
 */
export function ColorField({
  id,
  value,
  onChange,
  onBlur,
  invalid,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (hex: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const valid = isHexColor(value);
  return (
    <div className="flex items-center gap-2.5">
      <label
        className={cn(
          "relative grid size-11 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-[10px] border border-input transition-[box-shadow,background-color] duration-300",
          "focus-within:ring-[3px] focus-within:ring-glow/30",
        )}
        style={valid ? { backgroundColor: value, boxShadow: `0 0 22px -4px ${value}` } : undefined}
      >
        {!valid && (
          // Empty or not a colour yet: a diagonal "none" mark.
          <span
            className="absolute inset-0 bg-[linear-gradient(135deg,transparent_46%,var(--muted-foreground)_47%,var(--muted-foreground)_53%,transparent_54%)] opacity-40"
            aria-hidden
          />
        )}
        <span className="sr-only">Pick the accent colour</span>
        <input
          type="color"
          value={valid ? value.toLowerCase() : "#ff4d1a"}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => {
          const next = normalizeHex(value);
          if (next !== value) onChange(next);
          onBlur?.();
        }}
        placeholder="#FF5A1F"
        spellCheck={false}
        autoComplete="off"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cn(inputClass, "w-32 tabular-nums")}
      />
      <AnimatePresence initial={false}>
        {value && (
          <motion.button
            key="clear"
            type="button"
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -6 }}
            transition={{ duration: 0.16 }}
            onClick={() => onChange("")}
            className="rounded-[8px] px-2 py-1 text-[14px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-glow/70"
          >
            Clear
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
