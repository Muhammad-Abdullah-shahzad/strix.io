/** Small helpers for the web app's own JSON routes (/api/me, /api/billing, /api/events). Server code only. */
import type { z } from "zod";
import type { ApiError } from "@strix/shared";

export class RouteError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly issues?: ApiError["issues"],
  ) {
    super(message);
  }
}

export function errorResponse(status: number, error: string, issues?: ApiError["issues"]): Response {
  return Response.json((issues?.length ? { error, issues } : { error }) satisfies ApiError, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

export const unauthorized = () => errorResponse(401, "Sign in to continue.");

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

/** The request body as JSON (empty = {}), validated; a RouteError(400) with field issues otherwise. */
export async function readBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.output<S>> {
  const text = await req.text();
  let raw: unknown = {};
  if (text.trim()) {
    try {
      raw = JSON.parse(text);
    } catch {
      throw new RouteError(400, "The request body is not valid JSON");
    }
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new RouteError(
      400,
      "The request has problems",
      parsed.error.issues.map((i) => ({ path: i.path.map(String).join("."), message: i.message })),
    );
  }
  return parsed.data;
}

/**
 * Run a route body: RouteErrors become their JSON answer; anything else is logged here in full and
 * answered with a plain 500 that leaks nothing (no stack, paths or SQL) to the browser.
 */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof RouteError) return errorResponse(e.status, e.message, e.issues);
    console.error(e);
    return errorResponse(500, "Something went wrong on our side. Try again in a moment.");
  }
}
