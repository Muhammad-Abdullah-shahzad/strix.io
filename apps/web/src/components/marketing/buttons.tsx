/**
 * The landing page's three buttons, one look each everywhere: `.fire` blue gradient pill for the main
 * action, `.mk-btn-paper` for the second choice (white on ice, a glass ring on navy), and `.ink` (CSS only) for a strong neutral.
 */
import Link from "next/link";
import { cn } from "@/lib/utils";

type Size = "sm" | "md" | "lg";

const HEIGHT: Record<Size, string> = {
  sm: "h-10 text-[14.5px] pl-4.5 pr-1.5 gap-3",
  md: "h-12 text-[16px] pl-5.5 pr-1.5 gap-3.5",
  lg: "h-14 text-[17px] pl-7 pr-2 gap-4",
};

const CHIP: Record<Size, string> = { sm: "size-7", md: "size-9", lg: "size-10" };

const BASE =
  "group/btn relative inline-flex shrink-0 items-center rounded-full font-semibold whitespace-nowrap transition-[transform,box-shadow,background-color] duration-300 ease-out active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-primary";

export function ArrowChip({ size = "md", tone = "ink" }: { size?: Size; tone?: "ink" | "orange" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full transition-transform duration-300 ease-out group-hover/btn:translate-x-0.5",
        tone === "ink" ? "bg-white text-[#2350ff]" : "fire",
        CHIP[size],
      )}
    >
      <svg viewBox="0 0 16 16" className="size-[45%]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 8h10M9 4l4 4-4 4" />
      </svg>
    </span>
  );
}

export const fireClass = (size: Size = "md") => cn(BASE, "fire", HEIGHT[size]);


const paperClass = (size: Size = "md") =>
  cn(
    BASE,
    "mk-btn-paper",
    size === "sm" ? "h-10 px-4.5 text-[14.5px]" : size === "md" ? "h-12 px-6 text-[16px]" : "h-14 px-7 text-[17px]",
  );


export function FireLink({ href, children, size = "md", className }: { href: string; children: React.ReactNode; size?: Size; className?: string }) {
  return (
    <Link href={href} className={cn(fireClass(size), className)}>
      <span>{children}</span>
      <ArrowChip size={size} />
    </Link>
  );
}


export function PaperLink({ href, children, size = "md", className }: { href: string; children: React.ReactNode; size?: Size; className?: string }) {
  return (
    <Link href={href} className={cn(paperClass(size), className)}>
      {children}
    </Link>
  );
}
