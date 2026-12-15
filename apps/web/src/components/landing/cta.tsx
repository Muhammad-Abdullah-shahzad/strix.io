/**
 * The closing call (after Unify's): one line, "Your next video starts here.", over a wide box holding one
 * Strix frame stretched into a long-exposure horizontal motion blur (public/marketing/cta/motion.webp, made
 * from samples/audacity-toon-3d.jpg with a horizontal Gaussian kernel in sharp). The image drifts very
 * slowly; a white prompt bar sits in the middle and sends the topic on to sign-up.
 */
import Image from "next/image";
import { CtaPrompt } from "./cta-prompt";
import { Screen } from "./screen";
import { SplitChars } from "./split-chars";
import "./cta.css";
import { withBase } from "@/lib/base-path";

export function Cta() {
  return (
    <Screen id="start" label="start-title">
      <div className="flex w-full flex-col items-center">
        <h2 id="start-title" className="lp-h2 lp-cta-title lp-title lp-reveal text-center">
          <SplitChars text="Your next " />
          <SplitChars text="video" delay={0.18} className="lp-accent" />
          <SplitChars text=" starts here." delay={0.27} />
        </h2>
        <div className="lp-cta-box lp-reveal" style={{ "--reveal-delay": "0.2s" } as React.CSSProperties}>
          <div aria-hidden className="lp-cta-drift">
            <Image
              src={withBase("/marketing/cta/motion.webp")}
              alt=""
              fill
              sizes="(max-width: 1240px) 110vw, 1300px"
              className="object-cover"
            />
          </div>
          <div aria-hidden className="lp-cta-vignette" />
          <CtaPrompt />
        </div>
      </div>
    </Screen>
  );
}
