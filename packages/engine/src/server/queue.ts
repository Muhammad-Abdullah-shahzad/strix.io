/**
 * The engine server's job queue: one job at a time (a render uses every core), in the order queued.
 * The queue lives in the `jobs` table (status queued → running → succeeded | failed | cancelled), so it
 * survives a restart; start() re-queues jobs a previous server left running.
 */
import { EventEmitter } from "node:events";
import { and, eq, jobs, jobSteps, sql, type DB } from "@strix/db";
import {
  overallProgress,
  type HarnessId,
  type JobKind,
  type JobState,
  type ProgressEvent,
  type StepState,
  type Style,
  type VoiceConfig,
} from "@strix/shared";
import { ProgressBus } from "../util/log";
import {
  STEP_IDS,
  applyEvent,
  currentStep,
  initialSteps,
  stepsFromRecords,
  toJobKind,
  toJobStatus,
  type StepId,
} from "./job-state";

/** What a job needs besides its video (jobs.params_json). */
export interface JobParams {
  /** generate / duplicate / retry: a new creative variant (skip cached LLM steps). */
  fresh?: boolean;
  /** regen-scene / edit-scene: the 0-based scene. */
  scene?: number;
  narration?: string;
  onScreenText?: Record<string, string>;
  /** swap-voice */
  voice?: VoiceConfig;
  /** The Settings harness and model when the job was queued. */
  harness?: HarnessId;
  model?: string;
  /** duplicate: the video it copies. */
  from?: string;
  /** A retry: the failed or cancelled job it resumes. */
  retryOf?: string;
  /** CLI jobs record these. */
  regenScenes?: number[];
  /** regen-scene: the new variant exists, so a resumed job (after a server restart) only renders it. */
  regenApplied?: boolean;
}

export interface JobRecord {
  id: string;
  videoId: string;
  kind: JobKind;
  params: JobParams;
  status: JobState["status"];
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
}

export type JobExecutor = (job: JobRecord, io: { signal: AbortSignal; bus: ProgressBus }) => Promise<void>;

interface LiveJob {
  record: JobRecord;
  steps: StepState[];
  /** Steps in the order they started (for currentStep). */
  order: StepId[];
  progress: number;
  abort: AbortController;
  reason: "cancel" | "shutdown" | null;
  /** Recent log events, replayed to a progress screen that connects mid-job. */
  log: ProgressEvent[];
}

type QueueEvents = {
  /** An engine event of the running job. */
  progress: [videoId: string, event: ProgressEvent];
  /** A job was queued, started, changed step, or finished. */
  job: [videoId: string, job: JobState];
};

type JobRow = typeof jobs.$inferSelect;

const RECENT_LOG = 100;
const FINISHED_CACHE = 300;

const toRecord = (r: JobRow): JobRecord => ({
  id: r.id,
  videoId: r.videoId,
  kind: toJobKind(r.kind),
  params: (r.paramsJson ?? {}) as JobParams,
  status: toJobStatus(r.status),
  error: r.error,
  startedAt: r.startedAt,
  finishedAt: r.finishedAt,
  createdAt: r.createdAt,
});

const isFinished = (s: JobState["status"]) => s === "succeeded" || s === "failed" || s === "cancelled";

/**
 * A failed job's error for the UI. Engine errors are written for people and pass through; database errors
 * and programming slips (TypeError…) become a plain line, with the details in the server's log.
 */
export function jobError(err: unknown, jobId: string): string {
  const e = err instanceof Error ? err : new Error(String(err));
  const sqlish = (x: unknown) =>
    x instanceof Error && (x.name === "LibsqlError" || /^Failed query:|SQLITE_/.test(x.message));
  if (sqlish(e) || sqlish(e.cause)) {
    console.error(`Job ${jobId} failed on a database error:`, e);
    return "The engine couldn't save this job's progress (a database error). Retry it; the details are in the engine server's log.";
  }
  if (e instanceof TypeError || e instanceof ReferenceError) {
    console.error(`Job ${jobId} failed on an internal error:`, e);
    return "Something went wrong inside the engine. Retry it; the details are in the engine server's log.";
  }
  const message = e.message || "Failed";
  console.error(`Job ${jobId} failed: ${message.split("\n")[0]}`);
  return message;
}

