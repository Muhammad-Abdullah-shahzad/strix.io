"use client";

/**
 * The one upgrade popup (docs/decisions/phase-5.md §3, SPEC §11). Mounted once in the app shell.
 * Opens from `useUpgrade().open(reason)` before an action the plan doesn't cover, and on its own for
 * any 402 the engine answers (the global mutation error hook announces those, lib/paywall.ts).
 *
 * Offer → test checkout sheet → success, all inside one ember panel that changes shape in place.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { X } from "lucide-react";
import { PLANS, STYLE_INFO, type BillingInterval, type PaywallReason, type Style } from "@strix/shared";
import { formatDate, track, useConfirmCheckout, useMe, useStartCheckout } from "@/lib/account";
import { onPaywall } from "@/lib/paywall";
import { qk } from "@/lib/api";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { AnimatedNumber } from "@/components/new-video/controls";
import { AutoHeight } from "@/components/channels/auto-height";
import { StrixMark } from "@/components/shell/strix-mark";

export type UpgradeReason = PaywallReason | "upgrade";

export interface UpgradeOptions {
  /** The locked style, for "Low poly 3D is a Premium style". */
  style?: Style;
  /** Where it opened from, for the paywall_viewed event. */
  from?: string;
  /** Called once the person is on Premium (after the success moment). */
  onUpgraded?: () => void;
}

interface UpgradeApi {
  open: (reason: UpgradeReason, opts?: UpgradeOptions) => void;
  /** Straight to the test checkout for an interval (the account page's "Switch to yearly"). */
  checkout: (interval: BillingInterval, opts?: UpgradeOptions) => void;
}

const UpgradeContext = createContext<UpgradeApi | null>(null);

export function useUpgrade(): UpgradeApi {
  const ctx = useContext(UpgradeContext);
  if (!ctx) throw new Error("useUpgrade needs <UpgradeProvider> (the app shell mounts it)");
  return ctx;
}

type View = { kind: "offer" } | { kind: "checkout"; checkoutId: string } | { kind: "done" };

interface PopupState {
  open: boolean;
  reason: UpgradeReason;
  opts: UpgradeOptions;
  interval: BillingInterval;
  view: View;
  /** Bumped on each open, so a new open starts its entrance fresh. */
  key: number;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
const SOFT = { type: "spring", stiffness: 260, damping: 30 } as const;

export function UpgradeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<PopupState>({
    open: false,
    reason: "upgrade",
    opts: {},
    interval: "year",
    view: { kind: "offer" },
    key: 0,
  });
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const open = useCallback((reason: UpgradeReason, opts: UpgradeOptions = {}) => {
    setState((s) => ({
      open: true,
      reason,
      opts,
      interval: "year",
      view: { kind: "offer" },
      key: s.key + 1,
    }));
    track("paywall_viewed", { reason, style: opts.style ?? null, from: opts.from ?? pathRef.current });
  }, []);

  const [directCheckout, setDirectCheckout] = useState<BillingInterval | null>(null);
  const checkout = useCallback((interval: BillingInterval, opts: UpgradeOptions = {}) => {
    setState((s) => ({
      open: true,
      reason: "upgrade",
      opts,
      interval,
      view: { kind: "offer" },
      key: s.key + 1,
    }));
    setDirectCheckout(interval);
  }, []);

  // Any 402 from the engine opens the popup with its reason.
  useEffect(() => onPaywall((p) => open(p.reason, { style: p.style, from: "engine" })), [open]);

  const api = useMemo(() => ({ open, checkout }), [open, checkout]);

  return (
    <UpgradeContext.Provider value={api}>
      {children}
      <UpgradeDialog
        state={state}
        setState={setState}
        directCheckout={directCheckout}
        clearDirectCheckout={() => setDirectCheckout(null)}
      />
    </UpgradeContext.Provider>
  );
}

/* ---------- The popup ---------- */

/** Which Premium feature answers each reason (index into PLANS.premium.features). */
const FEATURE_FOR: Record<UpgradeReason, number | null> = {
  "video-limit": 0,
  "locked-style": 1,
  "channel-limit": 2,
  watermark: 3,
  "youtube-channel": 2,
  schedule: 4,
  upgrade: null,
};

