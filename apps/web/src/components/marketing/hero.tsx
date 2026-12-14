/**
 * The hero: navy, with the headline in two lines of Archivo capitals (the second in the page gradient),
 * one line under it and the prompt, under a soft cobalt Aurora.
 */
import { Fragment } from "react";
import { HeroBackdrop } from "./hero-backdrop";
import { HeroStage } from "./hero-stage";

const WORDS: Array<{ w: string; hot?: boolean }> = [
  { w: "One" },
  { w: "sentence" },
  { w: "in." },
  { w: "Finished", hot: true },
  { w: "video", hot: true },
  { w: "out.", hot: true },
];

export function Hero() {
  return (
    <section id="top" aria-labelledby="hero-title" className="mk-dark mk-navy relative isolate overflow-x-clip">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <HeroBackdrop />
      </div>

      <HeroStage>
        <h1
          id="hero-title"
          className="poster mk-words text-[clamp(42px,9.6vw,156px)] text-foreground"
        >
          {WORDS.map(({ w, hot }, i) => (
            <Fragment key={w}>
              <span
                style={{ "--i": i } as React.CSSProperties}
                className={hot ? "mk-grad-text" : undefined}
              >
                {w}
              </span>
              {i === 2 ? <br /> : i < WORDS.length - 1 ? " " : null}
            </Fragment>
          ))}
        </h1>
        <p
          className="mk-in mt-5 max-w-[38ch] text-[clamp(16px,1.4vw,19.5px)] leading-relaxed text-pretty text-muted-foreground sm:mt-6"
          style={{ "--d": "0.25s" } as React.CSSProperties}
        >
          Type a topic. Strix writes, voices and draws a faceless video on the AI you already use.
        </p>
      </HeroStage>
    </section>
  );
}
