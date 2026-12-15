/**
 * Studio fixtures: a rich ~46 s sample short that uses all 11 components (Rome theme, matching
 * examples/short-history.json), plus one sample scene per component for the preview pages.
 */
import {
  CastMemberSchema,
  StageSchema,
  type KineticComponent,
  type StoryLook,
  type ThumbnailProps,
  type VideoProps,
} from "@strix/shared";
import { buildVideoProps, type CastMemberInput, type SceneSpec } from "./build";

export const SAMPLE_SCENES: Record<KineticComponent, SceneSpec> = {
  TitleCard: {
    narration: "Rome didn't fall in a day. It took three hundred years, and almost nobody noticed.",
    seconds: 3.5,
    transition: "cut",
    emphasisWords: ["three", "hundred"],
    visual: {
      component: "TitleCard",
      props: {
        kicker: "History",
        title: "Why Rome Really Fell",
        subtitle: "It wasn't the barbarians. Not at first.",
        icon: "Landmark",
      },
    },
  },
  BigNumber: {
    narration: "At its peak, the empire ruled around seventy million people. A quarter of humanity.",
    seconds: 4,
    transition: "zoom",
    onScreenText: "At its peak",
    emphasisWords: ["seventy", "million"],
    visual: {
      component: "BigNumber",
      props: { value: 70, suffix: "M", label: "people ruled by Rome at its height", icon: "Users" },
    },
  },
  MapPin: {
    narration: "From Britain to Egypt, every road really did lead back to Rome.",
    seconds: 4.5,
    transition: "wipe",
    emphasisWords: ["Rome"],
    visual: {
      component: "MapPin",
      props: {
        title: "Every road led here",
        region: "mediterranean",
        pins: [
          { lat: 41.9, lon: 12.5, label: "Rome" },
          { lat: 41.01, lon: 28.98, label: "Constantinople" },
          { lat: 31.2, lon: 29.92, label: "Alexandria" },
        ],
      },
    },
  },
  Timeline: {
    narration:
      "Then came the crisis. Fifty years, twenty six emperors, most of them murdered. The West finally fell in 476.",
    seconds: 5,
    transition: "slide-up",
    onScreenText: "The long collapse",
    emphasisWords: ["murdered", "476"],
    visual: {
      component: "Timeline",
      props: {
        events: [
          { label: "235 AD", text: "Crisis of the Third Century begins" },
          { label: "284 AD", text: "Diocletian splits the empire's rule" },
          { label: "395 AD", text: "East and West part for good" },
          { label: "476 AD", text: "The last Western emperor is deposed" },
        ],
        highlightIndex: 3,
      },
    },
  },
  BarChart: {
    narration: "Meanwhile the silver coin went from almost pure silver to barely five percent.",
    seconds: 4.5,
    transition: "slide-left",
    emphasisWords: ["five", "percent"],
    visual: {
      component: "BarChart",
      props: {
        title: "Silver in one denarius",
        unit: "%",
        bars: [
          { label: "Augustus", value: 95 },
          { label: "Nero", value: 93 },
          { label: "Septimius Severus", value: 50 },
          { label: "Gallienus", value: 5, highlight: true },
        ],
      },
    },
  },
  Comparison: {
    narration: "The East had trade, gold and walls. The West had debts and borders it couldn't hold.",
    seconds: 4.5,
    transition: "blur",
    emphasisWords: ["East", "West"],
    visual: {
      component: "Comparison",
      props: {
        left: {
          label: "West",
          icon: "TrendingDown",
          points: ["Shrinking tax base", "Endless open borders", "Hired foreign armies"],
        },
        right: {
          label: "East",
          icon: "Castle",
          points: ["Rich trade cities", "Stable gold coin", "Walls of Constantinople"],
        },
        verdict: "Only the East survived",
      },
    },
  },
  BulletReveal: {
    narration: "So Rome rotted from within: plague, inflation, civil war, and an army stretched too thin.",
    seconds: 4.5,
    transition: "fade",
    emphasisWords: ["plague", "inflation"],
    visual: {
      component: "BulletReveal",
      props: {
        title: "Death by a thousand cuts",
        bullets: [
          "Plagues killed millions",
          "Coins lost their value",
          "Endless civil wars",
          "Borders too long to defend",
        ],
      },
    },
  },
  IconGrid: {
    narration: "So when the Goths, Vandals, Huns and Franks arrived, the door was already open.",
    seconds: 4,
    transition: "zoom",
    emphasisWords: ["open"],
    visual: {
      component: "IconGrid",
      props: {
        title: "Who came knocking",
        items: [
          { icon: "Swords", label: "Goths" },
          { icon: "Ship", label: "Vandals" },
          { icon: "Flame", label: "Huns" },
          { icon: "Axe", label: "Franks" },
        ],
      },
    },
  },
  QuoteCard: {
    narration: "Edward Gibbon said we should be surprised it lasted so long.",
    seconds: 4.5,
    transition: "fade",
    emphasisWords: ["surprised"],
    visual: {
      component: "QuoteCard",
      props: {
        quote:
          "Instead of inquiring why the Roman empire was destroyed, we should rather be surprised that it had subsisted so long.",
        author: "Edward Gibbon",
        role: "The History of the Decline and Fall",
      },
    },
  },
  ImageFrame: {
    narration: "And in the East, Constantinople held on for another thousand years.",
    seconds: 4,
    transition: "slide-up",
    onScreenText: "Plot twist",
    emphasisWords: ["thousand"],
    visual: {
      component: "ImageFrame",
      props: {
        icon: "Castle",
        caption: "Constantinople held on for another thousand years",
        credit: "Illustration",
        motion: "zoom-in",
      },
    },
  },
  Outro: {
    narration: "Follow for the part nobody talks about.",
    seconds: 3.5,
    transition: "zoom",
    emphasisWords: ["Follow"],
    visual: {
      component: "Outro",
      props: {
        cta: "Follow for the part nobody talks about",
        subtext: "Part 2: the empire that never fell",
        icon: "Crown",
      },
    },
  },
};

