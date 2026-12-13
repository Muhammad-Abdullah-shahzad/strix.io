"use client";

/**
 * The app frame: no sidebar, no header. Each screen owns the whole canvas; navigation is a small
 * floating dock at the bottom, with the engine's live state and the plan at its end. The ember light
 * behind everything burns brighter while a video is being made.
 *
 * Also the account gate (docs/decisions/phase-5.md §2): someone who hasn't finished onboarding goes to
 * /onboarding (full screen, no dock), and the upgrade popup is mounted here for every screen.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import type { VideoSummary } from "@strix/shared";
import { api, ApiRequestError, qk } from "@/lib/api";
import { AccountError, meKey, planWord, useMe, videosLeft } from "@/lib/account";
import { useGlobalEvents } from "@/lib/events";
import { cn } from "@/lib/utils";
import ShinyText from "@/components/reactbits/ShinyText";
import { UpgradeProvider } from "@/components/upgrade/upgrade-provider";
import { EmberField } from "./ember-field";
import { StrixMark } from "./strix-mark";

/** Pages a person can open before finishing onboarding. */
const BEFORE_ONBOARDING = ["/onboarding", "/account"];

const NAV = [
  { href: "/home", label: "Home" },
  { href: "/new", label: "Make" },
  { href: "/library", label: "Library" },
  { href: "/channels", label: "Channels" },
  { href: "/settings", label: "Settings" },
] as const;

const SPRING = { type: "spring", stiffness: 460, damping: 36 } as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  useGlobalEvents();
  useUsageFollowsVideos();
  const pathname = usePathname();
  const router = useRouter();
  const status = useQuery({ queryKey: qk.status, queryFn: api.status, refetchInterval: 15_000 });
  const me = useMe();
  const busy = !!status.data?.queue.running;

  const onboarding = pathname === "/onboarding";
  const exempt = BEFORE_ONBOARDING.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const unfinished = !!me.data && me.data.user.onboardingStep !== "done";
  const signedOut = me.error instanceof AccountError && me.error.status === 401;
  // Hold the page until we know where this person belongs (a moment; the account is local).
  const hold = me.isPending || signedOut || (unfinished && !exempt);

  useEffect(() => {
    if (unfinished && !exempt) router.replace("/onboarding");
  }, [unfinished, exempt, router]);
  useEffect(() => {
    if (signedOut) window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }, [signedOut]);

  return (
    <MotionConfig reducedMotion="user">
      <UpgradeProvider>
        <div className="relative min-h-dvh">
          <EmberField heat={busy ? 1 : onboarding ? 0.7 : 0.45} />
          <main className={cn("relative z-10 min-h-dvh", !onboarding && "pb-36")}>{hold ? null : children}</main>
          <AnimatePresence>{!onboarding && !hold && <Dock key="dock" />}</AnimatePresence>
        </div>
      </UpgradeProvider>
    </MotionConfig>
  );
}

/**
 * Usage counts change when a video starts, fails or is cancelled. The library list stays live over SSE;
 * when its videos or their statuses change (not on every progress tick), the account is read again.
 */
function useUsageFollowsVideos() {
  const qc = useQueryClient();
  const last = useRef<string | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = qc.getQueryCache().subscribe((e) => {
      if (e.type !== "updated" || e.query.queryKey[0] !== qk.videos[0] || e.action.type !== "success") return;
      const list = e.query.state.data as VideoSummary[] | undefined;
      const signature = (list ?? []).map((v) => `${v.id}:${v.status}`).join(",");
      if (last.current === null) {
        last.current = signature;
        return;
      }
      if (signature === last.current) return;
      last.current = signature;
      clearTimeout(timer);
      timer = setTimeout(() => void qc.invalidateQueries({ queryKey: meKey }), 400);
    });
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, [qc]);
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/home") return pathname === "/home";
  return pathname === href || pathname.startsWith(`${href}/`) || (href === "/library" && pathname.startsWith("/videos/"));
}

