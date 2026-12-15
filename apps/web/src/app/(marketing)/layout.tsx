/**
 * The marketing site's frame (owner, 2026-12-15, after akai.run): near-black, Inter for everything (Funnel
 * Sans in the hero, after agentmail.to) and Geist Mono for small uppercase labels, its own navbar and footer. The theme lives in
 * components/landing/landing.css, scoped to `.lp-root`, so the app keeps its own.
 */
import type { Metadata } from "next";
import { Funnel_Sans, Geist_Mono, Inter } from "next/font/google";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { SmoothScroll } from "@/components/landing/smooth-scroll";
import { cn } from "@/lib/utils";
import "@/components/landing/landing.css";

const lpSans = Inter({ subsets: ["latin"], variable: "--font-lp-sans" });
const lpHero = Funnel_Sans({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-lp-hero" });
const lpMono = Geist_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-lp-mono" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.STRIX_SITE_URL ?? "http://127.0.0.1:3200"),
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "lp-root relative min-h-dvh overflow-x-clip",
        lpSans.variable,
        lpHero.variable,
        lpMono.variable,
      )}
    >
      <a
        href="#main"
        className="lp-btn lp-btn-primary fixed top-3 left-3 z-[60] -translate-y-20 focus:translate-y-0"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main" className="relative">
        {children}
      </main>
      <Footer />
      <SmoothScroll />
    </div>
  );
}
