"use client";

/**
 * Circular loop of Strix style videos powered by React Bits <CircularGallery />.
 */
import dynamic from "next/dynamic";
import type { CircularGalleryItem } from "@/components/reactbits/CircularGallery";
import type { ReelData } from "./reel-row";

const CircularGallery = dynamic(() => import("@/components/reactbits/CircularGallery"), { ssr: false });

export function StylesCircularGallery({ reels }: { reels: ReelData[] }) {
  const items: CircularGalleryItem[] = reels.map((r) => ({
    image: r.clip.still,
    video: r.clip.src,
    text: r.label,
    description: r.topic,
    alt: `A ${r.label} video made with Strix: ${r.topic}`,
  }));

  return (
    <div className="mt-10 sm:mt-12">
      <div className="relative h-[480px] w-full sm:h-[560px] lg:h-[630px]">
        <CircularGallery
          items={items}
          bend={2.0}
          itemSize={0.96}
          itemAspect={0.5625}
          gap={0.28}
          borderRadius={0.07}
          wave={0.85}
          fadeEdges={0.12}
          shadow={0.18}
          textColor="#0b0b0c"
          font="500 26px Space Grotesk"
          fontUrl="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600&display=swap"
          scrollSpeed={2}
          scrollEase={0.05}
          autoScroll={0.55}
          openOnClick
          intro
        />
      </div>
      <p className="mt-3 text-center text-[13.5px] text-muted-foreground">
        Drag or scroll the loop, or click any video to watch full-size with sound.
      </p>
    </div>
  );
}
