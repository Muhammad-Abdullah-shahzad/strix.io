/**
 * YouTube publishing contract (docs/decisions/phase-5.md §7). The engine owns the Google calls, the
 * encrypted tokens and the upload queue; the web app reaches it through the /api/engine forwarder.
 *
 * Engine routes (all scoped to the user in x-strix-user; the browser calls them as /api/engine/<route>):
 *   GET    /api/youtube                         → YouTubeStatus
 *   GET    /api/youtube/connect?return=<path>   → 302 to Google's consent page (or the fake one)
 *   GET    /api/youtube/callback?code&state     → 302 back to <return>?youtube=connected | ?youtube=error&reason=…
 *   DELETE /api/youtube/connections/:id         → 204 (revokes the grant at Google, then deletes the row)
 *   POST   /api/videos/:id/publish              → 201 Publish            (body: PublishRequest; 402 schedule | youtube-channel)
 *   GET    /api/videos/:id/publishes            → Publish[]              (newest first)
 *   GET    /api/publishes/:id/events            → SSE: "publish" events carrying a Publish
 *   POST   /api/publishes/:id/cancel            → 200 Publish            (only while queued or uploading; 409 after)
 *
 * Google's redirect URI for local development: http://localhost:3200/api/engine/api/youtube/callback
 */
import { z } from "zod";

/** Where uploads go: real Google (client id and secret set), a local fake (STRIX_YOUTUBE=fake), or off. */
export const YouTubeModeSchema = z.enum(["google", "fake", "off"]);
export type YouTubeMode = z.infer<typeof YouTubeModeSchema>;

export const YouTubeConnectionStatusSchema = z.enum(["active", "expired", "revoked"]);
export type YouTubeConnectionStatus = z.infer<typeof YouTubeConnectionStatusSchema>;

export const YouTubeConnectionSchema = z.object({
  id: z.string(),
  channelId: z.string(),
  title: z.string(),
  /** The channel's picture (from Google), or null. */
  thumbnailUrl: z.string().nullable(),
  /** "expired": the grant stopped working (in Google's testing mode, after 7 days); reconnect. */
  status: YouTubeConnectionStatusSchema,
  connectedAt: z.string(),
});
export type YouTubeConnection = z.infer<typeof YouTubeConnectionSchema>;

export const YouTubeStatusSchema = z.object({
  mode: YouTubeModeSchema,
  connections: z.array(YouTubeConnectionSchema),
  /** The plan's limit on connected channels; null: no limit. */
  connectionsLimit: z.number().int().nullable(),
  /** Whether the plan can schedule posts. */
  canSchedule: z.boolean(),
});
export type YouTubeStatus = z.infer<typeof YouTubeStatusSchema>;

export const YouTubePrivacySchema = z.enum(["private", "unlisted", "public"]);
export type YouTubePrivacy = z.infer<typeof YouTubePrivacySchema>;

/** YouTube's own category ids, the ones a faceless channel is likely to use. */
export const YOUTUBE_CATEGORIES = [
  { id: "27", label: "Education" },
  { id: "28", label: "Science & Technology" },
  { id: "24", label: "Entertainment" },
  { id: "22", label: "People & Blogs" },
  { id: "1", label: "Film & Animation" },
  { id: "15", label: "Pets & Animals" },
  { id: "19", label: "Travel & Events" },
  { id: "26", label: "Howto & Style" },
  { id: "25", label: "News & Politics" },
  { id: "23", label: "Comedy" },
  { id: "17", label: "Sports" },
  { id: "20", label: "Gaming" },
  { id: "10", label: "Music" },
] as const;
export const YouTubeCategoryIdSchema = z.enum(YOUTUBE_CATEGORIES.map((c) => c.id) as [string, ...string[]]);

/** YouTube's limits: title 100 characters, description 5000 bytes, tags 500 characters in all; no < or >. */
const noAngles = (v: string) => !/[<>]/.test(v);
export const PublishRequestSchema = z
  .object({
    connectionId: z.string().min(1),
    title: z.string().trim().min(1).max(100).refine(noAngles, "YouTube doesn't allow < or > in titles."),
    description: z
      .string()
      .max(5000)
      .refine(noAngles, "YouTube doesn't allow < or > in descriptions.")
      .refine(
        (v) => new TextEncoder().encode(v).length <= 5000,
        "The description is over YouTube's 5000-byte limit.",
      ),
    tags: z
      .array(z.string().trim().min(1).max(100))
      .max(60)
      .refine((t) => t.join(",").length <= 500, "Tags add up to more than YouTube's 500 characters."),
    categoryId: YouTubeCategoryIdSchema,
    /** The visibility once live. With publishAt, the video uploads as private and YouTube makes it this at that time. */
    privacy: YouTubePrivacySchema,
    /** ISO time to go live (Premium). null: as soon as it's processed. */
    publishAt: z.string().datetime({ offset: true }).nullable(),
    /** The audience declaration YouTube requires. The person must choose; there is no default. */
    madeForKids: z.boolean(),
    /** "Contains realistic altered or synthetic content" (YouTube's disclosure, SPEC §8.6). */
    syntheticMedia: z.boolean(),
    /** Set the video's Strix thumbnail as the custom thumbnail. */
    thumbnail: z.boolean().default(true),
  })
  .refine((r) => !r.publishAt || r.privacy === "public", {
    message: "A scheduled post goes public at its time.",
    path: ["privacy"],
  });
export type PublishRequest = z.infer<typeof PublishRequestSchema>;

export const PublishStatusSchema = z.enum([
  "queued",
  "uploading",
  /** Uploaded; YouTube is processing it. */
  "processing",
  /** Uploaded and processed; goes public at publishAt. */
  "scheduled",
  "published",
  "failed",
  "cancelled",
]);
export type PublishStatus = z.infer<typeof PublishStatusSchema>;

/** Why a publish failed, so the panel can offer the right next step. */
export const PublishErrorCodeSchema = z.enum([
  /** The YouTube grant expired or was revoked: reconnect. */
  "reconnect",
  /** Strix's daily upload quota at Google is used up: try tomorrow. */
  "quota",
  /** The channel's own daily upload limit is reached. */
  "channel-limit",
  /** The video file is missing or unreadable. */
  "file",
  /** Anything else Google refused, with its message. */
  "rejected",
]);
export type PublishErrorCode = z.infer<typeof PublishErrorCodeSchema>;

export const PublishSchema = z.object({
  id: z.string(),
  videoId: z.string(),
  connectionId: z.string().nullable(),
  channelTitle: z.string(),
  status: PublishStatusSchema,
  privacy: YouTubePrivacySchema,
  publishAt: z.string().nullable(),
  title: z.string(),
  bytesSent: z.number().int(),
  bytesTotal: z.number().int(),
  youtubeVideoId: z.string().nullable(),
  /** https://www.youtube.com/watch?v=… (or a Shorts link), once uploaded. */
  url: z.string().nullable(),
  /** https://studio.youtube.com/video/…/edit, once uploaded. */
  studioUrl: z.string().nullable(),
  error: z.string().nullable(),
  errorCode: PublishErrorCodeSchema.nullable(),
  /** The upload worked but the custom thumbnail didn't (shown, not fatal). */
  thumbnailError: z.string().nullable(),
  /** True in fake mode: nothing went to YouTube. */
  fake: z.boolean(),
  createdAt: z.string(),
  finishedAt: z.string().nullable(),
});
export type Publish = z.infer<typeof PublishSchema>;
