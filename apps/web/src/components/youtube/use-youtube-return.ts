"use client";

/**
 * Coming back from Google: the engine returns the browser to the page that started "Connect YouTube"
 * with `?youtube=connected | error | limit` (and `reason`). This reads it once, takes it off the address
 * (history.replaceState, which Next keeps in sync, so there's no round trip to the server and Back
 * doesn't repeat it), refreshes the connection list, and on "limit" opens the upgrade popup. The caller
 * shows the result in place.
 */
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ytKeys } from "@/lib/youtube";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";

export type YouTubeReturn = { result: "connected" | "error" | "limit"; reason: string | null };

const RESULTS = new Set<YouTubeReturn["result"]>(["connected", "error", "limit"]);

export function useYouTubeReturn(from: string): YouTubeReturn | null {
  const params = useSearchParams();
  const qc = useQueryClient();
  const upgrade = useUpgrade();
  const [ret] = useState<YouTubeReturn | null>(() => {
    const result = params.get("youtube") as YouTubeReturn["result"] | null;
    return result && RESULTS.has(result) ? { result, reason: params.get("reason") } : null;
  });
  const handled = useRef(false);

  useEffect(() => {
    if (!ret || handled.current) return;
    handled.current = true;
    const url = new URL(window.location.href);
    url.searchParams.delete("youtube");
    url.searchParams.delete("reason");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    void qc.invalidateQueries({ queryKey: ytKeys.status });
    if (ret.result === "limit") upgrade.open("youtube-channel", { from });
  }, [ret, qc, upgrade, from]);

  return ret;
}
