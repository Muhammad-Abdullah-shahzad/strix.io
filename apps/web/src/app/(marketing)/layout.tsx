/**
 * The marketing site's own frame: no app dock, its own navbar and footer, one small effects island,
 * on a navy-to-ice canvas after 8x.social. Loads the landing page's own typography scoped to `.mk-root`.
 */
import type { Metadata } from "next";
import { Archivo, Geist_Mono, Hanken_Grotesk } from "next/font/google";
import { PageEffects } from "@/components/marketing/effects";
import { Footer } from "@/components/marketing/footer";
import { Navbar } from "@/components/marketing/navbar";
import { cn } from "@/lib/utils";
import "@/components/marketing/marketing.css";

/* Hanken Grotesk for reading and UI; Archivo's condensed black cut (wdth 62) for poster capitals. */
const mkBody = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-mk-body" });
const mkPoster = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-mk-poster" });
const mkMono = Geist_Mono({ subsets: ["latin"], weight: ["300", "400", "500"], variable: "--font-mk-mono" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.STRIX_SITE_URL ?? "http://127.0.0.1:3200"),
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "mk-root relative min-h-dvh overflow-x-clip text-foreground",
        mkBody.variable,
        mkPoster.variable,
        mkMono.variable,
      )}
    >
      <a
        href="#main"
        className="ink fixed top-3 left-3 z-[60] -translate-y-20 rounded-full px-4 py-2 text-[14px] transition-transform focus:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main" className="relative">
        {children}
      </main>
      <Footer />
      <PageEffects />
    </div>
  );
}
