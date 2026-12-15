import { cn } from "@/lib/utils";

/** A block the size of what is loading, with a soft light passing over it (globals.css `.skeleton`). */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" aria-hidden className={cn("skeleton", className)} {...props} />;
}

export { Skeleton };
