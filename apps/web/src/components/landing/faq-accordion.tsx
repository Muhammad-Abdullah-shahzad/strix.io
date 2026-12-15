"use client";

/**
 * The FAQ's list: one column of numbered question cards. One answer is open at a time; it opens in place
 * under its question (CSS animates its height), the card lifts a little brighter and the round plus turns
 * into an ×. Closed answers are inert, so keyboard and screen readers skip them.
 */
import { useId, useState } from "react";

export function FaqAccordion({ items }: { items: ReadonlyArray<{ q: string; a: string }> }) {
  const [open, setOpen] = useState<number | null>(0);
  const base = useId();

  return (
    <ul className="lp-faq-list">
      {items.map((item, i) => {
        const on = open === i;
        const btn = `${base}-q${i}`;
        const panel = `${base}-a${i}`;
        return (
          <li
            key={item.q}
            className="lp-faq-item lp-reveal"
            data-open={on || undefined}
            style={{ "--reveal-delay": `${0.1 + i * 0.06}s` } as React.CSSProperties}
          >
            <h3>
              <button
                id={btn}
                type="button"
                aria-expanded={on}
                aria-controls={panel}
                onClick={() => setOpen(on ? null : i)}
                className="lp-faq-q lp-focus"
              >
                <span aria-hidden className="lp-faq-num">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="lp-faq-text">{item.q}</span>
                <span aria-hidden className="lp-faq-plus" />
              </button>
            </h3>
            <div id={panel} role="region" aria-labelledby={btn} inert={!on} className="lp-faq-a">
              <div>
                <p className="lp-body">{item.a}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
