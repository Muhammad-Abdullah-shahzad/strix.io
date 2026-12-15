/**
 * The landing page (owner's redesign, 2026-12-15, after akai.run), rendered statically. Every clip and
 * still on it is a real Strix output served from public/marketing, so it needs no engine.
 */
import type { Metadata } from "next";
import { AppWindow } from "@/components/landing/app-window";
import { Cta } from "@/components/landing/cta";
import { Faq } from "@/components/landing/faq";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Models } from "@/components/landing/models";
import { Pricing } from "@/components/landing/pricing";

const DESCRIPTION =
  "Type a topic and get a finished faceless video: script, voice and every scene drawn in one of seven styles, made on the AI you already use.";

export const metadata: Metadata = {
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

/** The order is the owner's (2026-12-15): every section is one full screen. */
export default function LandingPage() {
  return (
    <>
      <Hero />
      <AppWindow />
      <HowItWorks />
      <Models />
      <Pricing />
      <Faq />
      <Cta />
    </>
  );
}
