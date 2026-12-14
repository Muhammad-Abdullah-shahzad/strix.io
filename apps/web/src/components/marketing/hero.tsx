/**
 * The hero: centered poster headline and subtitle under a React Bits Aurora curtain in cobalt and
 * sky blue.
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
    <section id="top" aria-labelledby="hero-title" className="relative isolate overflow-x-clip">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -bottom-[20%] -z-10">
        <HeroBackdrop />
      </div>

      <HeroStage>
        <h1
          id="hero-title"
          className="poster mk-words text-[clamp(36px,4.3vw,74px)] leading-[0.94] text-balance text-[#09133a] lg:whitespace-nowrap"
        >
          {WORDS.map(({ w, hot }, i) => (
            <Fragment key={w}>
              <span
                style={{ "--i": i } as React.CSSProperties}
                className={hot ? "bg-[linear-gradient(120deg,#1e3fd8_0%,#2563eb_55%,#0284c7_100%)] bg-clip-text text-transparent" : undefined}
              >
                {w}
              </span>
              {i < WORDS.length - 1 ? " " : null}
            </Fragment>
          ))}
        </h1>
        <p
          className="mk-in mt-5 max-w-[38ch] text-[clamp(16px,1.4vw,19.5px)] leading-relaxed text-pretty text-[#2f467d] sm:mt-6"
          style={{ "--d": "0.25s" } as React.CSSProperties}
        >
          Type a topic. Strix writes, voices and draws a faceless video on the AI you already use.
        </p>
      </HeroStage>
    </section>
  );
}
