"use client";

/**
 * The sidebar's remembered shape (full, or the 72px icon rail), kept in localStorage, plus a flag for
 * "this is the browser, after hydration". Both read through useSyncExternalStore, so the server render
 * and the first client render agree (the shell draws its frame only once hydrated; see app-shell.tsx).
 */
import { useCallback, useSyncExternalStore } from "react";

const KEY = "strix:sidebar";
const EVENT = "strix:sidebar";

/** This page's choice, so it holds even where storage is unavailable; another tab's choice clears it. */
let chosen: boolean | null = null;

function subscribe(onChange: () => void): () => void {
  const fromOtherTab = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    chosen = null;
    onChange();
  };
  window.addEventListener("storage", fromOtherTab);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", fromOtherTab);
    window.removeEventListener(EVENT, onChange);
  };
}

function read(): boolean {
  if (chosen !== null) return chosen;
  try {
    return window.localStorage.getItem(KEY) === "rail";
  } catch {
    return false;
  }
}

/** [collapsed to the rail, set it]. Server and hydration render: full. */
export function useSidebarCollapsed(): [boolean, (collapsed: boolean) => void] {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);
  const set = useCallback((next: boolean) => {
    chosen = next;
    try {
      window.localStorage.setItem(KEY, next ? "rail" : "full");
    } catch {
      // Private mode or storage full: it still changes for this page (`chosen`).
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [collapsed, set];
}

const noop = () => () => {};

/** False on the server and during hydration, true afterwards. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
