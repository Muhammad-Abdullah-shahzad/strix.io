/**
 * Helpers shared by the editor and the library: labels, plain-language errors, copy and download.
 * No toasts (owner's rule): these return a result and the caller shows it in place.
 */
import { IMPLEMENTED_STYLES, STYLE_INFO, type Format, type Style } from "@strix/shared";
import { ApiRequestError, assetUrl } from "@/lib/api";
import { worldColor } from "@/lib/worlds";

export const styleLabel = (style: Style): string => STYLE_INFO[style]?.label ?? style;

/** Styles the engine can render today, in display order. */
export const BUILT_STYLES: readonly Style[] = IMPLEMENTED_STYLES;

export const formatLabel = (format: Format): string => (format === "short" ? "Short (9:16)" : "Long (16:9)");

/** Format in plain words, for sentences: "vertical short", "widescreen video". */
export const formatWords = (format: Format): string =>
  format === "short" ? "vertical short" : "widescreen video";

export { worldColor };

/** 43.9 → "44 seconds"; 89.7 → "1 minute 30 seconds"; null → null. */
export function lengthWords(sec: number | null | undefined): string | null {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return null;
  const s = Math.max(1, Math.round(sec));
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (s < 60) return unit(s, "second");
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${unit(m, "minute")} ${unit(r, "second")}` : unit(m, "minute");
}

/** A failed request in plain words, for inline errors. */
export function errorText(err: unknown, fallback = "Something went wrong. Try again."): string {
  if (err instanceof ApiRequestError) {
    if (err.offline) return "Can't reach the Strix engine. Start it with pnpm dev, then try again.";
    if (err.status === 404) return "That video doesn't exist any more.";
    if (err.status === 409)
      return err.message || "This video is busy with another job. Wait for it to finish.";
    if (err.issues?.length) return err.issues.map((i) => i.message).join(" ");
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/** The old way, for when the async clipboard is blocked (an unfocused window, a strict permission). */
function copyWithSelection(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  let ok: boolean;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

/** Copy to the clipboard; true when it worked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyWithSelection(text);
  }
}

/** "How a con man sold…" → "how-a-con-man-sold". */
export function slugify(text: string, max = 60): string {
  const slug = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/, "");
  return slug || "strix-video";
}

/**
 * Save a file from the engine. The engine answers `?download=1` with Content-Disposition: attachment,
 * so a plain link downloads it without leaving the page or loading the whole file into memory.
 * A HEAD request first, so a missing file or a stopped engine gives an error instead of an error page.
 * Returns null when the download started, else a plain-language reason.
 */
export async function downloadFile(
  url: string | null,
  filename: string,
  what: string,
): Promise<string | null> {
  if (!url) return `There's no ${what} for this video yet.`;
  const href = `${url}${url.includes("?") ? "&" : "?"}download=1`;
  try {
    const res = await fetch(href, { method: "HEAD" });
    if (!res.ok)
      return res.status === 404
        ? `The ${what} file is missing.`
        : `Couldn't download the ${what} (the engine answered ${res.status}).`;
  } catch {
    return "Can't reach the Strix engine. Is it running?";
  }
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  return null;
}

/**
 * Cache-bust a server path so a re-rendered file replaces the old one. The engine already versions
 * its file URLs (`?v=<mtime>`); only unversioned paths get the job's finish time.
 */
export function withVersion(path: string, version: string): string {
  const url = assetUrl(path) ?? path;
  if (/[?&]v=/.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}`;
}

/** Index of the scene playing at `t` seconds (-1 when there are no scenes). */
export function sceneAt(scenes: ReadonlyArray<{ startSec: number }>, t: number): number {
  for (let i = scenes.length - 1; i >= 0; i--) {
    const s = scenes[i];
    if (s && t >= s.startSec - 0.001) return i;
  }
  return scenes.length ? 0 : -1;
}
