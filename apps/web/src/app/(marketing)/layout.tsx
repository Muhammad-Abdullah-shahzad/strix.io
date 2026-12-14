/**
 * The marketing site's own frame: no app dock, its own navbar and footer, one small effects island,
 * all on the white + blue shade canvas. Loads the landing page's own typography scoped to `.mk-root`.
 */
import type { Metadata } from "next";
import { Barlow_Condensed, Geist_Mono, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import { PageEffects } from "@/components/marketing/effects";
import { Footer } from "@/components/marketing/footer";
import { Navbar } from "@/components/marketing/navbar";
import { cn } from "@/lib/utils";
import "@/components/marketing/marketing.css";

const mkDisplay = Space_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-mk-display" });
const mkBody = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-mk-body" });
const mkPoster = Barlow_Condensed({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-mk-poster" });
const mkMono = Geist_Mono({ subsets: ["latin"], weight: ["300", "400", "500"], variable: "--font-mk-mono" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.STRIX_SITE_URL ?? "http://127.0.0.1:3200"),
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "mk-root relative min-h-dvh overflow-x-clip text-foreground",
        mkDisplay.variable,
        mkBody.variable,
        mkPoster.variable,
        mkMono.variable,
      )}
    >
      <a
        href="#main"
        className="ink fixed top-3 left-3 z-[60] -translate-y-20 rounded-full px-4 py-2 text-[14px] transition-transform focus:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e3fd8]"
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
