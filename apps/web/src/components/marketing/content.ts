/**
 * Real Strix outputs shown on the landing page. Every clip and still in public/marketing/ was cut from a
 * finished video in runs/ or copied from assets/style-previews (docs/decisions/phase-5.md §5: real
 * outputs only). Nothing here is invented: the scene list, the word timings and the edit come from the
 * "Why cats almost always land on their feet" run (toon-3d, voice Heart), including its edit history.
 */
import { IMPLEMENTED_STYLES, STYLE_INFO, type Style } from "@strix/shared";

export interface Clip {
  /** Served path of the 6 second, muted clip. */
  src: string;
  /** Its first frame, as a still. */
  still: string;
  /** What the clip shows, for screen readers. */
  alt: string;
}

const styleClip = (style: Style): Clip => ({
  src: `/marketing/styles/${style}.mp4`,
  still: `/marketing/styles/${style}.jpg`,
  alt: `A ${STYLE_INFO[style].label.toLowerCase()} video made with Strix`,
});

/** The seven styles the engine renders today, in catalogue order. */
export const BUILT_STYLES = IMPLEMENTED_STYLES.map((style) => ({ style, label: STYLE_INFO[style].label, clip: styleClip(style) }));

/** Styles named in the catalogue that aren't built yet. */
export const COMING_STYLES = (Object.keys(STYLE_INFO) as Style[])
  .filter((s) => !IMPLEMENTED_STYLES.includes(s))
  .map((s) => STYLE_INFO[s].label);

const extra = (name: string, alt: string): Clip => ({
  src: `/marketing/clips/${name}.mp4`,
  still: `/marketing/clips/${name}.jpg`,
  alt,
});

/** The hero's turning row of phones: the style previews mixed with moments from other finished shorts. */
export const HERO_CLIPS: Clip[] = [
  styleClip("cartoon-story"),
  extra("honey", "An animated graphics short about why honey never spoils"),
  styleClip("blocky-3d"),
  extra("cats", "A 3D cartoon short about how cats land on their feet"),
  styleClip("pixel-story"),
  extra("rome", "A cartoon story short about why Rome went broke"),
  styleClip("lowpoly-3d"),
  styleClip("kinetic-explainer"),
  extra("town", "A blocky 3D short about a town where lies make you shrink"),
  styleClip("stick-story"),
  styleClip("toon-3d"),
];

export const CATS_CLIP = extra("cats", "A scene from the finished cats video");
export const WIDE_CLIP = extra("sleep-wide", "A long-form stick story video in 16:9");

/** Real topics of the videos above, offered as one-click examples in the hero prompt. */
export const EXAMPLE_TOPICS = [
  "Why honey never spoils",
  "How a con man sold the Eiffel Tower twice",
  "Why cats almost always land on their feet",
] as const;

/* ---------- The cats video, as the editor shows it ---------- */

export const CATS_TOPIC = "Why cats almost always land on their feet";
export const CATS_VOICE = { src: "/marketing/editor/voice.m4a", label: "Heart" } as const;

export interface MockScene {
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
export const sceneClip = (i: number) => `/marketing/editor/scene-${String(i + 1).padStart(2, "0")}.mp4`;

/** The real edit in this video's history: scene 3's on-screen title, changed and re-rendered alone. */
export const CATS_EDIT = { scene: 2, before: "Floor 7", after: "The strange part" } as const;

/** A few of the voices the editor offers (Kokoro voices), the first one in use. */
export const MOCK_VOICES = ["Heart", "Michael", "George", "Bella"] as const;

/** The first two sentences of the narration with the voice's real word timings (ms), for the voice sample. */
export const CATS_WORDS: Array<{ text: string; start: number; end: number }> = [
  { text: "In", start: 200, end: 300 },
  { text: "this", start: 300, end: 400 },
  { text: "town,", start: 400, end: 720 },
  { text: "cats", start: 1040, end: 1260 },
  { text: "never", start: 1260, end: 1620 },
  { text: "landed", start: 1620, end: 1960 },
  { text: "on", start: 1960, end: 2200 },
  { text: "their", start: 2200, end: 2320 },
  { text: "backs.", start: 2320, end: 2520 },
  { text: "Everyone", start: 3500, end: 3540 },
  { text: "called", start: 3540, end: 3820 },
  { text: "it", start: 3820, end: 4060 },
  { text: "a", start: 4060, end: 4120 },
  { text: "magic", start: 4120, end: 4380 },
  { text: "reflex.", start: 4380, end: 4760 },
  { text: "On", start: 5667, end: 5807 },
  { text: "floor", start: 5807, end: 5987 },
  { text: "1,", start: 5987, end: 6407 },
  { text: "a", start: 6587, end: 6787 },
  { text: "30", start: 6787, end: 7027 },
  { text: "centimeter", start: 7027, end: 7507 },
  { text: "drop", start: 7507, end: 7847 },
  { text: "was", start: 7847, end: 8047 },
  { text: "enough.", start: 8047, end: 8267 },
];

/** The AI harnesses Strix runs on (phase-3.md §5), as plain names. */
export const HARNESSES = ["Claude Code", "Codex", "Gemini"] as const;
