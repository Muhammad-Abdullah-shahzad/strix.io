/**
 * Lays out the hero: the headline block from `children`, then the HeroPrompt card.
 * The prompt shares the navbar pill's width and 12px gutters so the two line up.
 */
import { HeroPrompt } from "./hero-prompt";

export function HeroStage({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto flex max-w-[1440px] flex-col items-center px-5 pt-[124px] pb-[96px] text-center sm:px-8 sm:pt-[150px] sm:pb-[104px]">
      <div className="relative z-30 flex flex-col items-center">{children}</div>

      <div
        className="mk-in relative z-10 mt-9 w-[calc(100%+16px)] max-w-[960px] sm:mt-11 sm:w-[calc(100%+40px)]"
        style={{ "--d": "0.4s" } as React.CSSProperties}
      >
        <HeroPrompt />
      </div>
    </div>
  );
}
