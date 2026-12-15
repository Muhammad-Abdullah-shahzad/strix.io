import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { z } from "zod";
import {
  PLANS,
  STYLE_INFO,
  type ApiError,
  type InputValidationError,
  type PaywallError,
  type PaywallReason,
  type PlanId,
  type Style,
} from "@strix/shared";

export type Issue = NonNullable<ApiError["issues"]>[number];

/** Any error the API answers with a status and an ApiError body. */
export class HttpError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    message: string,
    readonly issues?: Issue[],
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const notFound = (what: string): HttpError => new HttpError(404, `${what} not found`);

/** 402: the action needs Premium. The body carries `paywall` (PaywallError) so the web app opens the upgrade popup. */
export class PaywallHttpError extends HttpError {
  constructor(
    message: string,
    readonly paywall: PaywallError["paywall"],
  ) {
    super(402, message);
    this.name = "PaywallHttpError";
  }
}

/** The 402 for a plan rule, in plain words. */
export function paywallError(
  reason: PaywallReason,
  plan: PlanId,
  opts: { style?: Style; resetsAt?: string | null } = {},
): PaywallHttpError {
  const limits = PLANS[plan].limits;
  const paywall: PaywallError["paywall"] = { reason, plan, ...(opts.style ? { style: opts.style } : {}) };
  switch (reason) {
    case "video-limit":
      return new PaywallHttpError(
        limits.videoPeriod === "lifetime"
          ? `You've made your ${limits.videos} free videos. Upgrade to Premium to keep making them.`
          : `You've made your ${limits.videos} videos this month.${opts.resetsAt ? ` Your count starts again on ${new Date(opts.resetsAt).toDateString()}.` : ""}`,
        paywall,
      );
    case "locked-style":
      return new PaywallHttpError(
        `${opts.style ? STYLE_INFO[opts.style].label : "This style"} is a Premium style.`,
        paywall,
      );
    case "watermark":
      return new PaywallHttpError("Videos without the Strix watermark need Premium.", paywall);
    case "channel-limit":
      return new PaywallHttpError(
        `The ${PLANS[plan].label} plan has ${limits.channels === 1 ? "1 channel" : `${limits.channels} channels`}. Upgrade to Premium for more.`,
        paywall,
      );
    case "youtube-channel":
      return new PaywallHttpError(
        `The ${PLANS[plan].label} plan posts to ${limits.youtubeChannels === 1 ? "1 YouTube channel" : `${limits.youtubeChannels} YouTube channels`}. Upgrade to Premium to connect more.`,
        paywall,
      );
    case "schedule":
      return new PaywallHttpError("Scheduling a post needs Premium. Free posts right away.", paywall);
  }
}

/** "path: message" lines (parseVideoInput / formatIssues) → ApiError issues. */
export function issuesFromLines(lines: readonly string[], prefix = ""): Issue[] {
  return lines.map((line) => {
    const i = line.indexOf(": ");
    const where = i > 0 ? line.slice(0, i) : "";
    const message = i > 0 ? line.slice(i + 2) : line;
    const p = where === "(root)" ? "" : where;
    return { path: [prefix, p].filter(Boolean).join("."), message };
  });
}

export function issuesFromZod(error: z.ZodError, prefix = ""): Issue[] {
  return error.issues.map((i) => ({
    path: [prefix, ...i.path.map(String)].filter(Boolean).join("."),
    message: i.message,
  }));
}

/** An invalid VideoInput → 400 with one issue per field. */
export function inputError(err: InputValidationError, prefix = ""): HttpError {
  return new HttpError(400, "The video input has problems", issuesFromLines(err.issues, prefix));
}

/** The request body as JSON (empty = {}), validated. */
export async function readBody<S extends z.ZodType>(c: Context, schema: S): Promise<z.output<S>> {
  const text = await c.req.text();
  let raw: unknown = {};
  if (text.trim()) {
    try {
      raw = JSON.parse(text);
    } catch {
      throw new HttpError(400, "The request body is not valid JSON");
    }
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new HttpError(400, "The request has problems", issuesFromZod(parsed.error));
  return parsed.data;
}

/** The raw JSON body (for partial updates that must know which keys were sent). */
export async function readJsonObject(c: Context): Promise<Record<string, unknown>> {
  const text = await c.req.text();
  if (!text.trim()) return {};
  try {
    const v = JSON.parse(text) as unknown;
    if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, "The request body must be a JSON object");
}

export function errorBody(err: HttpError): ApiError | PaywallError {
  if (err instanceof PaywallHttpError) return { error: err.message, paywall: err.paywall };
  return err.issues?.length ? { error: err.message, issues: err.issues } : { error: err.message };
}

/** Run ids are folder names under runs/: letters, digits, dot, dash, underscore; never "." or "..". */
export function isSafeId(id: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(id) && !id.includes("..");
}
