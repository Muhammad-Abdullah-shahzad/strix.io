import path from "node:path";
import fs from "node:fs";
import type { ScenePlan } from "@strix/shared";
import { runStep, throwIfCancelled, type JobContext } from "../job";
import { hashOf } from "../util/hash";
import { linkOrCopy, moveFile, toPosix } from "../util/fs";
import { probe } from "../util/ffmpeg";

export interface VoiceOutput {
  provider: string;
  voice: string;
  scenes: Array<{
    index: number;
    id: string;
    file: string;
    hash: string;
    durationMs: number;
    cached: boolean;
  }>;
  totalSpeechMs: number;
}

/** Kokoro voices by language prefix (first letter of the voice id). */
const KOKORO_LANGS = ["en", "es", "fr", "hi", "it", "ja", "pt", "zh"];

export function assertVoiceSupportsLanguage(provider: string, language: string): void {
  if (provider === "kokoro" && !KOKORO_LANGS.includes(language.split("-")[0]!.toLowerCase())) {
    throw new Error(
      `Kokoro has no voice for language "${language}". Supported: ${KOKORO_LANGS.join(", ")}. ` +
        "Urdu/Arabic and others need a different voice provider (ElevenLabs, planned for Phase 2).",
    );
  }
}

/** Step 4: one WAV per scene (exact scene boundaries, per-scene cache, regenerate one scene cheaply). */
export async function voiceStep(ctx: JobContext, plan: ScenePlan): Promise<VoiceOutput> {
  const { input } = ctx;
  return runStep(ctx, "voice", {
    inputs: { plan: plan.scenes.map((s) => s.narration), voice: input.voice },
    version: "1",
    cache: "none",
    summary: (v) => {
      const fresh = v.scenes.filter((s) => !s.cached).length;
      return (
        `${v.scenes.length} clips, ${(v.totalSpeechMs / 1000).toFixed(1)} s of speech` +
        (fresh < v.scenes.length ? ` (${v.scenes.length - fresh} cached)` : "")
      );
    },
    compute: async (rec) => {
      const out: VoiceOutput["scenes"] = [];
      for (const [i, scene] of plan.scenes.entries()) {
        throwIfCancelled(ctx);
        const hash = hashOf("tts", ctx.tts.cacheId, scene.narration, input.voice, input.language);
        const cached = ctx.cache.hasFile(hash, "wav");
        const file = ctx.cache.filePath(hash, "wav");
        let durationMs: number;
        if (cached) {
          durationMs =
            ctx.cache.getJson<{ durationMs: number }>("tts-meta", hash)?.durationMs ??
            Math.round((await probe(file)).durationSec * 1000);
        } else {
          const tmp = `${file}.${process.pid}.tmp.wav`;
          fs.mkdirSync(path.dirname(file), { recursive: true });
          const res = await ctx.tts.synthesize({
            text: scene.narration,
            voice: input.voice,
            language: input.language,
            outPath: tmp,
          });
          moveFile(tmp, file);
          durationMs = res.durationMs;
          ctx.cache.putJson("tts-meta", hash, { durationMs, sampleRate: res.sampleRate });
        }
        const rel = path.join("audio", `scene-${String(i + 1).padStart(2, "0")}.wav`);
        linkOrCopy(file, path.join(ctx.dir, rel));
        out.push({ index: i, id: scene.id, file: toPosix(rel), hash, durationMs, cached });
        rec.progress(((i + 1) / plan.scenes.length) * 100, `scene ${i + 1}/${plan.scenes.length}`);
      }
      return {
        provider: ctx.tts.name,
        voice: input.voice.voiceId,
        scenes: out,
        totalSpeechMs: out.reduce((s, x) => s + x.durationMs, 0),
      };
    },
  });
}
