/**
 * The footer: a crisp white paper card on the white-to-blue canvas, followed by
 * the interactive React Bits <ParticleText /> Strix logo.
 */
import Link from "next/link";
import { InkLink } from "./buttons";
import { FooterLogo } from "./footer-logo";
import { Owl } from "./owl";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "#features", label: "Features" },
      { href: "#styles", label: "Styles" },
      { href: "#pricing", label: "Pricing" },
      { href: "#faq", label: "FAQ" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/signup", label: "Create an account" },
      { href: "/login", label: "Log in" },
    ],
  },
] as const;

const linkClass = "rounded-[6px] text-[15px] text-[#2f467d] transition-colors hover:text-[#1e3fd8] focus-visible:outline-2 focus-visible:outline-[#1e3fd8]";

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="relative overflow-hidden px-3 sm:px-8">
      <div className="paper relative mx-auto max-w-[1240px] rounded-[32px] p-7 sm:p-10">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Link href="#top" className="inline-flex items-center gap-2.5 rounded-full focus-visible:outline-2 focus-visible:outline-[#1e3fd8]">
              <Owl className="size-[34px]" blink={false} />
              <span className="display text-[24px] text-[#09133a]">Strix</span>
            </Link>
            <p className="mt-3 max-w-[28ch] text-[17px] leading-snug text-[#09133a]">
              Faceless videos, <span className="text-[#1e3fd8]">drawn in code.</span>
            </p>
            <InkLink href="/signup" size="sm" className="mt-6">
              Start free
            </InkLink>
          </div>
          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="display text-[15px] tracking-[-0.01em] text-[#2f467d]">{col.title}</p>
              <ul className="mt-4 grid gap-2.5">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className={linkClass}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6 text-[14px] text-[#2f467d]">
          <div className="grid gap-1">
            <p>© {year} Strix</p>
            <p className="text-[13px]">YouTube and TikTok are trademarks of their owners. Strix is not affiliated with or endorsed by them.</p>
          </div>
          <Link href="#top" className={linkClass}>
            Back to the top
          </Link>
        </div>
      </div>

      <div className="mx-auto mt-4 w-full max-w-[1440px] select-none sm:mt-8">
        <FooterLogo />
      </div>
    </footer>
  );
}
