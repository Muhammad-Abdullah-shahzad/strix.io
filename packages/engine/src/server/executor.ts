/** Runs one queued job through the engine. */
import path from "node:path";
import { and, eq, jobs, scenes as scenesTable, sql, videos, type DB } from "@strix/db";
import { StyleSchema } from "@strix/shared";
import type { EngineConfig } from "../config";
import { applySceneEdit, applyVoiceSwap } from "../edit";
import { generate, type GenerateOptions } from "../orchestrator";
import type { JobExecutor } from "./queue";

export function createExecutor(cfg: EngineConfig, db: DB): JobExecutor {
  return async (job, { signal, bus }) => {
    const row = (await db.select().from(videos).where(eq(videos.id, job.videoId)))[0];
    if (!row) throw new Error(`Video "${job.videoId}" no longer exists`);
    const dir = path.join(cfg.runsDir, job.videoId);
    const style = StyleSchema.parse(row.style);
    const p = job.params;
    const base: GenerateOptions = {
      runId: job.videoId,
      jobId: job.id,
      bus,
      signal,
      watermark: row.watermark,
      ...(p.harness ? { llm: { harness: p.harness, model: p.model || undefined } } : {}),
    };
    switch (job.kind) {
      case "generate":
      case "duplicate":
        // Also a retry: resumes from the first unfinished step, like `pnpm gen --job <id>`.
        await generate({ ...base, fresh: Boolean(p.fresh) });
        return;
      case "regen-scene": {
        // The script and scenes stay exactly as they are; only this scene's visual or staging changes.
        const applied = async () => {
          await db
            .update(jobs)
            .set({ paramsJson: { ...p, regenApplied: true } })
            .where(eq(jobs.id, job.id));
        };
        // CLI regen jobs (retried here) record regenScenes instead of scene.
        const regenScenes = p.scene !== undefined ? [p.scene] : (p.regenScenes ?? []);
        await generate({
          ...base,
          keepText: true,
          ...(p.regenApplied ? {} : { regenScenes, onRegenApplied: applied }),
        });
        return;
      }
      case "edit-scene": {
        const plan = applySceneEdit(dir, style, p.scene ?? 0, {
          narration: p.narration,
          onScreenText: p.onScreenText,
        });
        if (plan) {
          bus.emitEvent({
            type: "log",
            jobId: job.videoId,
            level: "info",
            message: `Scene ${plan.index + 1}: ${[plan.narration !== null ? "new narration" : "", Object.keys(plan.text).length ? `new text (${Object.keys(plan.text).join(", ")})` : ""].filter(Boolean).join(" and ")}; redoing ${plan.redo.join(", ")}`,
          });
          await db
            .update(scenesTable)
            .set({
              regeneratedCount: sql`${scenesTable.regeneratedCount} + 1`,
              ...(plan.narration !== null ? { narration: plan.narration } : {}),
            })
            .where(and(eq(scenesTable.videoId, job.videoId), eq(scenesTable.idx, plan.index)));
        }
        await generate({ ...base, keepText: true });
        return;
      }
      case "swap-voice": {
        if (!p.voice) throw new Error("No voice given");
        const input = applyVoiceSwap(dir, p.voice);
        await db.update(videos).set({ inputJson: input }).where(eq(videos.id, job.videoId));
        bus.emitEvent({
          type: "log",
          jobId: job.videoId,
          level: "info",
          message: `Voice: ${p.voice.voiceId} at ${p.voice.speed}× (script and scenes unchanged)`,
        });
        await generate({ ...base, keepText: true });
        return;
      }
    }
  };
}
