/**
 * Accounts on one computer (docs/decisions/phase-5.md §2): each user's own project, the first real
 * account adopting the library made before accounts existed, product events, and removing builders'
 * test accounts (`pnpm strix accounts:purge-test`).
 */
import crypto from "node:crypto";
import type { EventName } from "@strix/shared";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import type { Client } from "@libsql/client";
import type * as schema from "./schema";
import { events, jobs, projects, users } from "./schema";

type Db = LibSQLDatabase<typeof schema> & { $client: Client };

/** The user every video made before accounts belongs to (and the CLI still writes as). */
export const LOCAL_DEV_ID = "local-dev";

/** Builders' test accounts sign up with this domain. They never adopt the library and can be purged. */
export const TEST_EMAIL_DOMAIN = "@strix.test";

export function isTestEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.trim().toLowerCase().endsWith(TEST_EMAIL_DOMAIN));
}

/** The project a user's new videos go into. */
export function userProjectId(userId: string): string {
  return `default-${userId}`;
}

/** Create the user's own project if it isn't there yet; returns its id. */
export async function ensureUserProject(db: LibSQLDatabase<typeof schema>, userId: string): Promise<string> {
  const id = userProjectId(userId);
  await db.insert(projects).values({ id, userId, title: "My videos" }).onConflictDoNothing();
  return id;
}

/** Write a product event (SPEC §10; mirrored to PostHog in Phase 6). Never throws: events are best effort. */
export async function recordEvent(
  db: LibSQLDatabase<typeof schema>,
  userId: string | null,
  name: EventName,
  props: Record<string, unknown> = {},
): Promise<void> {
  try {
    await db
      .insert(events)
      .values({ id: `ev_${crypto.randomUUID().replace(/-/g, "")}`, userId, name, propsJson: props });
  } catch (e) {
    console.warn(`Couldn't record the ${name} event: ${(e as Error).message.split("\n")[0]}`);
  }
}

/**
 * The first real account on this computer adopts everything `local-dev` owns (its projects and so their
 * videos, its channels and events) and becomes the owner. One write transaction: two sign-ups at once
 * can't both adopt. Test accounts (@strix.test) never adopt. Returns whether this user is now the owner.
 */
export async function adoptLocalLibrary(db: Db, user: { id: string; email: string }): Promise<boolean> {
  if (isTestEmail(user.email) || user.id === LOCAL_DEV_ID) return false;
  const isOwner = "EXISTS (SELECT 1 FROM users WHERE id = ? AND owner = 1)";
  await db.$client.batch(
    [
      {
        sql: "UPDATE users SET owner = 1 WHERE id = ? AND NOT EXISTS (SELECT 1 FROM users WHERE owner = 1)",
        args: [user.id],
      },
      {
        sql: `UPDATE projects SET user_id = ? WHERE user_id = ? AND ${isOwner}`,
        args: [user.id, LOCAL_DEV_ID, user.id],
      },
      {
        sql: `UPDATE channel_profiles SET user_id = ? WHERE user_id = ? AND ${isOwner}`,
        args: [user.id, LOCAL_DEV_ID, user.id],
      },
      {
        sql: `UPDATE events SET user_id = ? WHERE user_id = ? AND ${isOwner}`,
        args: [user.id, LOCAL_DEV_ID, user.id],
      },
    ],
    "write",
  );
  const [row] = await db.select({ owner: users.owner }).from(users).where(eq(users.id, user.id));
  return Boolean(row?.owner);
}

export interface PurgeResult {
  /** Emails of the accounts removed. */
  emails: string[];
  /** Video ids removed (their runs/ folders are the caller's to delete). */
  videoIds: string[];
  channels: number;
  subscriptions: number;
  events: number;
  sessions: number;
  /** Connected YouTube channels (their grants at Google are not revoked: test accounts use the fake). */
  youtubeConnections: number;
  publishes: number;
  /** Calendar days and calendar settings (docs/decisions/phase-5.md §9). */
  calendarEntries: number;
  calendarSettings: number;
  /** A test account that had adopted the library (before @strix.test was never-owner) handed it back. */
  handedBack: boolean;
}

export class ActiveTestJobsError extends Error {
  constructor(readonly videoIds: string[]) {
    super(
      `${videoIds.length} test video(s) are still being made or posted to YouTube: ${videoIds.join(", ")}`,
    );
    this.name = "ActiveTestJobsError";
  }
}

const TEST_USERS = `SELECT id FROM users WHERE lower(email) LIKE '%${TEST_EMAIL_DOMAIN}' AND id <> '${LOCAL_DEV_ID}'`;
const TEST_PROJECTS = `SELECT id FROM projects WHERE user_id IN (${TEST_USERS})`;
const TEST_VIDEOS = `SELECT id FROM videos WHERE project_id IN (${TEST_PROJECTS})`;

/**
 * Delete every @strix.test account with its sessions, sign-in methods, videos (rows, jobs, scenes),
 * projects, channels, subscriptions, events, YouTube connections, publishes and calendar, in one write transaction. A test account that owns the
 * adopted library first hands it back to local-dev, so the owner's own first account can adopt it.
 * Refuses (ActiveTestJobsError) while a test video is queued or being made, unless `force`.
 */
