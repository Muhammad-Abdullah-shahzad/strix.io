import { afterEach, describe, expect, it, vi } from "vitest";

async function load(base: string | undefined) {
  vi.resetModules();
  if (base === undefined) vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
  else vi.stubEnv("NEXT_PUBLIC_BASE_PATH", base);
  return import("./base-path");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("base path", () => {
  it("leaves paths alone when the app is at the root", async () => {
    const { withBase, appPath } = await load(undefined);
    expect(withBase("/api/me")).toBe("/api/me");
    expect(appPath("/new")).toBe("/new");
  });

  it("prefixes root-relative paths and strips them back", async () => {
    const { withBase, appPath, BASE_PATH } = await load("/strix/");
    expect(BASE_PATH).toBe("/strix");
    expect(withBase("/marketing/a.webp")).toBe("/strix/marketing/a.webp");
    expect(withBase("https://x.test/a")).toBe("https://x.test/a");
    expect(withBase("//cdn.test/a")).toBe("//cdn.test/a");
    expect(appPath("/strix/new")).toBe("/new");
    expect(appPath("/strix")).toBe("/");
    expect(appPath("/other")).toBe("/other");
  });
});
