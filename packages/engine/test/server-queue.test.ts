import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq, jobs, LOCAL_PROJECT_ID, openDb, videos, type DB } from "@strix/db";
import { jobError, JobQueue, type JobExecutor, type JobRecord } from "../src/server/queue";
import { overallProgress, type JobState } from "@strix/shared";
import { initialSteps, stepsFromRecords } from "../src/server/job-state";

/** A promise the test resolves or rejects by hand. */
function deferred() {
  let resolve!: () => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<void>((res, rej) => ([resolve, reject] = [res, rej]));
  return { promise, resolve, reject };
}

const tick = () => new Promise((r) => setTimeout(r, 20));
async function until(cond: () => boolean | Promise<boolean>, ms = 2000): Promise<void> {
  const end = Date.now() + ms;
  while (!(await cond())) {
    if (Date.now() > end) throw new Error("timed out");
    await tick();
  }
}

describe("job queue", () => {
  let db: DB;
  let started: string[];
  let active: number;
  let maxActive: number;
  let gates: Map<string, ReturnType<typeof deferred>>;
  let signals: Map<string, AbortSignal>;
  let queue: JobQueue;

  const executor: JobExecutor = async (job: JobRecord, { signal, bus }) => {
    started.push(job.id);
    signals.set(job.id, signal);
    active++;
    maxActive = Math.max(maxActive, active);
    try {
      bus.emitEvent({ type: "step", jobId: job.videoId, step: "research", status: "started" });
      bus.emitEvent({
        type: "step",
        jobId: job.videoId,
        step: "research",
        status: "succeeded",
        durationMs: 5,
        message: "8 facts",
      });
      bus.emitEvent({ type: "step", jobId: job.videoId, step: "render", status: "started" });
      bus.emitEvent({ type: "progress", jobId: job.videoId, step: "render", pct: 50, message: "scene 3/6" });
      const gate = deferred();
      gates.set(job.id, gate);
      signal.addEventListener("abort", () => gate.reject(new Error("aborted")));
      await gate.promise;
    } finally {
      active--;
    }
  };

  beforeEach(async () => {
    db = await openDb("file::memory:");
    for (const id of ["v1", "v2"]) {
      await db.insert(videos).values({
        id,
        projectId: LOCAL_PROJECT_ID,
        inputJson: {},
        status: "queued",
        format: "short",
        style: "kinetic-explainer",
      });
    }
    started = [];
    active = 0;
    maxActive = 0;
    gates = new Map();
    signals = new Map();
    queue = new JobQueue(db, executor, async () => "kinetic-explainer");
  });
  afterEach(async () => {
    await queue.shutdown(1000);
    db.$client.close();
  });

  it("runs one job at a time, in the order queued, with queue positions", async () => {
    const a = await queue.enqueue("v1", "generate", {});
    const b = await queue.enqueue("v2", "generate", {});
    const c = await queue.enqueue("v1", "regen-scene", { scene: 2 });
    expect([a.id, b.id, c.id]).toEqual(["v1#1", "v2#1", "v1#2"]);
    await until(() => started.length === 1);
    expect(started).toEqual(["v1#1"]);
    expect((await queue.stateOf("v2#1")).queuePosition).toBe(1);
    expect((await queue.stateOf("v1#2")).queuePosition).toBe(2);

    const live = await queue.stateOf("v1#1");
    expect(live.status).toBe("running");
    expect(live.currentStep).toBe("render");
    expect(live.steps.find((s) => s.step === "research")).toMatchObject({
      status: "done",
      message: "8 facts",
      durationMs: 5,
    });
    expect(live.steps.find((s) => s.step === "render")).toMatchObject({
      status: "running",
      pct: 50,
      message: "scene 3/6",
    });
    expect(live.progress).toBe(6 + 19 + 6); // research + half of render + storyboard skipped for kinetic

    gates.get("v1#1")!.resolve();
    await until(() => started.length === 2);
    expect(started).toEqual(["v1#1", "v2#1"]);
    expect((await queue.stateOf("v1#1")).status).toBe("succeeded");
    expect((await queue.stateOf("v1#2")).queuePosition).toBe(1);
    gates.get("v2#1")!.resolve();
    await until(() => started.length === 3);
    gates.get("v1#2")!.resolve();
    await queue.idle();
    expect(maxActive).toBe(1);
    const done = await queue.stateOf("v1#2");
    expect(done).toMatchObject({
      status: "succeeded",
      progress: 100,
      queuePosition: null,
      kind: "regen-scene",
      sceneIndex: 2,
    });
    expect((await queue.stateOf("v1#1")).sceneIndex).toBeNull();
  });

  it("a video's current job is its running one, then its next queued one, then its latest", async () => {
    await queue.enqueue("v1", "regen-scene", { scene: 1 });
    await queue.enqueue("v1", "edit-scene", { scene: 2, narration: "New words." });
    await until(() => started.length === 1);
    expect((await queue.currentRecord("v1"))?.id).toBe("v1#1");
    expect((await queue.currentRecords()).get("v1")?.id).toBe("v1#1");
    gates.get("v1#1")!.resolve();
    await until(() => started.length === 2);
    expect((await queue.currentRecord("v1"))?.id).toBe("v1#2");
    gates.get("v1#2")!.resolve();
    await queue.idle();
    expect((await queue.currentRecords()).get("v1")).toMatchObject({ id: "v1#2", status: "succeeded" });
    expect(await queue.currentRecord("v2")).toBeNull();
  });

  it("cancels a queued job at once and a running one through its AbortSignal", async () => {
    const events: JobState[] = [];
    queue.on("job", (_v, j) => events.push(j));
    await queue.enqueue("v1", "generate", {});
    await queue.enqueue("v2", "generate", {});
    await until(() => started.length === 1);

    const r2 = await queue.cancelVideo("v2");
    expect(r2.cancelled.map((j) => j.id)).toEqual(["v2#1"]);
    expect(r2.stopping).toBeNull();
    expect((await queue.stateOf("v2#1")).status).toBe("cancelled");

    const r1 = await queue.cancelVideo("v1");
    expect(r1.stopping?.id).toBe("v1#1");
    expect(signals.get("v1#1")!.aborted).toBe(true);
    await queue.idle();
    expect((await queue.stateOf("v1#1")).status).toBe("cancelled");
    expect(started).toEqual(["v1#1"]);
    expect(events.some((e) => e.id === "v2#1" && e.status === "cancelled")).toBe(true);
    expect(events.at(-1)).toMatchObject({ id: "v1#1", status: "cancelled" });
  });

  it("records a failure with its message", async () => {
    await queue.enqueue("v1", "generate", {});
    await until(() => gates.has("v1#1"));
    gates.get("v1#1")!.reject(new Error("claude: Not logged in"));
    await queue.idle();
    const s = await queue.stateOf("v1#1");
    expect(s).toMatchObject({ status: "failed", error: "claude: Not logged in" });
    expect(s.steps.find((x) => x.step === "render")!.status).toBe("failed");
  });

  it("re-queues jobs a previous server left running, and resumes them first", async () => {
    await db.insert(jobs).values({
      id: "v2#1",
      videoId: "v2",
      kind: "generate",
      status: "running",
      startedAt: new Date().toISOString(),
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    await db.insert(jobs).values({
      id: "v1#1",
      videoId: "v1",
      kind: "generate",
      status: "queued",
      createdAt: "2026-01-01T00:00:01.000Z",
    });
    expect(await queue.start()).toBe(1);
    await until(() => started.length === 1);
    expect(started).toEqual(["v2#1"]);
    expect((await db.select().from(jobs).where(eq(jobs.id, "v1#1")))[0]!.status).toBe("queued");
  });

  it("on shutdown the running job goes back to the queue", async () => {
    await queue.enqueue("v1", "generate", {});
    await until(() => started.length === 1);
    await queue.shutdown(2000);
    expect((await db.select().from(jobs).where(eq(jobs.id, "v1#1")))[0]).toMatchObject({
      status: "queued",
      startedAt: null,
    });
  });
});

describe("job errors", () => {
  it("passes engine messages through and hides database and internal errors behind a plain line", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(jobError(new Error("claude: Not logged in. Run `claude` once."), "v#1")).toBe(
      "claude: Not logged in. Run `claude` once.",
    );
    const sql = Object.assign(
      new Error('Failed query: insert into "job_steps" values (?)\nparams: v#5/research/1'),
      { cause: new Error("SQLITE_CONSTRAINT_PRIMARYKEY") },
    );
    expect(jobError(sql, "v#5")).toMatch(
      /^The engine couldn't save this job's progress \(a database error\)/,
    );
    expect(jobError(new TypeError("Cannot read properties of undefined (reading 'x')"), "v#6")).toMatch(
      /^Something went wrong inside the engine/,
    );
    expect(quiet).toHaveBeenCalled();
    quiet.mockRestore();
  });
});

describe("job state", () => {
  it("rebuilds a finished job's steps from its records (last row per step wins)", () => {
    const steps = stepsFromRecords(
      [
        { step: "research", status: "cached", durationMs: 2 },
        { step: "render", status: "failed", durationMs: 100 },
        { step: "render", status: "succeeded", durationMs: 900 },
        { step: "visual-regen", status: "succeeded", durationMs: 1 },
      ],
      "cartoon-story",
      "succeeded",
    );
    expect(steps.find((s) => s.step === "render")).toMatchObject({ status: "done", durationMs: 900 });
    expect(steps.find((s) => s.step === "research")!.status).toBe("cached");
    expect(steps.find((s) => s.step === "storyboard")!.status).toBe("skipped");
    expect(overallProgress(steps)).toBe(100);
    expect(stepsFromRecords([], "cartoon-story", "failed").every((s) => s.status === "waiting")).toBe(true);
  });

  it("skips the storyboard for kinetic styles from the start", () => {
    expect(initialSteps("kinetic-explainer").find((s) => s.step === "storyboard")!.status).toBe("skipped");
    expect(initialSteps("toon-3d").find((s) => s.step === "storyboard")!.status).toBe("waiting");
  });
});
