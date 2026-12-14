"use client";

/**
 * The app's sidebar (phase-5.md §10), white with a hairline edge. From the top: the owl, "New video",
 * the four places, the last six videos with their state, then at the foot the plan, the engine's state,
 * Settings and the account. On a desktop it folds to a 72px icon rail (remembered); on a phone the same
 * content opens as a drawer (mobile-nav.tsx).
 *
 * Every row keeps its icon in the same 44px slot, so folding only slides the words away: nothing jumps.
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { PanelLeftClose, PanelLeftOpen, Plus, Settings, X, type LucideIcon } from "lucide-react";
import { PLANS, type VideoSummary } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { formatDate, planWord, useMe, videosLeft } from "@/lib/account";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { isJobActive } from "@/components/video-status-badge";
import { EngineDot, EngineWords, useEngineState } from "./engine-status";
import { PLACES, placeState } from "./nav";
import { StrixMark } from "./strix-mark";
import { useSidebarCollapsed } from "./use-sidebar";

export const SIDEBAR_WIDTH = { full: 264, rail: 72 } as const;

const SPRING = { type: "spring", stiffness: 460, damping: 38 } as const;
const FOLD = { type: "spring", stiffness: 320, damping: 36 } as const;
const EASE = [0.22, 1, 0.36, 1] as const;

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-1 focus-visible:ring-offset-white";

/* ---------- The desktop sidebar ---------- */

export function DesktopSidebar() {
  const [rail, setRail] = useSidebarCollapsed();
  // Reduced motion: the sidebar changes width at once (the words still fade).
  const reduce = useReducedMotion();
  return (
    <motion.aside
      aria-label="Sidebar"
      initial={{ opacity: 0, x: -14, width: rail ? SIDEBAR_WIDTH.rail : SIDEBAR_WIDTH.full }}
      animate={{ opacity: 1, x: 0, width: rail ? SIDEBAR_WIDTH.rail : SIDEBAR_WIDTH.full }}
      transition={{ width: reduce ? { duration: 0 } : FOLD, x: { duration: 0.45, ease: EASE }, opacity: { duration: 0.35 } }}
      className="relative z-20 hidden h-dvh shrink-0 overflow-hidden border-r border-border bg-white lg:block"
    >
      <LayoutGroup id="sidebar">
        <SidebarContent rail={rail} onToggle={() => setRail(!rail)} />
      </LayoutGroup>
    </motion.aside>
  );
}

/* ---------- The content (desktop and drawer) ---------- */

export function SidebarContent({
  rail = false,
  onToggle,
  onClose,
}: {
  rail?: boolean;
  /** Desktop: fold to the rail and back. */
  onToggle?: () => void;
  /** Drawer: close it. */
  onClose?: () => void;
}) {
  const pathname = usePathname();
  return (
    <div className="flex h-full w-full flex-col">
      <div className="px-[14px] pt-4">
        <Brand rail={rail} onToggle={onToggle} onClose={onClose} />
      </div>

      <div className="px-[14px] pt-4 pb-2">
        <NewVideo rail={rail} active={pathname === "/new"} />
      </div>

      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-[14px] pt-3 pb-5 [scrollbar-width:none]">
        <nav aria-label="Main">
          <ul className="grid grid-cols-1 gap-0.5">
            {PLACES.map((p) => (
              <li key={p.href}>
                <Item href={p.href} label={p.label} icon={p.icon} state={placeState(pathname, p.href)} rail={rail} />
              </li>
            ))}
          </ul>
        </nav>
        <AnimatePresence initial={false}>
          {!rail && (
            <motion.div
              key="recent"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.12, duration: 0.25 } }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              <Recent pathname={pathname} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="grid gap-1 border-t border-border/70 px-[14px] pt-3 pb-3.5">
        <AnimatePresence initial={false}>
          {!rail && (
            <motion.div
              key="plan"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto", transition: { height: FOLD, opacity: { delay: 0.1, duration: 0.25 } } }}
              exit={{ opacity: 0, height: 0, transition: { height: FOLD, opacity: { duration: 0.12 } } }}
              className="overflow-hidden"
            >
              <PlanCard />
            </motion.div>
          )}
        </AnimatePresence>
        <EngineRow rail={rail} />
        <Item href="/settings" label="Settings" icon={Settings} state={placeState(pathname, "/settings")} rail={rail} />
        <AccountRow rail={rail} active={placeState(pathname, "/account")} />
      </div>
    </div>
  );
}

