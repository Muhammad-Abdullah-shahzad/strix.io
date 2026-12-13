import type { KeyboardEvent } from "react";

/**
 * Arrow keys for a row of radio buttons (style stills, language pills): move the choice, then focus it.
 * Buttons carry `data-value`; the group's own element receives the key event.
 */
export function onRadioKeys<T extends string>(
  e: KeyboardEvent<HTMLElement>,
  values: readonly T[],
  current: T | undefined,
  choose: (value: T) => void,
) {
  const n = values.length;
  if (!n) return;
  const i = current === undefined ? -1 : values.indexOf(current);
  let next: number | null = null;
  if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1 + n) % n;
  else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (Math.max(i, 0) - 1 + n) % n;
  else if (e.key === "Home") next = 0;
  else if (e.key === "End") next = n - 1;
  if (next === null) return;
  const value = values[next];
  if (value === undefined) return;
  e.preventDefault();
  choose(value);
  const group = e.currentTarget;
  requestAnimationFrame(() =>
    group.querySelector<HTMLElement>(`[data-value="${CSS.escape(value)}"]`)?.focus(),
  );
}
