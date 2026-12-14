/**
 * The closing call (Landing v2 §10, Look v3): poster capitals on the page's own gradient, with
 * "Start free" and "See plans". Server-rendered.
 */
import { PLANS } from "@strix/shared";
import Magnet from "@/components/reactbits/Magnet";
import { InkLink, PaperLink } from "./buttons";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="px-5 py-24 text-center sm:px-8 sm:py-32">
      <div data-reveal className="mx-auto max-w-[1100px]">
        <h2 id="cta-title" className="poster mx-auto max-w-[16ch] text-[clamp(52px,8vw,124px)] text-balance text-ink">
          Your first video is <span className="mk-band">one sentence</span> away.
        </h2>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Magnet padding={70} magnetStrength={5} maxOffset={12} scale={1.03} wrapperClassName="shrink-0">
            <InkLink href="/signup" size="lg">
              Start free
            </InkLink>
          </Magnet>
          <PaperLink href="#pricing" size="lg">
            See plans
          </PaperLink>
        </div>
        <p className="mt-6 text-[15px] text-muted-foreground">{PLANS.free.limits.videos} videos free. No card needed.</p>
      </div>
    </section>
  );
}
