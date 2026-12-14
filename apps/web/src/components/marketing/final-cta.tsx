/**
 * The closing call, after React Bits' Hero 50: a navy panel walled with columns of real Strix frames that
 * drift up and down, and an arched doorway in the middle holding the headline, "Start free" and "See plans".
 * Server-rendered; the drift is CSS only and stops for reduced motion.
 */
import Image from "next/image";
import { PLANS } from "@strix/shared";
import Magnet from "@/components/reactbits/Magnet";
import { FireLink, PaperLink } from "./buttons";
import { REELS, sceneThumb } from "./content";

const FRAMES = [...Array.from({ length: 12 }, (_, i) => sceneThumb(i)), ...REELS.map((r) => r.clip.still)];
const COLUMNS = Array.from({ length: 7 }, (_, c) => ({
  frames: Array.from({ length: 4 }, (_, t) => ({ src: FRAMES[(c * 5 + t * 3) % FRAMES.length]!, tall: (c + t) % 3 !== 0 })),
  seconds: [42, 54, 38, 60, 40, 50, 46][c],
  down: c % 2 === 1,
}));

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="px-3 py-16 sm:px-8 sm:py-24">
      <div data-reveal className="mk-dark mk-panel relative isolate mx-auto h-[680px] max-w-[1240px] overflow-hidden rounded-[40px] sm:h-[760px]">
        <div aria-hidden className="absolute inset-0 -z-10 flex justify-center gap-3.5 px-3.5">
          {COLUMNS.map((col, c) => (
            <div key={c} className="w-[clamp(124px,13vw,172px)] shrink-0">
              <div className="mk-drift" data-down={col.down || undefined} style={{ "--dur": `${col.seconds}s` } as React.CSSProperties}>
                {[0, 1].map((copy) =>
                  col.frames.map((f, t) => (
                    <div key={`${copy}-${t}`} className={`relative mb-3.5 overflow-hidden rounded-[20px] bg-[#0b1a45] ${f.tall ? "aspect-[9/16]" : "aspect-[3/4]"}`}>
                      <Image src={f.src} alt="" fill sizes="172px" className="object-cover" />
                    </div>
                  )),
                )}
              </div>
            </div>
          ))}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(#082058,rgb(8_32_88/0)_22%,rgb(8_32_88/0)_78%,#082058)]" />
        </div>
        <div className="absolute inset-x-0 top-[14%] bottom-0 mx-auto flex w-[min(90%,580px)] flex-col items-center justify-end rounded-t-full bg-[#061945] bg-[radial-gradient(80%_55%_at_50%_80%,rgb(35_80_255/30%),rgb(35_80_255/0)_70%)] px-6 pb-14 text-center shadow-[0_0_0_1px_rgb(134_180_255/18%),0_-30px_90px_-30px_rgb(61_123_255/55%)] sm:pb-20">
          <h2 id="cta-title" className="poster mk-h3 max-w-[12ch] text-balance text-foreground">
            Your first video is <span className="mk-band">one sentence</span> away.
          </h2>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Magnet padding={70} magnetStrength={5} maxOffset={12} scale={1.03} wrapperClassName="shrink-0">
              <FireLink href="/signup" size="lg">
                Start free
              </FireLink>
            </Magnet>
            <PaperLink href="#pricing" size="lg">
              See plans
            </PaperLink>
          </div>
          <p className="mt-5 text-[15px] text-muted-foreground">{PLANS.free.limits.videos} videos free. No card needed.</p>
        </div>
      </div>
    </section>
  );
}
