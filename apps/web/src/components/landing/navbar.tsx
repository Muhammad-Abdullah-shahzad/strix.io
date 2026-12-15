"use client";

/**
 * The landing navbar (after akai.run): fixed at the top, transparent over the black page, and a blurred,
 * slightly darker strip once the page has scrolled. Logo left, three section links centred, "Log in" and
 * "Get started" right. On phones a menu button opens a full-width dark panel with the same links.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Owl } from "./owl";
import { cn } from "@/lib/utils";
import "./navbar.css";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
] as const;

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => setScrolled(window.scrollY > 8);
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, []);

  // The phone menu: Escape closes it and gives focus back to the button; focus moves into it on open.
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onResize = () => window.innerWidth >= 768 && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <header className={cn("lp-nav", (scrolled || open) && "lp-nav-solid")}>
      <nav aria-label="Main" className="lp-nav-row">
        <Link href="/" className="lp-nav-logo lp-focus" aria-label="Strix home">
          <Owl className="size-[26px]" />
          <span>Strix</span>
        </Link>

        <ul className="lp-nav-links">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="lp-nav-link lp-focus">
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="lp-nav-end">
          <Link href="/login" className="lp-nav-link lp-nav-login lp-focus">
            Log in
          </Link>
          <Link href="/signup" className="lp-btn lp-btn-primary lp-nav-cta">
            Get started
          </Link>
          <button
            ref={button}
            type="button"
            className="lp-nav-menu lp-focus"
            aria-expanded={open}
            aria-controls="lp-nav-panel"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            <span aria-hidden data-open={open || undefined} className="lp-nav-burger">
              <span />
              <span />
            </span>
          </button>
        </div>
      </nav>

      <div id="lp-nav-panel" ref={panel} className="lp-nav-panel" data-open={open || undefined} inert={!open}>
        <ul>
          {LINKS.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="lp-nav-panel-link lp-focus" onClick={() => setOpen(false)}>
                {l.label}
              </a>
            </li>
          ))}
          <li>
            <Link href="/login" className="lp-nav-panel-link lp-focus" onClick={() => setOpen(false)}>
              Log in
            </Link>
          </li>
        </ul>
        <Link href="/signup" className="lp-btn lp-btn-primary w-full" onClick={() => setOpen(false)}>
          Get started
        </Link>
      </div>
    </header>
  );
}
