/**
 * The handwriting face for the two notes around the big display, loaded for the landing page only.
 * It is exposed as a CSS variable and marketing.css only applies it once the notes are revealed, so the
 * browser fetches it after the page has settled, never alongside the headline and the screenshot.
 */
import { Caveat } from "next/font/google";

export const hand = Caveat({ subsets: ["latin"], weight: ["600"], display: "swap", preload: false, variable: "--font-hand" });