/** Order of the full sample video. */
const ORDER: KineticComponent[] = [
  "TitleCard",
  "BigNumber",
  "MapPin",
  "Timeline",
  "BarChart",
  "Comparison",
  "BulletReveal",
  "IconGrid",
  "QuoteCard",
  "ImageFrame",
  "Outro",
];

export const sampleVideoProps: VideoProps = buildVideoProps({
  scenes: ORDER.map((c) => SAMPLE_SCENES[c]),
  theme: "ember",
  seed: 7,
  handle: "@strixhistory",
  watermark: "Made with Strix",
  captions: { style: "bold-pop", position: "center", highlightWords: true },
});

const THEME_ROTATION = ["ember", "electric", "acid", "royal", "gold"];

/** One-scene props for a component preview page (5 s, real scene chrome + captions). */
export function componentPreviewProps(component: KineticComponent, i: number): VideoProps {
  const spec = SAMPLE_SCENES[component];
  return buildVideoProps({
    scenes: [{ ...spec, seconds: 5, transition: spec.transition ?? "cut" }],
    theme: THEME_ROTATION[i % THEME_ROTATION.length],
    seed: 11 + i,
    handle: "@strixhistory",
    captions: { style: "bold-pop", position: "center", highlightWords: true },
  });
}

/** A few scenes with a given caption preset. */
export function captionPreviewProps(
  style: "bold-pop" | "minimal" | "karaoke" | "single-word" | "two-word",
): VideoProps {
  const scenes = (["TitleCard", "BigNumber", "BulletReveal"] as const).map((c) => SAMPLE_SCENES[c]);
  return buildVideoProps({
    scenes,
    format: style === "two-word" ? "long" : "short",
    theme: style === "minimal" ? "electric" : style === "karaoke" ? "royal" : "ember",
    seed: 3,
    captions: { style, position: "center", highlightWords: true },
  });
}

/** 16:9 long-form preview: the same components laid out for 1920×1080. */
export const landscapePreviewProps: VideoProps = buildVideoProps({
  format: "long",
  scenes: [SAMPLE_SCENES.Comparison, SAMPLE_SCENES.BarChart, SAMPLE_SCENES.MapPin, SAMPLE_SCENES.Timeline],
  theme: "gold",
  seed: 21,
  watermark: "Made with Strix",
  captions: { style: "karaoke", position: "bottom", highlightWords: true },
});

/** The owl host presenting the full sample (one scene per pose along the way). */
export const hostPreviewProps: VideoProps = buildVideoProps({
  scenes: ORDER.map((c) => SAMPLE_SCENES[c]),
  theme: "royal",
  seed: 7,
  handle: "@strixhistory",
  captions: { style: "bold-pop", position: "center", highlightWords: true },
  host: true,
});

