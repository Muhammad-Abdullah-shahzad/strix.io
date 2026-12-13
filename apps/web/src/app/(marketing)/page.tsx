/**
 * The landing page (docs/decisions/phase-5.md §5), rendered statically. Every clip on it is a real
 * Strix output served from public/marketing, so it needs no engine.
 */
import type { Metadata } from "next";
import { EditorSection } from "@/components/marketing/editor-section";
import { Faq } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { OwnAi } from "@/components/marketing/own-ai";
import { Pricing } from "@/components/marketing/pricing";
import { StylesGallery } from "@/components/marketing/styles-gallery";

const DESCRIPTION =
  "Type a topic and get a finished faceless video: script, voice and every scene drawn in one of seven styles, made on the AI you already use.";

export const metadata: Metadata = {
  // Social images need an absolute origin; set STRIX_SITE_URL once the site has its public address.
  metadataBase: new URL(process.env.STRIX_SITE_URL ?? "http://127.0.0.1:3200"),
  title: { absolute: "Strix: one sentence in, a finished video out" },
  description: DESCRIPTION,
  openGraph: {
    title: "Strix: one sentence in, a finished video out",
    description: DESCRIPTION,
    type: "website",
    siteName: "Strix",
  },
  twitter: {
    card: "summary_large_image",
    title: "Strix: one sentence in, a finished video out",
    description: DESCRIPTION,
  },
};

export default function LandingPage() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <StylesGallery />
      <OwnAi />
      <EditorSection />
      <Pricing />
      <Faq />
      <FinalCta />
    </>
  );
}
