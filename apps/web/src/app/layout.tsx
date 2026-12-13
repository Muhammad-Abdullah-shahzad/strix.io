import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

/* Bricolage Grotesque for titles, the hero prompt and big numbers; Figtree for everything else. */
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display-face" });
const body = Figtree({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: { default: "Strix", template: "%s · Strix" },
  description: "Faceless videos, drawn in code.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${display.variable} ${body.variable}`}>
      <body className="min-h-dvh font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
