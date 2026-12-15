/**
 * Video files for the browser: GET /files/:id/:name (whitelisted names inside one run folder, HTTP Range
 * so the player can seek) and GET /previews/:style.mp4. Scene thumbnails are cut from final.mp4 on first
 * request and kept in runs/<id>/thumbs/.
 */
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { readJson } from "../util/fs";
import { ffmpeg } from "../util/ffmpeg";
import { isSafeId } from "./http";

/** Files a run may serve: name → content type. Scene thumbnails are matched by pattern. */
export const RUN_FILES: Record<string, string> = {
  "final.mp4": "video/mp4",
  "thumbnail.png": "image/png",
  "captions.srt": "application/x-subrip; charset=utf-8",
};
const THUMB_RE = /^thumbs\/scene-(\d{2})\.jpg$/;

const CONTENT_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".srt": "application/x-subrip; charset=utf-8",
  ".wav": "audio/wav",
};

export type RunFile =
  { kind: "file"; path: string; type: string } | { kind: "thumb"; path: string; index: number; type: string };

/**
 * Resolve `name` inside runs/<id> if both are allowed. Null for anything else: unknown names, path
 * tricks (`..`, absolute paths, back-slashes, encoded separators), ids that aren't an existing run folder.
 */
export function resolveRunFile(runsDir: string, id: string, name: string): RunFile | null {
  if (!isSafeId(id) || id.startsWith(".")) return null;
  const dir = path.join(runsDir, id);
  const rel = path.relative(runsDir, dir);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel) || rel.includes(path.sep)) return null;
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return null;
  if (Object.hasOwn(RUN_FILES, name))
    return { kind: "file", path: path.join(dir, name), type: RUN_FILES[name]! };
  const m = THUMB_RE.exec(name);
  if (m)
    return {
      kind: "thumb",
      path: path.join(dir, "thumbs", `scene-${m[1]}.jpg`),
      index: Number(m[1]) - 1,
      type: "image/jpeg",
    };
  return null;
}

/** A style preview under assets/style-previews: `<style>.mp4` (the clip) or `<style>.jpg` (its still) only. */
export function resolvePreview(previewsDir: string, name: string): { path: string; type: string } | null {
  const m = /^[a-z0-9]+(?:-[a-z0-9]+)*\.(mp4|jpg)$/.exec(name);
  if (!m) return null;
  const p = path.join(previewsDir, name);
  return fs.existsSync(p) && fs.statSync(p).isFile()
    ? { path: p, type: m[1] === "mp4" ? "video/mp4" : "image/jpeg" }
    : null;
}

/** `<style>.jpg` next to each preview clip that has none (or an older one): a frame at 2.5 s, 360 px wide. */
export async function ensureStyleStills(previewsDir: string): Promise<number> {
  if (!fs.existsSync(previewsDir)) return 0;
  let made = 0;
  for (const name of fs.readdirSync(previewsDir)) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.mp4$/.test(name)) continue;
    const clip = path.join(previewsDir, name);
    const still = clip.replace(/\.mp4$/, ".jpg");
    if (fs.existsSync(still) && fs.statSync(still).mtimeMs >= fs.statSync(clip).mtimeMs) continue;
    const tmp = `${still}.${process.pid}.tmp.jpg`;
    await ffmpeg(
      ["-ss", "2.5", "-i", clip, "-frames:v", "1", "-vf", "scale=360:-2", "-q:v", "3", tmp],
      60_000,
    );
    fs.renameSync(tmp, still);
    made++;
  }
  return made;
}

export type ByteRange = { start: number; end: number };

/**
 * Parse a Range header against a file size. Null = serve the whole file (no header, another unit, or
 * several ranges); "unsatisfiable" = 416.
 */
