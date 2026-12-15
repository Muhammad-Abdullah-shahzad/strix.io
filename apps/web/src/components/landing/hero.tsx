/**
 * The landing hero, laid out after agentmail.to's (owner, 2026-12-15): a faint grid of video icons that
 * flicker on and off across the top (hero-icons.tsx), the headline on the left with a short line and a
 * button on the right, a prompt box in the middle that sends what you type on to sign-up (hero-prompt.tsx),
 * and a slowly turning wireframe globe at the
 * bottom with a dot for each narration language, sinking into dark hills (hero-globe.tsx).
 *
 * Load-in: the headline's words light up one by one, the right column fades in, the prompt box rises, the
 * globe fades up. The hero scrolls away like any other section.
 */
import "./hero.css";
import { HeroGlobe } from "./hero-globe";
import { HeroIcons } from "./hero-icons";
import { HeroPrompt } from "./hero-prompt";
import "./hero-prompt.css";

const LINES = [
  ["One", "sentence", "in."],
  ["A", "finished", "video", "out."],
];

export function Hero() {
  let i = 0;
  return (
    <section id="top" aria-labelledby="hero-title" className="hx">
      <div aria-hidden className="hx-bg">
        <HeroIcons />
        <div className="hx-glow" />
        <HeroGlobe />
        <div className="hx-hills">
          <i />
          <i />
          <i />
        </div>
      </div>

      <div className="hx-body">
        <div className="hx-head">
          <h1 id="hero-title" className="hx-h1">
            <span className="sr-only">One sentence in. A finished video out.</span>
            {LINES.map((line) => (
              <span aria-hidden key={line.join(" ")} className="block">
                {line.map((w) => (
                  <span key={w} className="hx-w" style={{ "--i": i++ } as React.CSSProperties}>
                    {w}{" "}
                  </span>
                ))}
              </span>
            ))}
          </h1>
          <div className="hx-side">
            <p>We&apos;re not an editor for your videos, we&apos;re the studio for your channel</p>
            <a href="#how" className="hx-btn">
              See how it works
              <svg viewBox="0 0 12 8" aria-hidden>
                <path d="M0 4h10.5M7.5 1l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="1.2" />
              </svg>
            </a>
          </div>
        </div>

        <HeroPrompt />
      </div>
    </section>
  );
}
