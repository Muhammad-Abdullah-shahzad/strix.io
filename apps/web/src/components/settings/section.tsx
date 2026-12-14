"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { EASE } from "./feedback";

/**
 * One part of the settings column: a display title, a line of context and any action beside it, then
 * the content. Sections are set apart by space and a hairline, not boxes; each rises in after the one above.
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
      className={cn("border-t border-border pt-12 first:border-t-0 first:pt-0 sm:pt-14", className)}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 max-w-[54ch]">
          <h2 id={`${id}-title`} className="display text-[24px] leading-[1.1] sm:text-[26px]">
            {title}
          </h2>
          {description && <div className="mt-1.5 text-[15px] text-pretty text-muted-foreground">{description}</div>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      <div className="mt-7">{children}</div>
    </motion.section>
  );
}

/** A calm row: what it is on the left, the control or value on the right. Hairlines between rows. */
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
        "grid gap-3 border-t border-border/70 py-6 first:border-t-0 first:pt-0 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-8",
        className,
      )}
    >
      <div>
        <div id={labelId} className="text-[16px] leading-6">
          {label}
        </div>
        {hint && <div className="mt-1 text-[14px] text-pretty text-muted-foreground">{hint}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </Tag>
  );
}
