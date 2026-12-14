/**
 * A sample product story for the Studio previews (product videos in the 3D looks): a podcaster's noisy
 * bedroom recording, the product revealed on its stand, a laptop close-up of the steps, and the call to
 * action with the product in hand. The pictures are looked up in the preview's public folder
 * (public/product/<file>); without them the product is drawn in plain colours.
 */
import type { ProductVisual, StoryLook, Theme } from "@strix/shared";
import { buildVideoProps, type CastMemberInput, type SceneSpec } from "../../fixtures/build";
import { SAMPLE_SCENES } from "../../fixtures/sample-video";

export const PRODUCT_THEME_3D: Theme = {
  id: "sample-product-3d",
  background: "#0F172A",
  backgroundAlt: "#1E293B",
  surface: "#1E293B",
  text: "#F8FAFC",
  textMuted: "#94A3B8",
  accent: "#ED7207",
  accentAlt: "#38BDF8",
  fontDisplay: "Anton",
  fontBody: "Inter",
};

const CAST: CastMemberInput[] = [
  {
    id: "c1",
    name: "Rae, a podcaster",
    kind: "person",
    build: "slim",
    skin: "brown",
    hair: "curly",
    hairColor: "black",
    outfit: "casual",
    outfitColor: "teal",
    accessory: "headphones",
  },
  {
    id: "c2",
    name: "Sam, her co-host",
    kind: "person",
    build: "average",
    skin: "fair",
    hair: "short",
    hairColor: "blonde",
    outfit: "casual",
    outfitColor: "orange",
  },
];

export type ProductSampleKind = "software" | "bottle";

const APP: ProductVisual = {
  name: "Audacity",
  price: "Free",
  form: "software",
  images: [{ id: "p1", file: "product/audacity.png", width: 1200, height: 630, hash: "sample" }],
};
const BOTTLE: ProductVisual = {
  name: "Glow Serum",
  price: "$24",
  form: "bottle",
  images: [{ id: "p1", file: "product/serum.png", width: 800, height: 1000, hash: "sample" }],
};

function scenes(kind: ProductSampleKind): SceneSpec[] {
  const app = kind === "software";
  return [
    {
      narration: app
        ? "Rae records her podcast in her bedroom, and the fan hums under every word."
        : "Rae's skin looks tired after a week of late nights.",
      seconds: 4,
      transition: "cut",
      visual: SAMPLE_SCENES.TitleCard.visual,
      stage: {
        set: "bedroom",
        time: "night",
        camera: "zoom-in",
        actors: [
          {
            cast: "c1",
            position: "center-left",
            action: app ? "type" : "stressed",
            expression: "worried",
            seat: "desk",
          },
        ],
        props: [{ kind: app ? "microphone" : "lamp", position: "right", size: "medium" }],
      },
    },
    {
      narration: app
        ? "Audacity's Noise Reduction learns the hum and removes it in one pass."
        : "Glow Serum goes on in ten seconds, every morning.",
      seconds: 4,
      transition: "zoom",
      onScreenText: app ? "Noise Reduction" : "Every morning",
      visual: SAMPLE_SCENES.TitleCard.visual,
      stage: {
        set: app ? "bedroom" : "home",
        time: "day",
        camera: "static",
        actors: [{ cast: "c1", position: "center-left", action: "point", expression: "surprised" }],
        props: [{ kind: "product", position: "center-right", size: "medium", motion: "pop" }],
      },
    },
    {
      narration: app
        ? "Select a quiet moment, get the noise profile, and apply it to the whole track."
        : "A few drops, morning and night.",
      seconds: 4.5,
      transition: "slide-up",
      visual: SAMPLE_SCENES.TitleCard.visual,
      stage: app
        ? {
            set: "bedroom",
            time: "day",
            camera: "static",
            actors: [],
            screen: {
              device: "laptop",
              title: "Noise Reduction",
              lines: ["Select a quiet moment", "Get noise profile", "Apply to the track"],
              picture: "p1",
              badge: "Free",
              button: "Download Audacity",
            },
          }
        : {
            set: "bedroom",
            time: "day",
            camera: "focus",
            actors: [
              {
                cast: "c1",
                position: "center",
                action: "explain",
                expression: "happy",
                holding: "product",
                speaking: true,
              },
            ],
            props: [{ kind: "plant", position: "right", size: "small" }],
          },
    },
    {
      narration: app ? "Clean sound, for free. Download Audacity today." : "Try Glow Serum today.",
      seconds: 4,
      transition: "fade",
      visual: SAMPLE_SCENES.Outro.visual,
      stage: {
        set: app ? "bedroom" : "home",
        time: "day",
        camera: "zoom-out",
        actors: [
          {
            cast: "c1",
            position: "center-left",
            action: "wave",
            expression: "happy",
            holding: "product",
            facing: "front",
          },
          { cast: "c2", position: "left", action: "cheer", expression: "happy", facing: "front" },
        ],
        props: [{ kind: "product", position: "center-right", size: "medium", motion: "pop" }],
      },
    },
  ];
}

export function productStory3DProps(
  kind: ProductSampleKind,
  look: StoryLook,
  format: "short" | "long" = "short",
) {
  const props = buildVideoProps({
    scenes: scenes(kind),
    cast: CAST,
    format,
    theme: PRODUCT_THEME_3D,
    storyLook: look,
  });
  return { ...props, product: kind === "software" ? APP : BOTTLE };
}
