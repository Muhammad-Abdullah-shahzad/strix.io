import type { Style } from "@strix/shared";
import { cn } from "@/lib/utils";
import { styleLabel, worldColor } from "./video-utils";

/** A style's name with its world-colour dot: the only place the world colours appear. */
export function StyleTag({
  style,
  className,
  dotClassName,
}: {
  style: Style;
  className?: string;
  dotClassName?: string;
}) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <span
        aria-hidden
        className={cn("size-[7px] shrink-0 rounded-full", dotClassName)}
        style={{ background: worldColor(style) }}
      />
      <span className="truncate">{styleLabel(style)}</span>
    </span>
  );
}
