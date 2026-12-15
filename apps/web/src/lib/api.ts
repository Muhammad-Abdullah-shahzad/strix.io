/**
 * Typed client for the local engine server (packages/shared/src/api.ts is the contract).
 * Every screen goes through these functions; nothing else calls fetch on the engine.
 *
 * The browser never calls the engine directly: everything goes to the web server's forwarder at
 * /api/engine/<engine path> (same origin, the session cookie), which adds the user and the internal key
 * (docs/decisions/phase-5.md §1).
 */
import type {
  ApiError,
  AppSettings,
  PaywallError,
  AppSettingsUpdate,
  CalendarEntry,
  CalendarSettings,
  CalendarSettingsInput,
  CalendarView,
  ClearCalendarRequest,
  ClearCalendarResult,
  EntryInput,
  EntryPatch,
  PlanRequest,
  ChannelProfile,
  ChannelProfileInput,
  CreateVideoRequest,
  CreateVideoResponse,
  DuplicateRequest,
  EditSceneRequest,
  HarnessStatus,
  JobResponse,
  ProductBrief,
  ProductPreviewRequest,
  StyleCard,
  SwapVoiceRequest,
  SystemStatus,
  VideoDetail,
  VideoSummary,
  Voice,
} from "@strix/shared";
import { appPath, withBase } from "@/lib/base-path";

/** The engine, through the web server's forwarder (same origin). */
export const API_BASE = withBase("/api/engine");

/** Turn an engine path (`/files/…`, `/previews/…`) into a URL the browser can load. Absolute URLs pass through. */
export function assetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return /^https?:\/\//.test(path) ? path : `${API_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
}

/**
 * A failed request: `message` is the server's error line, `issues` its field errors (400s), and `paywall`
 * why the action needs Premium (402: the upgrade popup reads it).
 */
export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly issues: ApiError["issues"] = [],
    readonly paywall?: PaywallError["paywall"],
    /** A machine-readable cause some routes send with the error (the product reader: ProductReadError). */
    readonly reason?: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
  /** The engine server isn't running (or can't be reached). */
  get offline(): boolean {
    return this.status === 0;
  }
}

/** The session ended (signed out in another tab, or expired): back to the login page, then here again. */
function toLogin(): void {
  if (typeof window === "undefined" || appPath(window.location.pathname).startsWith("/login")) return;
  const next = appPath(window.location.pathname) + window.location.search;
  window.location.assign(withBase(`/login?next=${encodeURIComponent(next)}`));
}

/** Most calls answer in milliseconds; a stuck connection must not leave the UI waiting forever. */
const DEFAULT_TIMEOUT_MS = 20_000;

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
        : AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    // The caller stopped waiting (e.g. a newer request replaced this one): not an engine problem.
    if (signal?.aborted) throw err;
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw new ApiRequestError("The Strix engine didn't answer in time. Try again in a moment.", 408);
    }
    throw new ApiRequestError(
      "Can't reach the Strix engine. Is it running? Start everything with `pnpm dev`.",
      0,
    );
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data: unknown = text ? safeJson(text) : undefined;
  if (!res.ok) {
    const err = (data ?? {}) as Partial<ApiError> & Partial<PaywallError>;
    // The forwarder couldn't reach the engine: the same "offline" the UI showed before the forwarder.
    if (res.headers.get("x-strix-offline"))
      throw new ApiRequestError(
        "Can't reach the Strix engine. Is it running? Start everything with `pnpm dev`.",
        0,
      );
    if (res.status === 401) toLogin();
    const reason =
      typeof (data as { reason?: unknown } | undefined)?.reason === "string"
        ? (data as { reason: string }).reason
        : undefined;
    throw new ApiRequestError(
      err.error ?? `Request failed (${res.status})`,
      res.status,
      err.issues ?? [],
      res.status === 402 ? err.paywall : undefined,
      reason,
    );
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return { error: text.slice(0, 300) };
  }
}

const enc = encodeURIComponent;

