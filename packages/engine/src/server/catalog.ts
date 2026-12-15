/** Styles, voices and harness status for the web app's pickers. */
import fs from "node:fs";
import path from "node:path";
import {
  IMPLEMENTED_STYLES,
  STYLE_INFO,
  StyleSchema,
  VoiceSchema,
  type HarnessStatus,
  type Style,
  type StyleCard,
  type Voice,
} from "@strix/shared";
import type { EngineConfig } from "../config";
import { detectHarnesses } from "../providers/llm/harnesses";
import { versioned } from "./files";

/** One plain line per style for the style cards. */
export const STYLE_DESCRIPTIONS: Record<Style, string> = {
  "kinetic-explainer":
    "Bold motion graphics: big numbers, charts, maps and timelines that move with the narration.",
  "cartoon-story": "Flat 2D cartoon characters act out the story in colourful drawn sets.",
  "stick-story": "Ink stick figures and simple props on a clean page, ideal for what-if stories.",
  "pixel-story": "Retro pixel-art characters and scenes with a chunky 8-bit feel.",
  "blocky-3d": "A 3D world built from cubes, with chunky block characters.",
  "lowpoly-3d": "Faceted low-poly 3D characters and landscapes under soft light.",
  "toon-3d": "Rounded, glossy 3D cartoon characters in bright, playful sets.",
  "explainer-3d": "3D objects and diagrams that build up and turn to show how things work.",
  "documentary-3d": "Cinematic 3D scenes with slow camera moves for serious stories.",
  "reconstruction-3d": "3D reconstructions of places and events, filmed like a re-enactment.",
  "flat-documentary": "Calm flat illustrations, maps and archive-style frames for documentaries.",
  "tech-documentary": "Clean screens, glowing diagrams and interfaces for tech and science deep dives.",
};

/** All twelve styles: built ones first (in build order), then the coming-soon ones. */
export function styleCards(previewsDir: string): StyleCard[] {
  const ids = [...IMPLEMENTED_STYLES, ...StyleSchema.options.filter((s) => !IMPLEMENTED_STYLES.includes(s))];
  return ids.map((id) => {
    const info = STYLE_INFO[id];
    return {
      id,
      label: info.label,
      description: STYLE_DESCRIPTIONS[id],
      family: info.family,
      look: info.look ?? null,
      built: IMPLEMENTED_STYLES.includes(id),
      defaultCaptions: info.captions,
      bestFor: info.bestFor,
      previewUrl: fs.existsSync(path.join(previewsDir, `${id}.mp4`)) ? `/previews/${id}.mp4` : null,
      stillUrl: versioned(`/previews/${id}.jpg`, path.join(previewsDir, `${id}.jpg`)),
    };
  });
}

/** The audio service's /voices, in the contract's shape. */
export function parseVoices(body: unknown): Voice[] {
  const list = (body as { voices?: unknown[] } | null)?.voices ?? [];
  return list.flatMap((v) => {
    const r = VoiceSchema.safeParse(v);
    return r.success ? [r.data] : [];
  });
}

/** The Kokoro language a voice speaks, from its id's first letter (af_heart → en-us). */
export function voiceLang(voiceId: string): string | null {
  const map: Record<string, string> = {
    a: "en-us",
    b: "en-gb",
    e: "es",
    f: "fr-fr",
    h: "hi",
    i: "it",
    j: "ja",
    p: "pt-br",
    z: "cmn",
  };
  return map[voiceId[0] ?? ""] ?? null;
}

/** Does this voice speak the video's language ("en", "en-GB", "es"…)? Unknown voices pass. */
export function voiceSpeaks(voiceId: string, language: string): boolean {
  const lang = voiceLang(voiceId);
  if (!lang) return true;
  const want = language.toLowerCase().split("-")[0]!;
  const have = lang === "cmn" ? "zh" : lang.split("-")[0]!;
  return want === have;
}

/** The sample line, per language family. */
const SAMPLE_LINES: Record<string, string> = {
  en: "Hi there! This is how I sound when I tell your story.",
  es: "¡Hola! Así suena mi voz cuando cuento tu historia.",
  fr: "Bonjour ! Voici ma voix quand je raconte ton histoire.",
  hi: "नमस्ते! यह मेरी आवाज़ है, आपकी कहानी के लिए।",
  it: "Ciao! Ecco la mia voce quando racconto la tua storia.",
  ja: "こんにちは！これが、あなたの物語を語る私の声です。",
  pt: "Olá! É assim que a minha voz soa quando conto a sua história.",
  cmn: "你好！这就是我讲述你的故事时的声音。",
};

export function sampleLine(lang: string): string {
  return SAMPLE_LINES[lang === "cmn" ? "cmn" : lang.split("-")[0]!] ?? SAMPLE_LINES.en!;
}

/**
 * Harness detection, cached for 60 s. A login check (a tiny prompt per CLI) only runs when asked for;
 * its result also answers later plain requests.
 */
export class HarnessCache {
  private cached: { at: number; checked: boolean; value: HarnessStatus[] } | null = null;
  private inFlight = new Map<boolean, Promise<HarnessStatus[]>>();

  constructor(
    private readonly cfg: EngineConfig,
    private readonly ttlMs = 60_000,
  ) {}

  async get(checkLogin = false): Promise<HarnessStatus[]> {
    const c = this.cached;
    if (c && Date.now() - c.at < this.ttlMs && (c.checked || !checkLogin)) return c.value;
    let p = this.inFlight.get(checkLogin);
    if (!p) {
      p = detectHarnesses(this.cfg, { checkLogin })
        .then((value) => {
          this.cached = { at: Date.now(), checked: checkLogin, value };
          return value;
        })
        .finally(() => this.inFlight.delete(checkLogin));
      this.inFlight.set(checkLogin, p);
    }
    return p;
  }

  invalidate(): void {
    this.cached = null;
  }
}
