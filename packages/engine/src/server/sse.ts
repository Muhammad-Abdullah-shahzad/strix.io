/**
 * Server-sent events. Messages are unnamed (`data: <json>`), so EventSource.onmessage sees all of them;
 * each carries its `type` (VideoStreamEvent / GlobalStreamEvent). Clients close the stream on `done`.
 */
import type { Context } from "hono";
import { streamSSE, type SSEStreamingApi } from "hono/streaming";
import type { GlobalStreamEvent, JobState, ProgressEvent, VideoStreamEvent } from "@strix/shared";
import type { JobQueue } from "./queue";
import type { VideoService } from "./videos";

const HEARTBEAT_MS = 15_000;

const isFinished = (s: JobState["status"]) => s === "succeeded" || s === "failed" || s === "cancelled";

/** Serialised writes; after a failed write (client gone) everything is dropped. */
function writer(stream: SSEStreamingApi) {
  let chain: Promise<unknown> = Promise.resolve();
  let closed = false;
  const run = (fn: () => Promise<unknown>) => {
    chain = chain
      .then(() => (closed ? undefined : fn()))
      .catch(() => {
        closed = true;
      });
    return chain;
  };
  return {
    send: (ev: unknown) => run(() => stream.writeSSE({ data: JSON.stringify(ev) })),
    comment: (text: string) => run(() => stream.write(`: ${text}\n\n`)),
    get closed() {
      return closed;
    },
    flush: () => chain,
  };
}

/** GET /api/videos/:id/events: a snapshot, the job's progress and state changes (and of jobs queued behind it), then done. The caller checked the video is the user's. */
export function videoStream(
  c: Context,
  id: string,
  userId: string,
  queue: JobQueue,
  videos: VideoService,
): Response {
  return streamSSE(c, async (stream) => {
    const w = writer(stream);
    let following: string | null = null;
    let ready = false;
    let ended = false;
    let release!: () => void;
    const over = new Promise<void>((r) => (release = r));
    const end = async () => {
      if (ended) return;
      ended = true;
      try {
        await w.send({ type: "done", summary: await videos.summary(id, userId) } satisfies VideoStreamEvent);
      } finally {
        await w.flush();
        release();
      }
    };
    const onProgress = (videoId: string, event: ProgressEvent) => {
      if (ready && videoId === id) void w.send({ type: "progress", event } satisfies VideoStreamEvent);
    };
    // When the followed job finishes, follow the video's next queued job (an edit queued behind a regenerate), else end.
    const advance = async () => {
      const next = await queue.currentRecord(id);
      if (!next || isFinished(next.status) || next.id === following) return end();
      following = next.id;
      const now = await queue.stateOf(next.id);
      await w.send({ type: "job", job: now } satisfies VideoStreamEvent);
      if (isFinished(now.status)) await advance();
    };
    const onJob = (videoId: string, job: JobState) => {
      if (!ready || videoId !== id) return;
      void w.send({ type: "job", job } satisfies VideoStreamEvent);
      if (job.id === following && isFinished(job.status)) void advance();
    };
    // Subscribe first, so nothing between the snapshot and the subscription is lost.
    queue.on("progress", onProgress);
    queue.on("job", onJob);
    const heartbeat = setInterval(() => void w.comment("heartbeat"), HEARTBEAT_MS);
    stream.onAbort(() => release());
    try {
      const summary = await videos.summary(id, userId);
      await w.send({ type: "snapshot", job: summary.job, summary } satisfies VideoStreamEvent);
      for (const event of queue.recentLog(id))
        void w.send({ type: "progress", event } satisfies VideoStreamEvent);
      if (!summary.job || isFinished(summary.job.status)) await end();
      else {
        following = summary.job.id;
        ready = true;
        // The job may have finished while the snapshot was being built.
        const now = await queue.stateOf(following);
        if (isFinished(now.status)) {
          await w.send({ type: "job", job: now } satisfies VideoStreamEvent);
          await advance();
        }
      }
      await over;
    } finally {
      clearInterval(heartbeat);
      queue.off("progress", onProgress);
      queue.off("job", onJob);
    }
  });
}

/** GET /api/events: a summary whenever one of the user's videos changes job, and a ping every 15 s. Other users' videos never appear. */
export function globalStream(c: Context, userId: string, queue: JobQueue, videos: VideoService): Response {
  return streamSSE(c, async (stream) => {
    const w = writer(stream);
    const pending = new Set<string>();
    // Ownership never changes while a stream is open (adoption happens at sign-up): remember it per video.
    const owned = new Map<string, boolean>();
    const isMine = async (id: string) => {
      let mine = owned.get(id);
      if (mine === undefined) {
        mine = (await videos.ownedIds([id], userId)).has(id);
        owned.set(id, mine);
      }
      return mine;
    };
    let timer: NodeJS.Timeout | null = null;
    let release!: () => void;
    const over = new Promise<void>((r) => (release = r));
    const flush = async () => {
      timer = null;
      for (const id of [...pending]) {
        pending.delete(id);
        try {
          if (!(await isMine(id))) continue;
          await w.send({
            type: "video",
            summary: await videos.summary(id, userId),
          } satisfies GlobalStreamEvent);
        } catch {
          /* the video was deleted meanwhile */
        }
      }
    };
    // Coalesce bursts (a job changes step several times a second at most) into one summary per video.
    const onJob = (videoId: string) => {
      pending.add(videoId);
      timer ??= setTimeout(() => void flush(), 250);
    };
    queue.on("job", onJob);
    const ping = setInterval(() => void w.send({ type: "ping" } satisfies GlobalStreamEvent), HEARTBEAT_MS);
    stream.onAbort(() => release());
    try {
      await w.send({ type: "ping" } satisfies GlobalStreamEvent);
      await over;
    } finally {
      clearInterval(ping);
      if (timer) clearTimeout(timer);
      queue.off("job", onJob);
    }
  });
}
