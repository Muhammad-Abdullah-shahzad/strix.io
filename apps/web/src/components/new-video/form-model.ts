/**
 * The New Video form's state, its defaults (taken from VideoInputSchema so they never drift),
 * and the mapping from form state → raw VideoInput → field errors.
 */
import {
  type CaptionPositionSchema,
  type CaptionStyleSchema,
  DEFAULT_DURATION_SEC,
  type HookStyleSchema,
  IMPLEMENTED_STYLES,
  type PacingSchema,
  VideoInputSchema,
  WORDS_PER_MINUTE,
  type AppSettings,
  type BrandKit,
  type ChannelProfile,
  type Format,
  type Style,
  type VideoInputRaw,
  type Voice,
  type VoiceConfig,
} from "@strix/shared";
import { formatDuration } from "@/lib/format";
import { baseLanguage, voiceLangOf } from "@/components/voice-picker";

export type HookStyle = (typeof HookStyleSchema.options)[number];
export type Pacing = (typeof PacingSchema.options)[number];
export type CaptionStyle = (typeof CaptionStyleSchema.options)[number];
export type CaptionPosition = (typeof CaptionPositionSchema.options)[number];
/** What the video is made from: a topic, the user's own script, or a product page (scriptMode "ai-product"). */
export type SourceMode = "topic" | "script" | "product";

/** Allowed target lengths per format (VideoInputSchema's refinement). */
export const DURATION_RANGE: Record<Format, { min: number; max: number; step: number }> = {
  short: { min: 15, max: 180, step: 5 },
  long: { min: 60, max: 1200, step: 30 },
};

/** The schema's own defaults, read once from a minimal valid input. */
const SCHEMA = VideoInputSchema.parse({
  topic: "placeholder",
  format: "short",
  style: "kinetic-explainer",
  language: "en",
});

export const SCHEMA_DEFAULTS = {
  audience: SCHEMA.audience,
  tone: SCHEMA.tone,
  hookStyle: SCHEMA.hookStyle as HookStyle,
  pacing: SCHEMA.pacing as Pacing,
  captionStyle: SCHEMA.captions.style as CaptionStyle,
  captionPosition: SCHEMA.captions.position as CaptionPosition,
  musicMood: SCHEMA.music.mood,
  musicVolume: SCHEMA.music.volume,
  cta: SCHEMA.cta,
  voice: SCHEMA.voice,
  style: SCHEMA.style,
} as const;

export interface FormState {
  source: SourceMode;
  topic: string;
  script: string;
  /** The product page a product video is made from. */
  productUrl: string;
  format: Format;
  /** Remembered per format, so flipping the toggle doesn't lose a chosen length. */
  durations: Record<Format, number>;
  style: Style;
  /** Base language code ("en", "es", …); see submitLanguage for en-GB. */
  language: string;
  voice: VoiceConfig;
  channelId: string | null;
  audience: string;
  tone: string;
  hookStyle: HookStyle;
  pacing: Pacing;
  captionStyle: CaptionStyle;
  captionPosition: CaptionPosition;
  musicMood: string;
  musicVolume: number;
  cta: string;
  sources: string[];
  include: string[];
  avoid: string[];
  brandHandle: string;
  /** "" = no brand colour. */
  brandAccent: string;
  /** Brand kit fields from a preset this form doesn't edit (font, colours, intro/outro), carried through. */
  presetBrandKit: BrandKit | null;
}

export function initialFormState(): FormState {
  return {
    source: "topic",
    topic: "",
    script: "",
    productUrl: "",
    format: "short",
    durations: { short: DEFAULT_DURATION_SEC.short, long: DEFAULT_DURATION_SEC.long },
    style: SCHEMA_DEFAULTS.style,
    language: "en",
    voice: { ...SCHEMA_DEFAULTS.voice },
    channelId: null,
    audience: SCHEMA_DEFAULTS.audience,
    tone: SCHEMA_DEFAULTS.tone,
    hookStyle: SCHEMA_DEFAULTS.hookStyle,
    pacing: SCHEMA_DEFAULTS.pacing,
    captionStyle: SCHEMA_DEFAULTS.captionStyle,
    captionPosition: SCHEMA_DEFAULTS.captionPosition,
    musicMood: SCHEMA_DEFAULTS.musicMood,
    musicVolume: SCHEMA_DEFAULTS.musicVolume,
    cta: SCHEMA_DEFAULTS.cta,
    sources: [],
    include: [],
    avoid: [],
    brandHandle: "",
    brandAccent: "",
    presetBrandKit: null,
  };
}

