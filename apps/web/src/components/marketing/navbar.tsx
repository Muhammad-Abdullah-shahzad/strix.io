"use client";

/**
 * The landing navbar: a crisp white floating glass pill on the white + blue shade canvas.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { InkDot, inkClass } from "./buttons";
import { Owl } from "./owl";

const LINKS = [
  { id: "features", label: "Features" },
  { id: "styles", label: "Styles" },
  { id: "pricing", label: "Pricing" },
  { id: "faq", label: "FAQ" },
] as const;

function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/auth/get-session", { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ user?: { id?: string } } | null>) : null))
      .then((body) => alive && setSignedIn(Boolean(body?.user?.id)))
      .catch(() => alive && setSignedIn(false));
    return () => {
      alive = false;
    };
  }, []);
  return signedIn;
}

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
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const sync = () => setScrolled(window.scrollY > 24);
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, []);
  const signedIn = useSignedIn();
  const active = useActiveSection();

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 sm:pt-4">
      <nav
        aria-label="Main"
        className={cn(
          "mk-nav pointer-events-auto flex w-full max-w-[960px] items-center gap-2 rounded-full border border-[rgb(30_63_216/12%)] py-1.5 pr-1.5 pl-3 backdrop-blur-xl transition-[box-shadow,background-color] duration-500 sm:pl-4",
          scrolled ? "bg-[rgb(255_255_255/94%)] shadow-[var(--shadow-lift)]" : "bg-[rgb(255_255_255/86%)] shadow-[var(--shadow-card)]",
        )}
      >
        <Link href="#top" className="flex shrink-0 items-center gap-2 rounded-full py-1 pr-2 focus-visible:outline-2 focus-visible:outline-[#1e3fd8]">
          <Owl className="size-[28px]" />
          <span className="display text-[18px] text-[#09133a]">Strix</span>
        </Link>

        <ul className="mx-auto hidden items-center gap-0.5 md:flex">
          {LINKS.map((l) => {
            const on = active === l.id;
            return (
              <li key={l.id}>
                <a
                  href={`#${l.id}`}
                  aria-current={on ? "true" : undefined}
                  className={cn(
                    "relative flex h-10 items-center rounded-full px-4 text-[14.5px] transition-colors duration-200 hover:bg-[#e8f1ff] focus-visible:outline-2 focus-visible:outline-[#1e3fd8]",
                    on ? "text-[#09133a]" : "text-[#2f467d] hover:text-[#09133a]",
                  )}
                >
                  {l.label}
                  <span
                    aria-hidden
                    className={cn(
                      "absolute bottom-[6px] left-1/2 h-[2px] w-5 -translate-x-1/2 rounded-full bg-[#1e3fd8] transition-[opacity,transform] duration-300",
                      on ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
                    )}
                  />
                </a>
              </li>
            );
          })}
        </ul>

        <div className={cn("ml-auto flex shrink-0 items-center gap-1 transition-opacity duration-300 md:ml-0", signedIn === null && "opacity-0")}>
          {signedIn ? (
            <Link href="/home" className={inkClass("sm")}>
              <InkDot />
              Open Strix
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden h-10 items-center rounded-full px-4 text-[14.5px] text-[#09133a] transition-colors hover:bg-[#e8f1ff] focus-visible:outline-2 focus-visible:outline-[#1e3fd8] min-[380px]:flex"
              >
                Log in
              </Link>
              <Link href="/signup" className={inkClass("sm")}>
                <InkDot />
                Start free
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
