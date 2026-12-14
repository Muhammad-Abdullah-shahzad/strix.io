import { cn } from "@/lib/utils";

/** The small word on anything Free can't use: an ink pill with an orange dot (no lock icon, owner's rules). */
export function PremiumMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-[20px] items-center gap-1.5 rounded-full bg-ink px-2 text-[11px] leading-none font-medium text-on-ink",
        className,
      )}
    >
      <span aria-hidden className="size-[5px] rounded-full bg-orange" />
      Premium
    </span>
  );
}
