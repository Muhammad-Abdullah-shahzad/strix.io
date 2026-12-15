"use client";

/**
 * When an app screen throws while rendering, this takes its place inside the panel (the sidebar stays),
 * says so in plain words and offers to try again. Server errors arrive with only a digest, which is shown
 * as a reference that matches the server's log line; nothing else about the error reaches the page.
 */
import { useEffect } from "react";
import Link from "next/link";
import { PillButton } from "@/components/shell/panel";

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <div
      role="alert"
      className="mx-auto flex min-h-[60vh] max-w-[520px] flex-col items-center justify-center px-6 text-center"
    >
      <h1 className="font-display text-[26px] leading-tight font-semibold text-foreground">
        This screen hit a problem.
      </h1>
      <p className="mt-2 text-[15px] text-muted-foreground">
        Your videos and plans are safe. Try again, and if it keeps happening, restart Strix with{" "}
        <code>pnpm dev</code>.
      </p>
      <div className="mt-6 flex items-center gap-2">
        <PillButton onClick={retry}>Try again</PillButton>
        <Link
          href="/new"
          className="rounded-full px-4 py-2 text-[14px] font-medium text-orange-ink outline-none transition-colors hover:bg-orange-soft focus-visible:ring-2 focus-visible:ring-orange"
        >
          Go to New video
        </Link>
      </div>
      {digest && <p className="mt-5 text-[12.5px] text-muted-foreground">Reference {digest}</p>}
    </div>
  );
}
