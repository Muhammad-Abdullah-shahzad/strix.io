import type { Metadata } from "next";
import { Anton, Bricolage_Grotesque, Figtree } from "next/font/google";
import "./globals.css";

/*
 * Bricolage Grotesque for titles, the hero prompt and big numbers; Figtree for everything else;
 * Anton only for poster capitals (the `.poster` utility).
 */
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display-face" });
const body = Figtree({ subsets: ["latin"], variable: "--font-body" });
const poster = Anton({ subsets: ["latin"], weight: "400", variable: "--font-poster-face" });

export const metadata: Metadata = {
  title: { default: "Strix", template: "%s · Strix" },
  description: "Faceless videos, drawn in code.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${poster.variable}`}>
      <body className="min-h-dvh font-sans">
        {/* App-wide providers (react-query, tooltips) live in the (app) and (auth) layouts, so the
            marketing page doesn't download them. */}
        {children}
      </body>
    </html>
  );
}