/** One scene per host pose, 3 s each, for checking the rig. */
export const hostPosesPreviewProps: VideoProps = buildVideoProps({
  scenes: (["idle", "explain", "point", "think", "surprised", "cheer", "wave"] as const).map((pose) => ({
    ...SAMPLE_SCENES.TitleCard,
    narration: `This is the ${pose} pose, so you can check how the owl moves and talks.`,
    onScreenText: pose.toUpperCase(),
    seconds: 3,
    hostPose: pose,
  })),
  theme: "ember",
  seed: 5,
  captions: { style: "bold-pop", position: "center", highlightWords: true },
  host: true,
});

/** 16:9 with the host standing in a right-hand column. */
export const hostLandscapePreviewProps: VideoProps = buildVideoProps({
  format: "long",
  scenes: [SAMPLE_SCENES.Comparison, SAMPLE_SCENES.BarChart, SAMPLE_SCENES.BigNumber, SAMPLE_SCENES.Outro],
  theme: "gold",
  seed: 21,
  captions: { style: "karaoke", position: "bottom", highlightWords: true },
  host: true,
});

export const sampleThumbnailProps: ThumbnailProps = {
  format: "short",
  width: 1080,
  height: 1920,
  theme: sampleVideoProps.theme,
  text: "Why Rome Really Fell",
  kicker: "History",
  visual: SAMPLE_SCENES.MapPin.visual,
  seed: 7,
};

export const hostThumbnailProps: ThumbnailProps = {
  format: "short",
  width: 1080,
  height: 1920,
  theme: hostPreviewProps.theme,
  text: "Rome Went Broke",
  kicker: "History",
  visual: SAMPLE_SCENES.BigNumber.visual,
  seed: 7,
  host: { character: "owl" },
};

export const sampleThumbnailLandscapeProps: ThumbnailProps = {
  format: "long",
  width: 1280,
  height: 720,
  theme: sampleVideoProps.theme,
  text: "Rome Rotted From Within",
  kicker: "History",
  visual: SAMPLE_SCENES.BigNumber.visual,
  seed: 7,
};

/* ---------- cartoon-story: "Why Rome fell" ---------- */

/** The recurring characters of the sample story. */
export const SAMPLE_CAST: CastMemberInput[] = [
  { id: "c1", name: "Strix the owl (narrator)", kind: "owl" },
  {
    id: "c2",
    name: "The Emperor",
    kind: "person",
    build: "broad",
    skin: "light",
    hair: "short",
    hairColor: "gray",
    outfit: "royal",
    outfitColor: "purple",
    headwear: "laurel",
    facialHair: "beard",
    accessory: "cape",
  },
  {
    id: "c3",
    name: "A Roman soldier",
    kind: "person",
    build: "average",
    skin: "tan",
    hair: "short",
    hairColor: "black",
    outfit: "armor",
    outfitColor: "red",
    headwear: "helmet",
  },
  {
    id: "c4",
    name: "A market trader",
    kind: "person",
    build: "slim",
    skin: "brown",
    hair: "curly",
    hairColor: "black",
    outfit: "tunic",
    outfitColor: "green",
    accessory: "scarf",
  },
  {
    id: "c5",
    name: "A Gothic chief",
    kind: "person",
    build: "broad",
    skin: "fair",
    hair: "long",
    hairColor: "red",
    outfit: "peasant",
    outfitColor: "brown",
    facialHair: "beard",
  },
];

