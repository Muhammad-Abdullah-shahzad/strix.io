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
        className="flex items-baseline gap-2 self-start rounded-[6px] text-[15px] text-muted-foreground underline decoration-[rgba(255,180,140,.25)] underline-offset-[6px] outline-none transition-colors duration-200 hover:text-foreground hover:decoration-flame focus-visible:ring-2 focus-visible:ring-glow"
      >
        <SwapText value={open ? "Hide the live log" : "Show the live log"} />
        <span className="text-[13px] text-muted-foreground/70 no-underline tabular-nums">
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
                className="h-64 overflow-y-auto rounded-[18px] bg-background/70 px-5 py-4 text-[13.5px] leading-[1.75] ring-1 ring-border outline-none backdrop-blur-sm focus-visible:ring-2 focus-visible:ring-glow"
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
                          l.tone === "warn" && "text-glow",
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
                    className="absolute right-4 bottom-4 h-8 rounded-full bg-raised px-3.5 text-[13px] text-foreground ring-1 ring-flame/40 shadow-[0_8px_24px_-8px_rgba(0,0,0,.8)] outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-glow"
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