/** The fields a channel preset fills in; also what "No preset" restores. */
type PresetFields = Pick<
  FormState,
  | "audience"
  | "tone"
  | "language"
  | "voice"
  | "style"
  | "brandHandle"
  | "brandAccent"
  | "presetBrandKit"
  | "avoid"
>;

export function settingsFields(
  settings: AppSettings | undefined,
): Pick<FormState, "style" | "voice" | "language"> {
  return {
    style: settings?.defaultStyle ?? SCHEMA_DEFAULTS.style,
    voice: settings?.defaultVoice ?? { ...SCHEMA_DEFAULTS.voice },
    language: baseLanguage(settings?.defaultLanguage ?? "en"),
  };
}

export function presetFields(
  channel: ChannelProfile | null,
  settings: AppSettings | undefined,
): PresetFields {
  const base = settingsFields(settings);
  if (!channel) {
    return {
      ...base,
      audience: SCHEMA_DEFAULTS.audience,
      tone: SCHEMA_DEFAULTS.tone,
      brandHandle: "",
      brandAccent: "",
      presetBrandKit: null,
      avoid: [],
    };
  }
  return {
    audience: channel.audience ?? SCHEMA_DEFAULTS.audience,
    tone: channel.tone ?? SCHEMA_DEFAULTS.tone,
    language: baseLanguage(channel.language || base.language),
    voice: channel.voice ?? base.voice,
    style: channel.defaultStyle,
    brandHandle: channel.brandKit?.handle ?? "",
    brandAccent: channel.brandKit?.accent ?? "",
    presetBrandKit: channel.brandKit,
    avoid: channel.bannedTopics.slice(0, 20),
  };
}

/* ---------- Script length ---------- */

