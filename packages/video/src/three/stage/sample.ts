/**
 * A sample 3D story (7 scenes) for the Studio previews: varied sets and times, 1–3 actors, bubbles, an
 * overlay card, walk-in/out and every stage camera move.
 */
import type { StoryLook, Theme } from "@strix/shared";
import { buildVideoProps, type CastMemberInput, type SceneSpec } from "../../fixtures/build";
import { SAMPLE_SCENES } from "../../fixtures/sample-video";

export const SAMPLE_THEME_3D: Theme = {
  id: "sample-3d",
  background: "#0F172A",
  backgroundAlt: "#1E293B",
  surface: "#1E293B",
  text: "#F8FAFC",
  textMuted: "#94A3B8",
  accent: "#F59E0B",
  accentAlt: "#38BDF8",
  fontDisplay: "Anton",
  fontBody: "Inter",
};

export const SAMPLE_CAST_3D: CastMemberInput[] = [
  {
    id: "c1",
    name: "Maya, a kid inventor",
    kind: "person",
    build: "child",
    skin: "brown",
    hair: "ponytail",
    hairColor: "black",
    outfit: "casual",
    outfitColor: "orange",
  },
  {
    id: "c2",
    name: "Mr. Okafor, the teacher",
    kind: "person",
    build: "average",
    skin: "dark",
    hair: "short",
    hairColor: "black",
    outfit: "suit",
    outfitColor: "teal",
    accessory: "glasses",
    facialHair: "stubble",
  },
  {
    id: "c3",
    name: "Dr. Lin, a scientist",
    kind: "person",
    build: "slim",
    skin: "light",
    hair: "bun",
    hairColor: "brown",
    outfit: "lab-coat",
    outfitColor: "white",
    accessory: "glasses",
  },
  {
    id: "c4",
    name: "Grandpa Joe",
    kind: "person",
    build: "elder",
    skin: "fair",
    hair: "bald",
    hairColor: "white",
    outfit: "casual",
    outfitColor: "brown",
    facialHair: "mustache",
  },
];

export const STORY_3D_SCENES: SceneSpec[] = [
  {
    narration:
      "In this town, every kid builds one invention before they turn twelve. Maya had three days left.",
    seconds: 5,
    transition: "cut",
    emphasisWords: ["three", "days"],
    visual: SAMPLE_SCENES.TitleCard.visual,
    stage: {
      set: "modern-city",
      time: "day",
      camera: "zoom-in",
      actors: [
        { cast: "c1", position: "center-left", action: "walk-in", expression: "worried" },
        {
          cast: "c4",
          position: "right",
          action: "wave",
          expression: "happy",
          bubble: { kind: "say", text: "Tick tock, Maya!" },
        },
      ],
      props: [{ kind: "clock", position: "center", size: "medium", motion: "pop" }],
    },
  },
  {
    narration: "Her teacher asked the whole class one question: what would you send to the Moon?",
    seconds: 4.5,
    transition: "cut",
    onScreenText: "One question",
    emphasisWords: ["Moon"],
    visual: SAMPLE_SCENES.BigNumber.visual,
    stage: {
      set: "classroom",
      time: "day",
      camera: "focus",
      actors: [
        {
          cast: "c2",
          position: "center-left",
          action: "explain",
          expression: "happy",
          speaking: true,
          bubble: { kind: "say", text: "To the Moon. Go!" },
        },
        { cast: "c1", position: "right", action: "think", expression: "neutral" },
      ],
      props: [{ kind: "globe", position: "left", size: "small" }],
    },
  },
  {
    narration: "Maya had an idea nobody had tried: a tiny greenhouse that grows bread wheat in moon dust.",
    seconds: 5,
    transition: "zoom",
    emphasisWords: ["greenhouse"],
    visual: SAMPLE_SCENES.BigNumber.visual,
    stage: {
      set: "lab",
      time: "night",
      camera: "pan-right",
      overlay: true,
      actors: [
        {
          cast: "c1",
          position: "center-left",
          action: "point",
          expression: "happy",
          holding: "test-tube",
          bubble: { kind: "think", text: "Wheat on the Moon?" },
        },
        { cast: "c3", position: "right", action: "shocked", expression: "surprised" },
      ],
      props: [{ kind: "test-tubes", position: "center", size: "small", count: 3 }],
    },
  },
  {
    narration: "She sold lemonade at the market for two days to buy the parts.",
    seconds: 4.5,
    transition: "cut",
    onScreenText: "Two days of lemonade",
    emphasisWords: ["lemonade"],
    visual: SAMPLE_SCENES.TitleCard.visual,
    stage: {
      set: "market",
      time: "sunset",
      camera: "pan-left",
      actors: [
        { cast: "c1", position: "center", action: "count-money", expression: "happy", speaking: true },
        { cast: "c4", position: "left", action: "give", expression: "happy", holding: "coin" },
      ],
      props: [
        { kind: "barrel", position: "right", size: "medium", count: 2 },
        { kind: "coin-pile", position: "center-right", size: "small", motion: "pop" },
      ],
    },
  },
  {
    narration: "On the last night, Grandpa Joe found her asleep on the couch, the greenhouse glowing.",
    seconds: 4.5,
    transition: "cut",
    emphasisWords: ["glowing"],
    visual: SAMPLE_SCENES.TitleCard.visual,
    stage: {
      set: "home",
      time: "night",
      camera: "static",
      actors: [
        { cast: "c4", position: "center-right", action: "walk-in", expression: "happy" },
        { cast: "c1", position: "left", action: "sit", expression: "neutral" },
      ],
      props: [{ kind: "lightbulb", position: "center", size: "small", motion: "float" }],
    },
  },
  {
    narration: "Three months later, her greenhouse flew. And the first wheat on the Moon came up green.",
    seconds: 5,
    transition: "zoom",
    emphasisWords: ["Moon", "green"],
    visual: SAMPLE_SCENES.TitleCard.visual,
    stage: {
      set: "space",
      time: "night",
      camera: "zoom-out",
      actors: [
        {
          cast: "c3",
          position: "center",
          action: "cheer",
          expression: "happy",
          bubble: { kind: "say", text: "It grew!" },
        },
      ],
      props: [
        { kind: "rocket", position: "left", size: "large" },
        { kind: "wheat", position: "right", size: "small", motion: "grow", count: 3 },
      ],
    },
  },
  {
    narration: "Now every kid in town has a new question. What will you send?",
    seconds: 4.5,
    transition: "cut",
    emphasisWords: ["you"],
    visual: SAMPLE_SCENES.TitleCard.visual,
    stage: {
      set: "modern-city",
      time: "night",
      camera: "zoom-in",
      actors: [
        {
          cast: "c1",
          position: "center",
          action: "cheer",
          expression: "happy",
          speaking: true,
          bubble: { kind: "say", text: "Your turn!" },
        },
        { cast: "c2", position: "left", action: "nod", expression: "happy" },
        { cast: "c4", position: "right", action: "walk-out", expression: "happy" },
      ],
      props: [],
    },
  },
];

/** The sample 3D story in a format and look. */
export function story3DProps(format: "short" | "long", look: StoryLook) {
  return buildVideoProps({
    format,
    scenes: STORY_3D_SCENES,
    cast: SAMPLE_CAST_3D,
    storyLook: look,
    theme: SAMPLE_THEME_3D,
    seed: 11,
    handle: "@strixstories",
    watermark: "Made with Strix",
    captions: { style: "bold-pop", position: "center", highlightWords: true },
  });
}
