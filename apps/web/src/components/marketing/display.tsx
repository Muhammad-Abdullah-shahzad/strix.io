/**
 * Right after the hero's prompt: a big desktop display showing a real screenshot of Strix, the Home
 * dashboard with the sidebar folded to its icon rail, with two short handwritten notes whose arrows curve down into it. The display is
 * drawn in CSS (a thin dark bezel and a slim stand, no brand marks), stays a landscape screen at every
 * width, and straightens as it scrolls in; the arrows draw themselves as it arrives. Server-rendered;
 * the screenshot loads early because it shows above the fold on wide screens.
 */
import Image from "next/image";
import { cn } from "@/lib/utils";
import { hand } from "./hand-font";

export const APP_SHOT = { src: "/marketing/app/dashboard.webp", width: 2880, height: 1800 } as const;

export function Display() {
  return (
    <section id="product" aria-labelledby="product-title" className="mk-product mk-fade relative -mt-px px-3 pb-20 sm:px-8 sm:pb-28">
      <h2 id="product-title" className="sr-only">
        Strix, the app
      </h2>
      <div className="relative mx-auto max-w-[1180px]">
        <figure className="mk-display relative">
          <Notes />
          <div className="rounded-[18px] bg-[#0b1a45] p-[6px] shadow-[0_70px_120px_-50px_rgb(35_80_255/45%),0_30px_60px_-30px_rgb(0_0_0/45%)] ring-1 ring-[rgb(134_180_255/22%)] sm:rounded-[28px] sm:p-[12px]">
            <div className="relative aspect-[16/10] overflow-hidden rounded-[12px] bg-background sm:rounded-[17px]">
              <Image
                src={APP_SHOT.src}
                alt="The Strix Home dashboard: this week's videos against a weekly goal, a chart of the library growing, the next seven days of the calendar, a box to start the next video and the plan's usage."
                fill
                preload
                fetchPriority="high"
                sizes="(min-width: 1240px) 1156px, calc(100vw - 36px)"
                className="object-cover object-top"
              />
            </div>
          </div>
          {/* The stand: a slim neck and a flat foot. */}
          <div aria-hidden className="mx-auto h-[34px] w-[16%] min-w-[70px] bg-[linear-gradient(180deg,#8ca5d8_0%,#e2eeff_32%,#9eb7e6_100%)] [clip-path:polygon(10%_0,90%_0,100%_100%,0_100%)] sm:h-[64px]" />
          <div aria-hidden className="mx-auto h-[7px] w-[30%] min-w-[130px] rounded-t-[3px] rounded-b-[10px] bg-[linear-gradient(180deg,#c9d6ee,#8ea3c9)] shadow-[0_22px_34px_-14px_rgb(0_0_0/45%)] sm:h-[11px]" />
          <figcaption className="sr-only">A screenshot of Strix showing a finished video.</figcaption>
        </figure>

      </div>
    </section>
  );
}

/**
 * Two handwritten notes above the display's top corners, each with a hand-drawn arrow curving down into
 * the screen: the left one at the drawn video, the right one at the scene panel. When the display
 * arrives, each note writes itself in and then its arrow draws (.mk-write, .mk-draw); both are static
 * under reduced motion. Kept inside the gap above the display, so they never touch the prompt.
 */
function Notes() {
  return (
    <div data-reveal aria-hidden className={cn(hand.variable, "mk-notes")}>
      <Note side="left" lines={["your week,", "at a glance"]} delay={0.35} />
      <Note side="right" lines={["watch your", "channel grow"]} delay={0.95} />
    </div>
  );
}

/** Sizes and placement live in marketing.css (.mk-note), so phones get the small version. */
function Note({ side, lines, delay }: { side: "left" | "right"; lines: string[]; delay: number }) {
  const left = side === "left";
  return (
    <div className={cn("mk-note", left ? "mk-note-l" : "mk-note-r")}>
      <p className="mk-write" style={{ "--d": `${delay}s` } as React.CSSProperties}>
        {lines.map((l) => (
          <span key={l} className="block">
            {l}
          </span>
        ))}
      </p>
      <svg viewBox="0 0 120 104" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <g className="mk-draw" style={{ "--d": `${delay + 0.5}s` } as React.CSSProperties}>
          <path pathLength={1} d={left ? "M6 7c34 0 64 12 82 36 13 18 18 34 20 54" : "M6 10c30-4 62 8 80 32 14 19 20 36 22 55"} />
          <path pathLength={1} d="M97 86l11 13 10-15" />
        </g>
      </svg>
    </div>
  );
}
