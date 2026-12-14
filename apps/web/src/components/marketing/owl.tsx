import { cn } from "@/lib/utils";

/**
 * The Strix owl for the landing page: the same mark as the app's (shell/strix-mark.tsx), blinking with
 * CSS instead of motion so it costs the page no JavaScript.
 */
export function Owl({ className, blink = true }: { className?: string; blink?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("shrink-0", className)} aria-hidden>
      <path d="M6 9.5 9.5 4.5 13 8.5h6l3.5-4 3.5 5V20c0 5.2-4.5 9-10 9s-10-3.8-10-9V9.5Z" fill="#2350ff" />
      <g className={blink ? "mk-blink" : undefined}>
        <circle cx="12" cy="15.5" r="3.4" fill="#c4d8fe" />
        <circle cx="20" cy="15.5" r="3.4" fill="#c4d8fe" />
        <circle cx="12.6" cy="14.8" r="1" fill="#ffffff" />
        <circle cx="20.6" cy="14.8" r="1" fill="#ffffff" />
      </g>
    </svg>
  );
}