/* ---------- Pieces ---------- */

/** Words beside an icon that fade away as the sidebar folds. */
function Words({ rail, children, className }: { rail: boolean; children: React.ReactNode; className?: string }) {
  return (
    <motion.span
      initial={false}
      animate={{ opacity: rail ? 0 : 1 }}
      transition={{ duration: rail ? 0.12 : 0.25, delay: rail ? 0 : 0.08 }}
      className={cn("relative min-w-0 truncate whitespace-nowrap", className)}
    >
      {children}
    </motion.span>
  );
}

/** On the rail, a label beside the icon on hover and focus (a light paper tip). */
function RailTip({ rail, label, children }: { rail: boolean; label: string; children: React.ReactElement }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip open={rail && open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function Brand({ rail, onToggle, onClose }: { rail: boolean; onToggle?: () => void; onClose?: () => void }) {
  return (
    <div className="relative flex h-11 items-center">
      <AnimatePresence mode="popLayout" initial={false}>
        {rail ? (
          // The rail: the owl is the way back out; it turns into the panel icon on hover and focus.
          <motion.div key="rail" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <RailTip rail label="Expand sidebar">
              <button
                type="button"
                onClick={onToggle}
                aria-label="Expand sidebar"
                aria-expanded={false}
                className={cn("group relative grid size-11 place-items-center rounded-[12px] transition-colors hover:bg-sand/70", FOCUS)}
              >
                <StrixMark className="size-7 transition-opacity duration-200 group-hover:opacity-0 group-focus-visible:opacity-0" />
                <PanelLeftOpen
                  aria-hidden
                  strokeWidth={1.75}
                  className="absolute size-[18px] text-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                />
              </button>
            </RailTip>
          </motion.div>
        ) : (
          <motion.div
            key="full"
            className="flex min-w-0 flex-1 items-center gap-1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <Link href="/home" aria-label="Strix, home" className={cn("flex h-11 min-w-0 flex-1 items-center rounded-[12px]", FOCUS)}>
              <span className="grid w-11 shrink-0 place-items-center">
                <StrixMark className="size-7" />
              </span>
              <span className="display text-[19px] leading-none">Strix</span>
            </Link>
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                data-drawer-close
                className={cn("grid size-10 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition-colors hover:bg-sand/70 hover:text-foreground", FOCUS)}
              >
                <X aria-hidden className="size-[18px]" strokeWidth={1.75} />
              </button>
            ) : onToggle ? (
              <button
                type="button"
                onClick={onToggle}
                aria-label="Collapse sidebar"
                aria-expanded
                title="Collapse sidebar"
                className={cn("grid size-10 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition-colors hover:bg-sand/70 hover:text-foreground", FOCUS)}
              >
                <PanelLeftClose aria-hidden className="size-[18px]" strokeWidth={1.75} />
              </button>
            ) : null}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NewVideo({ rail, active }: { rail: boolean; active: boolean }) {
  return (
    <RailTip rail={rail} label="New video">
      <Link
        href="/new"
        aria-current={active ? "page" : undefined}
        className={cn(
          "fire relative flex h-11 w-full items-center overflow-hidden rounded-[12px] text-[15px] font-semibold transition-[filter,transform] duration-200 hover:brightness-105 active:scale-[0.98]",
          "outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-white",
        )}
      >
        <span className="grid w-11 shrink-0 place-items-center">
          <Plus aria-hidden className="size-[18px]" strokeWidth={2.25} />
        </span>
        <Words rail={rail}>New video</Words>
      </Link>
    </RailTip>
  );
}

/** A place: its icon in the slot, its name, and the sliding pill when it's where you are. */
function Item({
  href,
  label,
  icon: Icon,
  state,
  rail,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  state: "page" | "section" | false;
  rail: boolean;
}) {
  const on = !!state;
  return (
    <RailTip rail={rail} label={label}>
      <Link
        href={href}
        aria-current={state === "page" ? "page" : state === "section" ? "true" : undefined}
        className={cn(
          "group relative flex h-10 w-full items-center overflow-hidden rounded-[10px] text-[14.5px] transition-colors duration-200",
          on ? "font-medium text-foreground" : "text-muted-foreground hover:bg-[#fbf4ec] hover:text-foreground",
          FOCUS,
        )}
      >
        {on && <motion.span layoutId="sidebar-pill" aria-hidden className="absolute inset-0 rounded-[10px] bg-sand/80" transition={SPRING} />}
        <span className="relative grid w-11 shrink-0 place-items-center">
          <Icon aria-hidden className={cn("size-[18px] transition-colors", on && "text-orange-ink")} strokeWidth={on ? 2 : 1.75} />
        </span>
        <Words rail={rail}>{label}</Words>
      </Link>
    </RailTip>
  );
}

/* ---------- Recent videos ---------- */

type Dot = "making" | "ready" | "failed" | "stopped";

function dotOf(v: VideoSummary): Dot {
  const job = isJobActive(v.job) ? v.job : null;
  if (v.status === "queued" || v.status === "generating" || (job && (job.kind === "generate" || job.kind === "duplicate"))) return "making";
  if (v.status === "failed") return "failed";
  if (v.status === "cancelled") return "stopped";
  return "ready";
}

const DOT_WORDS: Record<Dot, string> = {
  making: "being made",
  ready: "ready",
  failed: "didn't finish",
  stopped: "stopped",
};

function StatusDot({ dot }: { dot: Dot }) {
  const reduce = useReducedMotion();
  if (dot === "making") {
    return (
      <motion.span
        aria-hidden
        className="size-2 rounded-full bg-orange"
        animate={reduce ? { boxShadow: "0 0 0 2.5px rgba(237,114,7,.25)" } : { boxShadow: ["0 0 0 0 rgba(237,114,7,.55)", "0 0 0 6px rgba(237,114,7,0)"] }}
        transition={{ duration: 1.3, repeat: reduce ? 0 : Infinity }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "size-2 rounded-full",
        dot === "ready" ? "bg-ink" : dot === "failed" ? "bg-destructive" : "bg-transparent ring-[1.5px] ring-ink/35 ring-inset",
      )}
    />
  );
}

function Recent({ pathname }: { pathname: string }) {
  const videos = useQuery({ queryKey: qk.videos, queryFn: api.videos });
  const list = useMemo(
    () => (videos.data ?? []).slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 6),
    [videos.data],
  );

  // The engine is offline and nothing has loaded yet: the engine line at the foot says so.
  if (!videos.data && videos.isError) return null;

  return (
    <section aria-labelledby="sidebar-recent" className="mt-7">
      <h2 id="sidebar-recent" className="pb-1.5 pl-[13px] text-[12.5px] font-medium text-muted-foreground">
        Recent
      </h2>
      {videos.isPending ? (
        <div aria-hidden className="grid gap-2 py-1 pl-[13px]">
          {[78, 62, 70].map((w, i) => (
            <span key={i} className="block h-3.5 skeleton rounded-full bg-sand" style={{ width: `${w}%` }} />
          ))}
        </div>
      ) : list.length === 0 ? (
        <p className="py-1 pl-[13px] text-[13px] text-muted-foreground">Your videos show up here.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-px">
          <AnimatePresence initial={false}>
            {list.map((v) => {
              const href = `/videos/${encodeURIComponent(v.id)}`;
              const here = pathname === href;
              const dot = dotOf(v);
              return (
                <motion.li
                  key={v.id}
                  layout="position"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3, ease: EASE }}
                >
                  <Link
                    href={href}
                    aria-current={here ? "page" : undefined}
                    title={v.title}
                    className={cn(
                      "relative flex h-9 w-full items-center rounded-[9px] text-[13.5px] transition-colors duration-200",
                      here ? "bg-sand/60 text-foreground" : "text-foreground/85 hover:bg-[#fbf4ec] hover:text-foreground",
                      FOCUS,
                    )}
                  >
                    <span className="grid w-11 shrink-0 place-items-center">
                      <StatusDot dot={dot} />
                    </span>
                    <span className="min-w-0 truncate pr-2">{v.title}</span>
                    <span className="sr-only">, {DOT_WORDS[dot]}</span>
                  </Link>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}

/* ---------- The foot ---------- */

/** "Free, 2 left" with Upgrade and how much is used; or Premium and when it renews or ends. */
function PlanCard() {
  const me = useMe();
  const upgrade = useUpgrade();
  if (!me.data) return <div aria-hidden className="mb-2 h-[76px] skeleton rounded-[14px] bg-sand/60" />;
  const u = me.data.usage;
  const sub = me.data.subscription;
  const premium = u.plan === "premium";
  const left = videosLeft(u);
  const share = u.videosLimit ? Math.min(1, u.videosUsed / u.videosLimit) : 0;
  const ending = sub && (sub.status === "cancelling" || sub.status === "cancelled");

  return (
    <div className="mb-2 rounded-[14px] border border-border bg-[#fff8f1] px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2 text-[14px] font-medium text-foreground">
          {premium && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-orange" />}
          <SwapText value={planWord(me.data)} />
        </p>
        {!premium && (
          <button
            type="button"
            onClick={() => upgrade.open(left === 0 ? "video-limit" : "upgrade", { from: "sidebar" })}
            className="shrink-0 rounded-[6px] text-[13.5px] font-semibold text-orange-ink underline decoration-orange/40 underline-offset-[4px] outline-none transition-[text-decoration-color] hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange"
          >
            Upgrade
          </button>
        )}
      </div>
      {premium ? (
        sub ? (
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            {ending ? "Ends" : "Renews"} {formatDate(sub.periodEnd)}
          </p>
        ) : null
      ) : (
        <>
          <div
            className="relative mt-2.5 h-[4px] overflow-hidden rounded-full bg-sand"
            role="meter"
            aria-label="Free videos used"
            aria-valuemin={0}
            aria-valuemax={u.videosLimit ?? 0}
            aria-valuenow={u.videosUsed}
          >
            <motion.span
              className="fire-bar absolute inset-y-0 left-0 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(share * 100, u.videosUsed > 0 ? 4 : 0)}%` }}
              transition={{ type: "spring", stiffness: 200, damping: 30, delay: 0.2 }}
            />
          </div>
          <p className="mt-2 text-[12.5px] text-muted-foreground">Premium makes {PLANS.premium.limits.videos} a month.</p>
        </>
      )}
    </div>
  );
}

function EngineRow({ rail }: { rail: boolean }) {
  const state = useEngineState();
  return (
    <RailTip rail={rail} label={state.text}>
      <Link
        href="/settings"
        title={rail ? undefined : state.title || undefined}
        className={cn("flex h-8 w-full items-center overflow-hidden rounded-[9px] text-[13px] text-muted-foreground transition-colors hover:text-foreground", FOCUS)}
      >
        <span className="grid w-11 shrink-0 place-items-center">
          <EngineDot tone={state.tone} />
        </span>
        <motion.span
          initial={false}
          animate={{ opacity: rail ? 0 : 1 }}
          transition={{ duration: rail ? 0.12 : 0.25, delay: rail ? 0 : 0.08 }}
          className="flex min-w-0"
        >
          <EngineWords state={state} />
        </motion.span>
      </Link>
    </RailTip>
  );
}

function AccountRow({ rail, active }: { rail: boolean; active: "page" | "section" | false }) {
  const me = useMe();
  const user = me.data?.user;
  const name = user ? user.name.trim() || user.email.split("@")[0] || "You" : "";
  const initial = name.charAt(0).toUpperCase() || "·";
  return (
    <RailTip rail={rail} label="Account">
      <Link
        href="/account"
        aria-current={active === "page" ? "page" : undefined}
        aria-label={rail ? "Account" : undefined}
        className={cn(
          "group relative flex h-12 w-full items-center overflow-hidden rounded-[12px] transition-colors duration-200",
          !active && "hover:bg-[#fbf4ec]",
          FOCUS,
        )}
      >
        {active && <motion.span layoutId="sidebar-pill" aria-hidden className="absolute inset-0 rounded-[12px] bg-sand/80" transition={SPRING} />}
        <span className="relative grid w-11 shrink-0 place-items-center">
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-orange-soft text-[13.5px] font-semibold text-orange-ink">
            {initial}
          </span>
        </span>
        <motion.span
          initial={false}
          animate={{ opacity: rail ? 0 : 1 }}
          transition={{ duration: rail ? 0.12 : 0.25, delay: rail ? 0 : 0.08 }}
          className="relative min-w-0 flex-1 pr-2 leading-tight"
        >
          {user ? (
            <>
              <span className="block truncate text-[14px] font-medium text-foreground">{name}</span>
              <span className="mt-0.5 block truncate text-[12.5px] text-muted-foreground">{user.email}</span>
            </>
          ) : (
            <span aria-hidden className="block h-3.5 w-32 skeleton rounded-full bg-sand" />
          )}
        </motion.span>
      </Link>
    </RailTip>
  );
}
