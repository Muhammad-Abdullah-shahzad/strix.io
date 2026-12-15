/**
 * Text that builds in one character at a time out of a blur (akai.run's hero type). Screen readers get the
 * plain text once; the animated characters are hidden from them.
 */
import { Fragment } from "react";
import { cn } from "@/lib/utils";

/** The words of `text`, each with the index of its first character (so the stagger counts spaces too). */
function words(text: string): { word: string; start: number }[] {
  const out: { word: string; start: number }[] = [];
  let at = 0;
  for (const word of text.split(" ")) {
    out.push({ word, start: at });
    at += Array.from(word).length + 1;
  }
  return out;
}

export function SplitChars({
  text,
  delay = 0,
  className,
}: {
  text: string;
  delay?: number;
  className?: string;
}) {
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className={cn("lp-chars")} style={{ "--d": `${delay}s` } as React.CSSProperties}>
        {/* Each word stays whole and the spaces between are plain text, so lines break only between
            words and a wrapped line doesn't start with a space. */}
        {words(text).map(({ word, start }, w) => (
          <Fragment key={w}>
            {w > 0 && " "}
            <span className="whitespace-nowrap">
              {Array.from(word).map((ch, i) => (
                <span key={i} style={{ "--i": start + i } as React.CSSProperties}>
                  {ch}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </span>
    </span>
  );
}
