import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text, index, uniqueIndex } from "drizzle-orm/sqlite-core";

/**
 * Spec section 7. SQLite in Phases 1–5 (libsql), Postgres in Phase 6.
 * Arrays and objects are stored as JSON text. Timestamps are ISO-8601 strings.
 */

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

/** Now as the ISO-8601 text every timestamp column holds (for rows written from code). */
export const isoNow = (): string => new Date().toISOString();

/**
 * SPEC's users, which are also Better Auth's users (apps/web/src/lib/auth.ts maps its fields onto these
 * columns: name, email, emailVerified, image, createdAt, updatedAt). Phase 5 adds the onboarding answers
 * and `owner`: the first account on this computer, which adopted the library made before accounts.
 */
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  createdAt: text("created_at").notNull().default(now),
  // SQLite can't add a column with a computed default, so rows written from code get theirs from $defaultFn.
  updatedAt: text("updated_at").notNull().default("").$defaultFn(isoNow),
  /** free | premium (dev for the local CLI user). The plan in force is computed from subscriptions (usage.ts). */
  plan: text("plan").notNull().default("free"),
  creditsBalance: integer("credits_balance").notNull().default(3),
  /** An OnboardingStep (packages/shared/src/plans.ts); "start" (the old default) reads as "welcome". */
  onboardingStep: text("onboarding_step").notNull().default("start"),
  /** OnboardingAnswers as JSON. */
  onboardingJson: text("onboarding_json", { mode: "json" })
    .$type<Record<string, unknown>>()
    .notNull()
    .default(sql`'{}'`),
  owner: integer("owner", { mode: "boolean" }).notNull().default(false),
  referredBy: text("referred_by"),
});

/* ---------- Better Auth (sessions, sign-in methods, verification tokens) ---------- */

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: text("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: text("created_at").notNull().default(now),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** One row per sign-in method of a user: "credential" (email + password, hashed) or an OAuth provider. */
export const accounts = sqliteTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: text("access_token_expires_at"),
    refreshTokenExpiresAt: text("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: text("created_at").notNull().default(now),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [index("accounts_user_idx").on(t.userId)],
);

export const verifications = sqliteTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull().default(now),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

export const channelProfiles = sqliteTable("channel_profiles", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  name: text("name").notNull(),
  niche: text("niche"),
  audience: text("audience"),
  tone: text("tone"),
  language: text("language").notNull().default("en"),
  voiceJson: text("voice_json", { mode: "json" }),
  brandKitJson: text("brand_kit_json", { mode: "json" }),
  defaultStyle: text("default_style").notNull().default("kinetic-explainer"),
  bannedTopics: text("banned_topics", { mode: "json" })
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'`),
  youtubeChannelId: text("youtube_channel_id"),
  createdAt: text("created_at").notNull().default(now),
});

export const projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    channelProfileId: text("channel_profile_id").references(() => channelProfiles.id),
    title: text("title").notNull(),
    createdAt: text("created_at").notNull().default(now),
  },
  (t) => [index("projects_user_idx").on(t.userId)],
);

export const videos = sqliteTable(
  "videos",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id),
    inputJson: text("input_json", { mode: "json" }).notNull(),
    status: text("status").notNull().default("draft"),
    format: text("format").notNull(),
    style: text("style").notNull(),
    durationSec: real("duration_sec"),
    outputUrl: text("output_url"),
    srtUrl: text("srt_url"),
    thumbnailUrl: text("thumbnail_url"),
    titleOptions: text("title_options", { mode: "json" }).$type<string[]>(),
    description: text("description"),
    tags: text("tags", { mode: "json" }).$type<string[]>(),
    watermark: integer("watermark", { mode: "boolean" }).notNull().default(false),
    resolution: text("resolution"),
    narrativeTemplateId: text("narrative_template_id"),
    contentHash: text("content_hash"),
    approvedAt: text("approved_at"),
    publishedAt: text("published_at"),
    youtubeVideoId: text("youtube_video_id"),
    createdAt: text("created_at").notNull().default(now),
  },
  (t) => [index("videos_project_idx").on(t.projectId), index("videos_created_idx").on(t.createdAt)],
);

export const jobs = sqliteTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    videoId: text("video_id")
      .notNull()
      .references(() => videos.id),
    /** generate | regen-scene */
    kind: text("kind").notNull().default("generate"),
    paramsJson: text("params_json", { mode: "json" }),
    /** queued | running | succeeded | failed */
    status: text("status").notNull().default("queued"),
    currentStep: text("current_step"),
    progress: real("progress").notNull().default(0),
    error: text("error"),
    startedAt: text("started_at"),
    finishedAt: text("finished_at"),
    createdAt: text("created_at").notNull().default(now),
  },
  (t) => [index("jobs_status_idx").on(t.status), index("jobs_video_idx").on(t.videoId)],
);

