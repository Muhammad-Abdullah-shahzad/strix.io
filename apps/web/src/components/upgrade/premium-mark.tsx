import { cn } from "@/lib/utils";

/** The small word on anything Free can't use (no lock icon, owner's rules). */
export function PremiumMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-[20px] items-center rounded-full bg-[rgba(18,13,11,.78)] px-2 text-[11px] leading-none font-medium text-glow ring-1 ring-[rgba(255,138,43,.45)] backdrop-blur-sm",
        className,
      )}
    >
      Premium
    </span>
  );
}
