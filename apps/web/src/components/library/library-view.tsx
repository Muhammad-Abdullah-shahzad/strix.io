"use client";

/**
 * /library as reels (owner, 2026-12-15): the header is the channel, with its picture, name and counts; one
 * quiet row filters; the videos stand below as 9:16 reels under the channel's name. A reel opens the
 * full-screen player, which scrolls through what the filters show. A video is deleted from its menu or the
 * player; Select picks several to delete at once (a bar at the bottom says how many). "Upload to YouTube"
 * on a reel (or in the player) opens the publish panel from the right.
 */
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import type { Style, VideoSummary } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { connectUrl } from "@/lib/youtube";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { isJobActive } from "@/components/video-status-badge";
import { errorText } from "@/components/editor/video-utils";
import { StyleTag } from "@/components/editor/style-tag";
import { PageBody, pageColumn } from "@/components/shell/page-header";
import { ChannelAvatar, useChannelIdentity, type ChannelIdentity } from "./channel-identity";
import { DeleteVideosDialog } from "./delete-videos";
import { Count, libraryCounts } from "./library-stats";
import { ReelCard } from "./reel-card";
import { ReelViewer } from "./reel-viewer";
import { UploadSheet } from "./upload-youtube";
import { useYouTubeReturn } from "@/components/youtube/use-youtube-return";

type Filter = "all" | "ready" | "progress" | "attention";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "ready", label: "Ready" },
  { id: "progress", label: "Being made" },
  { id: "attention", label: "Needs a look" },
];

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 460, damping: 36 } as const;

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 18, filter: "blur(8px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } },
  transition: { delay, duration: 0.7, ease: EASE },
});

function matches(v: VideoSummary, f: Filter): boolean {
  switch (f) {
    case "all":
      return true;
    case "ready":
      return v.status === "ready";
    case "progress":
      return v.status === "queued" || v.status === "generating" || isJobActive(v.job);
    case "attention":
      return v.status === "needs-review" || v.status === "failed" || v.status === "cancelled";
  }
}

