/**
 * The landing footer (after akai.run): the logo and tagline left, two link columns right, then a giant
 * "strix" drawn in glittering specks across the full width, and the copyright and legal links last.
 */
import Link from "next/link";
import { Owl } from "./owl";
import { FooterWordmark } from "./footer-wordmark";
import "./footer.css";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/#how", label: "How it works" },
      { href: "/#pricing", label: "Pricing" },
      { href: "/#faq", label: "FAQ" },
      { href: "/login", label: "Log in" },
    ],
  },
  {
    title: "Make",
    links: [
      { href: "/signup", label: "From a product link" },
      { href: "/signup", label: "From a prompt" },
      { href: "/signup", label: "Calendar" },
      { href: "/signup", label: "YouTube posting" },
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="lp-foot">
      <div className="lp-foot-top">
        <div>
          <Link href="/" className="lp-foot-logo lp-focus" aria-label="Strix home">
            <Owl className="size-[26px]" />
            <span>Strix</span>
          </Link>
          <p className="lp-foot-tag">
            Faceless videos,
            <br />
            made from a link.
          </p>
        </div>
        <nav aria-label="Footer" className="lp-foot-cols">
          {COLUMNS.map((c) => (
            <div key={c.title}>
              <h2 className="lp-mono">{c.title}</h2>
              <ul>
                {c.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="lp-foot-link lp-focus">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <FooterWordmark />
      <div className="lp-foot-bottom">
        <p>© 2026 Strix</p>
        <ul>
          <li>
            <Link href="/privacy" className="lp-foot-legal lp-focus">
              Privacy
            </Link>
          </li>
          <li>
            <Link href="/terms" className="lp-foot-legal lp-focus">
              Terms
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}
