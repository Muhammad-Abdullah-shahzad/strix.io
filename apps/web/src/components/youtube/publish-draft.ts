"use client";

/**
 * The Publish panel's fields: filled in from the video's package (the picked title, the description with
 * its sources and hashtags, the tags), checked as you type the way the shared schema checks them
 * (PublishRequestSchema: 100-character titles, 5000-byte descriptions, 500 characters of tags, no < or >),
 * and turned into a PublishRequest only when every answer is there. "Made for kids" has no default.
 */
import { useCallback, useState } from "react";
import {
  PublishRequestSchema,
  YOUTUBE_CATEGORIES,
  type Meta,
  type PublishRequest,
  type YouTubeConnection,
  type YouTubePrivacy,
} from "@strix/shared";

export type Visibility = YouTubePrivacy | "schedule";
export type DraftField = "connection" | "title" | "description" | "tags" | "when" | "madeForKids";
export type Problems = Partial<Record<DraftField, string>>;

export interface Draft {
  /** The connection picked here; null: the default one (last used, else the first that works). */
  connectionId: string | null;
  title: string;
  description: string;
  /** As typed: comma-separated. */
  tags: string;
  categoryId: string;
  visibility: Visibility;
  /** The schedule time, as a datetime-local value in the viewer's time zone. */
  when: string;
  madeForKids: boolean | null;
  synthetic: boolean;
  thumbnail: boolean;
}

/** YouTube needs a scheduled time to be at least this far ahead (with a minute to spare for the upload). */
export const SCHEDULE_LEAD_MS = 15 * 60_000;

const KEY_CONNECTION = "strix:yt-connection";
const KEY_VISIBILITY = "strix:yt-visibility";
const KEY_CATEGORY = "strix:yt-category";

function stored(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function store(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode or full storage: the choice just isn't remembered.
  }
}

/** A Date as a datetime-local value ("2026-12-14T15:00"), in local time. */
export function toLocalInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** An hour from now, on the next quarter hour. */
function defaultWhen(now = Date.now()): string {
  const quarter = 15 * 60_000;
  return toLocalInput(new Date(Math.ceil((now + 60 * 60_000) / quarter) * quarter));
}

