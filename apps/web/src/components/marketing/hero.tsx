/**
 * The hero: a fire-lit outcome headline, one line under it, the prompt box (the product's first step),
 * and the turning row of real Strix videos beneath, rising out of the ember light.
 * The headline is server-rendered and animates with CSS, so it paints before any JavaScript runs.
 */
import type { CSSProperties } from "react";
import { HeroFan } from "./hero-fan";
import { HeroPrompt } from "./hero-prompt";

const LINES = [["One", "sentence", "in."], ["A", "finished", "video", "out."]];

export function Hero() {
  let n = 0;
  return (
    <section id="top" aria-labelledby="hero-title" className="relative isolate overflow-hidden pt-28 sm:pt-32">
      {/* The ember light behind the phones. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[78%]"
        style={{
          background:
            "radial-gradient(52% 62% at 50% 100%, rgba(255,77,26,.5), rgba(179,32,15,.2) 46%, transparent 76%), radial-gradient(34% 40% at 18% 100%, rgba(255,138,43,.2), transparent 70%), radial-gradient(34% 40% at 84% 100%, rgba(255,138,43,.18), transparent 70%)",
        }}
      />
      <div className="mx-auto max-w-[1180px] px-5 text-center sm:px-8">
        <h1 id="hero-title" className="display text-[clamp(44px,7.6vw,112px)] leading-[0.94] tracking-[-0.045em]">
          {LINES.map((line, li) => (
            <span key={li} className="block">
              {line.map((word, wi) => (
                <span key={wi}>
                  <span className="mk-word fire-text pb-[0.08em]" style={{ "--i": n++ } as CSSProperties}>
                    {word}
                  </span>
                  {wi < line.length - 1 ? " " : null}
                </span>
              ))}
            </span>
          ))}
        </h1>
        <p
          className="mk-after mx-auto mt-5 max-w-[62ch] text-[clamp(17px,1.6vw,21px)] leading-snug text-balance text-muted-foreground"
          style={{ "--d": "0.55s" } as CSSProperties}
        >
          Script, voice and every drawn scene, made on the AI you already use.
        </p>
        <div className="mk-after mx-auto mt-8 max-w-[760px]" style={{ "--d": "0.7s" } as CSSProperties}>
          <HeroPrompt />
        </div>
      </div>
      <HeroFan />
    </section>
  );
}
