"use client";

/**
 * Phones and tablets (under 1024px, phase-5.md §10): a slim top bar with the owl, the page's title and a
 * menu button; the menu is the sidebar, sliding in from the left over a soft scrim. Focus stays inside
 * it while it's open; Escape, the scrim, the close button and any navigation close it, and focus goes
 * back to the menu button.
 */
import { useEffect, useRef } from "react";
import Link from "next/link";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { Menu } from "lucide-react";
import { SidebarContent } from "./sidebar";
import { StrixMark } from "./strix-mark";

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-orange";

export function TopBar({
  title,
  open,
  onOpen,
  menuRef,
}: {
  title: string;
  open: boolean;
  onOpen: () => void;
  menuRef: React.RefObject<HTMLButtonElement | null>;
}) {
  return (
    <motion.header
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-30 flex h-14 shrink-0 items-center gap-1 border-b border-border bg-white px-2 lg:hidden"
    >
      <Link
        href="/new"
        aria-label="Strix, new video"
        className={`grid size-11 shrink-0 place-items-center rounded-[12px] ${FOCUS}`}
      >
        <StrixMark className="size-7" />
      </Link>
      {/* The page's title rolls to the next one; a long video title ends in an ellipsis. */}
      <p className="display grid min-w-0 flex-1 overflow-hidden text-[17px] leading-[1.35]">
        <AnimatePresence initial={false}>
          <motion.span
            key={title}
            className="col-start-1 row-start-1 truncate"
            initial={{ y: "90%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "-90%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
          >
            {title}
          </motion.span>
        </AnimatePresence>
      </p>
      <button
        ref={menuRef}
        type="button"
        onClick={onOpen}
        aria-label="Open menu"
        aria-expanded={open}
        aria-controls="app-drawer"
        className={`grid size-11 shrink-0 place-items-center rounded-[12px] text-foreground transition-colors hover:bg-sand/70 ${FOCUS}`}
      >
        <Menu aria-hidden className="size-[22px]" strokeWidth={1.75} />
      </button>
    </motion.header>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);

  // Opening puts focus on the close button.
  useEffect(() => {
    if (!open) return;
    const t = requestAnimationFrame(() =>
      panel.current?.querySelector<HTMLElement>("[data-drawer-close]")?.focus(),
    );
    return () => cancelAnimationFrame(t);
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !panel.current) return;
    const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (el) => el.offsetParent !== null,
    );
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div key="drawer" className="fixed inset-0 z-50 lg:hidden">
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-[rgb(11_20_48/0.28)] backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />
          <motion.div
            ref={panel}
            id="app-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            onKeyDown={onKeyDown}
            initial={{ x: "-100%", opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "-100%", opacity: 0.6 }}
            transition={{ type: "spring", stiffness: 380, damping: 40 }}
            className="absolute inset-y-0 left-0 w-[min(300px,86vw)] border-r border-border bg-white shadow-lift"
          >
            <LayoutGroup id="drawer">
              <SidebarContent onClose={onClose} />
            </LayoutGroup>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