export const api = {
  status: () => request<SystemStatus>("GET", "/api/status"),
  styles: () => request<StyleCard[]>("GET", "/api/styles"),
  voices: () => request<Voice[]>("GET", "/api/voices"),
  voiceSampleUrl: (id: string, speed = 1) => `${API_BASE}/api/voices/${enc(id)}/sample?speed=${speed}`,
  settings: () => request<AppSettings>("GET", "/api/settings"),
  updateSettings: (patch: AppSettingsUpdate) => request<AppSettings>("PUT", "/api/settings", patch),
  // A login check asks each installed AI CLI in turn, so it gets more time.
  harnesses: (check = false) =>
    request<HarnessStatus[]>(
      "GET",
      `/api/harnesses${check ? "?check=1" : ""}`,
      undefined,
      check ? 90_000 : DEFAULT_TIMEOUT_MS,
    ),

  videos: () => request<VideoSummary[]>("GET", "/api/videos"),
  video: (id: string) => request<VideoDetail>("GET", `/api/videos/${enc(id)}`),
  createVideo: (req: CreateVideoRequest) => request<CreateVideoResponse>("POST", "/api/videos", req),
  /** Deletes the video and its files; it still counts toward the plan. */
  deleteVideo: (id: string) => request<void>("DELETE", `/api/videos/${enc(id)}`),
  duplicate: (id: string, req: DuplicateRequest = {}) =>
    request<CreateVideoResponse>("POST", `/api/videos/${enc(id)}/duplicate`, req),
  regenerateScene: (id: string, idx: number) =>
    request<JobResponse>("POST", `/api/videos/${enc(id)}/scenes/${idx}/regenerate`, {}),
  editScene: (id: string, idx: number, req: EditSceneRequest) =>
    request<JobResponse>("PATCH", `/api/videos/${enc(id)}/scenes/${idx}`, req),
  swapVoice: (id: string, req: SwapVoiceRequest) =>
    request<JobResponse>("POST", `/api/videos/${enc(id)}/voice`, req),
  cancel: (id: string) => request<JobResponse>("POST", `/api/videos/${enc(id)}/cancel`, {}),
  retry: (id: string) => request<JobResponse>("POST", `/api/videos/${enc(id)}/retry`, {}),

  channels: () => request<ChannelProfile[]>("GET", "/api/channels"),
  createChannel: (input: ChannelProfileInput) => request<ChannelProfile>("POST", "/api/channels", input),
  updateChannel: (id: string, input: ChannelProfileInput) =>
    request<ChannelProfile>("PUT", `/api/channels/${enc(id)}`, input),
  deleteChannel: (id: string) => request<void>("DELETE", `/api/channels/${enc(id)}`),

  // Content calendar (packages/shared/src/calendar.ts). Planning asks the AI for a month: it gets 4 minutes.
  calendar: () => request<CalendarView>("GET", "/api/calendar"),
  saveCalendarSettings: (input: CalendarSettingsInput) =>
    request<CalendarSettings>("PUT", "/api/calendar/settings", input),
  planCalendar: (req: PlanRequest) => request<CalendarEntry[]>("POST", "/api/calendar/plan", req, 240_000),
  addCalendarDay: (input: EntryInput) => request<CalendarEntry>("POST", "/api/calendar/entries", input),
  updateCalendarDay: (id: string, patch: EntryPatch) =>
    request<CalendarEntry>("PATCH", `/api/calendar/entries/${enc(id)}`, patch),
  deleteCalendarDay: (id: string) => request<void>("DELETE", `/api/calendar/entries/${enc(id)}`),
  clearCalendar: (req: ClearCalendarRequest = {}) =>
    request<ClearCalendarResult>("POST", "/api/calendar/clear", req),
  makeCalendarDayNow: (id: string) =>
    request<CalendarEntry>("POST", `/api/calendar/entries/${enc(id)}/make-now`, {}),

  // Product videos (packages/shared/src/product.ts): reading a page and summing it up takes up to a few minutes.
  productPreview: (url: string, signal?: AbortSignal) =>
    request<ProductBrief>(
      "POST",
      "/api/product/preview",
      { url } satisfies ProductPreviewRequest,
      240_000,
      signal,
    ),
};

/** TanStack Query keys, in one place so invalidation stays consistent. */
export const qk = {
  status: ["status"] as const,
  styles: ["styles"] as const,
  voices: ["voices"] as const,
  settings: ["settings"] as const,
  harnesses: (check: boolean) => ["harnesses", check] as const,
  videos: ["videos"] as const,
  video: (id: string) => ["video", id] as const,
  channels: ["channels"] as const,
  calendar: ["calendar"] as const,
};
