"use client";

/**
 * The sidebar's foot (owner, 2026-12-15, with a screenshot of a chat app's account menu as the
 * reference): the person's avatar, name and plan below it. Resting the pointer on it (or clicking,
 * tapping, or Enter) opens a dark menu above it: who's signed in (to Account), Account and plan,
 * Settings, Upgrade on Free, and Log out. On the folded rail it is the avatar alone and the menu opens beside it.
 *
 * A hand-made menu rather than Radix's: it opens on hover without taking the keyboard's focus, and only
 * a click or the keyboard pins it open. Arrow keys move through it; Escape closes it and returns to the
 * button.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronRight, CircleUser, LogOut, Settings, Sparkles, type LucideIcon } from "lucide-react";
import { planWord, useMe } from "@/lib/account";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { withBase } from "@/lib/base-path";

const EASE = [0.22, 1, 0.36, 1] as const;
const OPEN_DELAY = 90;
const CLOSE_DELAY = 240;
const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-1 focus-visible:ring-offset-white";

type Mode = "hover" | "pinned";

export function AccountMenu({ rail, onNavigate }: { rail: boolean; onNavigate?: () => void }) {
  const me = useMe();
  const user = me.data?.user;
  const name = user ? user.name.trim() || user.email.split("@")[0] || "You" : "";
  const initials =
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join("") || "·";
  const plan = me.data ? planWord(me.data) : "";

  const [open, setOpen] = useState<Mode | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);
  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
  };
  const later = (fn: () => void, ms: number) => {
    clear();
    timer.current = window.setTimeout(fn, ms);
  };
  useEffect(() => clear, []);

  const close = useCallback((refocus = false) => {
    clear();
    setOpen(null);
    if (refocus) trigger.current?.focus();
  }, []);

  /* ----- Hover: opens after a beat, closes after a longer one so the pointer can cross the gap ----- */
  const enter = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (open) return clear();
    later(() => setOpen("hover"), OPEN_DELAY);
  };
  const leave = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (open === "pinned") return clear();
    later(() => setOpen(null), CLOSE_DELAY);
  };

  /** Click, tap, Enter or Space: pin it open (or close it when it's already pinned). */
  const pin = (focusFirst: boolean) => {
    clear();
    if (open === "pinned") return close();
    setOpen("pinned");
    if (focusFirst) window.setTimeout(() => items()[0]?.focus(), 30);
  };
  const items = () => Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  // A pinned menu closes on a click outside it, on Escape, or when the window loses focus.
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menu.current?.contains(t) || trigger.current?.contains(t)) return;
      close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    const away = () => close();
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key);
    window.addEventListener("blur", away);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("blur", away);
    };
  }, [open, close]);

  const onMenuKey = (e: React.KeyboardEvent) => {
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => list[(n + list.length) % list.length]?.focus();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      go(i + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      go(i - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      go(0);
    } else if (e.key === "End") {
      e.preventDefault();
      go(list.length - 1);
    } else if (e.key === "Tab") {
      close();
    }
  };

  const done = () => {
    close();
    onNavigate?.();
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={!!open}
        aria-controls={open ? "account-menu" : undefined}
        aria-label={rail ? `${name || "Account"}, ${plan}` : undefined}
        onPointerEnter={enter}
        onPointerLeave={leave}
        onClick={() => pin(false)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " " || e.key === "ArrowUp") {
            e.preventDefault();
            pin(true);
          }
        }}
        className={cn(
          "group relative flex h-14 w-full items-center overflow-hidden rounded-[14px] text-left transition-colors duration-200",
          open ? "bg-sand/80" : "hover:bg-sand/50",
          FOCUS,
        )}
      >
        <span className="relative grid w-11 shrink-0 place-items-center">
          <Avatar initials={initials} />
        </span>
        <motion.span
          initial={false}
          animate={{ opacity: rail ? 0 : 1 }}
          transition={{ duration: rail ? 0.12 : 0.25, delay: rail ? 0 : 0.08 }}
          className="relative min-w-0 flex-1 pr-3 leading-tight"
        >
          {user ? (
            <>
              <span className="block truncate text-[14.5px] font-medium text-foreground">{name}</span>
              <span className="mt-0.5 block truncate text-[12.5px] text-muted-foreground">
                <SwapText value={plan} />
              </span>
            </>
          ) : (
            <>
              <span aria-hidden className="block h-3.5 w-28 skeleton rounded-full bg-sand" />
              <span aria-hidden className="mt-1.5 block h-3 w-16 skeleton rounded-full bg-sand" />
            </>
          )}
        </motion.span>
      </button>

      <MenuPanel
        open={!!open}
        rail={rail}
        anchor={trigger}
        panel={menu}
        onPointerEnter={(e) => e.pointerType === "mouse" && clear()}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse" && open === "hover") later(() => setOpen(null), CLOSE_DELAY);
        }}
        onKeyDown={onMenuKey}
      >
        <Link
          href="/account"
          role="menuitem"
          tabIndex={-1}
          onClick={done}
          className="group/head flex items-center gap-3 rounded-[14px] bg-white/[0.06] px-3 py-2.5 outline-none transition-colors hover:bg-white/10 focus-visible:bg-white/10"
        >
          <Avatar initials={initials} />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[14.5px] font-medium text-white">
              {name || "Your account"}
            </span>
            <span className="mt-0.5 block truncate text-[12.5px] text-white/60">{user?.email ?? ""}</span>
          </span>
          <ChevronRight
            aria-hidden
            className="size-4 shrink-0 text-white/50 transition-transform duration-200 group-hover/head:translate-x-0.5"
          />
        </Link>

        <div className="mt-2 grid gap-0.5">
          {me.data?.usage.plan === "free" && <UpgradeItem onDone={done} />}
          <MenuLink href="/account" icon={CircleUser} onDone={done}>
            Account and plan
          </MenuLink>
          <MenuLink href="/settings" icon={Settings} onDone={done}>
            Settings
          </MenuLink>
        </div>

        <div className="mt-2">
          <LogOutItem />
        </div>
      </MenuPanel>
    </>
  );
}

