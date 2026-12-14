"use client";

/**
 * /library: a wall of your videos, in the app's page frame (phase-5.md §10). The header sums it up in one
 * sentence, one quiet row filters it, and the videos hang below by day, each at its real shape.
 */
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import type { Style, VideoSummary } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { isJobActive } from "@/components/video-status-badge";
import { errorText } from "@/components/editor/video-utils";
import { StyleTag } from "@/components/editor/style-tag";
import { PageBody, PageHeader } from "@/components/shell/page-header";
import { LibrarySentence } from "./library-stats";
import { groupByDay, Wall, WallSkeleton } from "./wall";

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
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [style, setStyle] = useState<Style | "all">("all");
  const deferredQuery = useDeferredValue(query);
  const searchRef = useRef<HTMLInputElement>(null);

  // "/" focuses search, as in most libraries.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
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
  const groups = useMemo(() => groupByDay(shown), [shown]);

  const filtered = filter !== "all" || style !== "all" || query.trim() !== "";
  const clear = () => {
    setQuery("");
    setFilter("all");
    setStyle("all");
  };

  if (videos.isPending) {
    return (
      <>
        <PageHeader title="Library" description={<span aria-hidden className="block h-5 w-[min(420px,80vw)] skeleton rounded-full bg-sand/70" />} />
        <PageBody>
          <WallSkeleton />
        </PageBody>
      </>
    );
  }
  if (videos.isError && !videos.data) {
    return (
      <>
        <PageHeader title="Library" description="Everything you've made, by the day it was made." />
        <PageBody>
          <ErrorState message={errorText(videos.error)} onRetry={() => void videos.refetch()} retrying={videos.isFetching} />
        </PageBody>
      </>
    );
  }
  if (all.length === 0) {
    return (
      <>
        <PageHeader title="Library" description="Everything you make hangs here, by the day it was made." />
        <PageBody>
          <EmptyState />
        </PageBody>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Library" description={<LibrarySentence videos={all} />} />
      <PageBody>
        <motion.div {...rise(0.2)} className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <SearchField inputRef={searchRef} value={query} onChange={setQuery} />
          <StatusFilter value={filter} onChange={setFilter} counts={counts} />
          <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
            <AnimatePresence initial={false}>
              {filtered && (
                <motion.span initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} transition={{ duration: 0.2, ease: EASE }}>
                  <Button variant="ghost" onClick={clear} className="h-10 rounded-[12px] text-muted-foreground hover:text-foreground">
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
          </div>
        </motion.div>

        <p className="sr-only" aria-live="polite">
          {shown.length === 1 ? "1 video" : `${shown.length} videos`} shown
        </p>

        <div className="mt-10">
          <AnimatePresence mode="wait" initial={false}>
            {shown.length === 0 ? (
              <NoMatches key="none" onClear={clear} />
            ) : (
              <motion.div key="wall" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                <Wall groups={groups} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </PageBody>
    </>
  );
}

function SearchField({ inputRef, value, onChange }: { inputRef: React.RefObject<HTMLInputElement | null>; value: string; onChange: (v: string) => void }) {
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

function StatusFilter({ value, onChange, counts }: { value: Filter; onChange: (f: Filter) => void; counts: Record<Filter, number> }) {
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
              const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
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
            {active && <motion.span layoutId="library-filter" className="absolute inset-0 rounded-[10px] bg-card shadow-card" transition={SPRING} />}
            <span className={cn("relative transition-colors duration-200", active ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>{f.label}</span>
            <span className={cn("relative text-[12px] tabular-nums transition-colors duration-200", active ? "text-orange-ink" : "text-muted-foreground")}>
              {counts[f.id]}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Nothing made yet: a calm invitation, with the outline of the wall to come. */
function EmptyState() {
  const frames = [9 / 16, 16 / 9, 9 / 16, 9 / 16, 16 / 9, 9 / 16];
  return (
    <div className="pt-2">
      <motion.h2 {...rise(0.1)} className="display max-w-[22ch] text-[clamp(24px,2.4vw,30px)] leading-[1.12]">
        Your wall is waiting for its first video.
      </motion.h2>
      <motion.p {...rise(0.18)} className="mt-3 max-w-[52ch] text-[16px] text-pretty text-muted-foreground">
        Give Strix a topic. It researches, writes, voices and animates a finished video, and the video hangs here.
      </motion.p>
      <motion.div {...rise(0.26)} className="mt-7">
        <Button asChild className="h-12 rounded-[14px] px-7 text-[16px]">
          <Link href="/new">Make a video</Link>
        </Button>
      </motion.div>
      <div aria-hidden className="mt-14 flex items-end gap-3 overflow-hidden">
        {frames.map((a, i) => (
          <motion.div
            key={i}
            className="shrink-0 rounded-[14px] border border-dashed border-ink/20 bg-sand/40"
            style={{ height: 180, width: 180 * a }}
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
      <p className="display text-[26px] leading-tight text-foreground">Nothing on the wall matches.</p>
      <p className="mt-2 text-[16px] text-muted-foreground">Try another word, or show everything again.</p>
      <Button variant="outline" className="mt-6 h-10 rounded-[12px]" onClick={onClear}>
        Show everything
      </Button>
    </motion.div>
  );
}

function ErrorState({ message, onRetry, retrying }: { message: string; onRetry: () => void; retrying: boolean }) {
  return (
    <div role="alert" className="pt-2 pb-16">
      <h2 className="display text-[clamp(24px,2.4vw,30px)] leading-tight text-foreground">Couldn&apos;t load your videos.</h2>
      <p className="mt-3 max-w-[60ch] text-[16px] text-pretty text-muted-foreground">{message}</p>
      <Button variant="outline" className="mt-6 h-10 rounded-[12px]" onClick={onRetry} disabled={retrying}>
        {retrying ? "Trying again" : "Try again"}
      </Button>
    </div>
  );
}