function headline(
  reason: UpgradeReason,
  style: Style | undefined,
  freeLimit: number,
): { title: string; line: string } {
  switch (reason) {
    case "video-limit":
      return { title: `You've made your ${freeLimit} free videos`, line: "Premium makes 60 a month." };
    case "locked-style":
      return {
        title: style ? `${STYLE_INFO[style].label} is a Premium style` : "That's a Premium style",
        line: "Free includes Animated graphics and Cartoon story.",
      };
    case "watermark":
      return { title: "Free videos carry the Strix watermark", line: "Premium videos are yours alone." };
    case "channel-limit":
      return { title: "Free includes one channel", line: "Premium runs as many as you like." };
    case "youtube-channel":
      return { title: "Free posts to one YouTube channel", line: "Premium connects as many as you run." };
    case "schedule":
      return { title: "Scheduling is a Premium feature", line: "Free posts right away. Premium picks the moment." };
    case "upgrade":
      return { title: PLANS.premium.pitch.replace(/\.$/, ""), line: "Everything Strix can do, every month." };
  }
}

const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

function UpgradeDialog({
  state,
  setState,
  directCheckout,
  clearDirectCheckout,
}: {
  state: PopupState;
  setState: React.Dispatch<React.SetStateAction<PopupState>>;
  directCheckout: BillingInterval | null;
  clearDirectCheckout: () => void;
}) {
  const qc = useQueryClient();
  const me = useMe();
  const start = useStartCheckout();
  const confirm = useConfirmCheckout();
  const reduce = useReducedMotion();
  const [error, setError] = useState<string | null>(null);
  const doneTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(doneTimer.current), []);

  const { open, reason, opts, interval, view } = state;
  const plan = me.data?.usage.plan ?? "free";
  const freeLimit = PLANS.free.limits.videos ?? 3;
  // Premium at its monthly limit: nothing to upgrade to, just when it comes back.
  const premiumFull = plan === "premium" && reason === "video-limit" && view.kind === "offer";

  const close = useCallback(() => {
    clearTimeout(doneTimer.current);
    setState((s) => ({ ...s, open: false }));
  }, [setState]);

  const beginCheckout = useCallback(
    (iv: BillingInterval) => {
      setError(null);
      // The server records checkout_started (and subscription_started on confirm).
      start.mutate(iv, {
        onSuccess: (res) => {
          if (res.mode === "provider" && res.url) {
            window.location.assign(res.url);
            return;
          }
          setState((s) => ({ ...s, interval: iv, view: { kind: "checkout", checkoutId: res.checkoutId } }));
        },
        onError: (err) => setError(`Couldn't start the checkout. ${err.message}`),
      });
    },
    [setState, start],
  );

  // "Switch to yearly" and the like open straight into the checkout sheet.
  useEffect(() => {
    if (!directCheckout || !open) return;
    clearDirectCheckout();
    beginCheckout(directCheckout);
  }, [directCheckout, open, clearDirectCheckout, beginCheckout]);

  const confirmUpgrade = () => {
    if (view.kind !== "checkout") return;
    setError(null);
    confirm.mutate(view.checkoutId, {
      onSuccess: () => {
        setState((s) => ({ ...s, view: { kind: "done" } }));
        // Usage, styles and the watermark line read the account; the videos list may now allow more.
        void qc.invalidateQueries({ queryKey: qk.status });
        const onUpgraded = opts.onUpgraded;
        doneTimer.current = setTimeout(
          () => {
            setState((s) => ({ ...s, open: false }));
            onUpgraded?.();
          },
          reduce ? 1400 : 2000,
        );
      },
      onError: (err) => setError(`Couldn't confirm the test upgrade. ${err.message}`),
    });
  };

  const { title, line } = headline(reason, opts.style, freeLimit);
  const highlight = FEATURE_FOR[reason];
  const price = PLANS.premium.price[interval];
  const sending = start.isPending;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => (o ? null : close())}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[6px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: EASE }}
              />
            </DialogPrimitive.Overlay>
            <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4">
              <DialogPrimitive.Content
                asChild
                forceMount
                aria-describedby={undefined}
                // Focus starts on the main action, not the close button.
                onOpenAutoFocus={(e) => {
                  const target = document.querySelector<HTMLElement>("[data-upgrade-autofocus]");
                  if (!target) return;
                  e.preventDefault();
                  target.focus();
                }}
              >
                <motion.div
                  key={state.key}
                  initial={{ opacity: 0, y: 26, scale: 0.96, filter: "blur(10px)" }}
                  animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                  exit={{
                    opacity: 0,
                    y: 16,
                    scale: 0.97,
                    filter: "blur(6px)",
                    transition: { duration: 0.2, ease: EASE },
                  }}
                  transition={SOFT}
                  className="ember-edge pointer-events-auto relative w-full max-w-[600px] overflow-hidden rounded-[28px] bg-card shadow-[0_2px_6px_rgb(11_20_48/0.06),0_40px_100px_-30px_rgb(11_20_48/0.45)] outline-none"
                >
                  {/* A soft sunrise inside the panel; it warms on success. */}
                  <motion.div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%]"
                    style={{
                      background:
                        "radial-gradient(80% 75% at 50% 100%, rgba(237,114,7,.16), rgba(255,178,90,.10) 45%, rgba(255,255,255,0) 76%)",
                    }}
                    animate={{ opacity: view.kind === "done" ? 1 : view.kind === "checkout" ? 0.55 : 0.8 }}
                    transition={{ duration: 0.8, ease: EASE }}
                  />

                  {view.kind !== "done" && (
                    <DialogPrimitive.Close
                      className="absolute top-5 right-5 z-20 grid size-9 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-sand hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange"
                      aria-label="Close"
                    >
                      <X className="size-4" />
                    </DialogPrimitive.Close>
                  )}

                  <AutoHeight>
                    <AnimatePresence mode="popLayout" initial={false}>
                      {view.kind === "done" ? (
                        <Success key="done" />
                      ) : view.kind === "checkout" ? (
                        <motion.div
                          key="checkout"
                          initial={{ opacity: 0, y: 40 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 30 }}
                          transition={SOFT}
                          className="relative p-8 sm:p-10"
                        >
                          <DialogPrimitive.Title className="display fire-text pr-10 pb-1 text-[clamp(26px,3vw,32px)] leading-[1.08]">
                            Test checkout. No payment is taken.
                          </DialogPrimitive.Title>
                          <p className="mt-2 text-[15px] text-pretty text-muted-foreground">
                            Confirming moves this account to Premium straight away. There are no card details,
                            here or anywhere.
                          </p>
                          <dl className="mt-8 grid gap-0 text-[16px]">
                            {[
                              ["Plan", PLANS.premium.label],
                              ["Billing", interval === "year" ? "Yearly" : "Monthly"],
                              ["Price", `${usd(price)} ${interval === "year" ? "a year" : "a month"}`],
                            ].map(([k, v], i) => (
                              <motion.div
                                key={k}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.08 + i * 0.05, duration: 0.3, ease: EASE }}
                                className="flex items-baseline justify-between gap-6 border-t border-border/70 py-3.5 first:border-t-0"
                              >
                                <dt className="text-muted-foreground">{k}</dt>
                                <dd className="text-foreground">{v}</dd>
                              </motion.div>
                            ))}
                          </dl>
                          <ErrorLine message={error} />
                          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                            <motion.button
                              type="button"
                              onClick={confirmUpgrade}
                              disabled={confirm.isPending}
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.97 }}
                              transition={SPRING}
                              className="fire display h-14 rounded-[16px] px-8 text-[18px] outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-4 focus-visible:ring-offset-card disabled:opacity-80"
                            >
                              <SwapText value={confirm.isPending ? "Confirming" : "Confirm test upgrade"} />
                            </motion.button>
                            <button
                              type="button"
                              onClick={() => {
                                setError(null);
                                setState((s) => ({ ...s, view: { kind: "offer" } }));
                              }}
                              className="rounded-[8px] text-[15px] text-muted-foreground underline decoration-ink/20 underline-offset-[5px] outline-none transition-colors hover:text-foreground hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange"
                            >
                              Back
                            </button>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="offer"
                          initial={{ opacity: 0, y: -16 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -20 }}
                          transition={SOFT}
                          className="relative p-8 sm:p-10"
                        >
                          {premiumFull ? (
                            <PremiumFull
                              periodEnd={me.data?.usage.periodEnd ?? null}
                              limit={me.data?.usage.videosLimit ?? 60}
                              onClose={close}
                            />
                          ) : (
                            <>
                              <motion.p
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.05, duration: 0.4, ease: EASE }}
                                className="inline-flex h-6 items-center gap-1.5 rounded-full bg-ink px-2.5 text-[12px] font-medium text-on-ink"
                              >
                                <span aria-hidden className="size-[5px] rounded-full bg-orange" />
                                Strix Premium
                              </motion.p>
                              <DialogPrimitive.Title asChild>
                                <motion.h2
                                  initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
                                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                                  transition={{ delay: 0.08, duration: 0.5, ease: EASE }}
                                  className="display fire-text mt-3 pr-10 pb-1 text-[clamp(30px,3.6vw,40px)] leading-[1.04]"
                                >
                                  {title}
                                </motion.h2>
                              </DialogPrimitive.Title>
                              <motion.p
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.18, duration: 0.4 }}
                                className="mt-2 text-[16px] text-muted-foreground"
                              >
                                {line}
                              </motion.p>

                              <ul className="mt-7">
                                {PLANS.premium.features.map((f, i) => {
                                  const on = highlight === i;
                                  return (
                                    <motion.li
                                      key={f}
                                      initial={{ opacity: 0, x: -12 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      transition={{ delay: 0.2 + i * 0.05, duration: 0.35, ease: EASE }}
                                      className={cn(
                                        "relative border-t border-border/60 py-3 text-[17px] first:border-t-0",
                                        on ? "text-foreground" : "text-muted-foreground",
                                      )}
                                    >
                                      <span className="relative inline-block">
                                        {f}
                                        {on && (
                                          <motion.span
                                            aria-hidden
                                            className="fire-bar absolute inset-x-0 -bottom-1 h-[2px] origin-left rounded-full"
                                            initial={{ scaleX: 0 }}
                                            animate={{ scaleX: 1 }}
                                            transition={{ delay: 0.5, duration: 0.5, ease: EASE }}
                                          />
                                        )}
                                      </span>
                                    </motion.li>
                                  );
                                })}
                              </ul>

                              <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.4, duration: 0.45, ease: EASE }}
                                className="mt-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4"
                              >
                                <div>
                                  <div className="flex items-baseline gap-2">
                                    <span className="display text-[44px] leading-none text-foreground">
                                      $<AnimatedNumber value={price} />
                                    </span>
                                    <span className="text-[16px] text-muted-foreground">
                                      <SwapText value={interval === "year" ? "a year" : "a month"} />
                                    </span>
                                  </div>
                                  <p className="mt-1.5 text-[14px] text-muted-foreground">
                                    <SwapText
                                      value={
                                        interval === "year"
                                          ? `About ${usd(Math.round(PLANS.premium.price.year / 12))} a month, billed yearly`
                                          : "Billed monthly, cancel any time"
                                      }
                                    />
                                  </p>
                                </div>
                                <IntervalSwitch
                                  value={interval}
                                  onChange={(iv) => setState((s) => ({ ...s, interval: iv }))}
                                />
                              </motion.div>

                              <ErrorLine message={error} />

                              <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.5, duration: 0.45, ease: EASE }}
                                className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3"
                              >
                                <motion.button
                                  type="button"
                                  onClick={() => beginCheckout(interval)}
                                  disabled={sending}
                                  whileHover={{ scale: 1.02 }}
                                  whileTap={{ scale: 0.97 }}
                                  transition={SPRING}
                                  className="fire display h-14 min-w-[180px] rounded-[16px] px-9 text-[19px] outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-4 focus-visible:ring-offset-card disabled:opacity-80"
                                  data-upgrade-autofocus
                                >
                                  <SwapText value={sending ? "Opening checkout" : "Upgrade"} />
                                </motion.button>
                                <DialogPrimitive.Close className="rounded-[8px] text-[15px] text-muted-foreground underline decoration-ink/20 underline-offset-[5px] outline-none transition-colors hover:text-foreground hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange">
                                  Not now
                                </DialogPrimitive.Close>
                              </motion.div>
                            </>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </AutoHeight>
                </motion.div>
              </DialogPrimitive.Content>
            </div>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}

