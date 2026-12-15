/**
 * The signed-in account: who it is, its plan and usage, onboarding, test checkout, cancel and resume,
 * and product events. Contract: packages/shared/src/plans.ts (docs/decisions/phase-5.md §2–4).
 * Every answer is validated with the shared zod schemas.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckoutResponseSchema,
  EventNameSchema,
  MeResponseSchema,
  planAllowsStyle,
  type BillingInterval,
  type CheckoutResponse,
  type EventName,
  type MeResponse,
  type OnboardingAnswers,
  type OnboardingStep,
  type Style,
  type UsageSummary,
} from "@strix/shared";
import { withBase } from "@/lib/base-path";

export const meKey = ["me"] as const;

/** A failed account request. `status` 0: the web server couldn't be reached; 401: signed out. */
export class AccountError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AccountError";
  }
}

const TIMEOUT_MS = 20_000;

async function call<T>(
  schema: { parse: (v: unknown) => T },
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(withBase(path), {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      credentials: "same-origin",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw new AccountError("Strix didn't answer in time. Try again in a moment.", 408);
    }
    throw new AccountError("Can't reach Strix. Check that it's running, then try again.", 0);
  }
  const text = await res.text();
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text.slice(0, 300) };
    }
  }
  if (!res.ok) {
    const message = (data as { error?: unknown } | undefined)?.error;
    throw new AccountError(
      typeof message === "string" ? message : `Request failed (${res.status})`,
      res.status,
    );
  }
  return schema.parse(data);
}

const Me = MeResponseSchema;

export const account = {
  me: () => call(Me, "GET", "/api/me"),
  saveOnboarding: (step: OnboardingStep, answers: OnboardingAnswers) =>
    call(Me, "PATCH", "/api/me/onboarding", { step, answers }),
  checkout: (interval: BillingInterval) =>
    call(CheckoutResponseSchema, "POST", "/api/billing/checkout", { plan: "premium", interval }),
  confirmCheckout: (checkoutId: string) =>
    call(Me, "POST", `/api/billing/checkout/${encodeURIComponent(checkoutId)}/confirm`),
  cancel: (reason?: string) => call(Me, "POST", "/api/billing/cancel", reason ? { reason } : {}),
  resume: () => call(Me, "POST", "/api/billing/resume"),
};

/* ---------- Hooks ---------- */

/** The signed-in account (null data while loading). Shared by the sidebar, gating lines and every account screen. */
export function useMe() {
  return useQuery({
    queryKey: meKey,
    queryFn: account.me,
    staleTime: 30_000,
    retry: (count, err) =>
      !(err instanceof AccountError && (err.status === 401 || err.status === 404)) && count < 2,
  });
}

/** Save an onboarding answer and move to `step`. The cache moves at once; the server's answer settles it. */
export function useSaveOnboarding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ step, answers }: { step: OnboardingStep; answers: OnboardingAnswers }) =>
      account.saveOnboarding(step, answers),
    onMutate: ({ step, answers }) => {
      qc.setQueryData<MeResponse>(meKey, (me) =>
        me
          ? {
              ...me,
              user: { ...me.user, onboardingStep: step, onboarding: { ...me.user.onboarding, ...answers } },
            }
          : me,
      );
    },
    onSuccess: (me) => qc.setQueryData(meKey, me),
  });
}

export function useStartCheckout() {
  return useMutation<CheckoutResponse, Error, BillingInterval>({
    mutationFn: (interval) => account.checkout(interval),
  });
}

/** Confirming a checkout moves the plan; every screen that shows usage reads the same cache. */
export function useConfirmCheckout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (checkoutId: string) => account.confirmCheckout(checkoutId),
    onSuccess: (me) => qc.setQueryData(meKey, me),
  });
}

export function useCancelSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reason?: string) => account.cancel(reason),
    onSuccess: (me) => qc.setQueryData(meKey, me),
  });
}

export function useResumeSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => account.resume(),
    onSuccess: (me) => qc.setQueryData(meKey, me),
  });
}

/* ---------- Events ---------- */

/** Record a product event (SPEC §10). Fire and forget: tracking never gets in the way. */
export function track(name: EventName, props: Record<string, unknown> = {}): void {
  if (!EventNameSchema.safeParse(name).success || typeof window === "undefined") return;
  void fetch(withBase("/api/events"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, props }),
    credentials: "same-origin",
    keepalive: true,
  }).catch(() => {});
}

/* ---------- Plain readings of the plan ---------- */

/** Videos still available this period; null when the plan has no limit. */
export function videosLeft(usage: UsageSummary | undefined | null): number | null {
  if (!usage || usage.videosLimit === null) return null;
  return Math.max(0, usage.videosLimit - usage.videosUsed);
}

export function atVideoLimit(usage: UsageSummary | undefined | null): boolean {
  return videosLeft(usage) === 0;
}

export function channelsFull(usage: UsageSummary | undefined | null): boolean {
  return !!usage && usage.channelsLimit !== null && usage.channelsUsed >= usage.channelsLimit;
}

/** Whether the account may use a style. Unknown account: allowed (the engine still checks). */
export function canUseStyle(me: MeResponse | undefined, style: Style): boolean {
  return !me || planAllowsStyle(me.usage.plan, style);
}

/** The sidebar plan card's word: "Free, 2 left", "Free, none left" or "Premium". */
export function planWord(me: MeResponse): string {
  if (me.usage.plan === "premium") return "Premium";
  const left = videosLeft(me.usage);
  return left === null ? "Free" : left === 0 ? "Free, none left" : `Free, ${left} left`;
}

/** "Sam" from "Sam Rivers", else the part of the email before the @. */
export function firstName(me: MeResponse | undefined): string | null {
  if (!me) return null;
  const n = me.user.name.trim().split(/\s+/)[0];
  if (n) return n;
  const local = me.user.email.split("@")[0] ?? "";
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : null;
}

const dateFmt = new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" });

/** ISO → "January 13, 2027". */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "" : dateFmt.format(t);
}