export async function purgeTestAccounts(db: Db, opts: { force?: boolean } = {}): Promise<PurgeResult> {
  const list = await db
    .select({ id: users.id, email: users.email, owner: users.owner })
    .from(users)
    .where(
      and(sql`lower(${users.email}) LIKE ${`%${TEST_EMAIL_DOMAIN}`}`, sql`${users.id} <> ${LOCAL_DEV_ID}`),
    );
  const empty: PurgeResult = {
    emails: [],
    videoIds: [],
    channels: 0,
    subscriptions: 0,
    events: 0,
    sessions: 0,
    youtubeConnections: 0,
    publishes: 0,
    calendarEntries: 0,
    calendarSettings: 0,
    handedBack: false,
  };
  if (!list.length) return empty;
  const owners = list.filter((u) => u.owner).map((u) => u.id);

  // A test owner's library goes back to local-dev first (its own transaction), so it is kept, not deleted.
  if (owners.length) {
    await db.$client.batch(
      owners.flatMap((id) => [
        { sql: "UPDATE projects SET user_id = ? WHERE user_id = ?", args: [LOCAL_DEV_ID, id] },
        { sql: "UPDATE channel_profiles SET user_id = ? WHERE user_id = ?", args: [LOCAL_DEV_ID, id] },
        {
          sql: "UPDATE events SET user_id = ? WHERE user_id = ? AND name NOT IN ('signup', 'login')",
          args: [LOCAL_DEV_ID, id],
        },
        { sql: "UPDATE users SET owner = 0 WHERE id = ?", args: [id] },
      ]),
      "write",
    );
  }

  const n = async (q: string) => Number((await db.$client.execute(q)).rows[0]?.[0] ?? 0);
  const videoIds = (await db.$client.execute(TEST_VIDEOS)).rows.map((r) => String(r[0]));
  if (videoIds.length && !opts.force) {
    const active = await db
      .selectDistinct({ id: jobs.videoId })
      .from(jobs)
      .where(and(inArray(jobs.videoId, videoIds), inArray(jobs.status, ["queued", "running"])));
    const posting = await db.$client.execute(
      `SELECT DISTINCT video_id FROM publishes WHERE user_id IN (${TEST_USERS}) AND status IN ('queued', 'uploading', 'processing')`,
    );
    const ids = new Set([...active.map((a) => a.id), ...posting.rows.map((r) => String(r[0]))]);
    if (ids.size) throw new ActiveTestJobsError([...ids]);
  }
  const counts = {
    channels: await n(`SELECT count(*) FROM channel_profiles WHERE user_id IN (${TEST_USERS})`),
    subscriptions: await n(`SELECT count(*) FROM subscriptions WHERE user_id IN (${TEST_USERS})`),
    events: await n(`SELECT count(*) FROM events WHERE user_id IN (${TEST_USERS})`),
    sessions: await n(`SELECT count(*) FROM sessions WHERE user_id IN (${TEST_USERS})`),
    youtubeConnections: await n(`SELECT count(*) FROM youtube_connections WHERE user_id IN (${TEST_USERS})`),
    publishes: await n(
      `SELECT count(*) FROM publishes WHERE user_id IN (${TEST_USERS}) OR video_id IN (${TEST_VIDEOS})`,
    ),
    calendarEntries: await n(`SELECT count(*) FROM calendar_entries WHERE user_id IN (${TEST_USERS})`),
    calendarSettings: await n(`SELECT count(*) FROM calendar_settings WHERE user_id IN (${TEST_USERS})`),
  };

  await db.$client.batch(
    [
      // Calendar days point at videos and posts: they go first.
      `DELETE FROM calendar_entries WHERE user_id IN (${TEST_USERS}) OR video_id IN (${TEST_VIDEOS})`,
      `DELETE FROM calendar_settings WHERE user_id IN (${TEST_USERS})`,
      `DELETE FROM video_metrics WHERE video_id IN (${TEST_VIDEOS})`,
      `DELETE FROM credits_ledger WHERE video_id IN (${TEST_VIDEOS}) OR user_id IN (${TEST_USERS})`,
      `DELETE FROM scenes WHERE video_id IN (${TEST_VIDEOS})`,
      `DELETE FROM job_steps WHERE job_id IN (SELECT id FROM jobs WHERE video_id IN (${TEST_VIDEOS}))`,
      `DELETE FROM jobs WHERE video_id IN (${TEST_VIDEOS})`,
      `DELETE FROM publishes WHERE video_id IN (${TEST_VIDEOS}) OR user_id IN (${TEST_USERS})`,
      `DELETE FROM videos WHERE id IN (${TEST_VIDEOS})`,
      `DELETE FROM projects WHERE user_id IN (${TEST_USERS})`,
      `DELETE FROM channel_profiles WHERE user_id IN (${TEST_USERS})`,
      `DELETE FROM subscriptions WHERE user_id IN (${TEST_USERS})`,
      `DELETE FROM events WHERE user_id IN (${TEST_USERS})`,
      `DELETE FROM sessions WHERE user_id IN (${TEST_USERS})`,
      `DELETE FROM youtube_oauth_states WHERE user_id IN (${TEST_USERS})`,
      `DELETE FROM youtube_connections WHERE user_id IN (${TEST_USERS})`,
      `DELETE FROM accounts WHERE user_id IN (${TEST_USERS})`,
      `DELETE FROM verifications WHERE lower(identifier) LIKE '%${TEST_EMAIL_DOMAIN}'`,
      `DELETE FROM users WHERE id IN (${TEST_USERS})`,
    ],
    "write",
  );
  return { emails: list.map((u) => u.email), videoIds, ...counts, handedBack: owners.length > 0 };
}