export function parseRange(
  header: string | undefined | null,
  size: number,
): ByteRange | "unsatisfiable" | null {
  if (!header) return null;
  const m = /^bytes=\s*(\d*)\s*-\s*(\d*)\s*$/.exec(header.trim());
  if (!m) return null;
  const [, a, b] = m;
  if (a === "" && b === "") return null;
  let start: number;
  let end: number;
  if (a === "") {
    // Suffix: the last N bytes.
    const n = Number(b);
    if (n === 0) return "unsatisfiable";
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(a);
    end = b === "" ? size - 1 : Math.min(Number(b), size - 1);
    if (b !== "" && Number(b) < start) return null;
  }
  if (start >= size || size === 0) return "unsatisfiable";
  return { start, end };
}

/** A file as a Response, honouring Range (206 / 416). */
export function fileResponse(
  file: string,
  opts: {
    type?: string;
    range?: string | null;
    method?: string;
    download?: string | null;
    cache?: string;
  } = {},
): Response {
  const stat = fs.statSync(file);
  const size = stat.size;
  const headers = new Headers({
    "content-type":
      opts.type ?? CONTENT_TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream",
    "accept-ranges": "bytes",
    "last-modified": stat.mtime.toUTCString(),
    "cache-control": opts.cache ?? "no-cache",
  });
  if (opts.download)
    headers.set("content-disposition", `attachment; filename="${opts.download.replace(/["\\\r\n]/g, "")}"`);
  const range = parseRange(opts.range, size);
  if (range === "unsatisfiable") {
    headers.set("content-range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  const { start, end } = range ?? { start: 0, end: size - 1 };
  const length = size === 0 ? 0 : end - start + 1;
  headers.set("content-length", String(length));
  if (range) headers.set("content-range", `bytes ${start}-${end}/${size}`);
  const status = range ? 206 : 200;
  if (opts.method === "HEAD" || length === 0) return new Response(null, { status, headers });
  const stream = Readable.toWeb(fs.createReadStream(file, { start, end })) as ReadableStream<Uint8Array>;
  return new Response(stream, { status, headers });
}

/** Middle-of-scene times (seconds) from compose.json (or align.json before compose ran). */
export function sceneMidpoints(dir: string): number[] {
  const compose = path.join(dir, "compose.json");
  if (fs.existsSync(compose)) {
    const { props } = readJson<{
      props: { fps: number; scenes: Array<{ startFrame: number; durationInFrames: number }> };
    }>(compose);
    return props.scenes.map((s) => (s.startFrame + s.durationInFrames / 2) / props.fps);
  }
  const align = path.join(dir, "align.json");
  if (fs.existsSync(align)) {
    return readJson<{ scenes: Array<{ startMs: number; endMs: number }> }>(align).scenes.map(
      (s) => (s.startMs + s.endMs) / 2000,
    );
  }
  return [];
}

const extracting = new Map<string, Promise<void>>();

/**
 * runs/<id>/thumbs/scene-XX.jpg: the scene's middle frame, at most 360 px wide. Cut once and again only
 * when final.mp4 is newer (an edit re-rendered it). Returns false when there is no video or scene.
 */
export async function ensureSceneThumb(dir: string, index: number, out: string): Promise<boolean> {
  const video = path.join(dir, "final.mp4");
  if (!fs.existsSync(video)) return false;
  if (fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(video).mtimeMs) return true;
  const t = sceneMidpoints(dir)[index];
  if (t === undefined) return false;
  let p = extracting.get(out);
  if (!p) {
    p = (async () => {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      const tmp = `${out}.${process.pid}.tmp.jpg`;
      await ffmpeg(
        [
          "-ss",
          t.toFixed(3),
          "-i",
          video,
          "-frames:v",
          "1",
          "-vf",
          "scale='min(360,iw)':-2",
          "-q:v",
          "4",
          tmp,
        ],
        60_000,
      );
      fs.renameSync(tmp, out);
    })().finally(() => extracting.delete(out));
    extracting.set(out, p);
  }
  await p;
  return true;
}

/** "?v=<mtime>" so the browser fetches a file again after an edit replaced it. */
export function versioned(url: string, file: string): string | null {
  if (!fs.existsSync(file)) return null;
  return `${url}?v=${Math.floor(fs.statSync(file).mtimeMs)}`;
}
