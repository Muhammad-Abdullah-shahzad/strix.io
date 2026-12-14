/**
 * A section's title, the same everywhere: centred Archivo capitals at the one section size (`mk-h2`),
 * the accent words in the page gradient, and one short line under it. Colours come from the tokens, so
 * it reads right on ice and inside `.mk-dark` navy blocks alike.
 */
import { cn } from "@/lib/utils";

export function SectionHead({
  id,
  lead,
  hot,
  tail,
  aside,
  className,
}: {
  id: string;
  /** Words before the accent. */
  lead?: string;
  /** The accent words, set in the gradient. */
  hot: string;
  /** Words after the accent. */
  tail?: string;
  aside?: React.ReactNode;
  className?: string;
}) {
  return (
    <div data-reveal className={cn("flex flex-col items-center gap-6 text-center", className)}>
      <h2 id={id} className="poster mk-h2 mx-auto max-w-[14ch] text-balance text-foreground">
        {lead && <>{lead} </>}
        <span className="mk-band">{hot}</span>
        {tail && <> {tail}</>}
      </h2>
      {aside && <p className="max-w-[44ch] text-[18px] leading-relaxed text-pretty text-muted-foreground">{aside}</p>}
    </div>
  );
}