export function tagList(text: string): string[] {
  return text
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

/** The description to post: the package's description, with its hashtags at the end if they aren't in it yet. */
function startingDescription(meta: Meta): string {
  const missing = meta.hashtags.filter((h) => !meta.description.includes(h));
  return missing.length ? `${meta.description.trimEnd()}\n\n${missing.join(" ")}` : meta.description;
}

const bytes = (s: string) => new TextEncoder().encode(s).length;
const ANGLES = /[<>]/;

/** What's wrong, field by field, in plain words. `strict` adds the answers that are only due on Post. */
export function draftProblems(d: Draft, strict: boolean, now = Date.now()): Problems {
  const out: Problems = {};
  const title = d.title.trim();
  if (title.length > 100) out.title = `YouTube allows 100 characters. This is ${title.length}.`;
  else if (ANGLES.test(title)) out.title = "YouTube doesn't allow < or > in titles.";
  else if (strict && !title) out.title = "Add a title.";

  const size = bytes(d.description);
  if (size > 5000) out.description = `YouTube allows 5000 bytes. This is ${size}.`;
  else if (ANGLES.test(d.description)) out.description = "YouTube doesn't allow < or > in descriptions.";

  const tags = tagList(d.tags);
  const joined = tags.join(",").length;
  if (ANGLES.test(d.tags)) out.tags = "YouTube doesn't allow < or > in tags.";
  else if (joined > 500) out.tags = `Tags add up to ${joined} characters. YouTube allows 500.`;
  else if (tags.some((t) => t.length > 100)) out.tags = "Each tag can be up to 100 characters.";
  else if (tags.length > 60) out.tags = "YouTube allows up to 60 tags.";

  if (d.visibility === "schedule") {
    const at = new Date(d.when).getTime();
    if (!d.when || Number.isNaN(at)) {
      if (strict) out.when = "Pick a date and time.";
    } else if (at < now + SCHEDULE_LEAD_MS) out.when = "Pick a time at least 15 minutes from now.";
  }
  if (strict && d.madeForKids === null) out.madeForKids = "Choose Yes or No. YouTube needs an answer.";
  return out;
}

export function usePublishDraft(videoId: string, meta: Meta | null, fallbackTitle: string) {
  const titleKey = `strix:title:${videoId}`;
  const [picked, setPicked] = useState(() => {
    const saved = Number(stored(titleKey));
    return Number.isInteger(saved) && saved > 0 && saved < (meta?.titles.length ?? 0) ? saved : 0;
  });
  const [draft, setDraft] = useState<Draft>(() => {
    const visibility = stored(KEY_VISIBILITY);
    const category = stored(KEY_CATEGORY);
    return {
      connectionId: null,
      title: meta?.titles[picked] ?? fallbackTitle,
      description: meta ? startingDescription(meta) : "",
      tags: meta?.tags.join(", ") ?? "",
      categoryId: YOUTUBE_CATEGORIES.some((c) => c.id === category) ? category! : "27",
      // Never start on Public: a remembered choice can come from another account in this browser.
      visibility: visibility === "unlisted" ? "unlisted" : "private",
      when: defaultWhen(),
      madeForKids: null,
      synthetic: false,
      thumbnail: true,
    };
  });
  const [tried, setTried] = useState(false);

  const set = useCallback(<K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (key === "visibility" && (value === "private" || value === "unlisted"))
      store(KEY_VISIBILITY, String(value));
    if (key === "categoryId") store(KEY_CATEGORY, String(value));
    if (key === "connectionId" && value) store(KEY_CONNECTION, String(value));
  }, []);

  /** Pick one of the package's titles (shared with "Post by hand", remembered per video). */
  const pick = useCallback(
    (i: number) => {
      setPicked(i);
      store(titleKey, String(i));
      const t = meta?.titles[i];
      if (t) setDraft((d) => ({ ...d, title: t }));
    },
    [meta, titleKey],
  );

  /** The connection this would post to: the one picked here, else the last used, else the first that works. */
  const connectionFor = (connections: YouTubeConnection[]): YouTubeConnection | null => {
    const byId = (id: string | null) => (id ? connections.find((c) => c.id === id) : undefined);
    return (
      byId(draft.connectionId) ??
      byId(stored(KEY_CONNECTION)) ??
      connections.find((c) => c.status === "active") ??
      connections[0] ??
      null
    );
  };

  /**
   * Everything checked; the request if it's ready, else null (and every problem shows from now on).
   * The shared schema is the last word, so the request the engine gets is the one it accepts.
   */
  const request = (
    connection: YouTubeConnection | null,
    hasThumbnail: boolean,
  ): { req: PublishRequest | null; problems: Problems } => {
    setTried(true);
    const problems = draftProblems(draft, true);
    if (!connection) problems.connection = "Pick a channel to post to.";
    else if (connection.status !== "active")
      problems.connection = "This connection stopped working. Reconnect it first.";
    if (Object.keys(problems).length || !connection || draft.madeForKids === null)
      return { req: null, problems };
    const schedule = draft.visibility === "schedule";
    const parsed = PublishRequestSchema.safeParse({
      connectionId: connection.id,
      title: draft.title.trim(),
      description: draft.description,
      tags: tagList(draft.tags),
      categoryId: draft.categoryId,
      privacy: schedule ? "public" : draft.visibility,
      publishAt: schedule ? new Date(draft.when).toISOString() : null,
      madeForKids: draft.madeForKids,
      syntheticMedia: draft.synthetic,
      thumbnail: draft.thumbnail && hasThumbnail,
    });
    if (parsed.success) return { req: parsed.data, problems: {} };
    const fromSchema: Problems = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      const at: DraftField =
        field === "title" || field === "description" || field === "tags"
          ? field
          : field === "publishAt" || field === "privacy"
            ? "when"
            : "connection";
      fromSchema[at] ??= issue.message;
    }
    return { req: null, problems: fromSchema };
  };

  return { draft, set, picked, pick, tried, problems: draftProblems(draft, tried), connectionFor, request };
}

export type PublishDraft = ReturnType<typeof usePublishDraft>;
