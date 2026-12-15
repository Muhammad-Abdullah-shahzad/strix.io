/** Motion constants shared by New Video and Progress (docs/decisions/phase-3.md §4: quick springs, ease-out). */
export const EASE = [0.22, 1, 0.36, 1] as const;
/** Small things: tokens, selections, labels. Settles in about 300 ms. */
export const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

/** Height-and-fade reveal for anything that opens in place. */
export const reveal = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: "auto" },
  exit: { opacity: 0, height: 0 },
  transition: { duration: 0.26, ease: EASE },
} as const;
