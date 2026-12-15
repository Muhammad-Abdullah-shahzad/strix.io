"use client";

/**
 * YouTube posting (docs/decisions/phase-5.md §7; contract: packages/shared/src/youtube.ts). The engine
 * owns Google, the tokens and the upload queue; the browser reaches it through the /api/engine forwarder
 * like everything else. Every answer is validated with the shared zod schemas, and a refusal for plan
 * reasons (402) carries its paywall so the global mutation hook opens the upgrade popup.
 */
import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  PublishSchema,
  YouTubeStatusSchema,
  type Publish,
  type PublishRequest,
  type PublishStatus,
  type YouTubeStatus,
} from "@strix/shared";
import { API_BASE, ApiRequestError, qk } from "./api";
import { usePageVisible } from "./events";
import { appPath, withBase } from "@/lib/base-path";

export const ytKeys = {
  status: ["youtube"] as const,
  publishes: (videoId: string) => ["publishes", videoId] as const,
};

/** Still on its way to YouTube: the panel follows it live and can cancel it (queued or uploading). */
export const ACTIVE_PUBLISH: readonly PublishStatus[] = ["queued", "uploading", "processing"];
export const isPublishActive = (p: Pick<Publish, "status">) => ACTIVE_PUBLISH.includes(p.status);
export const canCancelPublish = (p: Pick<Publish, "status">) =>
  p.status === "queued" || p.status === "uploading";

const TIMEOUT_MS = 20_000;
const OFFLINE = "Can't reach the Strix engine. Is it running? Start everything with `pnpm dev`.";
const enc = encodeURIComponent;

function toLogin(): void {
  if (typeof window === "undefined" || appPath(window.location.pathname).startsWith("/login")) return;
  window.location.assign(
    withBase(`/login?next=${enc(appPath(window.location.pathname) + window.location.search)}`),
  );
}

async function call<T>(schema: z.ZodType<T>, method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw new ApiRequestError("The Strix engine didn't answer in time. Try again in a moment.", 408);
    }
    throw new ApiRequestError(OFFLINE, 0);
  }
  const text = res.status === 204 ? "" : await res.text();
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text.slice(0, 300) };
    }
  }
  if (!res.ok) {
    if (res.headers.get("x-strix-offline")) throw new ApiRequestError(OFFLINE, 0);
    if (res.status === 401) toLogin();
    const err = (data ?? {}) as {
      error?: unknown;
      issues?: ApiRequestError["issues"];
      paywall?: ApiRequestError["paywall"];
    };
    throw new ApiRequestError(
      typeof err.error === "string" ? err.error : `Request failed (${res.status})`,
      res.status,
      err.issues ?? [],
      res.status === 402 ? err.paywall : undefined,
    );
  }
  return schema.parse(data);
}

const Publishes = z.array(PublishSchema);
const Nothing = z.unknown().transform(() => undefined);

export const youtube = {
  status: () => call(YouTubeStatusSchema, "GET", "/api/youtube"),
  publishes: (videoId: string) => call(Publishes, "GET", `/api/videos/${enc(videoId)}/publishes`),
  publish: (videoId: string, req: PublishRequest) =>
    call(PublishSchema, "POST", `/api/videos/${enc(videoId)}/publish`, req),
  cancel: (publishId: string) => call(PublishSchema, "POST", `/api/publishes/${enc(publishId)}/cancel`, {}),
  disconnect: (connectionId: string) =>
    call(Nothing, "DELETE", `/api/youtube/connections/${enc(connectionId)}`),
};

/** Where "Connect YouTube" goes: the engine sends the browser on to Google (or the fake), then back to `returnPath`. */
export function connectUrl(returnPath: string): string {
  return `${API_BASE}/api/youtube/connect?return=${enc(returnPath)}`;
}

/** A full-page navigation: Google's consent page can't live in a frame or a popup we control. */
export function connectYouTube(returnPath: string): void {
  window.location.assign(connectUrl(returnPath));
}

const noRetryOn = (codes: number[]) => (count: number, err: unknown) =>
  !(err instanceof ApiRequestError && codes.includes(err.status)) && count < 2;

export function useYouTubeStatus() {
  return useQuery({
    queryKey: ytKeys.status,
    queryFn: youtube.status,
    staleTime: 30_000,
    retry: noRetryOn([401, 404]),
  });
}

/** Free at its channel limit: another connection needs Premium. */
export function atConnectionLimit(status: YouTubeStatus | undefined): boolean {
  if (!status || status.connectionsLimit === null) return false;
  return status.connections.length >= status.connectionsLimit;
}