/** Yearly first, with its two free months; a white pill slides between the two. */
function IntervalSwitch({
  value,
  onChange,
}: {
  value: BillingInterval;
  onChange: (v: BillingInterval) => void;
}) {
  const options: Array<{ v: BillingInterval; label: string; note?: string }> = [
    { v: "year", label: "Yearly", note: "2 months free" },
    { v: "month", label: "Monthly" },
  ];
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  return (
    <div
      role="radiogroup"
      aria-label="Billing"
      className="inline-flex gap-1 rounded-[14px] bg-sand/70 p-1"
      onKeyDown={(e) => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
        e.preventDefault();
        const next = value === "year" ? "month" : "year";
        onChange(next);
        refs.current[next === "year" ? 0 : 1]?.focus();
      }}
    >
      {options.map((o, i) => {
        const on = o.v === value;
        return (
          <button
            key={o.v}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.v)}
            className="group relative flex h-10 items-center gap-2 rounded-[10px] px-3.5 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-orange"
          >
            {on && (
              <motion.span
                layoutId="upgrade-interval"
                className="absolute inset-0 rounded-[10px] bg-card shadow-card ring-1 ring-orange/35"
                transition={SPRING}
              />
            )}
            <span
              className={cn(
                "relative transition-colors",
                on ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
              )}
            >
              {o.label}
            </span>
            {o.note && <span className="relative text-[12px] text-orange-ink">{o.note}</span>}
          </button>
        );
      })}
    </div>
  );
}

