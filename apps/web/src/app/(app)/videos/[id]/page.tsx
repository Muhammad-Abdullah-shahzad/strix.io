import type { Metadata } from "next";
import { headers } from "next/headers";
import { sessionUser } from "@/lib/server/auth";
import { engineBase, internalKey } from "@/lib/server/engine";
import { VideoScreen } from "@/components/editor/video-screen";

type Props = { params: Promise<{ id: string }> };

/**
 * The video's title for the tab, read on the server straight from the engine as the signed-in user.
 * Null when signed out, when the engine is slow (1.5 s) or offline, or when the video isn't theirs.
 */
async function videoTitle(id: string): Promise<string | null> {
  try {
    const user = await sessionUser(await headers());
    if (!user) return null;
    const res = await fetch(`${engineBase()}/api/videos/${encodeURIComponent(id)}`, {
      headers: { accept: "application/json", "x-strix-user": user.id, "x-strix-internal": internalKey() },
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { summary?: { title?: unknown } } | null;
    const title = body?.summary?.title;
    return typeof title === "string" && title.trim() ? title.trim() : null;
  } catch {
    return null;
  }
}

/** The tab shows the video's title; if it can't be read, just "Video". */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: (await videoTitle(id)) ?? "Video" };
}

export default async function VideoPage({ params }: Props) {
  const { id } = await params;
  return <VideoScreen id={id} />;
}
