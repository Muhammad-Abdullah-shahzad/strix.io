/**
 * Plans, limits and the account API shared by the web app (accounts, paywall, billing) and the engine
 * (which enforces the limits when a job is queued). Owner decisions 2026-12-13: Free + Premium,
 * test checkout until a real payment provider is chosen. docs/decisions/phase-5.md §3.
 * Prices are placeholders: change them here and nowhere else.
 */
import { z } from "zod";
import { IMPLEMENTED_STYLES, StyleSchema, type Style } from "./input";

/* ---------- Plans ---------- */

export const PLAN_IDS = ["free", "premium"] as const;
export const PlanIdSchema = z.enum(PLAN_IDS);
export type PlanId = z.infer<typeof PlanIdSchema>;

export const BillingIntervalSchema = z.enum(["month", "year"]);
export type BillingInterval = z.infer<typeof BillingIntervalSchema>;

export interface PlanLimits {
  /** Videos that can be made (new videos and duplicates; edits of an existing video are free). null: no limit. */
  videos: number | null;
  /** "lifetime" for the free plan (3 videos total, per SPEC §11); "month" resets each billing month. */
  videoPeriod: "lifetime" | "month";
  /** Styles the plan can make. */
  styles: readonly Style[] | "all";
  /** Channel presets. null: no limit. */
  channels: number | null;
  /** Every video carries the Strix watermark. */
  watermark: boolean;
}

export interface PlanInfo {
  id: PlanId;
  label: string;
  /** One plain line for pricing cards and the upgrade popup. */
  pitch: string;
  /** USD. The yearly price is two months free (SPEC §10). */
  price: { month: number; year: number };
  limits: PlanLimits;
  /** Short, plain feature lines for the pricing cards, most important first. */
  features: readonly string[];
}

export const FREE_STYLES = ["kinetic-explainer", "cartoon-story"] as const satisfies readonly Style[];

export const PLANS: Record<PlanId, PlanInfo> = {
  free: {
    id: "free",
    label: "Free",
    pitch: "Make your first videos and see what Strix can do.",
    price: { month: 0, year: 0 },
    limits: { videos: 3, videoPeriod: "lifetime", styles: FREE_STYLES, channels: 1, watermark: true },
    features: ["3 videos", "2 styles", "1 channel", "Strix watermark"],
  },
  premium: {
    id: "premium",
    label: "Premium",
    pitch: "Run a channel on Strix.",
    price: { month: 29, year: 290 },
    limits: { videos: 60, videoPeriod: "month", styles: "all", channels: null, watermark: false },
    features: ["60 videos a month", "Every style, new ones included", "Unlimited channels", "No watermark"],
  },
};

export function planAllowsStyle(plan: PlanId, style: Style): boolean {
  const styles = PLANS[plan].limits.styles;
  return styles === "all" || styles.includes(style);
}

/** Styles a plan can use, in catalogue order. */
export function planStyles(plan: PlanId): Style[] {
  return IMPLEMENTED_STYLES.filter((s) => planAllowsStyle(plan, s));
}

/* ---------- Paywall ---------- */

/** Why an action needs Premium. The engine answers 402 with this; the web app opens the upgrade popup. */
export const PaywallReasonSchema = z.enum(["video-limit", "locked-style", "watermark", "channel-limit"]);
export type PaywallReason = z.infer<typeof PaywallReasonSchema>;

export const PaywallErrorSchema = z.object({
  error: z.string(),
  paywall: z.object({ reason: PaywallReasonSchema, plan: PlanIdSchema, style: StyleSchema.optional() }),
});
export type PaywallError = z.infer<typeof PaywallErrorSchema>;

/* ---------- Usage and the signed-in account ---------- */

export const UsageSummarySchema = z.object({
  plan: PlanIdSchema,
  videosUsed: z.number().int(),
  /** null: no limit. */
  videosLimit: z.number().int().nullable(),
  period: z.enum(["lifetime", "month"]),
  /** When the monthly count resets (ISO); null for lifetime. */
  periodEnd: z.string().nullable(),
  channelsUsed: z.number().int(),
  channelsLimit: z.number().int().nullable(),
});
export type UsageSummary = z.infer<typeof UsageSummarySchema>;

/** Onboarding answers (SPEC §10 "fast first win"). Steps run in this order; "done" ends it. */
export const ONBOARDING_STEPS = ["welcome", "niche", "goal", "style", "voice", "first-video", "done"] as const;
export const OnboardingStepSchema = z.enum(ONBOARDING_STEPS);
export type OnboardingStep = z.infer<typeof OnboardingStepSchema>;

export const OnboardingAnswersSchema = z.object({
  niche: z.string().max(80).optional(),
  /** Videos a week the person wants to make (the weekly goal on the dashboard). */
  goalPerWeek: z.number().int().min(1).max(21).optional(),
  style: StyleSchema.optional(),
  voiceId: z.string().optional(),
  language: z.string().optional(),
});
export type OnboardingAnswers = z.infer<typeof OnboardingAnswersSchema>;

export const SubscriptionInfoSchema = z.object({
  plan: PlanIdSchema,
  interval: BillingIntervalSchema,
  status: z.enum(["active", "cancelling", "cancelled", "paused"]),
  /** ISO date the current period ends (when a cancelled plan stops). */
  periodEnd: z.string(),
  provider: z.string(),
});
export type SubscriptionInfo = z.infer<typeof SubscriptionInfoSchema>;

/** GET /api/me */
export const MeResponseSchema = z.object({
  user: z.object({
    id: z.string(),
    email: z.string(),
    name: z.string(),
    createdAt: z.string(),
    onboardingStep: OnboardingStepSchema,
    onboarding: OnboardingAnswersSchema,
    /** The first account on this computer; it adopted the library made before accounts existed. */
    owner: z.boolean(),
  }),
  usage: UsageSummarySchema,
  subscription: SubscriptionInfoSchema.nullable(),
});
export type MeResponse = z.infer<typeof MeResponseSchema>;

/* ---------- Billing (test checkout until a provider is chosen) ---------- */

/** POST /api/billing/checkout */
export const CheckoutRequestSchema = z.object({ plan: z.literal("premium"), interval: BillingIntervalSchema });
export type CheckoutRequest = z.infer<typeof CheckoutRequestSchema>;
export const CheckoutResponseSchema = z.object({
  checkoutId: z.string(),
  /** "test": the app shows its own clearly labelled test checkout; a real provider returns an overlay URL. */
  mode: z.enum(["test", "provider"]),
  url: z.string().nullable(),
});
export type CheckoutResponse = z.infer<typeof CheckoutResponseSchema>;

/** POST /api/billing/cancel. The reason feeds churn tracking (SPEC §10). */
export const CancelRequestSchema = z.object({ reason: z.string().max(500).optional() });

/* ---------- Product events (SPEC §10; mirrored to PostHog later) ---------- */

export const EVENT_NAMES = [
  "signup",
  "login",
  "onboarding_step_completed",
  "video_generated",
  "video_downloaded",
  "paywall_viewed",
  "checkout_started",
  "subscription_started",
  "subscription_cancelled",
  "subscription_resumed",
  "idea_used",
] as const;
export const EventNameSchema = z.enum(EVENT_NAMES);
export type EventName = z.infer<typeof EventNameSchema>;