/** regen-scene / edit-scene: the scene the job changes (CLI regen jobs record regenScenes). */
function sceneIndexOf(rec: JobRecord): number | null {
  if (rec.kind !== "regen-scene" && rec.kind !== "edit-scene") return null;
  return rec.params.scene ?? rec.params.regenScenes?.[0] ?? null;
}

/** From a video's jobs in creation order: the running one, else the first queued, else the last. */
function pickCurrent(list: readonly JobRecord[]): JobRecord | null {
  return (
    list.find((j) => j.status === "running") ?? list.find((j) => j.status === "queued") ?? list.at(-1) ?? null
  );
}

export class JobQueue extends EventEmitter<QueueEvents> {
  private live: LiveJob | null = null;
  /** Final states (with step messages) of jobs this process ran. */
  private readonly finished = new Map<string, JobState>();
  private loop: Promise<void> | null = null;
  private wake = false;
  private stopping = false;
  private lock: Promise<unknown> = Promise.resolve();
  private writes: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly db: DB,
    private readonly execute: JobExecutor,
    private readonly styleOf: (videoId: string) => Promise<Style>,
  ) {
    super();
    this.setMaxListeners(0);
  }

  /** Re-queue jobs a previous server left running, then start working. Returns how many were re-queued. */
  async start(): Promise<number> {
    const stale = await this.db
      .update(jobs)
      .set({ status: "queued", startedAt: null })
      .where(eq(jobs.status, "running"))
      .returning({ id: jobs.id });
    this.pump();
    return stale.length;
  }

  /** Queue a job for a video. Job ids follow the engine's `<videoId>#<n>`. */
  async enqueue(videoId: string, kind: JobKind, params: JobParams): Promise<JobState> {
    const id = await this.serial(async () => {
      const existing = new Set(
        (await this.db.select({ id: jobs.id }).from(jobs).where(eq(jobs.videoId, videoId))).map((r) => r.id),
      );
      let n = existing.size + 1;
      while (existing.has(`${videoId}#${n}`)) n++;
      const jobId = `${videoId}#${n}`;
      await this.db.insert(jobs).values({ id: jobId, videoId, kind, paramsJson: params, status: "queued" });
      return jobId;
    });
    const state = await this.stateOf(id);
    this.emit("job", videoId, state);
    this.pump();
    return state;
  }

  /**
   * Cancel a video's jobs: queued ones at once; the running one stops at its next check (between steps,
   * between scenes in voice/align, and inside the render).
   */
  /** A video's queued and running jobs, oldest first. */
  async activeRecords(videoId: string): Promise<JobRecord[]> {
    const rows = await this.db
      .select()
      .from(jobs)
      .where(and(eq(jobs.videoId, videoId), sql`${jobs.status} in ('queued', 'running')`))
      .orderBy(jobs.createdAt, sql`rowid`);
    return rows.map(toRecord);
  }

  async cancelVideo(videoId: string): Promise<{ cancelled: JobRecord[]; stopping: JobRecord | null }> {
    const rows = await this.db
      .update(jobs)
      .set({ status: "cancelled", error: "Cancelled", finishedAt: new Date().toISOString() })
      .where(and(eq(jobs.videoId, videoId), eq(jobs.status, "queued")))
      .returning();
    let stopping: JobRecord | null = null;
    if (this.live && this.live.record.videoId === videoId && !this.live.abort.signal.aborted) {
      this.live.reason = "cancel";
      this.live.abort.abort();
      stopping = this.live.record;
    }
    for (const r of rows) this.emit("job", videoId, await this.stateOf(r.id));
    return { cancelled: rows.map(toRecord), stopping };
  }

  /** The running job, if any. */
  running(): JobRecord | null {
    return this.live?.record ?? null;
  }

  /** Recent log lines of the running job of a video. */
  recentLog(videoId: string): ProgressEvent[] {
    return this.live?.record.videoId === videoId ? [...this.live.log] : [];
  }

  /** Queued job ids, in the order they will run. */
  async queuedIds(): Promise<string[]> {
    const rows = await this.db
      .select({ id: jobs.id })
      .from(jobs)
      .where(eq(jobs.status, "queued"))
      .orderBy(jobs.createdAt, sql`rowid`);
    return rows.map((r) => r.id);
  }

  async getRecord(jobId: string): Promise<JobRecord | null> {
    const row = (await this.db.select().from(jobs).where(eq(jobs.id, jobId)))[0];
    return row ? toRecord(row) : null;
  }

  /** The latest job of a video (queued, running or finished). */
  /** The job a video's summary shows: its running job, else its next queued one, else its latest. */
  async currentRecord(videoId: string): Promise<JobRecord | null> {
    if (this.live?.record.videoId === videoId) return this.live.record;
    const rows = await this.db
      .select()
      .from(jobs)
      .where(eq(jobs.videoId, videoId))
      .orderBy(jobs.createdAt, sql`rowid`);
    return pickCurrent(rows.map(toRecord));
  }

  /** currentRecord for every video, in one query. */
  async currentRecords(): Promise<Map<string, JobRecord>> {
    const rows = await this.db
      .select()
      .from(jobs)
      .orderBy(jobs.createdAt, sql`rowid`);
    const byVideo = new Map<string, JobRecord[]>();
    for (const r of rows) {
      const list = byVideo.get(r.videoId) ?? [];
      list.push(toRecord(r));
      byVideo.set(r.videoId, list);
    }
    const out = new Map<string, JobRecord>();
    for (const [videoId, list] of byVideo) {
      const pick = this.live?.record.videoId === videoId ? this.live.record : pickCurrent(list);
      if (pick) out.set(videoId, pick);
    }
    return out;
  }

  async stateOf(jobId: string): Promise<JobState> {
    const rec = this.live?.record.id === jobId ? this.live.record : await this.getRecord(jobId);
    if (!rec) throw new Error(`No job "${jobId}"`);
    return this.state(rec);
  }

  /** A job's state: live for the running job, else from the database (positions computed if not given). */
  async state(rec: JobRecord, queued?: readonly string[]): Promise<JobState> {
    if (this.live?.record.id === rec.id) return this.liveState(this.live);
    const done = this.finished.get(rec.id);
    if (done && isFinished(rec.status)) return done;
    const style = await this.styleOf(rec.videoId).catch((): Style => "kinetic-explainer");
    let steps: StepState[];
    let position: number | null = null;
    if (rec.status === "queued") {
      steps = initialSteps(style);
      const ids = queued ?? (await this.queuedIds());
      position = ids.indexOf(rec.id) + 1 || null;
      // Claimed between reading the record and listing the queue: it is the live job now.
      if (position === null && this.live?.record.id === rec.id) return this.liveState(this.live);
    } else {
      const records = await this.db
        .select({ step: jobSteps.step, status: jobSteps.status, durationMs: jobSteps.durationMs })
        .from(jobSteps)
        .where(eq(jobSteps.jobId, rec.id))
        .orderBy(jobSteps.createdAt, sql`rowid`);
      steps = stepsFromRecords(records, style, rec.status);
    }
    return {
      id: rec.id,
      kind: rec.kind,
      sceneIndex: sceneIndexOf(rec),
      status: rec.status,
      queuePosition: position,
      currentStep: null,
      progress: rec.status === "succeeded" ? 100 : overallProgress(steps),
      steps,
      error: rec.error,
      startedAt: rec.startedAt,
      finishedAt: rec.finishedAt,
    };
  }

  /** Resolves when the queue has nothing left to run (tests). */
  async idle(): Promise<void> {
    while (this.loop) await this.loop;
  }

  /**
   * Stop: the running job is aborted and goes back to "queued", so the next start resumes it.
   * Waits up to `timeoutMs` for it to wind down.
   */
  async shutdown(timeoutMs = 15_000): Promise<void> {
    this.stopping = true;
    if (this.live && !this.live.abort.signal.aborted) {
      this.live.reason = "shutdown";
      this.live.abort.abort();
    }
    if (this.loop) await Promise.race([this.loop, new Promise((r) => setTimeout(r, timeoutMs).unref())]);
    await this.writes;
  }

  /* ---------- internals ---------- */

  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.lock.then(fn, fn);
    this.lock = next.catch(() => undefined);
    return next;
  }

  /**
   * Work through the queue, one job at a time. A database error while claiming or finishing a job is
   * logged and the loop tries again after a short pause, instead of rejecting a promise nobody awaits
   * (which would stop the whole engine).
   */
  private pump(): void {
    this.wake = true;
    if (this.loop || this.stopping) return;
    this.loop = (async () => {
      let failed = false;
      try {
        while (!this.stopping) {
          this.wake = false;
          const next = await this.claimNext();
          if (next) await this.run(next);
          else if (!this.wake) break;
        }
      } catch (e) {
        failed = true;
        console.error("Job queue hit an error; trying again in 2 s:", e);
      } finally {
        this.loop = null;
      }
      if (failed && !this.stopping) setTimeout(() => this.pump(), 2000).unref();
    })();
  }

  private async claimNext(): Promise<JobRecord | null> {
    for (;;) {
      const row = (
        await this.db
          .select()
          .from(jobs)
          .where(eq(jobs.status, "queued"))
          .orderBy(jobs.createdAt, sql`rowid`)
          .limit(1)
      )[0];
      if (!row) return null;
      const startedAt = new Date().toISOString();
      const claimed = await this.db
        .update(jobs)
        .set({ status: "running", startedAt, error: null, finishedAt: null })
        .where(and(eq(jobs.id, row.id), eq(jobs.status, "queued")))
        .returning({ id: jobs.id });
      if (claimed.length)
        return { ...toRecord(row), status: "running", startedAt, error: null, finishedAt: null };
    }
  }

  private async run(job: JobRecord): Promise<void> {
    const style = await this.styleOf(job.videoId).catch((): Style => "kinetic-explainer");
    const live: LiveJob = {
      record: job,
      steps: initialSteps(style),
      order: [],
      progress: 0,
      abort: new AbortController(),
      reason: null,
      log: [],
    };
    this.live = live;
    const bus = new ProgressBus();
    bus.onEvent((e) => this.onEngineEvent(live, e));
    this.emit("job", job.videoId, this.liveState(live));

    let status: JobState["status"] = "succeeded";
    let error: string | null = null;
    try {
      await this.execute(job, { signal: live.abort.signal, bus });
    } catch (err) {
      if (live.abort.signal.aborted) {
        status = live.reason === "shutdown" ? "queued" : "cancelled";
        error = status === "cancelled" ? "Cancelled" : null;
      } else {
        status = "failed";
        error = jobError(err, job.id);
      }
    }
    for (const s of live.steps) {
      if (s.status === "running") [s.status, s.pct] = [status === "failed" ? "failed" : "waiting", null];
      if (s.status === "waiting" && status === "succeeded") s.status = "skipped";
    }
    const finishedAt = status === "queued" ? null : new Date().toISOString();
    await this.writes;
    await this.db
      .update(jobs)
      .set({
        status,
        error,
        finishedAt,
        startedAt: status === "queued" ? null : job.startedAt,
        currentStep: null,
        progress: status === "succeeded" ? 1 : live.progress / 100,
      })
      .where(eq(jobs.id, job.id));
    this.live = null;
    const final: JobState = {
      ...this.liveState(live),
      status,
      error,
      finishedAt,
      currentStep: null,
      progress: status === "succeeded" ? 100 : live.progress,
    };
    if (status !== "queued") {
      this.finished.set(job.id, final);
      if (this.finished.size > FINISHED_CACHE) this.finished.delete(this.finished.keys().next().value!);
    }
    this.emit("job", job.videoId, status === "queued" ? await this.stateOf(job.id) : final);
  }

  private onEngineEvent(live: LiveJob, e: ProgressEvent): void {
    const changed = applyEvent(live.steps, e);
    if (e.type === "step" && e.status === "started" && (STEP_IDS as readonly string[]).includes(e.step)) {
      live.order = [...live.order.filter((s) => s !== e.step), e.step as StepId];
    }
    live.progress = Math.max(live.progress, overallProgress(live.steps));
    if (e.type === "log") {
      live.log.push(e);
      if (live.log.length > RECENT_LOG) live.log.shift();
    }
    this.emit("progress", live.record.videoId, e);
    if (changed) {
      const state = this.liveState(live);
      this.emit("job", live.record.videoId, state);
      // Persist where the job is (best effort, in order).
      this.writes = this.writes
        .then(() =>
          this.db
            .update(jobs)
            .set({ currentStep: state.currentStep, progress: state.progress / 100 })
            .where(eq(jobs.id, live.record.id)),
        )
        .catch(() => undefined);
    }
  }

  private liveState(live: LiveJob): JobState {
    return {
      id: live.record.id,
      kind: live.record.kind,
      sceneIndex: sceneIndexOf(live.record),
      status: "running",
      queuePosition: null,
      currentStep: currentStep(live.steps, live.order),
      progress: live.progress,
      steps: live.steps.map((s) => ({ ...s })),
      error: null,
      startedAt: live.record.startedAt,
      finishedAt: null,
    };
  }
}