function Dock() {
  const pathname = usePathname();
  const [hover, setHover] = useState<string | null>(null);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
      <motion.nav
        aria-label="Main"
        initial={{ y: 90, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 90, opacity: 0 }}
        transition={{ delay: 0.15, type: "spring", stiffness: 220, damping: 26 }}
        onMouseLeave={() => setHover(null)}
        className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-[rgba(28,21,18,.86)] p-1.5 shadow-[0_18px_50px_-12px_rgba(0,0,0,.8),0_0_0_1px_rgba(255,160,100,.16),0_0_40px_-10px_rgba(255,77,26,.35)] backdrop-blur-xl"
      >
        <Link href="/home" className="flex shrink-0 items-center gap-2 rounded-full py-1 pr-3 pl-2.5" aria-label="Strix, home">
          <StrixMark className="size-[26px]" />
          <span className="display hidden text-[16px] sm:inline">Strix</span>
        </Link>
        {NAV.map((n) => {
          const active = isActive(pathname, n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active ? "page" : undefined}
              onMouseEnter={() => setHover(n.href)}
              onFocus={() => setHover(n.href)}
              className="relative flex h-10 shrink-0 items-center rounded-full px-4 text-[14px]"
            >
              {hover === n.href && <motion.span layoutId="dock-hover" className="absolute inset-0 rounded-full bg-raised" transition={SPRING} />}
              <span className={cn("relative transition-colors duration-200", active ? "text-foreground" : "text-muted-foreground")}>{n.label}</span>
              {active && (
                <motion.span
                  layoutId="dock-active"
                  className="absolute bottom-[5px] left-1/2 -ml-2.5 h-[2px] w-5 rounded-full bg-ember shadow-[0_0_10px_2px_rgba(255,77,26,.7)]"
                  transition={SPRING}
                />
              )}
            </Link>
          );
        })}
        <span className="mx-1 h-6 w-px shrink-0 bg-border" aria-hidden />
        <EngineStatus />
        <PlanStatus active={isActive(pathname, "/account")} />
      </motion.nav>
    </div>
  );
}

/** End of the dock: which AI is in use and what the engine is doing, or that it's offline. */
function EngineStatus() {
  const status = useQuery({ queryKey: qk.status, queryFn: api.status, refetchInterval: 15_000 });

  let tone: "idle" | "busy" | "down" = "idle";
  let text = "Connecting";
  let title = "";
  if (status.isError) {
    tone = "down";
    const offline = status.error instanceof ApiRequestError && status.error.offline;
    text = offline ? "Engine offline" : "Engine error";
    title = offline ? "Start everything with pnpm dev, then reload." : status.error.message;
  } else if (status.data) {
    const { harness, queue } = status.data;
    title = harness.label;
    if (queue.running) {
      tone = "busy";
      text = queue.queued ? `Making a video, ${queue.queued} waiting` : "Making a video";
    } else {
      text = harness.installed && harness.loggedIn !== false ? `Ready on ${harness.label}` : `${harness.label} needs setup`;
    }
  }

  return (
    <Link href="/settings" title={title} className="flex shrink-0 items-center gap-2 rounded-full py-2 pr-4 pl-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
      <motion.span
        className="size-2 rounded-full"
        animate={{
          backgroundColor: tone === "busy" ? "#FFC24B" : tone === "down" ? "#FF3B5C" : "#FF8A2B",
          boxShadow:
            tone === "busy"
              ? ["0 0 0 0 rgba(255,194,75,.7)", "0 0 0 7px rgba(255,194,75,0)"]
              : tone === "idle"
                ? "0 0 8px 1px rgba(255,138,43,.6)"
                : "0 0 0 0 rgba(0,0,0,0)",
        }}
        transition={{ duration: 1.2, repeat: tone === "busy" ? Infinity : 0 }}
      />
      <span className="relative hidden overflow-hidden md:inline-grid">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={text}
            className="whitespace-nowrap"
            initial={{ y: "90%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "-90%", opacity: 0 }}
            transition={SPRING}
          >
            {tone === "busy" ? (
              // React Bits ShinyText: a slow ember shine runs through the words while a video is being made.
              <ShinyText text={text} color="#D9C3B4" shineColor="#FFC24B" speed={2.6} glow={0.35} />
            ) : (
              text
            )}
          </motion.span>
        </AnimatePresence>
      </span>
    </Link>
  );
}

/** The plan, quietly, at the very end: "Free, 2 left" or "Premium". Opens the account page. */
function PlanStatus({ active }: { active: boolean }) {
  const me = useMe();
  if (!me.data) return null;
  const word = planWord(me.data);
  const premium = me.data.usage.plan === "premium";
  const low = !premium && (videosLeft(me.data.usage) ?? 1) <= 1;
  return (
    <motion.span
      initial={{ opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 34 }}
      className="shrink-0"
    >
      <Link
        href="/account"
        aria-current={active ? "page" : undefined}
        title="Your plan and account"
        className={cn(
          "relative mr-0.5 flex h-9 items-center rounded-full px-3.5 text-[13px] ring-1 transition-[color,box-shadow] duration-200",
          active ? "ring-flame/50 text-foreground" : "ring-border text-muted-foreground hover:text-foreground hover:ring-flame/40",
        )}
      >
        <span className={cn("relative inline-grid overflow-hidden", premium && "fire-text", low && "text-flame")}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={word}
              className="whitespace-nowrap"
              initial={{ y: "90%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "-90%", opacity: 0 }}
              transition={SPRING}
            >
              {word}
            </motion.span>
          </AnimatePresence>
        </span>
      </Link>
    </motion.span>
  );
}
