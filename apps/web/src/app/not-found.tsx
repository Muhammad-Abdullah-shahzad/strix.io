import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

/** Any address that isn't a page: say so plainly and offer the two ways back. */
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6">
      <div className="max-w-[460px] text-center">
        <p className="text-[13px] font-semibold tracking-wide text-orange-ink">404</p>
        <h1 className="mt-2 font-display text-[30px] leading-tight font-semibold text-foreground">
          There&apos;s no page here.
        </h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          The link may be old, or the address has a typo.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2">
          <Link
            href="/new"
            className="rounded-full bg-orange px-5 py-2.5 text-[14.5px] font-semibold text-white outline-none transition-[filter] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2"
          >
            Make a video
          </Link>
          <Link
            href="/"
            className="rounded-full px-5 py-2.5 text-[14.5px] font-medium text-orange-ink outline-none transition-colors hover:bg-orange-soft focus-visible:ring-2 focus-visible:ring-orange"
          >
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
