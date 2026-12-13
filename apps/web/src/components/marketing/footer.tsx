import Link from "next/link";
import { StrixMark } from "@/components/shell/strix-mark";

const LINKS = [
  { href: "#styles", label: "Styles" },
  { href: "#how", label: "How it works" },
  { href: "#pricing", label: "Pricing" },
  { href: "/login", label: "Log in" },
];

export function Footer() {
  return (
    <footer className="relative border-t border-border bg-background">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex items-center gap-3">
          <StrixMark className="size-7" blink={false} />
          <p className="text-[14.5px] text-muted-foreground">
            <span className="display text-[16px] text-foreground">Strix</span> Faceless videos, drawn in code.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[14.5px]">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-muted-foreground transition-colors duration-200 hover:text-foreground focus-visible:outline-2 focus-visible:outline-glow">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="text-[13.5px] text-muted-foreground">© {new Date().getFullYear()} Strix</p>
      </div>
    </footer>
  );
}
