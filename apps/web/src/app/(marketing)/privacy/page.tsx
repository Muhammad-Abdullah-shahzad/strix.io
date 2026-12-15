/** Privacy: a plain draft of what Strix keeps and why, to be reviewed before launch. */
import type { Metadata } from "next";
import { FooterLegalPage, type LegalSection } from "@/components/landing/footer-legal";

export const metadata: Metadata = { title: "Privacy" };

const SECTIONS: LegalSection[] = [
  {
    title: "What we keep",
    body: [
      "Your account's email address and name, so you can sign in and we can tell you about your account. If you subscribe, the state of your plan.",
      "The topics, links and settings you give Strix, and the videos it makes, so you can find them again in your library.",
    ],
  },
  {
    title: "Where your videos are made",
    body: [
      "Videos are made on your own computer, with the AI command-line tool you already use and are signed in to (such as Claude Code, Codex CLI or Gemini CLI). Your prompts go to that tool under your own account and its own terms.",
    ],
  },
  {
    title: "YouTube",
    body: [
      "If you connect a YouTube channel, Strix uses that access only to upload the videos you choose or schedule. You can disconnect it at any time from Strix or from your Google account.",
    ],
  },
  {
    title: "What we don't do",
    body: ["We don't sell your data, and we don't use your videos to advertise anything."],
  },
  {
    title: "Contact",
    body: [
      "Questions about your data, or want your account deleted? Reach us from your account page once you're signed in.",
    ],
  },
];

export default function PrivacyPage() {
  return <FooterLegalPage title="Privacy" sections={SECTIONS} />;
}
