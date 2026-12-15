"use client";

/**
 * The app frame (docs/decisions/phase-5.md §10, "App layout v4"): the sidebar on the left (it folds to a
 * 72px icon rail) on the landing's black dot-grid night with drifting stars, and the page in a white panel
 * inset from it, rounded, with its
 * own scroll and the orange light behind its top. Under 1024px the sidebar becomes a drawer behind a slim
 * top bar and the panel goes full-bleed.
 *
 * Also the account gate (phase-5.md §2): someone who hasn't finished onboarding goes to /onboarding (its
 * own full-screen frame, no sidebar), and the upgrade popup is mounted here for every screen.
 *
 * The frame is drawn once the page is hydrated: the sidebar's width comes from localStorage, so drawing it
 * on the server would flash the wrong width. The page itself waits for the account anyway.
 */
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MotionConfig, motion } from "motion/react";
import type { VideoSummary } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { AccountError, meKey, useMe } from "@/lib/account";
import { useGlobalEvents } from "@/lib/events";
import { UpgradeProvider } from "@/components/upgrade/upgrade-provider";
import { SplitFrame } from "@/components/auth/split-frame";
import { Drawer, TopBar } from "./mobile-nav";
import { pageTitle } from "./nav";
import { PageGlow } from "./page-glow";
import { Sky } from "@/components/landing/sky";
import { DesktopSidebar } from "./sidebar";
import { useHydrated } from "./use-sidebar";
import { appPath, withBase } from "@/lib/base-path";

/** Pages a person can open before finishing onboarding. */
const BEFORE_ONBOARDING = ["/onboarding", "/account"];

const EASE = [0.22, 1, 0.36, 1] as const;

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
    if (!unfinished || exempt) return;
    const topic = new URLSearchParams(window.location.search).get("topic");
    router.replace(topic ? `/onboarding?topic=${encodeURIComponent(topic)}` : "/onboarding");
  }, [unfinished, exempt, router]);
  useEffect(() => {
    if (signedOut)
      window.location.assign(
        withBase(
          `/login?next=${encodeURIComponent(appPath(window.location.pathname) + window.location.search)}`,
        ),
      );
  }, [signedOut]);

  return (
    <MotionConfig reducedMotion="user">
      <UpgradeProvider>
        {onboarding ? (
          // Onboarding keeps its own full-screen frame, no sidebar: the split screen of log-in and sign-up.
          <SplitFrame>{hold ? null : children}</SplitFrame>
        ) : (
          <Frame busy={busy} pathname={pathname}>
            {hold ? null : children}
          </Frame>
        )}
      </UpgradeProvider>
    </MotionConfig>
  );
}

function Frame({ busy, pathname, children }: { busy: boolean; pathname: string; children: React.ReactNode }) {
  const hydrated = useHydrated();
  const [drawer, setDrawer] = useState(false);
  const menuRef = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLElement>(null);
  const title = usePageTitle(pathname);

  // A new page starts at its top, and any navigation closes the phone menu.
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setDrawer(false);
  }
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [pathname]);

  // Growing past the phone layout closes the menu too.
  useEffect(() => {
    if (!drawer) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const onChange = () => wide.matches && setDrawer(false);
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, [drawer]);

  const closeDrawer = () => {
    setDrawer(false);
    requestAnimationFrame(() => menuRef.current?.focus());
  };

  if (!hydrated) return <div className="app-frame h-dvh" />;

  return (
    // --chrome-h: the height the frame takes from the viewport around the panel (top bar, or the insets
    // and borders), so a page can fill the panel exactly: min-h-[calc(100dvh-var(--chrome-h))].
    <div className="app-frame relative flex h-dvh overflow-hidden [--chrome-h:57px] lg:[--chrome-h:22px]">
      {/* Behind the sidebar on wide screens: the landing's drifting stars and pixel mesh (globals.css). */}
      <div aria-hidden className="app-sky">
        <Sky />
      </div>
      <a
        href="#main"
        className="ink fixed top-3 left-3 z-[60] -translate-y-20 rounded-full px-4 py-2 text-[14px] transition-transform focus:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
      >
        Skip to content
      </a>
      <DesktopSidebar />
      <div inert={drawer} className="flex min-w-0 flex-1 flex-col lg:p-2.5">
        <TopBar title={title} open={drawer} onOpen={() => setDrawer(true)} menuRef={menuRef} />
        <motion.main
          ref={scroller}
          id="main"
          tabIndex={-1}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.05 }}
          className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain bg-white outline-none lg:rounded-[20px] lg:border lg:border-border lg:border-[rgb(255_255_255/14%)] lg:shadow-[0_30px_80px_-30px_rgb(2_10_40/80%)]"
        >
          <PageGlow busy={busy} />
          <div className="relative">{children}</div>
        </motion.main>
      </div>
      <Drawer open={drawer} onClose={closeDrawer} />
    </div>
  );
}

/** The phone top bar's title: the place, or the video's own title on its page. */
function usePageTitle(pathname: string): string {
  const qc = useQueryClient();
  const videos = useQuery({ queryKey: qk.videos, queryFn: api.videos });
  const match = /^\/videos\/([^/]+)/.exec(pathname);
  if (match?.[1]) {
    const id = decodeURIComponent(match[1]);
    const fromList = videos.data?.find((v) => v.id === id)?.title;
    const fromDetail = qc.getQueryData<{ summary: VideoSummary }>(qk.video(id))?.summary.title;
    return fromList ?? fromDetail ?? "Video";
  }
  return pageTitle(pathname);
}

/**
 * Usage counts change when a video starts, fails or is cancelled. The library list stays live over SSE;
 * when its videos or their statuses change (not on every progress tick), the account is read again.
 */
function useUsageFollowsVideos() {
  const qc = useQueryClient();
  // One signature per watched query: the library list (statuses) and the queue (a video starting, ending
  // or failing; the list isn't loaded on a video's own page, but the queue is polled everywhere).
  const last = useRef<Record<string, string>>({});
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = qc.getQueryCache().subscribe((e) => {
      if (e.type !== "updated" || e.action.type !== "success") return;
      const key = e.query.queryKey[0];
      let signature: string;
      if (key === qk.videos[0]) {
        const list = e.query.state.data as VideoSummary[] | undefined;
        signature = (list ?? []).map((v) => `${v.id}:${v.status}`).join(",");
      } else if (key === qk.status[0]) {
        const queue = (
          e.query.state.data as { queue?: { running: string | null; queued: number } } | undefined
        )?.queue;
        signature = `${queue?.running ?? ""}:${queue?.queued ?? 0}`;
      } else return;
      const previous = last.current[key as string];
      last.current[key as string] = signature;
      if (previous === undefined || previous === signature) return;
      clearTimeout(timer);
      timer = setTimeout(() => void qc.invalidateQueries({ queryKey: meKey }), 400);
    });
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, [qc]);
}