export const jobSteps = sqliteTable(
  "job_steps",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id")
      .notNull()
      .references(() => jobs.id),
    step: text("step").notNull(),
    /** running | succeeded | cached | failed */
    status: text("status").notNull(),
    inputHash: text("input_hash"),
    outputPath: text("output_path"),
    tokensIn: integer("tokens_in").notNull().default(0),
    tokensOut: integer("tokens_out").notNull().default(0),
    costUsd: real("cost_usd").notNull().default(0),
    durationMs: integer("duration_ms").notNull().default(0),
    attempt: integer("attempt").notNull().default(1),
    createdAt: text("created_at").notNull().default(now),
  },
  (t) => [index("job_steps_job_idx").on(t.jobId)],
);

export const scenes = sqliteTable(
  "scenes",
  {
    id: text("id").primaryKey(),
    videoId: text("video_id")
      .notNull()
      .references(() => videos.id),
    idx: integer("idx").notNull(),
    narration: text("narration").notNull(),
    startMs: integer("start_ms"),
    endMs: integer("end_ms"),
    visualType: text("visual_type"),
    visualPropsJson: text("visual_props_json", { mode: "json" }),
    assetPath: text("asset_path"),
    regeneratedCount: integer("regenerated_count").notNull().default(0),
  },
  (t) => [uniqueIndex("scenes_video_idx_uq").on(t.videoId, t.idx)],
);

export const creditsLedger = sqliteTable("credits_ledger", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  delta: integer("delta").notNull(),
  reason: text("reason").notNull(),
  videoId: text("video_id").references(() => videos.id),
  createdAt: text("created_at").notNull().default(now),
});

/** A paid plan (docs/decisions/phase-5.md §3). provider "test" until a real payment provider is chosen. */
export const subscriptions = sqliteTable(
  "subscriptions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    providerSubId: text("provider_sub_id").notNull(),
    plan: text("plan").notNull(),
    /** month | year */
    interval: text("interval").notNull().default("month"),
    /** active | cancelling (Premium until period_end) | cancelled | paused */
    status: text("status").notNull(),
    /** When the current period ends (ISO). Past it the plan reads as free. */
    periodEnd: text("period_end"),
    cancelReason: text("cancel_reason"),
    createdAt: text("created_at").notNull().default(now),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [index("subscriptions_user_idx").on(t.userId)],
);

/** Mirror of key PostHog events. */
export const events = sqliteTable(
  "events",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id),
    name: text("name").notNull(),
    propsJson: text("props_json", { mode: "json" }),
    createdAt: text("created_at").notNull().default(now),
  },
  (t) => [index("events_user_idx").on(t.userId, t.createdAt)],
);

export const videoMetrics = sqliteTable("video_metrics", {
  id: text("id").primaryKey(),
  videoId: text("video_id")
    .notNull()
    .references(() => videos.id),
  date: text("date").notNull(),
  views: integer("views").notNull().default(0),
  avgViewPct: real("avg_view_pct"),
  likes: integer("likes").notNull().default(0),
  comments: integer("comments").notNull().default(0),
  subsGained: integer("subs_gained").notNull().default(0),
});

/* ---------- YouTube publishing (docs/decisions/phase-5.md §7) ---------- */

/**
 * One connected YouTube channel. The refresh token is AES-256-GCM encrypted (packages/engine/src/publish/
 * crypto.ts); access tokens are never stored. `provider` is "google" or "fake" (STRIX_YOUTUBE=fake): a
 * connection works only in the mode that made it.
 */
export const youtubeConnections = sqliteTable(
  "youtube_connections",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("google"),
    channelId: text("channel_id").notNull(),
    title: text("title").notNull(),
    thumbnailUrl: text("thumbnail_url"),
    refreshTokenEnc: text("refresh_token_enc").notNull(),
    /** The scopes Google granted (space-separated). */
    scopes: text("scopes").notNull().default(""),
    /** active | expired (the grant stopped working: reconnect) | revoked */
    status: text("status").notNull().default("active"),
    connectedAt: text("connected_at").notNull().default(now),
    lastUsedAt: text("last_used_at"),
  },
  (t) => [uniqueIndex("youtube_connections_user_channel_uq").on(t.userId, t.channelId)],
);

/**
 * A pending "Connect YouTube": the OAuth state (stored as its SHA-256), the PKCE verifier (encrypted) and
 * where to go back to. Single use, 10 minutes, tied to the user who started it. In the database so an
 * engine restart during Google's consent page doesn't break the connect.
 */
