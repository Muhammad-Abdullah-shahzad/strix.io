"use client";

/**
 * Section headings reveal word by word out of a blur as they scroll into view (React Bits BlurText).
 * The heading element carries the text for assistive tech; the animated copy is hidden from it.
 */
import BlurText from "@/components/reactbits/BlurText";
import { cn } from "@/lib/utils";

export function SectionTitle({
  id,
  text,
  className,
  align = "left",
}: {
  id: string;
  text: string;
  className?: string;
  align?: "left" | "center";
}) {
  return (
    <div className={cn("display text-[clamp(36px,5.2vw,72px)] leading-[0.98] tracking-[-0.04em]", className)}>
      <h2 id={id} className="sr-only">
        {text}
      </h2>
      <div aria-hidden>
        <BlurText
          text={text}
          animateBy="words"
          direction="bottom"
          delay={70}
          stepDuration={0.4}
          blur={12}
          distance={28}
          threshold={0.4}
          className={cn("m-0", align === "center" && "justify-center text-center")}
        />
      </div>
    </div>
  );
}
