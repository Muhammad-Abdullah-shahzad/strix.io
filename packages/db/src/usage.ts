/**
 * The plan in force and the usage against its limits, computed from the database. One function for the
 * web app's GET /api/me and the engine's checks when a video or channel is made, so both always agree
 * (docs/decisions/phase-5.md §3; limits in packages/shared/src/plans.ts).
 */
import {
  PLANS,
  type BillingInterval,
  type PlanId,
  type SubscriptionInfo,
  type UsageSummary,
} from "@strix/shared";
import { and, count, desc, eq, gte, inArray, lt, notInArray } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import type * as schema from "./schema";
import { channelProfiles, projects, subscriptions, users, videos } from "./schema";

type Db = LibSQLDatabase<typeof schema>;
export type SubscriptionRow = typeof subscriptions.$inferSelect;

/** Videos that never finished don't count against a plan. */
export const UNCOUNTED_VIDEO_STATUSES = ["failed", "cancelled"] as const;

/** `d` moved by `n` calendar months in UTC, the day clamped to the target month (Jan 31 + 1 → Feb 28/29). */
export function addMonths(d: Date, n: number): Date {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + n;
  const target = new Date(
    Date.UTC(y, m, 1, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds()),
  );
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), last));
  return target;
}

/** When a period that starts at `from` ends. */
export function periodEndFrom(from: Date, interval: BillingInterval): Date {
  return addMonths(from, interval === "year" ? 12 : 1);
}

/**
 * The billing month holding `now`, for a subscription whose current period ends at `periodEnd`. Months
 * count back from periodEnd (a yearly plan resets its monthly count on the same day each month).
 * Null when the period is over.
 */
export function billingMonth(periodEnd: Date, now: Date): { start: Date; end: Date } | null {
  if (now >= periodEnd) return null;
  for (let k = 0; k < 600; k++) {
    const end = addMonths(periodEnd, -k);
    const start = addMonths(periodEnd, -(k + 1));
    if (start <= now && now < end) return { start, end };
  }
  return null;
}

const LIVE = new Set(["active", "cancelling"]);

/** The subscription as the account page shows it: a period that ran out reads as "cancelled". */
export function subscriptionInfo(row: SubscriptionRow, now: Date = new Date()): SubscriptionInfo {
  const end = row.periodEnd ? new Date(row.periodEnd) : null;
  const expired = !end || end <= now;
  const status =
    (["active", "cancelling", "cancelled", "paused"] as const).find((s) => s === row.status) ?? "cancelled";
  return {
    plan: row.plan === "premium" ? "premium" : "free",
    interval: row.interval === "year" ? "year" : "month",
    status: LIVE.has(status) && expired ? "cancelled" : status,
    periodEnd: row.periodEnd ?? row.createdAt,
    provider: row.provider,
  };
}

export interface AccountPlan {
  plan: PlanId;
  /** The latest subscription, or null if the account never had one. */
  subscription: SubscriptionInfo | null;
  row: SubscriptionRow | null;
}

/** The latest subscription row of a user (one per user in practice: a new checkout updates it). */
export async function latestSubscription(db: Db, userId: string): Promise<SubscriptionRow | null> {
  const rows = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .orderBy(desc(subscriptions.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * The plan in force: Premium while a premium subscription is active or cancelling and its period hasn't
 * ended; Free otherwise (no subscription, cancelled, paused or expired). `users.plan` is only a copy.
 */
export async function accountPlan(db: Db, userId: string, now: Date = new Date()): Promise<AccountPlan> {
  const row = await latestSubscription(db, userId);
  if (!row) return { plan: "free", subscription: null, row: null };
  const info = subscriptionInfo(row, now);
  const live = info.plan === "premium" && LIVE.has(info.status);
  return { plan: live ? "premium" : "free", subscription: info, row };
}

/**
 * Videos a user made in [since, until): new videos and duplicates (each is a row), not failed or
 * cancelled ones. Edits change a video in place and never add a row.
 */
export async function countVideos(
  db: Db,
  userId: string,
  since: string | null,
  until: string | null = null,
): Promise<number> {
  const mine = db.select({ id: projects.id }).from(projects).where(eq(projects.userId, userId));
  const [row] = await db
    .select({ n: count() })
    .from(videos)
    .where(
      and(
        inArray(videos.projectId, mine),
        notInArray(videos.status, [...UNCOUNTED_VIDEO_STATUSES]),
        since ? gte(videos.createdAt, since) : undefined,
        until ? lt(videos.createdAt, until) : undefined,
      ),
    );
  return row?.n ?? 0;
}

export async function countChannels(db: Db, userId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(channelProfiles)
    .where(eq(channelProfiles.userId, userId));
  return row?.n ?? 0;
}

export interface Usage extends UsageSummary {
  /** Start of the counted period (ISO). */
  periodStart: string;
  subscription: SubscriptionInfo | null;
}

/**
 * Usage against the plan in force. Free counts the account's whole life; Premium the current billing
 * month. Videos made before the account existed (the library it adopted) never count.
 */
export async function usageSummary(db: Db, userId: string, now: Date = new Date()): Promise<Usage> {
  const [user] = await db.select({ createdAt: users.createdAt }).from(users).where(eq(users.id, userId));
  const accountStart = user?.createdAt ?? new Date(0).toISOString();
  const { plan, subscription, row } = await accountPlan(db, userId, now);
  const limits = PLANS[plan].limits;
  let periodStart = accountStart;
  let periodEnd: string | null = null;
  if (limits.videoPeriod === "month") {
    const month = row?.periodEnd ? billingMonth(new Date(row.periodEnd), now) : null;
    const start = month?.start ?? addMonths(now, -1);
    const end = month?.end ?? addMonths(start, 1);
    periodStart = start.toISOString() > accountStart ? start.toISOString() : accountStart;
    periodEnd = end.toISOString();
  }
  const [videosUsed, channelsUsed] = await Promise.all([
    countVideos(db, userId, periodStart, periodEnd),
    countChannels(db, userId),
  ]);
  return {
    plan,
    videosUsed,
    videosLimit: limits.videos,
    period: limits.videoPeriod,
    periodEnd,
    channelsUsed,
    channelsLimit: limits.channels,
    periodStart,
    subscription,
  };
}