/* ---------- Pieces ---------- */

function Avatar({ initials }: { initials: string }) {
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(140deg,#6f9dff,#2350ff)] text-[13px] font-semibold tracking-wide text-white shadow-[0_0_0_2px_rgb(255_255_255/0.14)]"
    >
      {initials}
    </span>
  );
}

const ITEM =
  "flex h-10 w-full items-center gap-3 rounded-[11px] px-3 text-left text-[14.5px] text-white/90 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:bg-white/10 focus-visible:text-white";

function MenuLink({
  href,
  icon: Icon,
  onDone,
  children,
}: {
  href: string;
  icon: LucideIcon;
  onDone: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} role="menuitem" tabIndex={-1} onClick={onDone} className={ITEM}>
      <Icon aria-hidden className="size-[18px] shrink-0 text-white/70" strokeWidth={1.75} />
      {children}
    </Link>
  );
}

function UpgradeItem({ onDone }: { onDone: () => void }) {
  const upgrade = useUpgrade();
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      onClick={() => {
        onDone();
        upgrade.open("upgrade", { from: "sidebar" });
      }}
      className={cn(ITEM, "text-white")}
    >
      <Sparkles aria-hidden className="size-[18px] shrink-0 text-[#9cc0ff]" strokeWidth={1.75} />
      Upgrade to Premium
    </button>
  );
}

function LogOutItem() {
  const qc = useQueryClient();
  const [state, setState] = useState<"idle" | "pending" | "error">("idle");
  const logOut = async () => {
    setState("pending");
    try {
      const res = await authClient.signOut();
      if (res.error) throw new Error(res.error.message);
      qc.clear();
      window.location.assign(withBase("/"));
    } catch {
      setState("error");
    }
  };
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      onClick={logOut}
      disabled={state === "pending"}
      className={ITEM}
    >
      <LogOut aria-hidden className="size-[18px] shrink-0 text-white/70" strokeWidth={1.75} />
      <SwapText
        value={
          state === "pending" ? "Logging out" : state === "error" ? "Couldn't log out. Try again" : "Log out"
        }
      />
    </button>
  );
}

/** The dark panel: above the button in the open sidebar, beside it on the rail. */
function MenuPanel({
  open,
  rail,
  anchor,
  panel,
  onPointerEnter,
  onPointerLeave,
  onKeyDown,
  children,
}: {
  open: boolean;
  rail: boolean;
  anchor: React.RefObject<HTMLButtonElement | null>;
  panel: React.RefObject<HTMLDivElement | null>;
  onPointerEnter: (e: React.PointerEvent) => void;
  onPointerLeave: (e: React.PointerEvent) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const [box, setBox] = useState<{ left: number; bottom: number; width: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = anchor.current?.getBoundingClientRect();
      if (!r) return;
      setBox(
        rail
          ? { left: r.right + 12, bottom: window.innerHeight - r.bottom, width: 280 }
          : { left: r.left, bottom: window.innerHeight - r.top + 8, width: Math.max(r.width, 248) },
      );
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, rail, anchor]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && box && (
        <motion.div
          ref={panel}
          id="account-menu"
          role="menu"
          aria-label="Account"
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
          onKeyDown={onKeyDown}
          initial={{ opacity: 0, y: reduce || rail ? 0 : 8, x: rail && !reduce ? -8 : 0, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
          exit={{
            opacity: 0,
            y: reduce || rail ? 0 : 6,
            x: rail && !reduce ? -6 : 0,
            scale: 0.98,
            transition: { duration: 0.14 },
          }}
          transition={{ duration: 0.22, ease: EASE }}
          style={{
            left: box.left,
            bottom: box.bottom,
            width: box.width,
            transformOrigin: rail ? "left bottom" : "center bottom",
          }}
          className="fixed z-[70] rounded-[20px] border border-white/12 bg-[linear-gradient(180deg,#132a6b,#0b1c4c)] p-2 text-white shadow-[0_28px_60px_-20px_rgb(2_8_30/0.75),0_2px_8px_rgb(2_8_30/0.35)]"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
