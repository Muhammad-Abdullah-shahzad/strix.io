import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fileResponse, parseRange, resolvePreview, resolveRunFile } from "../src/server/files";

const runsDir = fs.mkdtempSync(path.join(os.tmpdir(), "strix-files-"));
const id = "20261213-113518-a-video";
fs.mkdirSync(path.join(runsDir, id));
const bytes = Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 256));
fs.writeFileSync(path.join(runsDir, id, "final.mp4"), bytes);
fs.writeFileSync(path.join(runsDir, id, "input.json"), "{}");
fs.mkdirSync(path.join(runsDir, ".cache"));
fs.writeFileSync(path.join(runsDir, ".cache", "final.mp4"), "x");

describe("run file whitelist", () => {
  it("serves only the listed names and scene thumbnails", () => {
    expect(resolveRunFile(runsDir, id, "final.mp4")).toMatchObject({
      kind: "file",
      type: "video/mp4",
      path: path.join(runsDir, id, "final.mp4"),
    });
    expect(resolveRunFile(runsDir, id, "thumbnail.png")?.type).toBe("image/png");
    expect(resolveRunFile(runsDir, id, "captions.srt")?.kind).toBe("file");
    expect(resolveRunFile(runsDir, id, "thumbs/scene-03.jpg")).toMatchObject({
      kind: "thumb",
      index: 2,
      path: path.join(runsDir, id, "thumbs", "scene-03.jpg"),
    });
    for (const name of [
      "input.json",
      "final.prev.mp4",
      "steps-log.json",
      "thumbs/scene-3.jpg",
      "thumbs/../input.json",
      "constructor",
      "toString",
      "__proto__",
    ]) {
      expect(resolveRunFile(runsDir, id, name), name).toBeNull();
    }
  });

  it("rejects path tricks and ids that aren't a run folder", () => {
    for (const bad of [
      "..",
      ".",
      "../" + id,
      `${id}/..`,
      "..\\x",
      "/etc",
      ".cache",
      "a/b",
      "",
      "no-such-run",
      "%2e%2e",
    ]) {
      expect(resolveRunFile(runsDir, bad, "final.mp4"), bad).toBeNull();
    }
    expect(resolvePreview(runsDir, "../package.json")).toBeNull();
    expect(resolvePreview(runsDir, "x.mp4")).toBeNull();
    const previews = fs.mkdtempSync(path.join(os.tmpdir(), "strix-previews-"));
    for (const f of ["toon-3d.mp4", "toon-3d.jpg", "notes.txt"])
      fs.writeFileSync(path.join(previews, f), "x");
    expect(resolvePreview(previews, "toon-3d.mp4")).toEqual({
      path: path.join(previews, "toon-3d.mp4"),
      type: "video/mp4",
    });
    expect(resolvePreview(previews, "toon-3d.jpg")).toEqual({
      path: path.join(previews, "toon-3d.jpg"),
      type: "image/jpeg",
    });
    for (const bad of ["notes.txt", "Toon-3d.jpg", "toon-3d.jpeg", "..%2Ftoon-3d.jpg", "-toon.jpg"])
      expect(resolvePreview(previews, bad), bad).toBeNull();
  });
});

describe("HTTP Range", () => {
  it("parses single ranges, suffixes and open ends; ignores what it can't serve as one range", () => {
    expect(parseRange("bytes=0-99", 1000)).toEqual({ start: 0, end: 99 });
    expect(parseRange("bytes=900-", 1000)).toEqual({ start: 900, end: 999 });
    expect(parseRange("bytes=-100", 1000)).toEqual({ start: 900, end: 999 });
    expect(parseRange("bytes=-5000", 1000)).toEqual({ start: 0, end: 999 });
    expect(parseRange("bytes=990-5000", 1000)).toEqual({ start: 990, end: 999 });
    expect(parseRange("bytes=1000-", 1000)).toBe("unsatisfiable");
    expect(parseRange("bytes=-0", 1000)).toBe("unsatisfiable");
    expect(parseRange(undefined, 1000)).toBeNull();
    expect(parseRange("bytes=0-1,5-6", 1000)).toBeNull();
    expect(parseRange("items=0-1", 1000)).toBeNull();
    expect(parseRange("bytes=50-10", 1000)).toBeNull();
  });

  it("answers 206 with exactly the asked bytes, 200 without Range, 416 past the end", async () => {
    const file = path.join(runsDir, id, "final.mp4");
    const partial = fileResponse(file, { range: "bytes=100-199", type: "video/mp4" });
    expect(partial.status).toBe(206);
    expect(partial.headers.get("content-range")).toBe("bytes 100-199/1000");
    expect(partial.headers.get("content-length")).toBe("100");
    expect(partial.headers.get("accept-ranges")).toBe("bytes");
    expect(Buffer.from(await partial.arrayBuffer())).toEqual(bytes.subarray(100, 200));

    const whole = fileResponse(file);
    expect(whole.status).toBe(200);
    expect(whole.headers.get("content-type")).toBe("video/mp4");
    expect((await whole.arrayBuffer()).byteLength).toBe(1000);

    const past = fileResponse(file, { range: "bytes=5000-" });
    expect(past.status).toBe(416);
    expect(past.headers.get("content-range")).toBe("bytes */1000");

    const head = fileResponse(file, { method: "HEAD", range: "bytes=0-9" });
    expect(head.status).toBe(206);
    expect(head.body).toBeNull();

    expect(fileResponse(file, { download: 'a"b.mp4' }).headers.get("content-disposition")).toBe(
      'attachment; filename="ab.mp4"',
    );
  });
});
