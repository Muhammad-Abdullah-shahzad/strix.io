import { describe, expect, it } from "vitest";
import { openDb, videos, jobs, LOCAL_PROJECT_ID, eq } from "../src";

describe("db", () => {
  it("migrates an in-memory database and round-trips JSON columns", async () => {
    const db = await openDb("file::memory:");
    await db.insert(videos).values({
      id: "v1",
      projectId: LOCAL_PROJECT_ID,
      inputJson: { topic: "x" },
      format: "short",
      style: "kinetic-explainer",
      tags: ["a", "b"],
    });
    await db.insert(jobs).values({ id: "j1", videoId: "v1" });
    const [row] = await db.select().from(videos).where(eq(videos.id, "v1"));
    expect(row?.tags).toEqual(["a", "b"]);
    expect(row?.inputJson).toEqual({ topic: "x" });
  });
});