function ErrorLine({ message }: { message: string | null }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.p
          role="alert"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.22, ease: EASE }}
          className="overflow-clip pt-4 text-[14px] text-pretty text-destructive"
        >
          {message}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

/** The moment it works: the owl, a warm burst of orange light, one line. Then the popup closes itself. */
function Success() {
  return (
    <motion.div
      key="done"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="relative grid place-items-center px-8 py-16 text-center sm:px-10"
      role="status"
      aria-live="polite"
    >
      <motion.span
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 size-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, rgba(237,114,7,.30), rgba(255,178,90,.14) 55%, rgba(255,255,255,0))",
        }}
        initial={{ scale: 0.2, opacity: 0 }}
        animate={{ scale: [0.2, 1.25, 1], opacity: [0, 1, 0.55] }}
        transition={{ duration: 1.1, ease: EASE, times: [0, 0.55, 1] }}
      />
      <motion.span
        initial={{ scale: 0.6, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
        className="relative"
      >
        <StrixMark className="size-16" />
      </motion.span>
      <DialogPrimitive.Title asChild>
        <motion.h2
          initial={{ opacity: 0, y: 14, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ delay: 0.25, duration: 0.55, ease: EASE }}
          className="display fire-text relative mt-6 pb-1 text-[clamp(34px,4vw,46px)] leading-[1.02]"
        >
          You&apos;re on Premium
        </motion.h2>
      </DialogPrimitive.Title>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.45, duration: 0.4 }}
        className="relative mt-3 text-[16px] text-muted-foreground"
      >
        Every style is open, and new videos carry no watermark.
      </motion.p>
    </motion.div>
  );
}

/** Premium at its monthly limit: no upgrade to offer, only when more videos arrive. */
function PremiumFull({
  periodEnd,
  limit,
  onClose,
}: {
  periodEnd: string | null;
  limit: number;
  onClose: () => void;
}) {
  return (
    <>
      <DialogPrimitive.Title className="display fire-text pr-10 pb-1 text-[clamp(30px,3.6vw,40px)] leading-[1.04]">
        You&apos;ve made your {limit} videos this month
      </DialogPrimitive.Title>
      <p className="mt-2 text-[16px] text-muted-foreground">
        {periodEnd
          ? `More arrive on ${formatDate(periodEnd)}.`
          : "More arrive when your billing month turns over."}{" "}
        Edits to finished videos stay free.
      </p>
      <button
        type="button"
        onClick={onClose}
        className="ink mt-8 h-12 rounded-full px-6 text-[15px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2"
      >
        Got it
      </button>
    </>
  );
}
