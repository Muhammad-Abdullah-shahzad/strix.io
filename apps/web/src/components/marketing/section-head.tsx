/**
 * A section's poster headline (Look v3): heavy capitals with one part set on an ink band, rising in as it
 * comes on screen. `aside` is the one short line that sits beside it on wide screens.
 */
import { cn } from "@/lib/utils";

export function SectionHead({
  id,
  lead,
  hot,
  tail,
  aside,
  center = false,
  tone = "ink",
  className,
}: {
  id: string;
  /** Words before the orange part. */
  lead?: string;
  /** The accent words. */
  hot: string;
  /** Words after the orange part. */
  tail?: string;
  aside?: React.ReactNode;
  center?: boolean;
  /** "cream" for the dark panel. */
  tone?: "ink" | "cream";
  className?: string;
}) {
  return (
    <div
      data-reveal
      className={cn(
        "flex flex-col gap-x-12 gap-y-5",
        center ? "items-center text-center" : "lg:flex-row lg:items-end lg:justify-between",
        className,
      )}
    >
      <h2
        id={id}
        className={cn("poster max-w-[16ch] text-[clamp(44px,6.4vw,96px)]", tone === "cream" ? "text-on-ink" : "text-ink", center && "mx-auto")}
      >
        {lead && <>{lead} </>}
        {/* The accent: cream on an ink band (orange text wouldn't keep 3:1 on the deeper page gradient). */}
        <span className={tone === "cream" ? "text-orange" : "mk-band"}>{hot}</span>
        {tail && <> {tail}</>}
      </h2>
      {aside && (
        <p className={cn("max-w-[34ch] text-[17px] leading-relaxed text-pretty lg:pb-3", tone === "cream" ? "text-[#a5d8ff]" : "text-muted-foreground")}>{aside}</p>
      )}
    </div>
  );
}
