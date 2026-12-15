"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { EASE } from "./feedback";

/**
 * One part of the settings page: a white card with its title, a line of context and any action beside
 * it, then the content. No rules between parts (owner, 2026-12-15: no straight lines); each card rises in
 * after the one above.
 */
export function SettingsSection({
  id,
  title,
  description,
  actions,
  children,
  index = 0,
  className,
}: {
  id: string;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  /** Place on the page, for the staggered entrance. */
  index?: number;
  className?: string;
}) {
  return (
    <motion.section
      aria-labelledby={`${id}-title`}
      initial={{ opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.12 + index * 0.1, duration: 0.6, ease: EASE }}
      className={cn(
        "scroll-mt-8 rounded-[26px] bg-card p-6 shadow-card ring-1 ring-border not-first:mt-6 sm:p-8",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 sm:flex-nowrap">
        <div className="min-w-0 max-w-[60ch] basis-full sm:basis-0 sm:flex-1">
          <h2 id={`${id}-title`} className="text-[20px] leading-tight font-semibold text-foreground">
            {title}
          </h2>
          {description && (
            <div className="mt-1 text-[14.5px] text-pretty text-muted-foreground">{description}</div>
          )}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      <div className="mt-7">{children}</div>
    </motion.section>
  );
}

/** A calm row: what it is on the left, the control or value on the right. Space between rows, no lines. */
export function SettingsRow({
  label,
  labelId,
  hint,
  children,
  className,
  as: Tag = "div",
}: {
  label: React.ReactNode;
  labelId?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  as?: "div" | "li";
}) {
  return (
    <Tag
      className={cn(
        "grid gap-3 py-5 first:pt-0 last:pb-0 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-8",
        className,
      )}
    >
      <div>
        <div id={labelId} className="text-[15px] leading-6 font-medium text-foreground">
          {label}
        </div>
        {hint && <div className="mt-1 text-[14px] text-pretty text-muted-foreground">{hint}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </Tag>
  );
}