export function LibraryView() {
  const videos = useQuery({ queryKey: qk.videos, queryFn: api.videos });
  const identity = useChannelIdentity();
  const [viewer, setViewer] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [style, setStyle] = useState<Style | "all">("all");
  const deferredQuery = useDeferredValue(query);
  const searchRef = useRef<HTMLInputElement>(null);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const [doomed, setDoomed] = useState<{ open: boolean; videos: VideoSummary[] }>({
    open: false,
    videos: [],
  });
  // Back from connecting YouTube (?upload=<id>): the panel opens again on that video once it's listed.
  const [uploadId, setUploadId] = useState<string | null>(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("upload"),
  );
  const [uploadOpen, setUploadOpen] = useState(uploadId !== null);
  useYouTubeReturn("library");
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("upload")) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("upload");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);
  const openUpload = (video: VideoSummary) => {
    setUploadId(video.id);
    setUploadOpen(true);
  };

  const stopSelecting = () => {
    setSelecting(false);
    setPicked(new Set());
  };
  const toggle = (id: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Escape leaves Select mode (a dialog on top handles its own Escape).
  useEffect(() => {
    if (!selecting) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key !== "Escape" ||
        (e.target as HTMLElement | null)?.closest("[role=dialog]") ||
        document.querySelector("[role=dialog]")
      )
        return;
      setSelecting(false);
      setPicked(new Set());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selecting]);

  // "/" focuses search, as in most libraries.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("[role=dialog]")) return;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const all = useMemo(
    () => (videos.data ?? []).slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [videos.data],
  );
  const stylesInUse = useMemo(() => [...new Set(all.map((v) => v.style))], [all]);
  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: 0, ready: 0, progress: 0, attention: 0 };
    for (const v of all) for (const f of FILTERS) if (matches(v, f.id)) c[f.id]++;
    return c;
  }, [all]);

  const shown = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return all.filter(
      (v) =>
        matches(v, filter) &&
        (style === "all" || v.style === style) &&
        (!q || v.title.toLowerCase().includes(q) || (v.topic?.toLowerCase().includes(q) ?? false)),
    );
  }, [all, filter, style, deferredQuery]);

  const chosen = all.filter((v) => picked.has(v.id));
  const uploading = all.find((v) => v.id === uploadId) ?? null;
  const allShownPicked = shown.length > 0 && shown.every((v) => picked.has(v.id));

  // Gone videos leave the selection; the player closes when nothing is left to play.
  const afterDelete = (ids: string[]) => {
    const gone = new Set(ids);
    setPicked((p) => new Set([...p].filter((id) => !gone.has(id))));
    if (selecting && chosen.every((v) => gone.has(v.id))) setSelecting(false);
    if (shown.every((v) => gone.has(v.id))) setViewer((v) => ({ ...v, open: false }));
  };

  const filtered = filter !== "all" || style !== "all" || query.trim() !== "";
  const clear = () => {
    setQuery("");
    setFilter("all");
    setStyle("all");
  };

  if (videos.isPending) {
    return (
      <>
        <ChannelHeader identity={identity} videos={null} />
        <PageBody>
          <ReelGridSkeleton />
        </PageBody>
      </>
    );
  }
  if (videos.isError && !videos.data) {
    return (
      <>
        <ChannelHeader identity={identity} videos={null} />
        <PageBody>
          <ErrorState
            message={errorText(videos.error)}
            onRetry={() => void videos.refetch()}
            retrying={videos.isFetching}
          />
        </PageBody>
      </>
    );
  }
  if (all.length === 0) {
    return (
      <>
        <ChannelHeader identity={identity} videos={all} />
        <PageBody>
          <EmptyState />
        </PageBody>
      </>
    );
  }

  return (
    <>
      <ChannelHeader identity={identity} videos={all} />
      <PageBody>
        <motion.div {...rise(0.2)} className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <SearchField inputRef={searchRef} value={query} onChange={setQuery} />
          <StatusFilter value={filter} onChange={setFilter} counts={counts} />
          <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
            <AnimatePresence initial={false}>
              {filtered && (
                <motion.span
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                  transition={{ duration: 0.2, ease: EASE }}
                >
                  <Button
                    variant="ghost"
                    onClick={clear}
                    className="h-10 rounded-[12px] text-muted-foreground hover:text-foreground"
                  >
                    Clear filters
                  </Button>
                </motion.span>
              )}
            </AnimatePresence>
            <Select value={style} onValueChange={(v) => setStyle(v as Style | "all")}>
              <SelectTrigger
                className="h-10! min-w-44 flex-1 rounded-[12px] border-0 bg-card text-[14px] shadow-[0_1px_2px_rgb(11_20_48/0.05)] ring-1 ring-border hover:bg-accent/60 sm:flex-none"
                aria-label="Filter by style"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="end">
                <SelectItem value="all">Every style</SelectItem>
                {stylesInUse.map((s) => (
                  <SelectItem key={s} value={s}>
                    <StyleTag style={s} />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
              aria-pressed={selecting}
              className={cn(
                "h-10 rounded-[12px] px-4 text-[14px] font-semibold ring-1 ring-border",
                selecting
                  ? "bg-ink text-white hover:bg-ink/90 hover:text-white"
                  : "bg-card text-foreground hover:bg-accent/60",
              )}
            >
              {selecting ? "Done" : "Select"}
            </Button>
          </div>
        </motion.div>

        <p className="sr-only" aria-live="polite">
          {shown.length === 1 ? "1 reel" : `${shown.length} reels`} shown
        </p>

        <div className="mt-8 pb-16">
          <AnimatePresence mode="wait" initial={false}>
            {shown.length === 0 ? (
              <NoMatches key="none" onClear={clear} />
            ) : (
              <motion.ul
                key="reels"
                aria-label="Reels"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className={GRID}
              >
                <AnimatePresence mode="popLayout">
                  {shown.map((v, i) => (
                    <ReelCard
                      key={v.id}
                      video={v}
                      identity={identity}
                      index={i}
                      onOpen={(id) => setViewer({ open: true, id })}
                      onDelete={(video) => setDoomed({ open: true, videos: [video] })}
                      onUpload={openUpload}
                      selecting={selecting}
                      selected={picked.has(v.id)}
                      onToggle={toggle}
                    />
                  ))}
                </AnimatePresence>
              </motion.ul>
            )}
          </AnimatePresence>
        </div>

        <ReelViewer
          videos={shown}
          open={viewer.open}
          startId={viewer.id}
          onOpenChange={(open) => setViewer((v) => ({ ...v, open }))}
          identity={identity}
          onDelete={(video) => setDoomed({ open: true, videos: [video] })}
          onUpload={openUpload}
        />

        <UploadSheet video={uploading} open={uploadOpen && !!uploading} onOpenChange={setUploadOpen} />

        <SelectBar
          open={selecting}
          count={chosen.length}
          allShown={allShownPicked}
          onAll={() =>
            setPicked(allShownPicked ? new Set() : new Set([...picked, ...shown.map((v) => v.id)]))
          }
          onDelete={() => setDoomed({ open: true, videos: chosen })}
          onDone={stopSelecting}
        />

        <DeleteVideosDialog
          videos={doomed.videos}
          open={doomed.open}
          onOpenChange={(open) => setDoomed((d) => ({ ...d, open }))}
          onDeleted={afterDelete}
        />
      </PageBody>
    </>
  );
}

const GRID = "grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5";

/** Select mode's bar: how many are picked, pick all shown, delete them, done. */
function SelectBar({
  open,
  count,
  allShown,
  onAll,
  onDelete,
  onDone,
}: {
  open: boolean;
  count: number;
  allShown: boolean;
  onAll: () => void;
  onDelete: () => void;
  onDone: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="toolbar"
          aria-label="Selected videos"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.3, ease: EASE }}
          className="fixed inset-x-0 bottom-5 z-40 flex justify-center px-4"
        >
          <div className="flex items-center gap-1 rounded-full bg-ink p-1.5 pl-5 text-white shadow-[0_18px_40px_-14px_rgb(11_20_48/0.55)]">
            <p aria-live="polite" className="mr-2 text-[14px] font-semibold whitespace-nowrap tabular-nums">
              {count === 0 ? "Pick videos" : `${count} selected`}
            </p>
            <button
              type="button"
              onClick={onAll}
              className="h-10 rounded-full px-3.5 text-[13.5px] font-semibold whitespace-nowrap text-white/80 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60"
            >
              {allShown ? "Clear" : "Select all"}
            </button>
            <button
              type="button"
              onClick={onDelete}
              disabled={count === 0}
              className="h-10 rounded-full bg-destructive px-4 text-[13.5px] font-semibold whitespace-nowrap text-white outline-none transition-[filter,opacity] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white/60 disabled:opacity-40"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={onDone}
              className="h-10 rounded-full px-3.5 text-[13.5px] font-semibold whitespace-nowrap text-white/80 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60"
            >
              Done
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * The channel at the top, like a profile: its picture (its ring turns while a video is being made), its
 * name, how it is connected, and the counts. Before anything loads, the same shapes as skeletons.
 */
function ChannelHeader({ identity, videos }: { identity: ChannelIdentity; videos: VideoSummary[] | null }) {
  const c = videos ? libraryCounts(videos) : null;
  const line = identity.pending ? null : identity.expired ? (
    <>
      YouTube stopped answering for {identity.name}.{" "}
      <a
        href={connectUrl("/library")}
        className="font-semibold text-orange-ink underline decoration-orange/40 underline-offset-[3px] hover:decoration-orange"
      >
        Reconnect YouTube
      </a>
    </>
  ) : identity.connected ? (
    <>{identity.handle ? `${identity.handle} · ` : ""}YouTube channel connected</>
  ) : identity.youtubeOff ? (
    <>{identity.handle ?? "Your reels, newest first"}</>
  ) : (
    <>
      {identity.handle ? `${identity.handle} · ` : ""}
      <a
        href={connectUrl("/library")}
        className="font-semibold text-orange-ink underline decoration-orange/40 underline-offset-[3px] hover:decoration-orange"
      >
        Connect YouTube
      </a>{" "}
      to show your channel&apos;s picture here and post reels.
    </>
  );

  return (
    <header className={cn(pageColumn(), "flex items-center gap-5 pt-8 pb-7 sm:gap-8 sm:pt-12 sm:pb-9")}>
      <motion.div
        initial={{ opacity: 0, scale: 0.86 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: EASE }}
      >
        {identity.pending ? (
          <Skeleton className="size-[76px] rounded-full sm:size-[96px]" />
        ) : (
          <>
            <ChannelAvatar identity={identity} size={76} ring live={!!c?.making} className="sm:hidden" />
            <ChannelAvatar
              identity={identity}
              size={96}
              ring
              live={!!c?.making}
              className="hidden sm:block"
            />
          </>
        )}
      </motion.div>
      <div className="min-w-0 flex-1">
        <motion.p {...rise(0.04)} className="text-[13px] font-semibold text-orange-ink">
          Library
        </motion.p>
        {identity.pending ? (
          <Skeleton className="mt-1.5 h-8 w-[min(280px,60vw)] rounded-full" />
        ) : (
          <motion.h1
            {...rise(0.08)}
            className="display truncate text-[clamp(26px,3vw,38px)] leading-[1.1] text-foreground"
          >
            <span className="sr-only">Library: reels from </span>
            {identity.name}
          </motion.h1>
        )}
        <motion.p
          {...rise(0.14)}
          className="mt-1 min-h-[21px] text-[14px] leading-snug text-pretty text-muted-foreground"
        >
          {line ?? <span className="skeleton block h-4 w-[min(320px,70vw)] rounded-full bg-sand/70" />}
        </motion.p>
        <motion.dl {...rise(0.2)} className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[14px]">
          {c ? (
            <>
              <Stat value={c.reels} label={c.reels === 1 ? "reel" : "reels"} />
              <Stat value={c.ready} label="ready" />
              <Stat value={c.posted} label="on YouTube" />
              <AnimatePresence initial={false}>
                {c.making > 0 && (
                  <motion.div
                    key="making"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-baseline gap-1.5"
                  >
                    <dt className="sr-only">Being made</dt>
                    <dd className="flex items-baseline gap-1.5">
                      <span className="font-semibold text-orange-ink">
                        <Count value={c.making} />
                      </span>
                      <span className="text-muted-foreground">being made</span>
                    </dd>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          ) : (
            [64, 56, 92].map((w, i) => <Skeleton key={i} className="h-4 rounded-full" style={{ width: w }} />)
          )}
        </motion.dl>
      </div>
    </header>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="sr-only">{label}</dt>
      <dd className="flex items-baseline gap-1.5">
        <span className="font-semibold text-foreground">
          <Count value={value} />
        </span>
        <span aria-hidden className="text-muted-foreground">
          {label}
        </span>
      </dd>
    </div>
  );
}

function ReelGridSkeleton() {
  return (
    <div role="status" aria-label="Loading your reels">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <Skeleton className="h-10 w-full rounded-[12px] sm:w-[300px]" />
        <Skeleton className="h-10 w-[360px] max-w-full rounded-[14px]" />
      </div>
      <div className={cn(GRID, "mt-8")}>
        {Array.from({ length: 10 }, (_, i) => (
          <Skeleton key={i} className="aspect-[9/16] rounded-[18px]" />
        ))}
      </div>
    </div>
  );
}

function SearchField({
  inputRef,
  value,
  onChange,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  value: string;
  onChange: (v: string) => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative w-full sm:max-w-[300px]">
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder="Search your videos"
        aria-label="Search videos by title"
        className="h-10 w-full bg-transparent pr-9 text-[15px] text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-ink/10" />
      <motion.span
        aria-hidden
        className="fire-bar absolute inset-x-0 bottom-0 h-px origin-left"
        initial={false}
        animate={{ scaleX: focused || value ? 1 : 0 }}
        transition={{ duration: 0.4, ease: EASE }}
      />
      <span className="absolute top-1/2 right-0 -translate-y-1/2">
        <AnimatePresence mode="popLayout" initial={false}>
          {value ? (
            <motion.button
              key="clear"
              type="button"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              onClick={() => {
                onChange("");
                inputRef.current?.focus();
              }}
              className="grid size-7 place-items-center rounded-full text-muted-foreground outline-none hover:bg-sand hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Clear search"
            >
              <X className="size-3.5" />
            </motion.button>
          ) : (
            <motion.kbd
              key="hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: focused ? 0 : 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none grid h-6 min-w-6 place-items-center rounded-[6px] px-1.5 font-sans text-[12px] text-muted-foreground ring-1 ring-border"
              title="Press / to search"
            >
              /
            </motion.kbd>
          )}
        </AnimatePresence>
      </span>
    </div>
  );
}

function StatusFilter({
  value,
  onChange,
  counts,
}: {
  value: Filter;
  onChange: (f: Filter) => void;
  counts: Record<Filter, number>;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  return (
    // On a phone the four choices stay in one row that scrolls sideways.
    <div
      role="radiogroup"
      aria-label="Show"
      className="flex max-w-full items-center gap-1 overflow-x-auto rounded-[14px] bg-sand/70 p-1 [scrollbar-width:none]"
    >
      {FILTERS.map((f, i) => {
        const active = value === f.id;
        return (
          <button
            key={f.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(f.id)}
            onKeyDown={(e) => {
              const dir =
                e.key === "ArrowRight" || e.key === "ArrowDown"
                  ? 1
                  : e.key === "ArrowLeft" || e.key === "ArrowUp"
                    ? -1
                    : 0;
              if (!dir) return;
              e.preventDefault();
              const next = (i + dir + FILTERS.length) % FILTERS.length;
              const target = FILTERS[next];
              if (!target) return;
              onChange(target.id);
              refs.current[next]?.focus();
            }}
            className="relative flex h-8 items-center gap-2 rounded-[10px] px-3.5 text-[14px] whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {active && (
              <motion.span
                layoutId="library-filter"
                className="absolute inset-0 rounded-[10px] bg-card shadow-card"
                transition={SPRING}
              />
            )}
            <span
              className={cn(
                "relative transition-colors duration-200",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
            </span>
            <span
              className={cn(
                "relative text-[12px] tabular-nums transition-colors duration-200",
                active ? "text-orange-ink" : "text-muted-foreground",
              )}
            >
              {counts[f.id]}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Nothing made yet: a calm invitation, with the outline of the reels to come. */
function EmptyState() {
  const frames = [0, 1, 2, 3, 4, 5];
  return (
    <div className="pt-2">
      <motion.h2 {...rise(0.1)} className="display max-w-[22ch] text-[clamp(24px,2.4vw,30px)] leading-[1.12]">
        Your reels start here.
      </motion.h2>
      <motion.p {...rise(0.18)} className="mt-3 max-w-[52ch] text-[16px] text-pretty text-muted-foreground">
        Give Strix a topic or a product link. It writes, voices and animates a finished video, and it shows up
        here as a reel.
      </motion.p>
      <motion.div {...rise(0.26)} className="mt-7">
        <Button asChild className="h-12 rounded-[14px] px-7 text-[16px]">
          <Link href="/new">Make a video</Link>
        </Button>
      </motion.div>
      <div aria-hidden className="mt-14 flex items-end gap-3 overflow-hidden">
        {frames.map((i) => (
          <motion.div
            key={i}
            className="aspect-[9/16] w-[120px] shrink-0 rounded-[16px] border border-dashed border-ink/20 bg-sand/40"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1 - i * 0.14, y: 0 }}
            transition={{ delay: 0.4 + i * 0.07, duration: 0.6, ease: EASE }}
          />
        ))}
      </div>
    </div>
  );
}

function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25, ease: EASE }}
      className="py-12"
    >
      <p className="display text-[26px] leading-tight text-foreground">No reels match.</p>
      <p className="mt-2 text-[16px] text-muted-foreground">Try another word, or show everything again.</p>
      <Button variant="outline" className="mt-6 h-10 rounded-[12px]" onClick={onClear}>
        Show everything
      </Button>
    </motion.div>
  );
}

function ErrorState({
  message,
  onRetry,
  retrying,
}: {
  message: string;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <div role="alert" className="pt-2 pb-16">
      <h2 className="display text-[clamp(24px,2.4vw,30px)] leading-tight text-foreground">
        Couldn&apos;t load your videos.
      </h2>
      <p className="mt-3 max-w-[60ch] text-[16px] text-pretty text-muted-foreground">{message}</p>
      <Button variant="outline" className="mt-6 h-10 rounded-[12px]" onClick={onRetry} disabled={retrying}>
        {retrying ? "Trying again" : "Try again"}
      </Button>
    </div>
  );
}
