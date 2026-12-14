/**
 * The landing page (docs/decisions/phase-5.md, Landing v2 sections in the Look v3), rendered statically.
 * Every clip and still on it is a real Strix output served from public/marketing, so it needs no engine.
 */
import type { Metadata } from "next";
import { Suspense } from "react";
import { Display } from "@/components/marketing/display";
import { Faq } from "@/components/marketing/faq";
import { Features } from "@/components/marketing/features";
import { FinalCta } from "@/components/marketing/final-cta";
import { Hero } from "@/components/marketing/hero";
import { Pricing } from "@/components/marketing/pricing";
import { Proof } from "@/components/marketing/proof";
import { Steps } from "@/components/marketing/steps";
import { StylesGallery } from "@/components/marketing/styles-gallery";
import { YouTube } from "@/components/marketing/youtube";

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

export default function LandingPage() {
  return (
    <>
      <Hero />
      <Display />
      {/*
       * Each section below the fold is its own Suspense boundary. Nothing here suspends (the HTML is
       * all in the first response); the boundaries let React hydrate the page in small pieces and yield
       * in between, instead of one long task on a slow phone.
       */}
      <Suspense>
        <Features />
      </Suspense>
      <Suspense>
        <Proof />
      </Suspense>
      <Suspense>
        <Steps />
      </Suspense>
      <Suspense>
        <YouTube />
      </Suspense>
      <Suspense>
        <StylesGallery />
      </Suspense>
      <Suspense>
        <Pricing />
      </Suspense>
      <Suspense>
        <Faq />
      </Suspense>
      <Suspense>
        <FinalCta />
      </Suspense>
    </>
  );
}
