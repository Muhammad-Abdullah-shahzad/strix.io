/** A same-site path to go to after signing in (`?next=`), never another origin. */
export function safeNext(next: string | null | undefined, fallback = "/new"): string {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.startsWith("/\\") ||
    /[\r\n]/.test(next)
  )
    return fallback;
  return next;
}
