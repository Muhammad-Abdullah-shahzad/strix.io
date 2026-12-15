/**
 * Where the app is mounted. Empty on this computer; "/strix" when hosted under a path (NEXT_PUBLIC_BASE_PATH,
 * the same value next.config.ts gives Next's basePath). Next adds it to <Link>, the router and redirect();
 * everything that builds a URL by hand (fetch, <img>, <video>, window.location) goes through withBase.
 */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");

/** A root-relative path ("/api/me") as the browser must request it. Absolute URLs pass through. */
export function withBase(path: string): string {
  return path.startsWith("/") && !path.startsWith("//") ? `${BASE_PATH}${path}` : path;
}

/** The current page as the app's own routes see it (without the mount path), for `?next=` links. */
export function appPath(pathname: string): string {
  if (!BASE_PATH) return pathname;
  if (pathname === BASE_PATH) return "/";
  return pathname.startsWith(`${BASE_PATH}/`) ? pathname.slice(BASE_PATH.length) : pathname;
}
