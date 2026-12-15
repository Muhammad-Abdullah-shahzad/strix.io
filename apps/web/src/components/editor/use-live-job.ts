"use client";

/**
 * Which job is running on a video right now, merged from every source we have: the job a button
 * just started, the library list (kept live by useGlobalEvents in the shell) and the video detail.
 * Each source can lag; for each job id the most advanced state wins, so a stale "running" never
 * outlives a seen "succeeded".
 *
 * The live stream itself (useVideoEvents) is held by <ProgressView>, which the page always shows
 * while a job is active; it invalidates the detail when the job ends. A second stream here would
 * only cost another of the browser's six connections to the engine.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { JobState } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { isJobActive } from "@/components/video-status-badge";

const rank = (j: JobState): number => (j.status === "queued" ? 0 : j.status === "running" ? 1 : 2);

function merge(candidates: Array<JobState | null | undefined>): Map<string, JobState> {
  const byId = new Map<string, JobState>();
  for (const j of candidates) {
    if (!j) continue;
    const prev = byId.get(j.id);
    if (
      !prev ||
      rank(j) > rank(prev) ||
      (rank(j) === rank(prev) && rank(j) < 2 && j.progress > prev.progress)
    )
      byId.set(j.id, j);
  }
  return byId;
}

export interface LiveJob {
  /** The queued or running job, if any. */
  active: JobState | null;
  /** Call with the job a mutation returned, so the UI locks at once and the stream follows it. */
  track: (job: JobState) => void;
}

export function useLiveJob(id: string, detailJob: JobState | null | undefined): LiveJob {
  const qc = useQueryClient();
  const [startedJob, setStartedJob] = useState<JobState | null>(null);

  // The library list stays live through the shell's global SSE; it catches jobs started elsewhere.
  const listJob = useQuery({
    queryKey: qk.videos,
    queryFn: api.videos,
    select: (list) => list.find((v) => v.id === id)?.job ?? null,
  }).data;

  const active = useMemo(() => {
    const order = [startedJob, listJob, detailJob];
    const merged = merge(order);
    for (const j of order) {
      const m = j && merged.get(j.id);
      if (m && isJobActive(m)) return m;
    }
    return null;
  }, [startedJob, listJob, detailJob]);

  // When the active job ends (by any source), refetch the detail so files, scenes and QA update.
  const prevActive = useRef<string | null>(null);
  useEffect(() => {
    const now = active?.id ?? null;
    if (prevActive.current && prevActive.current !== now) {
      void qc.invalidateQueries({ queryKey: qk.video(id) });
      void qc.invalidateQueries({ queryKey: qk.videos });
    }
    prevActive.current = now;
  }, [active?.id, id, qc]);

  const track = useCallback(
    (job: JobState) => {
      setStartedJob(job);
      void qc.invalidateQueries({ queryKey: qk.videos });
    },
    [qc],
  );

  return { active, track };
}
