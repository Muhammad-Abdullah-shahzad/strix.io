/** Narration languages Strix offers today (Kokoro voices exist for each). */
export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "hi", label: "Hindi" },
  { code: "it", label: "Italian" },
  { code: "ja", label: "Japanese" },
  { code: "pt", label: "Portuguese" },
  { code: "zh", label: "Chinese" },
] as const;

/** "es" → "Spanish"; unknown codes come back as written. */
export function languageLabel(code: string | null | undefined): string {
  if (!code) return "–";
  return LANGUAGES.find((l) => l.code === baseLanguage(code))?.label ?? code;
}

/** "en-GB" → "en", "pt-br" → "pt"; the voice service calls Mandarin "cmn", which is "zh" here. */
export function baseLanguage(code: string): string {
  const primary = code.trim().toLowerCase().split(/[-_]/)[0] ?? "";
  return primary === "cmn" ? "zh" : primary;
}

/** True when a voice's language tag ("en-us", "pt-br", "cmn") belongs to a language code ("en", "pt", "zh"). */
export function voiceMatchesLanguage(voiceLang: string, language: string): boolean {
  return baseLanguage(voiceLang) === baseLanguage(language);
}
