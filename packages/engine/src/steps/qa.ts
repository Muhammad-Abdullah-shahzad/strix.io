import fs from "node:fs";
import path from "node:path";
import {
  DURATION_TOLERANCE,
  KINETIC_COMPONENTS,
  type QACheck,
  type QAReport,
  type Script,
} from "@strix/shared";
import { runStep, type JobContext } from "../job";
import { frameStats, measureLoudness, probe } from "../util/ffmpeg";
import { alignSequences, median, normalizeWord, percentile, tokenize, wordErrorRate } from "../util/text";
import type { ComposeOutput } from "./compose";
import type { RenderOutput } from "./render";
import type { StoryboardOutput } from "./storyboard";

export const QA_THRESHOLDS = {
  captionDriftMs: 150,
  blankMinSec: 0.5,
  /** Mean edge-map luma below this = no visible content (black, flat or empty frame). */
  blankEdgeLevel: 0.6,
  lufsTarget: -14,
  lufsTolerance: 1,
  maxTruePeak: -1,
  maxWer: 0.15,
} as const;

/** Story styles: share of scenes the rule-based storyboard may stage (kept apart so kinetic QA keys don't change). */
export const MAX_FALLBACK_SHARE = 0.2;

/**
 * Story styles: every scene has a stage, every actor is in the cast, no two actors share a position, and
 * the rule-based fallback staged under 20% of the scenes. Pure (no files).
 */
export function storyboardCheck(props: ComposeOutput["props"], fallback: readonly string[]): QACheck {
  const castIds = new Set((props.cast ?? []).map((m) => m.id));
  const bad = new Set<number>();
  const notes: string[] = [];
  for (const s of props.scenes) {
    if (!s.stage) {
      bad.add(s.index);
      notes.push(`${s.id}: no stage`);
      continue;
    }
    const unknown = s.stage.actors.filter((a) => !castIds.has(a.cast)).map((a) => a.cast);
    if (unknown.length) {
      bad.add(s.index);
      notes.push(`${s.id}: ${unknown.join(", ")} not in the cast`);
    }
    const positions = s.stage.actors.map((a) => a.position);
    if (new Set(positions).size !== positions.length) {
      bad.add(s.index);
      notes.push(`${s.id}: two actors share a position`);
    }
  }
  const ids = new Set(props.scenes.map((s) => s.id));
  const fromRules = fallback.filter((id) => ids.has(id));
  const share = props.scenes.length ? fromRules.length / props.scenes.length : 1;
  const shareOk = share < MAX_FALLBACK_SHARE;
  if (!shareOk)
    notes.push(
      `${fromRules.length}/${props.scenes.length} scenes staged by the rule-based fallback (${fromRules.join(", ")})`,
    );
  const staged = props.scenes.filter((s) => s.stage).length;
  return {
    // "storyboard" is a new check id; @strix/shared's QACheckSchema lists it once the lead adds it.
    id: "storyboard" as QACheck["id"],
    passed: bad.size === 0 && shareOk,
    value: `${staged}/${props.scenes.length}`,
    threshold: `every scene staged, actors in the cast, unique positions, fallback < ${MAX_FALLBACK_SHARE * 100}%`,
    details:
      notes.join("; ") ||
      `${castIds.size} characters, ${new Set(props.scenes.map((s) => s.stage?.set)).size} sets; ${fromRules.length} scene(s) from the fallback (${Math.round(share * 100)}%)`,
    scenes: [...bad].sort((a, b) => a - b),
  };
}

