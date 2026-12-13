import type { Metadata } from "next";
import { api } from "@/lib/api";
import { VideoScreen } from "@/components/editor/video-screen";

type Props = { params: Promise<{ id: string }> };

/** The tab shows the video's title; if the engine is slow or offline, just "Video". */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500));
  const detail = await Promise.race([api.video(id).catch(() => null), timeout]);
  return { title: detail?.summary.title ?? "Video" };
}

export default async function VideoPage({ params }: Props) {
  const { id } = await params;
  return <VideoScreen id={id} />;
}
