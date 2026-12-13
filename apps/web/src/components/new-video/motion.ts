/** Motion constants shared by New Video and Progress (docs/decisions/phase-3.md §4: quick springs, ease-out). */
export const EASE = [0.22, 1, 0.36, 1] as const;
/** Small things: tokens, selections, labels. Settles in about 300 ms. */
export const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
/** Big things: the stage frame, the make button turning into a panel. */
export const SOFT = { type: "spring", stiffness: 220, damping: 28 } as const;

/** Height-and-fade reveal for anything that opens in place. */
export const reveal = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: "auto" },
  exit: { opacity: 0, height: 0 },
  transition: { duration: 0.26, ease: EASE },
} as const;

/** The page's first paint: each block rises out of a soft blur, one after another. */
export const rise = (delay: number) =>
  ({
    initial: { opacity: 0, y: 20, filter: "blur(8px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    transition: { delay, duration: 0.7, ease: EASE },
  }) as const;
