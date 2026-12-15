/**
 * The signed-in account as GET /api/me answers it (MeResponse, packages/shared/src/plans.ts). Usage comes
 * from the same function the engine checks limits with (packages/db/src/usage.ts), so both agree.
 * Server code only.
 */
import { eq, usageSummary, users, type DB } from "@strix/db";
import {
  MeResponseSchema,
  OnboardingAnswersSchema,
  OnboardingStepSchema,
  type MeResponse,
  type OnboardingAnswers,
  type OnboardingStep,
} from "@strix/shared";
import { RouteError } from "./http";

/** A stored step ("start" was the column's old default) as an OnboardingStep. */
export function onboardingStepOf(raw: string | null | undefined): OnboardingStep {
  const s = OnboardingStepSchema.safeParse(raw);
  return s.success ? s.data : "welcome";
}

/** Stored answers, keeping only the valid ones. */
export function onboardingAnswersOf(raw: unknown): OnboardingAnswers {
  const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    const one = OnboardingAnswersSchema.safeParse({ [k]: v });
    if (one.success && k in one.data) out[k] = (one.data as Record<string, unknown>)[k];
  }
  return out as OnboardingAnswers;
}

export async function buildMe(db: DB, userId: string, now: Date = new Date()): Promise<MeResponse> {
  const [row] = await db.select().from(users).where(eq(users.id, userId));
  if (!row) throw new RouteError(401, "Sign in to continue.");
  const usage = await usageSummary(db, userId, now);
  // users.plan is a copy of the plan in force (subscriptions decide; an ended period reads as free).
  if (row.plan !== usage.plan && row.plan !== "dev")
    await db.update(users).set({ plan: usage.plan }).where(eq(users.id, userId));
  const { periodStart: _start, subscription, ...summary } = usage;
  return MeResponseSchema.parse({
    user: {
      id: row.id,
      email: row.email,
      name: row.name,
      createdAt: row.createdAt,
      onboardingStep: onboardingStepOf(row.onboardingStep),
      onboarding: onboardingAnswersOf(row.onboardingJson),
      owner: row.owner,
    },
    usage: summary,
    subscription,
  });
}
