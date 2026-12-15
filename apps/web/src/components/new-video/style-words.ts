/** How styles, formats and lengths read in plain words (Make's settings, the progress stage, the Library and the editor). */
import type { Format } from "@strix/shared";
import { worldColor } from "@/lib/worlds";

export { worldColor };

/** "a vertical short" / "a widescreen video". */
export function formatPhrase(format: Format): string {
  return format === "short" ? "a vertical short" : "a widescreen video";
}

/** 45 → "45 seconds"; 90 → "1 minute 30 seconds"; 480 → "8 minutes". */
export function lengthWords(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} seconds`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  const min = `${m} minute${m === 1 ? "" : "s"}`;
  return r ? `${min} ${r} seconds` : min;
}

/** 45 → "45 s"; 90 → "1:30". For the big animated length number. */
export function lengthShort(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} s`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const NUMBER_WORDS = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
];

/** 5 → "Five" (sentence start); larger numbers stay digits. */
export function numberWord(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

/** Engine step summaries use "a · b"; the owner's rules keep middle dots out of the UI. */
export function tidy(text: string): string {
  return text.replace(/\s*·\s*/g, ", ");
}
