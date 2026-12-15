import { WORDS_PER_MINUTE } from "@strix/shared";
import type { JobContext } from "./job";
import { hashOf } from "./util/hash";
import { spokenWordCount } from "./util/text";

/**
 * A short passage in the shape of real narration (short sentences, a number, a question), spoken once
 * per voice to learn how fast that voice talks. Kokoro voices differ a lot at the same speed setting
 * (am_michael ~150 words a minute, am_adam ~200), so one fixed rate makes some videos 15–20% short.
 */
const CALIBRATION =
  "In 1925, a man walked into a hotel in Paris with a plan. He would sell the most famous tower in the world. " +
  "Nobody stopped him. Why would they? He had the papers, the voice, and the calm of someone who belonged there. " +
  "Six buyers came. One of them paid. By the time anyone noticed, he was already on a train out of the city.";

/**
 * The passage's rate for am_michael at speed 1, the voice WORDS_PER_MINUTE was tuned on. The passage reads
 * faster than real narration (fewer pauses), so a voice's budget rate is WORDS_PER_MINUTE scaled by how
 * much faster or slower it reads the passage than this.
 */
const REFERENCE_WPM = 195;
/** Passage rates outside this range are treated as a bad measurement. */
const MIN_WPM = 110;
const MAX_WPM = 280;

/**
 * Words per minute to size the script for the job's voice and speed, measured once and kept in the global cache.
 * Returns null when it can't be measured (no audio service, a language without a calibration passage);
 * the script budget then falls back to the default rate (WORDS_PER_MINUTE).
 */
export async function measureVoiceWpm(ctx: JobContext): Promise<number | null> {
  const { voice, language } = ctx.input;
  if (language !== "en") return null;
  const key = hashOf("voice-rate", 2, ctx.tts.cacheId, voice.voiceId, voice.speed, CALIBRATION);
  const cached = ctx.cache.getJson<{ wpm: number }>("voice-rate", key);
  if (cached) return cached.wpm;
  try {
    const { durationMs } = await ctx.tts.synthesize({
      text: CALIBRATION,
      voice,
      language,
      outPath: ctx.cache.filePath(key, "wav"),
    });
    const passageWpm = spokenWordCount(CALIBRATION) / (durationMs / 60_000);
    if (!Number.isFinite(passageWpm) || passageWpm < MIN_WPM || passageWpm > MAX_WPM) return null;
    const wpm = Math.round((WORDS_PER_MINUTE * passageWpm) / REFERENCE_WPM);
    ctx.cache.putJson("voice-rate", key, {
      wpm,
      passageWpm: Math.round(passageWpm),
      voice: voice.voiceId,
      speed: voice.speed,
    });
    return wpm;
  } catch {
    return null;
  }
}