/** Step 9: automated checks on the finished file (spec 4.1 step 9). */
export async function qaStep(
  ctx: JobContext,
  script: Script,
  compose: ComposeOutput,
  render: RenderOutput,
  attempt: number,
  fixes: QAReport["fixes"],
  storyboard: Pick<StoryboardOutput, "fallback"> | null = null,
): Promise<QAReport> {
  return runStep(ctx, "qa", {
    // Everything the checks look at: an unchanged video re-uses its report instead of re-transcribing.
    inputs: {
      attempt,
      fixes,
      segments: render.segments.map((s) => s.hash),
      mix: compose.mixHash,
      words: compose.props.words,
      fullText: script.fullText,
      target: ctx.input.targetDurationSec,
      language: ctx.input.language,
      aligner: ctx.aligner.cacheId,
      thresholds: QA_THRESHOLDS,
      // Story styles only, so kinetic reports keep their cache keys.
      ...(storyboard ? { storyboard: storyboard.fallback, maxFallbackShare: MAX_FALLBACK_SHARE } : {}),
    },
    version: "1",
    cache: "global",
    file: "qa-report.json",
    summary: (r) =>
      r.passed
        ? "all checks passed"
        : `failed: ${r.checks
            .filter((c) => !c.passed)
            .map((c) => c.id)
            .join(", ")}`,
    compute: async (rec) => {
      const finalPath = path.join(ctx.dir, render.final);
      const props = compose.props;
      const checks: QACheck[] = [];

      // 1. Duration (+ container sanity in the details).
      const info = await probe(finalPath);
      const target = ctx.input.targetDurationSec;
      const err = Math.abs(info.durationSec - target) / target;
      checks.push({
        id: "duration",
        passed: err <= DURATION_TOLERANCE,
        value: Number(info.durationSec.toFixed(2)),
        threshold: `${target} s ± ${DURATION_TOLERANCE * 100}%`,
        details: `${info.width}×${info.height} @ ${info.fps?.toFixed(2)} fps, ${info.videoCodec}/${info.audioCodec}; ${(err * 100).toFixed(1)}% off target`,
      });
      rec.progress(10, "duration");

      // The three slow measurements run side by side: Whisper in the sidecar, two FFmpeg passes here.
      // Transcription is unprompted on purpose: QA must hear the video independently of the script.
      const [transcript, stats, loud] = await Promise.all([
        ctx.aligner.transcribe(finalPath, ctx.input.language),
        frameStats(finalPath, 4, true),
        measureLoudness(finalPath),
      ]);
      rec.progress(80, "measured");

      // 2 + 6. Caption drift and narration match, from the re-transcribed audio.
      const capNorm = props.words.map((w) => normalizeWord(w.text));
      const recNorm = transcript.words.map((w) => normalizeWord(w.word));
      const pairs = alignSequences(capNorm, recNorm, 0.8);
      const deltas = pairs.map(([i, j]) => transcript.words[j]!.startMs - props.words[i]!.startMs);
      const abs = deltas.map(Math.abs);
      const med = median(abs);
      const driftScenes = new Set<number>();
      pairs.forEach(([i], k) => {
        if (abs[k]! > 400) driftScenes.add(props.words[i]!.sceneIndex);
      });
      checks.push({
        id: "caption-sync",
        passed:
          Number.isFinite(med) &&
          med < QA_THRESHOLDS.captionDriftMs &&
          pairs.length >= props.words.length * 0.6,
        value: Number.isFinite(med) ? Math.round(med) : null,
        threshold: `median |offset| < ${QA_THRESHOLDS.captionDriftMs} ms`,
        details:
          `${pairs.length}/${props.words.length} caption words matched; median ${Math.round(med)} ms, ` +
          `p95 ${Math.round(percentile(abs, 95))} ms, mean signed ${Math.round(deltas.reduce((s, d) => s + d, 0) / Math.max(1, deltas.length))} ms`,
        scenes: [...driftScenes],
      });
      const wer = wordErrorRate(
        tokenize(script.fullText),
        transcript.words.map((w) => w.word),
      );
      checks.push({
        id: "narration-match",
        passed: wer <= QA_THRESHOLDS.maxWer,
        value: Number(wer.toFixed(3)),
        threshold: `word error ≤ ${QA_THRESHOLDS.maxWer * 100}%`,
        details: `Transcript of final audio vs script: ${(wer * 100).toFixed(1)}% word error`,
      });

      // 3. Black / empty frames (edge density at 4 fps).
      const step = 1 / 4;
      const runs: Array<{ from: number; to: number }> = [];
      let open: { from: number; to: number } | null = null;
      for (const f of stats) {
        if (f.yAvg < QA_THRESHOLDS.blankEdgeLevel) {
          if (open && f.t - open.to <= step * 1.5) open.to = f.t;
          else {
            if (open) runs.push(open);
            open = { from: f.t, to: f.t };
          }
        }
      }
      if (open) runs.push(open);
      const bad = runs.filter((r) => r.to - r.from + step >= QA_THRESHOLDS.blankMinSec);
      const sceneAt = (t: number) =>
        props.scenes.findIndex(
          (s) => t * props.fps >= s.startFrame && t * props.fps < s.startFrame + s.durationInFrames,
        );
      const minEdge = stats.length ? Math.min(...stats.map((s) => s.yAvg)) : 0;
      checks.push({
        id: "blank-frames",
        passed: bad.length === 0 && stats.length > 0,
        value: Number(minEdge.toFixed(2)),
        threshold: `no run ≥ ${QA_THRESHOLDS.blankMinSec} s with edge level < ${QA_THRESHOLDS.blankEdgeLevel}`,
        details: bad.length
          ? `Blank runs: ${bad.map((r) => `${r.from.toFixed(2)}–${(r.to + step).toFixed(2)} s`).join(", ")}`
          : `${stats.length} frames sampled; lowest edge level ${minEdge.toFixed(2)}`,
        scenes: [...new Set(bad.map((r) => sceneAt(r.from)).filter((i) => i >= 0))],
      });

      // 4. Loudness.
      checks.push({
        id: "loudness",
        passed:
          Math.abs(loud.integrated - QA_THRESHOLDS.lufsTarget) <= QA_THRESHOLDS.lufsTolerance &&
          loud.truePeak <= QA_THRESHOLDS.maxTruePeak + 0.5,
        value: loud.integrated,
        threshold: `${QA_THRESHOLDS.lufsTarget} ± ${QA_THRESHOLDS.lufsTolerance} LUFS, peak ≤ ${QA_THRESHOLDS.maxTruePeak} dBFS`,
        details: `Integrated ${loud.integrated} LUFS, true peak ${loud.truePeak} dBFS, LRA ${loud.lra} LU`,
      });

      // 5. Every scene has a visual and a rendered segment of the right length.
      const missing: number[] = [];
      for (const [i, s] of props.scenes.entries()) {
        const seg = render.segments[i];
        const ok =
          (KINETIC_COMPONENTS as readonly string[]).includes(s.visual.component) &&
          seg !== undefined &&
          fs.existsSync(path.join(ctx.dir, seg.file)) &&
          Math.abs(
            (await probe(path.join(ctx.dir, seg.file))).durationSec * props.fps - s.durationInFrames,
          ) <= 2;
        if (!ok) missing.push(i);
      }
      checks.push({
        id: "scene-visuals",
        passed: missing.length === 0,
        value: `${props.scenes.length - missing.length}/${props.scenes.length}`,
        threshold: "every scene has a visual and a full-length segment",
        details: `${new Set(props.scenes.map((s) => s.visual.component)).size} distinct components: ${[...new Set(props.scenes.map((s) => s.visual.component))].join(", ")}`,
        scenes: missing,
      });
      if (storyboard) checks.push(storyboardCheck(props, storyboard.fallback));
      rec.progress(100);

      const passed = checks.every((c) => c.passed);
      return {
        passed,
        needsReview: !passed,
        attempts: attempt,
        checks,
        fixes,
        createdAt: new Date().toISOString(),
      };
    },
  });
}

/** Scenes a re-render could fix (blank frames, missing visuals). Duration/loudness/sync need other fixes. */
export function fixableScenes(report: QAReport): number[] {
  const ids = new Set<number>();
  for (const c of report.checks) {
    if (!c.passed && (c.id === "blank-frames" || c.id === "scene-visuals"))
      c.scenes?.forEach((s) => ids.add(s));
  }
  return [...ids].sort((a, b) => a - b);
}