export function countWords(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

/** Seconds the script takes to read aloud at this voice speed (≈160 words/min at 1.0). */
export function estimateScriptSec(words: number, speed: number): number {
  return (words / (WORDS_PER_MINUTE * (speed || 1))) * 60;
}

/** The length to send: the slider for topics and products, the script's own length (clamped to the format) for scripts. */
export function targetSec(s: FormState): number {
  if (s.source !== "script") return s.durations[s.format];
  const { min, max } = DURATION_RANGE[s.format];
  const est = Math.round(estimateScriptSec(countWords(s.script), s.voice.speed));
  return Math.min(max, Math.max(min, est));
}

/* ---------- Building the input ---------- */

/** A pasted product link as sent: trimmed, and "example.com/x" gets https:// in front. "" when empty. */
export function normalizeProductUrl(raw: string): string {
  const t = raw.trim();
  if (!t) return "";
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`;
}

/** Whether a link is worth reading yet: a full http(s) address with a dotted host. */
export function isReadableProductUrl(raw: string): boolean {
  const t = normalizeProductUrl(raw);
  if (!t || t.length > 2000) return false;
  try {
    const u = new URL(t);
    return (
      (u.protocol === "https:" || u.protocol === "http:") &&
      u.hostname.includes(".") &&
      !u.hostname.endsWith(".")
    );
  } catch {
    return false;
  }
}

/**
 * What Make's one bar holds: a product link (one address and nothing else, "kaleidly.com" included) or a
 * prompt (anything else, even a sentence with a link in it).
 */
export type ComposerText =
  { kind: "link"; url: string } | { kind: "prompt"; text: string } | { kind: "empty" };

export function readComposer(raw: string): ComposerText {
  const t = raw.trim();
  if (!t) return { kind: "empty" };
  if (!/\s/.test(t) && isReadableProductUrl(t)) return { kind: "link", url: normalizeProductUrl(t) };
  return { kind: "prompt", text: t };
}

/**
 * The bar's text as the One video form's fields: a link makes a video about that product, a prompt is the
 * topic, and in script mode the text is the script.
 */
export function composerFields(
  raw: string,
  script: boolean,
): Pick<FormState, "source" | "topic" | "script" | "productUrl"> {
  if (script) return { source: "script", topic: "", script: raw, productUrl: "" };
  const read = readComposer(raw);
  return read.kind === "link"
    ? { source: "product", topic: "", script: "", productUrl: raw.trim() }
    : { source: "topic", topic: raw, script: "", productUrl: "" };
}

/** English with a British voice is sent as en-GB, so the voice reads with its own accent. */
export function submitLanguage(s: FormState, voices: Voice[] | undefined): string {
  if (s.language === "en" && voiceLangOf(s.voice.voiceId, voices) === "en-gb") return "en-GB";
  return s.language;
}

export function buildInput(s: FormState, voices: Voice[] | undefined): VideoInputRaw {
  const brand: BrandKit = { ...(s.presetBrandKit ?? {}) };
  const handle = s.brandHandle.trim();
  const accent = s.brandAccent.trim();
  if (handle) brand.handle = handle;
  else delete brand.handle;
  if (accent) brand.accent = accent;
  else delete brand.accent;
  const hasBrand = Object.values(brand).some((v) => v !== undefined && v !== "");
  const topic = s.topic.trim();
  const script = s.script.trim();
  const productUrl = normalizeProductUrl(s.productUrl);

  return {
    ...(s.source === "topic"
      ? { scriptMode: "ai-full" as const, topic: topic || undefined }
      : s.source === "product"
        ? { scriptMode: "ai-product" as const, productUrl: productUrl || undefined }
        : { scriptMode: "user-script" as const, script: script || undefined }),
    format: s.format,
    style: s.style,
    language: submitLanguage(s, voices),
    targetDurationSec: targetSec(s),
    channelProfileId: s.channelId ?? undefined,
    audience: s.audience.trim(),
    tone: s.tone.trim(),
    hookStyle: s.hookStyle,
    pacing: s.pacing,
    sources: s.sources.map((u) => u.trim()).filter(Boolean),
    voice: s.voice,
    captions: { style: s.captionStyle, position: s.captionPosition },
    music: { mood: s.musicMood, volume: s.musicVolume },
    cta: s.cta.trim(),
    include: s.include,
    avoid: s.avoid,
    brandKit: hasBrand ? brand : undefined,
  };
}

/* ---------- Errors ---------- */

export type FieldKey =
  | "topic"
  | "script"
  | "productUrl"
  | "duration"
  | "style"
  | "language"
  | "voice"
  | "audience"
  | "tone"
  | "cta"
  | "sources"
  | "include"
  | "avoid"
  | "brandHandle"
  | "brandAccent"
  | "music"
  | "captions"
  | "form";

export type FieldErrors = Partial<Record<FieldKey, string>>;

/** Fields that live in the Advanced section (it opens itself when one of these has an error). */
export const ADVANCED_FIELDS: readonly FieldKey[] = [
  "audience",
  "tone",
  "cta",
  "sources",
  "include",
  "avoid",
  "brandHandle",
  "brandAccent",
  "music",
  "captions",
];

/** DOM id of each field's control, for focusing the first error. */
export const fieldId = (key: FieldKey) => `nv-${key}`;

/** A schema path (["brandKit","accent"], "sources.2", "input.topic") → the form field it belongs to. */
export function fieldForPath(path: ReadonlyArray<PropertyKey> | string): {
  key: FieldKey;
  index: number | null;
} {
  const parts = (typeof path === "string" ? path.split(".") : path.map(String)).filter((p) => p !== "input");
  const [head, second] = parts;
  const index = second !== undefined && /^\d+$/.test(second) ? Number(second) : null;
  switch (head) {
    case "topic":
    case "outline":
    case "sourceUrl":
      return { key: "topic", index };
    case "script":
    case "scriptMode":
      return { key: "script", index };
    case "productUrl":
      return { key: "productUrl", index };
    case "targetDurationSec":
    case "format":
      return { key: "duration", index };
    case "style":
      return { key: "style", index };
    case "language":
      return { key: "language", index };
    case "voice":
      return { key: "voice", index };
    case "audience":
    case "tone":
    case "cta":
    case "sources":
    case "include":
    case "avoid":
    case "music":
    case "captions":
      return { key: head, index };
    case "brandKit":
      return { key: second === "accent" ? "brandAccent" : "brandHandle", index: null };
    default:
      return { key: "form", index };
  }
}

function friendly(key: FieldKey, code: string | undefined, index: number | null, message: string): string {
  switch (key) {
    case "topic":
      if (code === "too_big") return "Keep the topic under 200 characters.";
      if (code === "custom") return "Write a topic first.";
      return "Add a bit more: at least 3 characters.";
    case "productUrl":
      if (code === "custom") return "Paste a link to the product's page first.";
      return "That isn't a full web address. Paste the product page's link, starting with https://";
    case "script":
      if (code === "too_big") return "Scripts can be up to 20,000 characters.";
      if (code === "custom") return "Paste or write your script first.";
      return "Your script needs at least 20 characters.";
    case "sources":
      if (code === "too_big") return "Add up to 10 links.";
      return `Link ${index === null ? "" : index + 1} isn't a full web address. Start it with https://`.replace(
        "Link  ",
        "Link ",
      );
    case "include":
    case "avoid":
      return code === "too_big" ? "Up to 20 keywords." : "Keywords can't be empty.";
    case "brandAccent":
      return "Use a hex colour like #2350ff.";
    case "brandHandle":
      return "Keep the handle under 30 characters.";
    case "cta":
      return code === "too_big" ? "Keep it under 80 characters." : "Add a short call to action.";
    case "audience":
      return "Describe the audience in a few words.";
    case "tone":
      return "Describe the tone in a few words.";
    default:
      return message;
  }
}

