/** Terms: a plain draft of the rules for using Strix, to be reviewed before launch. */
import type { Metadata } from "next";
import { PLANS } from "@strix/shared";
import { FooterLegalPage, type LegalSection } from "@/components/landing/footer-legal";

export const metadata: Metadata = { title: "Terms" };

const SECTIONS: LegalSection[] = [
  {
    title: "Using Strix",
    body: [
      "Strix turns a product link or a prompt into a short video: a script, a voice and scenes in the style you pick. You need an account and an AI command-line tool of your own, signed in on your computer, to make videos.",
    ],
  },
  {
    title: "Your videos",
    body: [
      "What you make with Strix is yours to post, edit and monetize. You're responsible for what you ask it to make and where you post it, including following YouTube's rules.",
    ],
  },
  {
    title: "Your AI tool",
    body: [
      "Videos are made with your own AI tool under your own account, so its terms and limits apply to that use as well as these.",
    ],
  },
  {
    title: "Plans and cancelling",
    body: [
      `${PLANS.free.label} has the limits shown on the pricing page. ${PLANS.premium.label} renews each period until you cancel; you can cancel any time from your account page, and it stays on until the end of the period you paid for.`,
    ],
  },
  {
    title: "Contact",
    body: ["Questions about these terms? Reach us from your account page once you're signed in."],
  },
];

export default function TermsPage() {
  return <FooterLegalPage title="Terms" sections={SECTIONS} />;
}
