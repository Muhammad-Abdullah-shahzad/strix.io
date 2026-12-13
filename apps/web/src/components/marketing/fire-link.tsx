"use client";

/**
 * The landing page's main actions: the app's fire fill, pulled a little towards the pointer
 * (React Bits Magnet, off for touch and reduced motion).
 */
import Link from "next/link";
import Magnet from "@/components/reactbits/Magnet";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "h-10 px-4 text-[14.5px] rounded-full",
  md: "h-12 px-6 text-[16px] rounded-full",
  lg: "h-14 px-8 text-[17px] rounded-full",
} as const;

export const fireClass = (size: keyof typeof SIZES = "md") =>
  cn(
    "fire inline-flex items-center justify-center font-semibold whitespace-nowrap transition-[filter,box-shadow,transform] duration-200",
    "hover:brightness-110 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-glow",
    SIZES[size],
  );

/** The second action beside a fire one: warm outline, same size. */
export const emberOutlineClass = (size: keyof typeof SIZES = "md") =>
  cn(
    "inline-flex items-center justify-center font-semibold whitespace-nowrap bg-raised text-foreground transition-[box-shadow,background-color,transform] duration-200",
    "shadow-[inset_0_0_0_1px_rgba(255,180,140,.2)] hover:bg-[#33261f] hover:shadow-[inset_0_0_0_1px_rgba(255,138,43,.55),0_8px_30px_-10px_rgba(255,77,26,.45)]",
    "active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-glow",
    SIZES[size],
  );

export function FireLink({
  href,
  children,
  size = "md",
  variant = "fire",
  block = false,
  className,
  magnet = true,
}: {
  href: string;
  children: React.ReactNode;
  size?: keyof typeof SIZES;
  variant?: "fire" | "quiet";
  /** Fill the width of its container. */
  block?: boolean;
  className?: string;
  magnet?: boolean;
}) {
  const link = (
    <Link href={href} className={cn(variant === "fire" ? fireClass(size) : emberOutlineClass(size), block && "w-full", className)}>
      {children}
    </Link>
  );
  if (!magnet) return link;
  return (
    <Magnet padding={70} magnetStrength={5} maxOffset={12} scale={1.03} wrapperClassName={block ? "w-full" : "shrink-0"}>
      {link}
    </Magnet>
  );
}

/** Quiet secondary link, sized to sit beside a FireLink. */
export function QuietLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-10 items-center rounded-full px-4 text-[14.5px] text-foreground/85 transition-colors duration-200 hover:bg-raised hover:text-foreground",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glow",
        className,
      )}
    >
      {children}
    </Link>
  );
}