/** Eight scenes: several sets and times of day, 1–3 actors, bubbles, two overlay cards, walk-in/out, camera moves. */
export const CARTOON_STORY_SCENES: SceneSpec[] = [
  {
    narration: "Rome didn't fall in a day. It took three hundred years, and almost nobody noticed.",
    seconds: 4.5,
    transition: "cut",
    emphasisWords: ["three", "hundred"],
    visual: SAMPLE_SCENES.TitleCard.visual,
    stage: {
      set: "ancient-city",
      time: "day",
      camera: "zoom-in",
      actors: [
        { cast: "c1", position: "center-left", action: "talk", expression: "happy", speaking: true },
        {
          cast: "c4",
          position: "right",
          action: "wave",
          expression: "happy",
          bubble: { kind: "say", text: "Ave, Rome!" },
        },
      ],
      props: [
        { kind: "column", position: "left", size: "large", count: 2 },
        { kind: "statue", position: "center-right", size: "medium" },
      ],
    },
  },
  {
    narration: "At its peak, the emperor ruled around seventy million people. A quarter of humanity.",
    seconds: 4.5,
    transition: "zoom",
    onScreenText: "At its peak",
    emphasisWords: ["seventy", "million"],
    visual: SAMPLE_SCENES.BigNumber.visual,
    stage: {
      set: "palace",
      time: "day",
      camera: "focus",
      overlay: true,
      actors: [
        { cast: "c3", position: "left", action: "idle", expression: "neutral", holding: "spear" },
        {
          cast: "c2",
          position: "center",
          action: "sit",
          expression: "smug",
          bubble: { kind: "think", text: "All mine." },
        },
      ],
      props: [
        { kind: "throne", position: "center", size: "medium" },
        { kind: "coin-pile", position: "right", size: "small", motion: "pop", count: 3 },
      ],
    },
  },
  {
    narration: "But the silver coin was quietly losing its silver, from almost pure to barely five percent.",
    seconds: 5,
    transition: "wipe",
    emphasisWords: ["five", "percent"],
    visual: SAMPLE_SCENES.BarChart.visual,
    stage: {
      set: "market",
      time: "day",
      camera: "pan-right",
      overlay: true,
      actors: [
        { cast: "c3", position: "left", action: "walk-in", expression: "neutral" },
        {
          cast: "c4",
          position: "center-right",
          action: "count-money",
          expression: "worried",
          holding: "coin",
          bubble: { kind: "think", text: "Worth less?" },
        },
      ],
      props: [
        { kind: "money-bag", position: "center", size: "small", motion: "pop" },
        { kind: "cart", position: "right", size: "medium" },
      ],
    },
  },
  {
    narration: "On the borders, the army was stretched too thin, fighting on every side at once.",
    seconds: 4.5,
    transition: "slide-left",
    emphasisWords: ["thin"],
    visual: SAMPLE_SCENES.Comparison.visual,
    stage: {
      set: "battlefield",
      time: "sunset",
      camera: "static",
      actors: [
        { cast: "c3", position: "center-left", action: "fight", expression: "angry", holding: "sword" },
        { cast: "c5", position: "center-right", action: "fight", expression: "angry", holding: "spear" },
      ],
      props: [
        { kind: "flag", position: "left", size: "medium", motion: "shake" },
        { kind: "tent", position: "right", size: "large" },
      ],
    },
  },
  {
    narration: "Then the Goths, Vandals and Huns came knocking, and the gates were already open.",
    seconds: 4.5,
    transition: "slide-up",
    emphasisWords: ["open"],
    visual: SAMPLE_SCENES.IconGrid.visual,
    stage: {
      set: "battlefield",
      time: "sunset",
      camera: "focus",
      actors: [
        { cast: "c3", position: "left", action: "shocked", expression: "surprised", holding: "shield" },
        {
          cast: "c5",
          position: "center-right",
          action: "run",
          expression: "angry",
          holding: "torch",
          bubble: { kind: "say", text: "Open the gates!" },
        },
      ],
      props: [{ kind: "tent", position: "right", size: "large" }],
    },
  },
  {
    narration: "Emperors came and went. Twenty six of them in fifty years, most of them murdered.",
    seconds: 5,
    transition: "fade",
    onScreenText: "The long collapse",
    emphasisWords: ["murdered"],
    visual: SAMPLE_SCENES.Timeline.visual,
    stage: {
      set: "palace",
      time: "night",
      camera: "zoom-out",
      actors: [
        { cast: "c3", position: "center-left", action: "walk-out", expression: "worried" },
        {
          cast: "c2",
          position: "center-right",
          action: "sad",
          expression: "sad",
          holding: "crown",
          speaking: true,
        },
      ],
      props: [
        { kind: "torch", position: "left", size: "medium", count: 2 },
        { kind: "hourglass", position: "right", size: "small", motion: "shrink" },
      ],
    },
  },
  {
    narration: "In 476, the last Western emperor was pushed off his throne. The West was gone.",
    seconds: 4.5,
    transition: "blur",
    emphasisWords: ["476"],
    visual: SAMPLE_SCENES.BulletReveal.visual,
    stage: {
      set: "ancient-city",
      time: "night",
      camera: "zoom-in",
      actors: [
        {
          cast: "c1",
          position: "center",
          action: "explain",
          expression: "worried",
          speaking: true,
          bubble: { kind: "say", text: "The end?" },
        },
      ],
      props: [
        { kind: "column", position: "left", size: "large", motion: "shake", count: 2 },
        { kind: "crown", position: "center-right", size: "small", motion: "fall" },
      ],
    },
  },
  {
    narration: "But in the East, Rome held on for another thousand years. Follow for part two.",
    seconds: 5,
    transition: "zoom",
    emphasisWords: ["thousand"],
    visual: SAMPLE_SCENES.Outro.visual,
    stage: {
      set: "harbor",
      time: "day",
      camera: "pan-left",
      actors: [
        { cast: "c4", position: "center-left", action: "cheer", expression: "happy", holding: "flag" },
        {
          cast: "c1",
          position: "right",
          action: "point",
          expression: "happy",
          speaking: true,
          bubble: { kind: "say", text: "Not over yet!" },
        },
      ],
      props: [
        { kind: "ship", position: "center", size: "medium", motion: "float" },
        { kind: "barrel", position: "left", size: "small", count: 3 },
      ],
    },
  },
];