/** Run the schema on the form, plus the checks only the form can make (script length vs format). */
export function validateForm(s: FormState, voices: Voice[] | undefined): FieldErrors {
  const errors: FieldErrors = {};
  const result = VideoInputSchema.safeParse(buildInput(s, voices));
  if (!result.success) {
    for (const issue of result.error.issues) {
      const { key, index } = fieldForPath(issue.path);
      if (errors[key]) continue;
      errors[key] = friendly(key, issue.code, index, issue.message);
    }
  }
  if (
    s.source === "product" &&
    !errors.productUrl &&
    s.productUrl.trim() &&
    !isReadableProductUrl(s.productUrl)
  ) {
    errors.productUrl = friendly("productUrl", "invalid_format", null, "");
  }
  if (!errors.style && !IMPLEMENTED_STYLES.includes(s.style)) {
    errors.style = "That style is coming soon. Pick one of the others.";
  }
  if (s.source === "script" && !errors.script && countWords(s.script) > 0) {
    const est = estimateScriptSec(countWords(s.script), s.voice.speed);
    const { min, max } = DURATION_RANGE[s.format];
    const reads = `Reads in about ${formatDuration(est)}.`;
    if (est > max * 1.1) {
      errors.script =
        s.format === "short"
          ? `${reads} Shorts go up to ${formatDuration(max)}: trim it or switch to Long.`
          : `${reads} Long videos go up to ${formatDuration(max)}: trim it a little.`;
    } else if (est < min * 0.9) {
      errors.script =
        s.format === "long"
          ? `${reads} Long videos need at least ${formatDuration(min)}: add more or switch to Short.`
          : `${reads} A short needs at least ${formatDuration(min)} of narration: add a few sentences.`;
    }
  }
  return errors;
}

/** Server 400 `issues` → field errors. */
export function serverFieldErrors(
  issues: ReadonlyArray<{ path: string; message: string }> | undefined,
): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues ?? []) {
    const { key } = fieldForPath(issue.path);
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

/** How many Advanced settings differ from the defaults (shown on the accordion trigger). */
export function advancedChangedCount(s: FormState): number {
  const d = SCHEMA_DEFAULTS;
  return [
    s.audience !== d.audience,
    s.tone !== d.tone,
    s.hookStyle !== d.hookStyle,
    s.pacing !== d.pacing,
    s.captionStyle !== d.captionStyle,
    s.captionPosition !== d.captionPosition,
    s.musicMood !== d.musicMood,
    s.musicVolume !== d.musicVolume,
    s.cta !== d.cta,
    s.sources.some((x) => x.trim()),
    s.include.length > 0,
    s.avoid.length > 0,
    s.brandHandle.trim() !== "",
    s.brandAccent.trim() !== "",
  ].filter(Boolean).length;
}
