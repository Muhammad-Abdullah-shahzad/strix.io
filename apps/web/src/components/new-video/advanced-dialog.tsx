"use client";

/**
 * "More options" as a dialog with a steady frame: the title stays at the top, the sections are listed on
 * the left (the one in view is lit; a click glides to it), only the settings scroll, and "Done" stays at
 * the foot. The scroll area keeps a margin round its controls so their focus rings are never clipped.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { groupId, OPTION_GROUPS } from "./field";
import { EASE } from "./motion";

export function AdvancedDialog({
  open,
  onOpenChange,
  summary,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "2 changed" / "1 to fix", shown beside Done. */
  summary: { text: string; error: boolean };
  children: ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string>(OPTION_GROUPS[0]);

  // The section nearest the top of the scroll area is the lit one.
  useEffect(() => {
    if (!open) return;
    let io: IntersectionObserver | undefined;
    const t = window.setTimeout(() => {
      const root = scroller.current;
      if (!root) return;
      io = new IntersectionObserver(
        (entries) => {
          const top = entries
            .filter((e) => e.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
          const title = top?.target.getAttribute("data-group");
          if (title) setActive(title);
        },
        { root, rootMargin: "0px 0px -65% 0px" },
      );
      root.querySelectorAll("[data-group]").forEach((el) => io!.observe(el));
    }, 50);
    return () => {
      window.clearTimeout(t);
      io?.disconnect();
    };
  }, [open]);

  const go = (title: string) => {
    const el = scroller.current?.querySelector<HTMLElement>(`#${groupId(title)}`);
    if (!el || !scroller.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.current.scrollTo({ top: el.offsetTop - 8, behavior: reduce ? "auto" : "smooth" });
    setActive(title);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(86dvh,820px)] flex-col gap-0 overflow-hidden rounded-[24px] p-0 sm:max-w-[880px]">
        <div className="px-7 pt-6 pb-4 sm:px-8">
          <DialogTitle className="display text-[24px] leading-tight">More options</DialogTitle>
          <DialogDescription className="mt-1 text-[14px]">
            The story, captions, music and brand for this video. Everything here is optional.
          </DialogDescription>
        </div>

        <div className="flex min-h-0 flex-1">
          <nav aria-label="Sections" className="hidden w-[190px] shrink-0 flex-col gap-0.5 pt-1 pl-5 sm:flex">
            {OPTION_GROUPS.map((title) => (
              <button
                key={title}
                type="button"
                onClick={() => go(title)}
                aria-current={active === title ? "true" : undefined}
                className={cn(
                  "relative rounded-[10px] px-3 py-2 text-left text-[14px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-orange",
                  active === title
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active === title && (
                  <motion.span
                    layoutId="adv-nav"
                    className="absolute inset-0 -z-10 rounded-[10px] bg-sand"
                    transition={{ duration: 0.3, ease: EASE }}
                  />
                )}
                {title}
              </button>
            ))}
          </nav>
          <div
            ref={scroller}
            className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-1 pb-8 sm:pr-8 sm:pl-4"
          >
            {children}
          </div>
        </div>

        <div className="flex items-center justify-end gap-4 bg-sand/60 px-7 py-4 sm:px-8">
          {summary.text && (
            <span
              className={cn("text-[13.5px]", summary.error ? "text-destructive" : "text-muted-foreground")}
            >
              {summary.text}
            </span>
          )}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="fire inline-flex h-11 items-center rounded-full px-7 text-[14.5px] font-semibold outline-none transition-[transform,filter] hover:brightness-105 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
          >
            Done
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