/** The sample cartoon story in a format and look. */
export function cartoonStoryProps(format: "short" | "long", storyLook?: StoryLook): VideoProps {
  return buildVideoProps({
    format,
    scenes: CARTOON_STORY_SCENES,
    cast: SAMPLE_CAST,
    ...(storyLook ? { storyLook } : {}),
    theme: "ember",
    seed: 7,
    handle: "@strixhistory",
    watermark: "Made with Strix",
    captions: { style: "bold-pop", position: "center", highlightWords: true },
  });
}

/** Thumbnail from the story's most expressive scene (the run-in at the gates). */
export function cartoonThumbnailProps(format: "short" | "long", storyLook?: StoryLook): ThumbnailProps {
  const hero = CARTOON_STORY_SCENES[4] as SceneSpec;
  const dims = format === "short" ? { width: 1080, height: 1920 } : { width: 1280, height: 720 };
  return {
    format,
    ...dims,
    theme: sampleVideoProps.theme,
    text: "Rome Left The Gates Open",
    kicker: "History",
    visual: hero.visual,
    seed: 7,
    stage: StageSchema.parse(hero.stage),
    cast: SAMPLE_CAST.map((c) => CastMemberSchema.parse(c)),
    ...(storyLook ? { storyLook } : {}),
  };
}

/** Staging stress test: three talkers with bubbles side by side, a child and a dog, front props at their feet. */
export function cartoonCrowdProps(format: "short" | "long"): VideoProps {
  return buildVideoProps({
    format,
    cast: [
      ...SAMPLE_CAST,
      {
        id: "c6",
        name: "A child",
        kind: "person",
        build: "child",
        skin: "dark",
        hair: "braids",
        hairColor: "black",
        outfit: "dress",
        outfitColor: "teal",
      },
      { id: "c7", name: "A dog", kind: "dog", outfitColor: "brown" },
    ],
    scenes: [
      {
        narration: "Everyone had an opinion about the money, and nobody agreed with anybody else.",
        seconds: 4,
        visual: SAMPLE_SCENES.TitleCard.visual,
        onScreenText: "Who pays?",
        stage: {
          set: "village",
          time: "day",
          camera: "static",
          actors: [
            {
              cast: "c4",
              position: "left",
              action: "explain",
              expression: "worried",
              bubble: { kind: "say", text: "Prices doubled again!" },
            },
            {
              cast: "c6",
              position: "center",
              action: "shrug",
              expression: "surprised",
              bubble: { kind: "think", text: "Why?" },
            },
            {
              cast: "c2",
              position: "right",
              action: "point",
              expression: "angry",
              speaking: true,
              bubble: { kind: "say", text: "Raise the taxes" },
            },
          ],
          props: [
            { kind: "treasure-chest", position: "center-right", size: "medium", motion: "pop" },
            { kind: "coin-pile", position: "center", size: "small", motion: "fall", count: 4 },
            { kind: "lightbulb", position: "center-left", size: "small", motion: "float" },
          ],
        },
      },
      {
        narration: "Even the dog had seen enough of it, and went looking for dinner somewhere else.",
        seconds: 4,
        visual: SAMPLE_SCENES.TitleCard.visual,
        stage: {
          set: "home",
          time: "sunset",
          camera: "zoom-in",
          actors: [
            {
              cast: "c7",
              position: "center-left",
              action: "walk-out",
              expression: "sad",
              bubble: { kind: "think", text: "Dinner?" },
            },
            { cast: "c6", position: "center-right", action: "sit", expression: "sad", holding: "bread" },
          ],
          props: [
            { kind: "table", position: "right", size: "medium" },
            { kind: "books", position: "left", size: "small", motion: "grow", count: 2 },
          ],
        },
      },
    ],
    theme: "royal",
    seed: 3,
    captions: { style: "bold-pop", position: "center", highlightWords: true },
  });
}
