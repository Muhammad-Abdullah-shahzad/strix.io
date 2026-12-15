import path from "node:path";
import { FPS, type Pacing, type ScenePlan, type WordTiming } from "@strix/shared";
import { runStep, throwIfCancelled, type JobContext } from "../job";
import { hashOf } from "../util/hash";
import { alignScriptToWords, normalizeWord, tokenize } from "../util/text";
import type { VoiceOutput } from "./voice";

/** Silence around each scene's speech, by pacing (ms). */
export const SCENE_PADDING: Record<Pacing, { pre: number; post: number }> = {
  fast: { pre: 60, post: 140 },
  medium: { pre: 100, post: 260 },
  slow: { pre: 160, post: 480 },
};
const FIRST_SCENE_PRE_MS = 200;
const LAST_SCENE_TAIL_MS = 1000;

export interface TimelineScene {
  index: number;
  id: string;
  startFrame: number;
  durationInFrames: number;
  startMs: number;
  endMs: number;
  /** Where this scene's voice clip starts, from video start. */
  voiceOffsetMs: number;
  speechMs: number;
  /** Share of script words whisper matched directly (the rest were interpolated). */
  matchRatio: number;
}

export interface AlignOutput {
  fps: number;
  durationInFrames: number;
  durationMs: number;
  scenes: TimelineScene[];
  words: WordTiming[];
}

/**
 * Step 5: word timestamps for every scene (faster-whisper), mapped back onto the script's own words,
 * then scene durations snapped to the real audio and to whole frames.
 */
export async function alignStep(ctx: JobContext, plan: ScenePlan, voice: VoiceOutput): Promise<AlignOutput> {
  const { input } = ctx;
  return runStep(ctx, "align", {
    inputs: {
      voice: voice.scenes.map((v) => v.hash),
      plan: plan.scenes.map((s) => [s.narration, s.emphasisWords]),
      pacing: input.pacing,
    },
    version: "1",
    cache: "none",
    summary: (a) => {
      const ratio = a.scenes.reduce((s, x) => s + x.matchRatio, 0) / a.scenes.length;
      return `${a.words.length} words · ${(a.durationMs / 1000).toFixed(1)} s · ${(ratio * 100).toFixed(0)}% matched`;
    },
    compute: async (rec) => {
      const perScene: Array<{
        words: Array<{ text: string; startMs: number; endMs: number; matched: boolean }>;
      }> = [];
      for (const [i, scene] of plan.scenes.entries()) {
        throwIfCancelled(ctx);
        const v = voice.scenes[i]!;
        const key = hashOf("align-scene", ctx.aligner.cacheId, v.hash, scene.narration);
        let hit = ctx.cache.getJson<(typeof perScene)[number]>("align-scene", key);
        if (!hit) {
          // No initial prompt: it makes Whisper 6-8x slower, and alignScriptToWords maps words onto the script anyway.
          const t = await ctx.aligner.transcribe(path.join(ctx.dir, v.file), input.language);
          hit = { words: alignScriptToWords(tokenize(scene.narration), t.words, 0, v.durationMs) };
          ctx.cache.putJson("align-scene", key, hit);
        }
        perScene.push(hit);
        rec.progress(((i + 1) / plan.scenes.length) * 100, `scene ${i + 1}/${plan.scenes.length}`);
      }
      return buildTimeline(plan, voice, perScene, input.pacing);
    },
  });
}

export function buildTimeline(
  plan: ScenePlan,
  voice: VoiceOutput,
  perScene: Array<{ words: Array<{ text: string; startMs: number; endMs: number; matched: boolean }> }>,
  pacing: Pacing,
  fps = FPS,
): AlignOutput {
  const pad = SCENE_PADDING[pacing];
  const scenes: TimelineScene[] = [];
  const words: WordTiming[] = [];
  let frame = 0;
  plan.scenes.forEach((scene, i) => {
    const speechMs = voice.scenes[i]!.durationMs;
    const pre = i === 0 ? FIRST_SCENE_PRE_MS : pad.pre;
    const post = i === plan.scenes.length - 1 ? LAST_SCENE_TAIL_MS : pad.post;
    const durationInFrames = Math.max(1, Math.ceil(((pre + speechMs + post) * fps) / 1000));
    const startMs = (frame * 1000) / fps;
    const voiceOffsetMs = Math.round(startMs + pre);
    const emphasis = new Set(scene.emphasisWords.map(normalizeWord));
    const sw = perScene[i]!.words;
    for (const w of sw) {
      words.push({
        text: w.text,
        startMs: voiceOffsetMs + w.startMs,
        endMs: voiceOffsetMs + w.endMs,
        sceneIndex: i,
        ...(emphasis.has(normalizeWord(w.text)) ? { emphasis: true } : {}),
      });
    }
    scenes.push({
      index: i,
      id: scene.id,
      startFrame: frame,
      durationInFrames,
      startMs: Math.round(startMs),
      endMs: Math.round(((frame + durationInFrames) * 1000) / fps),
      voiceOffsetMs,
      speechMs,
      matchRatio: sw.length ? sw.filter((w) => w.matched).length / sw.length : 1,
    });
    frame += durationInFrames;
  });
  return { fps, durationInFrames: frame, durationMs: Math.round((frame * 1000) / fps), scenes, words };
}
