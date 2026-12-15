/**
 * The app's places, for the sidebar, the phone drawer and the phone's top bar (phase-5.md §10).
 */
import { CalendarDays, ChartColumn, GalleryVerticalEnd, Tv, type LucideIcon } from "lucide-react";

export interface Place {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Under "New video", in this order (owner, 2026-12-15): Library, Calendar, Channels, then Analytics last. */
export const PLACES: readonly Place[] = [
  { href: "/library", label: "Library", icon: GalleryVerticalEnd },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/channels", label: "Channels", icon: Tv },
  { href: "/analytics", label: "Analytics", icon: ChartColumn },
];

/**
 * How a link relates to the current page: "page" when it is the page, "section" when the page sits
 * under it (a video's page is under Library), else false.
 */
export function placeState(pathname: string, href: string): "page" | "section" | false {
  if (pathname === href) return "page";
  if (pathname.startsWith(`${href}/`)) return "section";
  if (href === "/library" && pathname.startsWith("/videos/")) return "section";
  return false;
}

const TITLES: Array<[string, string]> = [
  ["/analytics", "Analytics"],
  ["/library", "Library"],
  ["/videos/", "Video"],
  ["/calendar", "Calendar"],
  ["/channels", "Channels"],
  ["/settings", "Settings"],
  ["/account", "Account"],
  ["/new", "New video"],
];

/** The title the phone's top bar shows for a page. */
export function pageTitle(pathname: string): string {
  for (const [prefix, title] of TITLES) {
    if (pathname === prefix || pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`))
      return title;
  }
  return "Strix";
}