/** This video's posts, newest first, kept current while any of them is still on its way. */
export function usePublishes(videoId: string) {
  const query = useQuery({
    queryKey: ytKeys.publishes(videoId),
    queryFn: () => youtube.publishes(videoId),
    retry: noRetryOn([401, 404]),
    // The live stream does the work; this only catches a stream that dropped and didn't come back.
    refetchInterval: (q) => (q.state.data?.some(isPublishActive) ? 20_000 : false),
  });
  const active = (query.data ?? []).filter(isPublishActive).map((p) => p.id);
  usePublishEvents(videoId, active);
  return query;
}

/** Put a newer copy of a publish into its video's list (or at the top, if it's new). */
function mergePublish(list: Publish[] | undefined, next: Publish): Publish[] {
  const rest = (list ?? []).filter((p) => p.id !== next.id);
  if (!list?.some((p) => p.id === next.id)) return [next, ...rest];
  return (list ?? []).map((p) => (p.id === next.id ? next : p));
}

function parsePublishEvent(raw: string): Publish | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  // { type: "publish", publish } on every change, then { type: "done", publish } once it's final.
  const parsed = PublishSchema.safeParse((data as { publish?: unknown } | null)?.publish);
  return parsed.success ? parsed.data : null;
}

/**
 * One SSE stream per publish still on its way (GET /api/publishes/:id/events: unnamed messages, like the
 * other streams), open only while the tab is visible. Each message replaces that publish in the cache; a
 * finished one closes the stream (EventSource would otherwise reconnect when the engine ends it).
 */
function usePublishEvents(videoId: string, ids: string[]) {
  const qc = useQueryClient();
  const visible = usePageVisible();
  const key = ids.join(",");

  useEffect(() => {
    if (!visible || !key) return;
    const streams = key.split(",").map((id) => {
      const es = new EventSource(`${API_BASE}/api/publishes/${enc(id)}/events`);
      const onEvent = (msg: MessageEvent<string>) => {
        const next = parsePublishEvent(msg.data);
        if (!next) return;
        qc.setQueryData<Publish[]>(ytKeys.publishes(videoId), (list) => mergePublish(list, next));
        if (!isPublishActive(next)) {
          es.close();
          // A finished post can change what the account shows (a connection that expired, say).
          if (next.errorCode === "reconnect") void qc.invalidateQueries({ queryKey: ytKeys.status });
          // Live or scheduled: the Library's reel shows it's on YouTube.
          if (next.status === "published" || next.status === "scheduled")
            void qc.invalidateQueries({ queryKey: qk.videos });
        }
      };
      es.onmessage = onEvent;
      return es;
    });
    // Coming back to the tab: catch up on anything the closed streams missed.
    void qc.invalidateQueries({ queryKey: ytKeys.publishes(videoId) });
    return () => streams.forEach((es) => es.close());
  }, [qc, videoId, key, visible]);
}

export function usePublish(videoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: PublishRequest) => youtube.publish(videoId, req),
    onSuccess: (p) => qc.setQueryData<Publish[]>(ytKeys.publishes(videoId), (list) => mergePublish(list, p)),
  });
}

export function useCancelPublish() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (publishId: string) => youtube.cancel(publishId),
    onSuccess: (p) =>
      qc.setQueryData<Publish[]>(ytKeys.publishes(p.videoId), (list) => mergePublish(list, p)),
    // A 409 means it moved on (uploaded) meanwhile: show what it is now.
    onError: () => void qc.invalidateQueries({ queryKey: ["publishes"] }),
  });
}

export function useDisconnectYouTube() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (connectionId: string) => youtube.disconnect(connectionId),
    onSuccess: (_v, connectionId) => {
      qc.setQueryData<YouTubeStatus>(ytKeys.status, (s) =>
        s ? { ...s, connections: s.connections.filter((c) => c.id !== connectionId) } : s,
      );
      void qc.invalidateQueries({ queryKey: ytKeys.status });
      // Disconnecting cancels that channel's posts still waiting or uploading.
      void qc.invalidateQueries({ queryKey: ["publishes"] });
    },
  });
}

/* ---------- Words ---------- */

/** "Tomorrow at 3:00 PM", "Monday, December 14 at 9:00 AM": a publish time in the viewer's own time zone. */
export function localWhen(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86_400_000);
  if (diff === 0) return `today at ${time}`;
  if (diff === 1) return `tomorrow at ${time}`;
  if (diff === -1) return `yesterday at ${time}`;
  const date = d.toLocaleDateString(undefined, {
    weekday: Math.abs(diff) < 7 ? "long" : undefined,
    month: "long",
    day: "numeric",
    year: d.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
  return `${date} at ${time}`;
}

/** "3 minutes ago", "Dec 12": when a past post happened, short. */
export function sinceWhen(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return m === 1 ? "1 minute ago" : `${m} minutes ago`;
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? "1 hour ago" : `${h} hours ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Bytes as people read them: "12.4 MB". */
export function bytesText(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}
