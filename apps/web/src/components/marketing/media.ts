/**
 * The landing page's data that client islands need. It imports nothing, so the islands that use it
 * don't pull @strix/shared (and its schemas) into the browser; content.ts re-exports all of it.
 */

export interface Clip {
  /** Served path of the short clip. */
  src: string;
  /** Its first frame, as a still. */
  still: string;
}

/** Real topics of finished Strix videos, offered as one-click examples in the hero prompt. */
export const EXAMPLE_TOPICS = [
  "Why honey never spoils",
  "How a con man sold the Eiffel Tower twice",
  "Why cats almost always land on their feet",
] as const;

export const CATS_VOICE = { src: "/marketing/editor/voice.m4a", label: "Heart" } as const;

/** The first sentences of the narration with the voice's real word timings (ms), for the voice sample. */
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
];
