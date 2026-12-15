import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { errorResponse, handle, readBody, RouteError } from "./http";

const Body = z.object({ name: z.string().min(2) });
const post = (body: string) => new Request("http://local.test/api", { method: "POST", body });

describe("readBody", () => {
  it("parses and validates JSON", async () => {
    await expect(readBody(post('{"name":"Strix"}'), Body)).resolves.toEqual({ name: "Strix" });
  });

  it("treats an empty body as {}", async () => {
    await expect(readBody(post("   "), z.object({}))).resolves.toEqual({});
  });

  it("answers 400 for broken JSON", async () => {
    await expect(readBody(post("{nope"), Body)).rejects.toMatchObject({ status: 400 });
  });

  it("lists each field problem", async () => {
    const err = await readBody(post('{"name":"x"}'), Body).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RouteError);
    expect((err as RouteError).issues?.[0]?.path).toBe("name");
  });
});

describe("handle", () => {
  it("turns a RouteError into its JSON answer", async () => {
    const res = await handle(async () => {
      throw new RouteError(404, "No such video");
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "No such video" });
  });

  it("answers other errors with a plain 500 that leaks nothing", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await handle(async () => {
      throw new Error("SQLITE_CONSTRAINT: users.email at /secret/path/db.ts:42");
    });
    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: string };
    expect(body.error).not.toMatch(/SQLITE|secret|db\.ts/);
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it("never caches error answers", () => {
    expect(errorResponse(400, "Bad").headers.get("cache-control")).toBe("no-store");
  });
});
