/**
 * The styles section: "Choose your style.", showing real Strix videos in an infinite circular loop
 * using React Bits <CircularGallery />, plus upcoming styles.
 */
import { COMING_STYLES, REELS } from "./content";
import { SectionHead } from "./section-head";
import { StylesCircularGallery } from "./styles-circular-gallery";

export function StylesGallery() {
  return (
    <section id="styles" aria-labelledby="styles-title" className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-[1240px]">
        <SectionHead id="styles-title" lead="Choose your" hot="style." aside="Every scene is drawn fresh for your script. No stock footage." />
      </div>
      <StylesCircularGallery reels={REELS.map(({ style, label, topic, clip }) => ({ style, label, topic, clip }))} />
      <p data-reveal className="mx-auto mt-10 max-w-[1240px] text-[16px] leading-relaxed text-muted-foreground">
        <span className="text-foreground">More on the way:</span> {COMING_STYLES.join(", ").replace(/, ([^,]*)$/, " and $1")}.
      </p>
    </section>
  );
}
