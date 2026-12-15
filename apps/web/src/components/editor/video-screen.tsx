"use client";

/**
 * /videos/[id]: the progress view while a video is first being made (or failed before it had a file),
 * the editor once there is a video, and a friendly empty state if the id doesn't exist.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { api, ApiRequestError, qk } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ProgressView } from "@/components/progress/progress-view";
import { Editor } from "./editor";
import { EASE } from "./feedback";
import { useLiveJob } from "./use-live-job";
import { errorText } from "./video-utils";

export function VideoScreen({ id }: { id: string }) {
  const detail = useQuery({ queryKey: qk.video(id), queryFn: () => api.video(id) });
  const live = useLiveJob(id, detail.data?.summary.job);

  // Keep showing what we have if a refetch fails (the engine restarting, say); the shell shows it's offline.
  const data = detail.data;
  const hasVideo = !!data?.files.video;

  // A video finished while we watched it being made: hold the progress view's "ready" moment
  // a little before the editor takes over. Opening a finished video goes straight to the editor.
  const [sawProgress, setSawProgress] = useState(false);
  const [released, setReleased] = useState(false);
  if (data && !hasVideo && !sawProgress) setSawProgress(true);
  const holding = hasVideo && sawProgress && !released;
  useEffect(() => {
    if (!holding) return;
    const t = setTimeout(() => setReleased(true), 1400);
    return () => clearTimeout(t);
  }, [holding]);

  let view: string;
  let body: React.ReactNode;
  if (data && hasVideo && !holding) {
    view = "editor";
    body = <Editor detail={data} active={live.active} onJob={live.track} />;
  } else if (data) {
    // Never finished: the progress view shows the steps, or the error and "Try again".
    view = "progress";
    body = (
      <div className="w-full px-6 pt-8 pb-16 sm:px-10">
        <BackLink />
        <ProgressView id={id} className="mt-4" />
      </div>
    );
  } else if (detail.isPending) {
    view = "loading";
    body = <EditorSkeleton />;
  } else if (detail.error instanceof ApiRequestError && detail.error.status === 404) {
    view = "missing";
    body = <NotFound />;
  } else {
    view = "error";
    body = (
      <LoadError
        message={errorText(detail.error)}
        retrying={detail.isFetching}
        onRetry={() => void detail.refetch()}
      />
    );
  }

  // The progress view hands over to the editor (and loading to content) with a cross-fade.
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE }}
        >
          {body}
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}

function BackLink({ className }: { className?: string }) {
  return (
    <Link
      href="/library"
      className={cn(
        "-ml-1 rounded-[6px] px-1 text-[14px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      Library
    </Link>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full px-6 pt-8 pb-16 sm:px-10">
      <BackLink />
      <div className="flex min-h-[60dvh] max-w-[620px] flex-col justify-center">{children}</div>
    </div>
  );
}

function NotFound() {
  return (
    <Centered>
      <h1 className="display pb-1 text-[clamp(30px,3.3vw,42px)] leading-[1.06]">
        This video isn&apos;t here.
      </h1>
      <p className="mt-3 text-[17px] text-pretty text-muted-foreground">
        It may have been deleted, or the link is wrong. Everything you&apos;ve made is in the library.
      </p>
      <div className="mt-8">
        <Button asChild className="h-12 rounded-[14px] px-6 text-[16px]">
          <Link href="/library">Go to the library</Link>
        </Button>
      </div>
    </Centered>
  );
}

function LoadError({
  message,
  onRetry,
  retrying,
}: {
  message: string;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <Centered>
      <div role="alert">
        <h1 className="display text-[clamp(30px,3.3vw,42px)] leading-[1.06]">
          Couldn&apos;t load this video.
        </h1>
        <p className="mt-3 text-[16px] text-pretty text-muted-foreground">{message}</p>
        <Button
          variant="outline"
          className="mt-7 h-11 rounded-[14px] px-5"
          onClick={onRetry}
          disabled={retrying}
        >
          {retrying ? "Trying again" : "Try again"}
        </Button>
      </div>
    </Centered>
  );
}

function EditorSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the video" className="w-full px-6 sm:px-10">
      <div className="pt-8 pb-6">
        <Skeleton className="h-4 w-14 bg-sand/70" />
        <Skeleton className="mt-3 h-11 w-2/3 max-w-2xl rounded-[12px] bg-sand/70" />
        <Skeleton className="mt-3 h-5 w-96 max-w-full bg-sand/50" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_460px]">
        <Skeleton className="h-[clamp(400px,calc(100dvh-392px),820px)] rounded-[28px] bg-ink/90" />
        <Skeleton className="hidden h-[clamp(400px,calc(100dvh-392px),820px)] rounded-[28px] bg-sand/50 lg:block" />
        <div className="flex h-[76px] gap-1.5 pt-0 lg:col-span-2 lg:mt-10">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="h-full flex-1 rounded-[10px] bg-sand/50" />
          ))}
        </div>
      </div>
    </div>
  );
}
