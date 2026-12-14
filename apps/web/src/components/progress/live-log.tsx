"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { tidy } from "@/components/new-video/style-words";
import type { LogLine } from "./progress-model";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Collapsible live log: newest line at the bottom. It follows new lines unless the reader has
 * scrolled up; "Jump to latest" brings it back.
 */
export function LiveLog({
  lines,
  defaultOpen = false,
  className,
}: {
  lines: LogLine[];
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [following, setFollowing] = useState(true);
  const boxRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  // Open by itself when the job fails (the log usually explains why).
  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (el && open && following) el.scrollTop = el.scrollHeight;
  }, [lines.length, open, following]);

  return (
    <div className={cn("flex flex-col", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex items-baseline gap-2 self-start rounded-[6px] text-[15px] text-muted-foreground underline decoration-foreground/25 underline-offset-[6px] outline-none transition-colors duration-200 hover:text-foreground hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange"
      >
        <SwapText value={open ? "Hide the live log" : "Show the live log"} />
        <span className="text-[13px] text-muted-foreground no-underline tabular-nums">
          <SwapText value={lines.length === 1 ? "1 line" : `${lines.length} lines`} />
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.26, ease: EASE }}
            className="overflow-clip"
          >
            <div className="relative pt-4">
              <div
                id={panelId}
                ref={boxRef}
                role="log"
                aria-label="Live log"
                tabIndex={0}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  setFollowing(el.scrollHeight - el.scrollTop - el.clientHeight < 16);
                }}
                className="h-64 overflow-y-auto rounded-[18px] bg-card px-5 py-4 text-[13.5px] leading-[1.75] shadow-card ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-orange"
              >
                {lines.length === 0 ? (
                  <p className="text-muted-foreground">Nothing yet. Lines appear here as each step runs.</p>
                ) : (
                  <AnimatePresence initial={false}>
                    {lines.map((l) => (
                      <motion.p
                        key={l.key}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.18, ease: EASE }}
                        className={cn(
                          "break-words whitespace-pre-wrap",
                          l.tone === "error" && "text-destructive",
                          l.tone === "warn" && "text-orange-ink",
                          l.tone === "success" && "text-foreground/90",
                          (l.tone === "muted" || l.tone === "info") && "text-muted-foreground",
                        )}
                      >
                        {tidy(l.text)}
                      </motion.p>
                    ))}
                  </AnimatePresence>
                )}
              </div>
              <AnimatePresence>
                {!following && (
                  <motion.button
                    key="jump"
                    type="button"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.18, ease: EASE }}
                    onClick={() => {
                      setFollowing(true);
                      const el = boxRef.current;
                      if (el) el.scrollTop = el.scrollHeight;
                    }}
                    className="ink absolute right-4 bottom-4 h-8 rounded-full px-3.5 text-[13px] shadow-lift outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2"
                  >
                    Jump to latest
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
