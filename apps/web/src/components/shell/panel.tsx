"use client";

/**
 * The dashboard screens' pieces (Home and Calendar, owner 2026-12-13: everything important on one screen,
 * laid out like the references in docs/references): a wide column that fills the page panel, a white
 * rounded panel with its title and one action on the right, and the round "go there" pill.
 */
import Link from "next/link";
import { cn } from "@/lib/utils";

/** The dashboards' column: wider than the reading column, with tighter side padding. */
export const boardColumn = "mx-auto w-full max-w-[1560px] px-4 sm:px-5 lg:px-6";

export function Panel({
  title,
  titleId,
  aside,
  action,
  children,
  className,
  bodyClassName,
  ...rest
}: {
  title?: React.ReactNode;
  titleId?: string;
  /** Sits right after the title (a count, a small meter). */
  aside?: React.ReactNode;
  /** Sits at the right end of the title row. */
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
} & Omit<React.ComponentProps<"section">, "title">) {
  return (
    <section
      aria-labelledby={title ? titleId : undefined}
      {...rest}
      className={cn(
        "flex min-h-0 min-w-0 flex-col rounded-[22px] border border-border bg-white shadow-[0_1px_2px_rgb(11_20_48/3%),0_12px_32px_-22px_rgb(11_20_48/16%)]",
        className,
      )}
    >
      {title && (
        <header className="flex shrink-0 items-center justify-between gap-3 px-5 pt-4">
          <div className="flex min-w-0 items-center gap-3">
            <h2 id={titleId} className="display truncate text-[17px] leading-tight text-foreground">
              {title}
            </h2>
            {aside}
          </div>
          {action}
        </header>
      )}
      <div className={cn("flex min-h-0 flex-1 flex-col px-5 pt-3 pb-5", bodyClassName)}>{children}</div>
    </section>
  );
}

const PILL =
  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-white px-3.5 text-[13px] font-medium whitespace-nowrap text-foreground outline-none transition-[border-color,background-color,box-shadow] duration-200 hover:border-orange/45 hover:bg-orange-soft/30 focus-visible:border-orange focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.22)] disabled:opacity-50";

/** The arrow of a pill that goes somewhere: up and to the right, the control's own mark. */
function Arrow() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 12 12"
      className="size-[11px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 9 9 3M4.2 3H9v4.8" />
    </svg>
  );
}

export function PillLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={cn(PILL, className)}>
      <Arrow />
      {children}
    </Link>
  );
}

export function PillButton({ children, className, ...props }: React.ComponentProps<"button">) {
  return (
    <button type="button" {...props} className={cn(PILL, className)}>
      {children}
    </button>
  );
}

/** A round previous/next button: the chevron is the control. */
export function StepButton({
  dir,
  label,
  className,
  ...props
}: { dir: "prev" | "next"; label: string } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className={cn(
        "inline-grid size-8 shrink-0 place-items-center rounded-full border border-border bg-white text-foreground outline-none transition-[border-color,background-color,box-shadow,opacity] duration-200 hover:border-orange/45 hover:bg-orange-soft/30 focus-visible:border-orange focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.22)] disabled:opacity-35",
        className,
      )}
    >
      <svg
        aria-hidden
        viewBox="0 0 12 12"
        className="size-[11px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={dir === "prev" ? "M7.5 2.5 4 6l3.5 3.5" : "M4.5 2.5 8 6 4.5 9.5"} />
      </svg>
    </button>
  );
}
