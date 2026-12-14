/**
 * Real Strix outputs shown on the landing page. Every clip and still in public/marketing/ was cut from a
 * finished video in runs/ or copied from assets/style-previews (docs/decisions/phase-5.md: real outputs
 * only). Nothing here is invented: the scenes, the script lines and their sources, the word timings, the
 * titles and the edit come from the "Why cats almost always land on their feet" run (toon-3d, voice
 * Heart), including its edit history.
 */
import { IMPLEMENTED_STYLES, STYLE_INFO, type Style } from "@strix/shared";
import { LANGUAGES } from "@/components/channels/languages";
import type { Clip } from "./media";

export * from "./media";

/**
 * The showcase reels: the first 9 seconds, with sound, of a finished video in each built style (cut from
 * runs/; the slides style, kinetic-explainer, isn't shown). `topic` is what that video was asked to be.
 */
const REEL_TOPICS: Array<{ style: Style; topic: string }> = [
  { style: "cartoon-story", topic: "Why the Roman Empire really fell" },
  { style: "stick-story", topic: "How a con man sold the Eiffel Tower twice" },
  { style: "pixel-story", topic: "How a con man sold the Eiffel Tower twice" },
  { style: "blocky-3d", topic: "How one hot summer of bad smells gave London its sewers" },
  { style: "lowpoly-3d", topic: "How a con man sold the Eiffel Tower twice" },
  { style: "toon-3d", topic: "Why cats almost always land on their feet" },
];
export const REELS = REEL_TOPICS.map(({ style, topic }) => ({
  style,
  topic,
  label: STYLE_INFO[style].label,
  clip: { src: `/marketing/reels/${style}.mp4`, still: `/marketing/reels/${style}.jpg` } satisfies Clip,
}));
export const reelOf = (style: Style) => REELS.find((r) => r.style === style)!;

/** Styles named in the catalogue that aren't built yet. */
export const COMING_STYLES = (Object.keys(STYLE_INFO) as Style[])
  .filter((s) => !IMPLEMENTED_STYLES.includes(s))
  .map((s) => STYLE_INFO[s].label);

/** Real numbers only (owner's rule). Voices: the Kokoro catalogue the engine offers. */
export const NUMBERS = [
  { value: 54, label: "voices" },
  { value: LANGUAGES.length, label: "languages" },
  { value: IMPLEMENTED_STYLES.length, label: "styles" },
] as const;

/** The AI harnesses Strix runs on (phase-3.md §5), with their makers' marks (files, used unaltered). */
export const HARNESSES = [
  { name: "Claude Code", logo: "/marketing/brands/claude.svg" },
  { name: "Codex", logo: "/marketing/brands/openai.svg" },
  { name: "Gemini", logo: "/marketing/brands/gemini.svg" },
] as const;

/* ---------- The cats video, as the app shows it ---------- */

export const CATS_TOPIC = "Why cats almost always land on their feet";
export const CATS_STYLE: Style = "toon-3d";
export const CATS_THUMBNAIL = "/marketing/editor/thumbnail.jpg";

interface MockScene {
  start: number;
  end: number;
  /** How the editor names the scene's visual. */
  kind: string;
  narration: string;
}

export const CATS_SCENES: MockScene[] = [
  { start: 0, end: 5.6, kind: "Acted out on stage", narration: "In this town, cats never landed on their backs. Everyone called it a magic reflex." },
  { start: 5.6, end: 8.9, kind: "Big number", narration: "On floor 1, a 30 centimeter drop was enough." },
  { start: 8.9, end: 12, kind: "Comparison", narration: "On floor 7, injuries topped higher floors." },
  { start: 12, end: 14.9, kind: "Big number", narration: "On floor 32, one cat chipped a tooth." },
  { start: 14.9, end: 19.2, kind: "Image frame", narration: "And me? My name is Max. But one night, a cat fell upside down." },
  { start: 19.2, end: 24.1, kind: "Acted out on stage", narration: "At 2:13 a.m., I filmed the fall. Then I noticed something strange." },
  { start: 24.1, end: 27.3, kind: "Acted out on stage", narration: "Front legs tucked, back legs stretched, then reversed." },
  { start: 27.3, end: 30.5, kind: "Comparison", narration: "The halves spun opposite ways, canceling each other." },
  { start: 30.5, end: 33, kind: "Big number", narration: "In about a tenth of a second, it landed." },
  { start: 33, end: 35.6, kind: "Acted out on stage", narration: "I shouted, “It's physics, not magic!”" },
  { start: 35.6, end: 38.7, kind: "Acted out on stage", narration: "Landing on its feet never meant landing unhurt." },
  { start: 38.7, end: 41.2, kind: "Acted out on stage", narration: "Follow for part 2." },
];

export const sceneThumb = (i: number) => `/marketing/editor/scene-${String(i + 1).padStart(2, "0")}.jpg`;

/** The real edit in this video's history: scene 3's on-screen title, changed and re-rendered alone. */
export const CATS_EDIT = { scene: 2, before: "Floor 7", after: "The strange part" } as const;

/** Three lines of the real script with the sources their facts came from (research.json). */
export const SCRIPT_LINES = [
  { line: "On floor 32, one cat chipped a tooth.", source: "Whitney and Mehlhaff, JAVMA, 1987" },
  { line: "The halves spun opposite ways, canceling each other.", source: "Kane and Scher, 1969" },
  { line: "In about a tenth of a second, it landed.", source: "Wikipedia, Cat righting reflex" },
] as const;

/** The titles Strix wrote for this video (meta.json). */
export const CATS_TITLES = [
  "The Night a Cat Fell Upside Down on Camera",
  "How Cats Twist Mid-Air in a Tenth of a Second",
  "It's Not Magic: The Physics of Cat Landings",
] as const;

/** A few of the voices the app offers (Kokoro voices); the first is the one this video uses. */
export const MOCK_VOICES = [
  { name: "Heart", note: "American English" },
  { name: "Michael", note: "American English" },
  { name: "George", note: "British English" },
  { name: "Bella", note: "American English" },
] as const;

