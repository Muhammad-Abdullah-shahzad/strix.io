/**
 * Sample Shorts: ten-second cuts of real Strix product videos, each made from one pasted product link
 * (runs in runs/, cut into public/marketing/samples). Shown under the Plan tab's link box and beside
 * sign-up, so people see what a link turns into before they paste their own.
 */
import { withBase } from "@/lib/base-path";
export interface SampleShort {
  id: string;
  /** The product's name and the link the video was made from. */
  product: string;
  url: string;
  site: string;
  /** The style's label, as the style picker names it. */
  style: string;
  /** The video's angle, one line. */
  title: string;
  clip: { src: string; still: string };
}

export const SAMPLE_SHORTS: readonly SampleShort[] = [
  {
    id: "kaleidly-blocky-3d",
    product: "Kaleidly",
    url: "https://www.kaleidly.com/",
    site: "kaleidly.com",
    style: "Blocky 3D world",
    title: "One long video in, clips and posts out",
    clip: {
      src: withBase("/marketing/samples/kaleidly-blocky-3d.mp4"),
      still: withBase("/marketing/samples/kaleidly-blocky-3d.jpg"),
    },
  },
  {
    id: "audacity-toon-3d",
    product: "Audacity",
    url: "https://www.audacityteam.org/",
    site: "audacityteam.org",
    style: "3D cartoon",
    title: "Before and after: a noisy bedroom take",
    clip: {
      src: withBase("/marketing/samples/audacity-toon-3d.mp4"),
      still: withBase("/marketing/samples/audacity-toon-3d.jpg"),
    },
  },
  {
    id: "audacity-cartoon-story",
    product: "Audacity",
    url: "https://www.audacityteam.org/",
    site: "audacityteam.org",
    style: "Cartoon story",
    title: "Clean up any recording, then export it",
    clip: {
      src: withBase("/marketing/samples/audacity-cartoon-story.mp4"),
      still: withBase("/marketing/samples/audacity-cartoon-story.jpg"),
    },
  },
];
