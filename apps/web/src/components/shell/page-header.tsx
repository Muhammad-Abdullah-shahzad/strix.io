"use client";

/**
 * The one page frame for the app's screens (phase-5.md §10): a header with the title, one line of
 * context and the actions on the right, then the content, all in one centred column (1080px; Settings
 * uses 800px). Header and body share the same width and side padding, so their edges line up.
 *
 *   <Page title="Library" description="…" actions={…}>…</Page>
 *
 * or, when a screen needs the pieces apart, <PageHeader /> and <PageBody /> with the same `width`.
 */
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

export type PageWidth = "default" | "narrow";

const COLUMN: Record<PageWidth, string> = {
  default: "max-w-[1080px]",
  narrow: "max-w-[800px]",
};

/** The column every screen sits in: centred, with the same side padding at every size. */
export const pageColumn = (width: PageWidth = "default") =>
  cn("mx-auto w-full px-5 sm:px-8 lg:px-10", COLUMN[width]);

export function PageHeader({
  title,
  description,
  actions,
  width = "default",
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  width?: PageWidth;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <header
      className={cn(
        pageColumn(width),
        "flex flex-col gap-x-10 gap-y-5 pt-8 pb-8 sm:pt-12 sm:pb-10 md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <motion.h1
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16, filter: "blur(8px)" }}
          animate={
            reduce
              ? { opacity: 1 }
              : { opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }
          }
          transition={{ duration: 0.6, ease: EASE }}
          className="display text-[clamp(30px,3.3vw,42px)] leading-[1.06] text-foreground"
        >
          {title}
        </motion.h1>
        {description && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.55, ease: EASE }}
            className="mt-2.5 max-w-[64ch] text-[15.5px] leading-relaxed text-pretty text-muted-foreground"
          >
            {description}
          </motion.div>
        )}
      </div>
      {actions && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18, duration: 0.55, ease: EASE }}
          className="flex shrink-0 flex-wrap items-center gap-2.5 md:justify-end md:pb-1"
        >
          {actions}
        </motion.div>
      )}
    </header>
  );
}

/** The page's content, in the same column as its header. */
export function PageBody({
  children,
  width = "default",
  className,
}: {
  children: React.ReactNode;
  width?: PageWidth;
  className?: string;
}) {
  return <div className={cn(pageColumn(width), "pb-20", className)}>{children}</div>;
}

/** Header and body together: the frame most screens need. */
export function Page({
  title,
  description,
  actions,
  width = "default",
  bodyClassName,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  width?: PageWidth;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <PageHeader title={title} description={description} actions={actions} width={width} />
      <PageBody width={width} className={bodyClassName}>
        {children}
      </PageBody>
    </>
  );
}