export const youtubeOauthStates = sqliteTable(
  "youtube_oauth_states",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    codeVerifierEnc: text("code_verifier_enc").notNull(),
    returnTo: text("return_to").notNull(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull().default(now),
  },
  (t) => [index("youtube_oauth_states_user_idx").on(t.userId)],
);

/** One "Post to YouTube": queued → uploading → processing → scheduled | published, or failed | cancelled. */
export const publishes = sqliteTable(
  "publishes",
  {
    id: text("id").primaryKey(),
    videoId: text("video_id")
      .notNull()
      .references(() => videos.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** null once the channel is disconnected; channel_title keeps its name. */
    connectionId: text("connection_id").references(() => youtubeConnections.id, { onDelete: "set null" }),
    channelTitle: text("channel_title").notNull(),
    provider: text("provider").notNull().default("google"),
    status: text("status").notNull().default("queued"),
    /** private | unlisted | public: the visibility once live. */
    privacy: text("privacy").notNull(),
    publishAt: text("publish_at"),
    /** The PublishRequest fields sent to YouTube (title, description, tags, category, made for kids, synthetic, thumbnail) and the video's shape. */
    requestJson: text("request_json", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    /** The resumable upload's session URI, encrypted; cleared once the upload is done. */
    sessionUriEnc: text("session_uri_enc"),
    bytesSent: integer("bytes_sent").notNull().default(0),
    bytesTotal: integer("bytes_total").notNull().default(0),
    youtubeVideoId: text("youtube_video_id"),
    error: text("error"),
    /** A PublishErrorCode. */
    errorCode: text("error_code"),
    thumbnailError: text("thumbnail_error"),
    createdAt: text("created_at").notNull().default(now),
    updatedAt: text("updated_at").notNull().default(now),
    finishedAt: text("finished_at"),
  },
  (t) => [
    index("publishes_video_idx").on(t.videoId, t.createdAt),
    index("publishes_user_idx").on(t.userId),
    index("publishes_status_idx").on(t.status),
  ],
);

/* ---------- Content calendar (docs/decisions/phase-5.md §9; contract: packages/shared/src/calendar.ts) ---------- */

/** One user's calendar settings: the zone and time videos go live in, what they're made with, and automation. */
export const calendarSettings = sqliteTable("calendar_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  /** IANA zone, e.g. "Asia/Karachi". Entry dates and post times are in it. */
  timezone: text("timezone").notNull(),
  /** "HH:mm" */
  postTime: text("post_time").notNull().default("18:00"),
  channelProfileId: text("channel_profile_id").references(() => channelProfiles.id, { onDelete: "set null" }),
  style: text("style").notNull(),
  format: text("format").notNull().default("short"),
  connectionId: text("connection_id").references(() => youtubeConnections.id, { onDelete: "set null" }),
  madeForKids: integer("made_for_kids", { mode: "boolean" }).notNull(),
  autoMake: integer("auto_make", { mode: "boolean" }).notNull().default(false),
  autoPost: integer("auto_post", { mode: "boolean" }).notNull().default(false),
  makeAheadDays: integer("make_ahead_days").notNull().default(2),
  updatedAt: text("updated_at").notNull().default(now),
});

/**
 * One planned day: planned → making → ready → scheduled → published, or failed | skipped | missed. The
 * planner (packages/engine/src/calendar/planner.ts) moves it on; video_id and publish_id link what it made.
 */
export const calendarEntries = sqliteTable(
  "calendar_entries",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** YYYY-MM-DD in the settings' zone. */
    date: text("date").notNull(),
    /** UTC ISO: the date and the entry's (or the settings') post time, in the zone. */
    publishAt: text("publish_at").notNull(),
    /** "HH:mm" when the day overrides the settings' post time. */
    postTime: text("post_time"),
    topic: text("topic").notNull(),
    productUrl: text("product_url"),
    style: text("style"),
    format: text("format"),
    status: text("status").notNull().default("planned"),
    videoId: text("video_id").references(() => videos.id, { onDelete: "set null" }),
    publishId: text("publish_id").references(() => publishes.id, { onDelete: "set null" }),
    errorCode: text("error_code"),
    error: text("error"),
    /** Makes started for this day (the planner retries a failed make once). */
    makeAttempts: integer("make_attempts").notNull().default(0),
    /** "ai" (Plan 30 days) or "manual". */
    source: text("source").notNull().default("manual"),
    createdAt: text("created_at").notNull().default(now),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [
    index("calendar_entries_user_date_idx").on(t.userId, t.date),
    index("calendar_entries_status_idx").on(t.status),
  ],
);
