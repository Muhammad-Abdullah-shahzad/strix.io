"use client";

/**
 * The landing navbar: full width over the hero, then it condenses into a floating pill (like the app's
 * dock) once the page scrolls. An ember underline follows the section on screen. A signed-in visitor
 * (GET /api/me answers 200) sees "Open Strix" instead of "Log in" and "Start free".
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { cn } from "@/lib/utils";
import { StrixMark } from "@/components/shell/strix-mark";
import { FireLink, QuietLink } from "./fire-link";

const LINKS = [
  { id: "styles", label: "Styles" },
  { id: "how", label: "How it works" },
  { id: "pricing", label: "Pricing" },
] as const;

const SPRING = { type: "spring", stiffness: 380, damping: 34 } as const;
const EASE = [0.22, 1, 0.36, 1] as const;

/** Any answer but 200 (signed out, not built yet, offline) counts as signed out. */
function useSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/me", { signal: ctrl.signal, credentials: "same-origin", cache: "no-store" })
      .then((r) => setSignedIn(r.ok))
      .catch(() => {});
    return () => ctrl.abort();
  }, []);
  return signedIn;
}

/** The section nearest the middle of the screen, among the navbar's links. */
function useActiveSection(): string | null {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        setActive(LINKS.find((l) => seen.get(l.id))?.id ?? null);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const l of LINKS) {
      const el = document.getElementById(l.id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  return active;
}

export function Navbar() {
  const { scrollY } = useScroll();
  const [condensed, setCondensed] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setCondensed(y > 40));
  const signedIn = useSignedIn();
  const active = useActiveSection();
  const [hover, setHover] = useState<string | null>(null);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 sm:pt-4">
      <motion.nav
        aria-label="Main"
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1, maxWidth: condensed ? 880 : 1280 }}
        transition={{ y: { duration: 0.7, ease: EASE }, opacity: { duration: 0.7 }, maxWidth: SPRING }}
        className={cn(
          "pointer-events-auto flex w-full items-center gap-1 rounded-full py-1.5 pr-1.5 pl-2 transition-[background-color,box-shadow,backdrop-filter] duration-500",
          condensed
            ? "bg-[rgba(28,21,18,.82)] shadow-[0_18px_50px_-12px_rgba(0,0,0,.8),0_0_0_1px_rgba(255,160,100,.16),0_0_40px_-10px_rgba(255,77,26,.35)] backdrop-blur-xl"
            : "bg-transparent shadow-[0_0_0_1px_rgba(255,160,100,0)]",
        )}
      >
        <Link
          href="#top"
          aria-label="Strix, back to the top"
          className="flex shrink-0 items-center gap-2 rounded-full py-1 pr-3 pl-1.5 focus-visible:outline-2 focus-visible:outline-glow"
        >
          <StrixMark className="size-[30px]" />
          <span className="display text-[19px]">Strix</span>
        </Link>

        <ul className="mx-auto hidden items-center gap-0.5 md:flex" onMouseLeave={() => setHover(null)}>
          {LINKS.map((l) => (
            <li key={l.id}>
              <a
                href={`#${l.id}`}
                onMouseEnter={() => setHover(l.id)}
                onFocus={() => setHover(l.id)}
                onBlur={() => setHover(null)}
                aria-current={active === l.id ? "location" : undefined}
                className="relative flex h-10 items-center rounded-full px-4 text-[14.5px] focus-visible:outline-2 focus-visible:outline-glow"
              >
                {hover === l.id && <motion.span layoutId="mk-nav-hover" className="absolute inset-0 rounded-full bg-raised" transition={SPRING} />}
                <span className={cn("relative transition-colors duration-200", active === l.id ? "text-foreground" : "text-muted-foreground")}>
                  {l.label}
                </span>
                {active === l.id && (
                  <motion.span
                    layoutId="mk-nav-active"
                    className="fire-bar absolute right-4 -bottom-0.5 left-4 h-[2px] rounded-full"
                    transition={SPRING}
                  />
                )}
              </a>
            </li>
          ))}
        </ul>

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <AnimatePresence mode="popLayout" initial={false}>
            {signedIn ? (
              <motion.div
                key="in"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={SPRING}
              >
                <FireLink href="/home" size="sm" magnet={false}>
                  Open Strix
                </FireLink>
              </motion.div>
            ) : (
              <motion.div
                key="out"
                className="flex items-center gap-1"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={SPRING}
              >
                <QuietLink href="/login">Log in</QuietLink>
                <FireLink href="/signup" size="sm" magnet={false}>
                  Start free
                </FireLink>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.nav>
    </header>
  );
}
