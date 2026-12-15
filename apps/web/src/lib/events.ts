"use client";

/**
 * Live updates from the engine server over SSE (contract: VideoStreamEvent, GlobalStreamEvent), through
 * the web server's forwarder (/api/engine/api/…, same origin, the session cookie). EventSource reconnects
 * on its own; these hooks also refresh the matching TanStack Query caches.
 *
 * Browsers allow only 6 open connections per host across all tabs (HTTP/1.1), and every stream
 * holds one, now on the same host as the pages themselves. So a stream is open only while its tab is
 * visible: a hidden tab closes it and, when shown again, reopens it and refetches what may have changed
 * meanwhile.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type {
  GlobalStreamEvent,
  JobState,
  ProgressEvent,
  VideoStreamEvent,
  VideoSummary,
} from "@strix/shared";
import { API_BASE, qk } from "./api";

export type StreamState = "connecting" | "open" | "closed" | "error";

export interface VideoStream {
  state: StreamState;
  job: JobState | null;
  summary: VideoSummary | null;
  /** Newest last; capped at 300 lines. */
  log: ProgressEvent[];
  done: boolean;
}

function subscribeVisibility(onChange: () => void): () => void {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** True while this tab is on screen. Server render counts as visible. */
export function usePageVisible(): boolean {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === "visible",
    () => true,
  );
}

const EMPTY: VideoStream = { state: "connecting", job: null, summary: null, log: [], done: false };

/** Follow one video's job: snapshot, live progress, then done. */
export function useVideoEvents(id: string | null): VideoStream {
  const qc = useQueryClient();
  const visible = usePageVisible();
  const [stream, setStream] = useState<VideoStream>(EMPTY);
  const doneRef = useRef(false);

  // A different video starts from a clean slate; a reconnect for the same video keeps its log.
  useEffect(() => {
    doneRef.current = false;
    setStream(EMPTY);
  }, [id]);

  useEffect(() => {
    if (!id || !visible || doneRef.current) return;
    const es = new EventSource(`${API_BASE}/api/videos/${encodeURIComponent(id)}/events`);
    setStream((s) => ({ ...s, state: "connecting" }));
    es.onopen = () => setStream((s) => ({ ...s, state: "open" }));
    es.onerror = () => setStream((s) => ({ ...s, state: doneRef.current ? "closed" : "error" }));
    es.onmessage = (msg) => {
      const ev = JSON.parse(msg.data) as VideoStreamEvent;
      setStream((s) => {
        switch (ev.type) {
          case "snapshot":
            return { ...s, job: ev.job, summary: ev.summary };
          case "progress":
            return { ...s, log: [...s.log, ev.event].slice(-300) };
          case "job":
            return { ...s, job: ev.job };
          case "done":
            return { ...s, summary: ev.summary, done: true };
        }
      });
      if (ev.type === "done") {
        doneRef.current = true;
        es.close();
        setStream((s) => ({ ...s, state: "closed" }));
        void qc.invalidateQueries({ queryKey: qk.video(id) });
        void qc.invalidateQueries({ queryKey: qk.videos });
      }
    };
    return () => es.close();
  }, [id, visible, qc]);

  return stream;
}

/** Keep the library and queue badge fresh: any video status change updates the list cache. */
export function useGlobalEvents(): StreamState {
  const qc = useQueryClient();
  const visible = usePageVisible();
  const [state, setState] = useState<StreamState>("connecting");
  useEffect(() => {
    if (!visible) {
      setState("closed");
      return;
    }
    // Back on screen: whatever changed while hidden comes from a refetch, then the stream takes over.
    void qc.invalidateQueries({ queryKey: qk.videos });
    void qc.invalidateQueries({ queryKey: qk.status });
    const es = new EventSource(`${API_BASE}/api/events`);
    setState("connecting");
    es.onopen = () => setState("open");
    es.onerror = () => setState("error");
    es.onmessage = (msg) => {
      const ev = JSON.parse(msg.data) as GlobalStreamEvent;
      if (ev.type !== "video") return;
      qc.setQueryData<VideoSummary[]>(qk.videos, (list) => {
        if (!list) return list;
        const i = list.findIndex((v) => v.id === ev.summary.id);
        if (i === -1) return [ev.summary, ...list];
        const next = list.slice();
        next[i] = ev.summary;
        return next;
      });
      void qc.invalidateQueries({ queryKey: qk.status });
    };
    return () => es.close();
  }, [visible, qc]);
  return state;
}
