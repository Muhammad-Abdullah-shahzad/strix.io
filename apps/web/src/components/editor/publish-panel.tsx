"use client";

/**
 * Publish (docs/decisions/phase-5.md §7): post straight to YouTube. Not connected, it offers "Connect
 * YouTube"; connected, the fields arrive filled in and "Post to YouTube" is the approval (SPEC §8.4):
 * nothing uploads without that press. A post on its way shows its progress here, live, then "Live" or
 * "Scheduled for …". Copying everything by hand stays as a quiet section at the end, and is the whole
 * panel when YouTube posting isn't set up on this computer.
 */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Format, Meta, YouTubeConnection, YouTubeStatus } from "@strix/shared";
import { cn } from "@/lib/utils";
import { paywallOf } from "@/lib/paywall";
import { connectYouTube, usePublish, usePublishes, useYouTubeStatus } from "@/lib/youtube";
import { Button } from "@/components/ui/button";
import { PublishForm, QUIET_LINK } from "@/components/youtube/publish-form";
import { PastPosts, PublishStatus } from "@/components/youtube/publish-status";
import { usePublishDraft, type Problems, type PublishDraft } from "@/components/youtube/publish-draft";
import type { YouTubeReturn } from "@/components/youtube/use-youtube-return";
import { connectErrorWords } from "@/components/youtube/words";
import { CopyButton, EASE, InlineMessage, SwapText } from "./feedback";
import { Block } from "./panel";
import { downloadFile, errorText, slugify } from "./video-utils";

const SPRING = { type: "spring", stiffness: 520, damping: 42 } as const;
const SOFT = { type: "spring", stiffness: 300, damping: 32 } as const;
const copyClass = "h-8 rounded-[10px] px-3 text-[13px]";

const fold = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: "auto" },
  exit: { opacity: 0, height: 0 },
  transition: { duration: 0.28, ease: EASE },
} as const;

type View = "loading" | "unavailable" | "off" | "connect" | "connected";

export function PublishPanel({
  videoId,
  meta,
  format,
  thumbnail,
  fallbackTitle,
  returned = null,
  returnPath: back,
}: {
  videoId: string;
  meta: Meta | null;
  format: Format;
  thumbnail: string | null;
  fallbackTitle: string;
  /** Just back from Google (`?youtube=…`): said once, at the top. */
  returned?: YouTubeReturn | null;
  /** Where "Connect YouTube" comes back to (the video's page unless said). */
  returnPath?: string;
}) {
  const status = useYouTubeStatus();
  const publishes = usePublishes(videoId);
  const draft = usePublishDraft(videoId, meta, fallbackTitle);
  const post = usePublish(videoId);
  const [again, setAgain] = useState(false);
  const [schemaProblems, setSchemaProblems] = useState<Problems>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const returnPath = back ?? `/videos/${encodeURIComponent(videoId)}`;

  // A problem the shared schema found goes away as soon as the fields change.
  useEffect(() => setSchemaProblems({}), [draft.draft]);

  if (!meta) {
    return (
      <div className="h-full overflow-y-auto px-6 pt-5">
        <p className="pt-10 text-center text-[15px] text-pretty text-muted-foreground">
          Titles, description and tags appear here once the video is packaged.
        </p>
      </div>
    );
  }

  const s = status.data;
  const view: View = status.isPending
    ? "loading"
    : !s
      ? "unavailable"
      : s.mode === "off"
        ? "off"
        : s.connections.length === 0
          ? "connect"
          : "connected";
  const list = publishes.data ?? [];
  const latest = list[0] ?? null;
  const featured = latest && latest.status !== "cancelled" ? latest : null;
  const earlier = list.filter((p) => p !== featured);
  const connection = s ? draft.connectionFor(s.connections) : null;
  const settled = featured?.status === "published" || featured?.status === "scheduled";
  const showForm =
    view === "connected" && !!s && (!featured || featured.status === "failed" || (settled && again));
  const problems: Problems = { ...schemaProblems, ...draft.problems };
  const schedule = draft.draft.visibility === "schedule";

  const submit = () => {
    const { req, problems: found } = draft.request(connection, !!thumbnail);
    setSchemaProblems(found);
    if (!req) {
      // Bring the first thing to fix into view once its message has rendered.
      requestAnimationFrame(() => {
        const el = scrollRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
        el?.focus({ preventScroll: true });
      });
      return;
    }
    post.mutate(req, {
      onSuccess: () => {
        setAgain(false);
        scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      },
    });
  };
  const postError =
    post.isError && !paywallOf(post.error) ? `Couldn't start the upload. ${errorText(post.error)}` : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-5 pb-8">
        <ReturnNote returned={returned} connection={view === "connected" ? connection : null} />

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: EASE }}
          >
            {view === "loading" && <Loading />}

            {view === "unavailable" && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-6">
                  <p role="alert" className="min-w-0 flex-1 text-[14px] text-pretty text-muted-foreground">
                    Couldn&apos;t check YouTube. {errorText(status.error)}
                  </p>
                  <Button
                    variant="outline"
                    className="h-9 rounded-[11px]"
                    disabled={status.isFetching}
                    onClick={() => void status.refetch()}
                  >
                    <SwapText>{status.isFetching ? "Checking…" : "Try again"}</SwapText>
                  </Button>
                </div>
                <PostByHand
                  meta={meta}
                  format={format}
                  thumbnail={thumbnail}
                  draft={draft}
                  videoId={videoId}
                  open
                />
              </>
            )}

            {view === "off" && (
              <>
                <p className="pb-6 text-[15px] text-pretty text-muted-foreground">
                  Posting straight to YouTube isn&apos;t set up on this computer yet. Everything to post it by
                  hand is below.
                </p>
                <PostByHand
                  meta={meta}
                  format={format}
                  thumbnail={thumbnail}
                  draft={draft}
                  videoId={videoId}
                  open
                />
              </>
            )}

            {view === "connect" && s && (
              <>
                <ConnectYouTube mode={s.mode} returnPath={returnPath} />
                <PastPosts posts={list} />
                <PostByHand
                  meta={meta}
                  format={format}
                  thumbnail={thumbnail}
                  draft={draft}
                  videoId={videoId}
                />
              </>
            )}

            {view === "connected" && s && (
              <div className="grid gap-7">
                <AnimatePresence initial={false}>
                  {featured && (
                    <motion.div key={featured.id} {...fold} className="overflow-hidden">
                      <PublishStatus publish={featured} returnPath={returnPath} />
                      {settled && !again && (
                        <button
                          type="button"
                          onClick={() => setAgain(true)}
                          className={cn(QUIET_LINK, "mt-3 ml-1")}
                        >
                          Post it again
                        </button>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence initial={false}>
                  {showForm && (
                    <motion.div key="form" {...fold} className="-mx-1 overflow-hidden px-1 pt-0.5">
                      {s.mode === "fake" && (
                        <p className="pb-5 text-[13px] text-muted-foreground">
                          Test mode. Nothing goes to YouTube.
                        </p>
                      )}
                      <PublishForm
                        videoId={videoId}
                        meta={meta}
                        format={format}
                        thumbnail={thumbnail}
                        status={s}
                        connection={connection}
                        draft={draft}
                        problems={problems}
                        disabled={post.isPending}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <PastPosts posts={earlier} />
                <PostByHand
                  meta={meta}
                  format={format}
                  thumbnail={thumbnail}
                  draft={draft}
                  videoId={videoId}
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence initial={false}>
        {showForm && (
          <motion.div
            key="post"
            {...fold}
            className="shrink-0 overflow-hidden border-t border-border bg-card"
          >
            <div className="px-6 py-4">
              <InlineMessage message={postError} className="pb-3" />
              <motion.button
                type="button"
                onClick={submit}
                disabled={post.isPending || !connection || connection.status !== "active"}
                whileHover={{ scale: 1.015 }}
                whileTap={{ scale: 0.98 }}
                transition={SPRING}
                className="fire display h-12 w-full rounded-[14px] text-[17px] outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:bg-none disabled:bg-sand disabled:text-muted-foreground disabled:shadow-none"
              >
                <SwapText>{post.isPending ? "Starting" : schedule ? "Schedule" : "Post to YouTube"}</SwapText>
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- States ---------- */

function Loading() {
  return (
    <div aria-busy="true" aria-label="Checking YouTube" className="grid gap-3 pt-1">
      <div className="h-14 skeleton rounded-[14px] bg-sand/80" />
      <div className="h-11 skeleton rounded-[12px] bg-sand/60" />
      <div className="h-32 skeleton rounded-[12px] bg-sand/45" />
    </div>
  );
}

function ConnectYouTube({ mode, returnPath }: { mode: YouTubeStatus["mode"]; returnPath: string }) {
  const [going, setGoing] = useState(false);
  return (
    <section aria-labelledby="yt-connect" className="pt-4 pb-10">
      <h3 id="yt-connect" className="display fire-text text-[30px] leading-[1.05] text-pretty">
        Post straight to YouTube
      </h3>
      <p className="mt-3 max-w-[38ch] text-[15px] text-pretty text-muted-foreground">
        Google asks which channel Strix may post to, then brings you back here. Nothing uploads until you
        press Post.
      </p>
      <motion.button
        type="button"
        onClick={() => {
          setGoing(true);
          connectYouTube(returnPath);
        }}
        disabled={going}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        transition={SPRING}
        className="fire display mt-6 h-12 rounded-[14px] px-7 text-[17px] outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-80"
      >
        <SwapText>{going ? "Opening Google" : "Connect YouTube"}</SwapText>
      </motion.button>
      {mode === "fake" && (
        <p className="mt-3 text-[13px] text-muted-foreground">
          Test mode: a pretend channel, nothing goes to YouTube.
        </p>
      )}
    </section>
  );
}

/** Just back from Google: what happened, in place, once. */
function ReturnNote({
  returned,
  connection,
}: {
  returned: YouTubeReturn | null;
  connection: YouTubeConnection | null;
}) {
  const [shown, setShown] = useState(!!returned);
  useEffect(() => {
    if (!returned || returned.result === "error") return;
    const t = setTimeout(() => setShown(false), 9000);
    return () => clearTimeout(t);
  }, [returned]);
  const text = !returned
    ? null
    : returned.result === "connected"
      ? connection
        ? `YouTube is connected. Posts go to ${connection.title}.`
        : "YouTube is connected."
      : returned.result === "limit"
        ? "Free posts to one YouTube channel. Premium connects as many as you like."
        : connectErrorWords(returned.reason);
  return (
    <AnimatePresence initial={false}>
      {shown && text && (
        <motion.div key="note" {...fold} className="overflow-hidden">
          <motion.p
            role={returned?.result === "error" ? "alert" : "status"}
            initial={{ y: 8 }}
            animate={{ y: 0 }}
            transition={SOFT}
            className={cn(
              "mb-6 rounded-[14px] px-3.5 py-3 text-[14px] text-pretty ring-1",
              returned?.result === "error"
                ? "bg-destructive/6 text-foreground ring-destructive/30"
                : returned?.result === "connected"
                  ? "bg-orange-soft/45 text-foreground ring-orange/35"
                  : "text-muted-foreground ring-border",
            )}
          >
            {text}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Post by hand ---------- */

/** Everything to paste into YouTube yourself: the title, description, tags, hashtags and thumbnail. */
function PostByHand({
  meta,
  format,
  thumbnail,
  draft,
  videoId,
  open: always = false,
}: {
  meta: Meta;
  format: Format;
  thumbnail: string | null;
  draft: PublishDraft;
  videoId: string;
  /** No fold: this is the way to post. */
  open?: boolean;
}) {
  const [open, setOpen] = useState(always);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const picked = draft.picked;
  const title = meta.titles[picked] ?? meta.titles[0] ?? "";
  const tags = meta.tags.join(", ");
  const hashtags = meta.hashtags.join(" ");
  const everything = [title, "", meta.description, "", `Tags: ${tags}`].join("\n");

  const body = (
    <div className={cn(!always && "pt-5")}>
      <Block
        label="Title"
        action={<CopyButton text={title} what="title" variant="ghost" className={copyClass} />}
      >
        <div role="radiogroup" aria-label="Pick a title" className="grid gap-1.5">
          {meta.titles.map((t, i) => {
            const on = picked === i;
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                onClick={() => draft.pick(i)}
                onKeyDown={(e) => {
                  const dir =
                    e.key === "ArrowDown" || e.key === "ArrowRight"
                      ? 1
                      : e.key === "ArrowUp" || e.key === "ArrowLeft"
                        ? -1
                        : 0;
                  if (!dir) return;
                  e.preventDefault();
                  const next = (i + dir + meta.titles.length) % meta.titles.length;
                  draft.pick(next);
                  (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
                }}
                className="relative flex items-start gap-3 rounded-[14px] px-3.5 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {on && (
                  <motion.span
                    layoutId={`title-pick-${videoId}`}
                    aria-hidden
                    className="absolute inset-0 rounded-[14px] bg-orange-soft/55 ring-1 ring-orange/50"
                    transition={SPRING}
                  />
                )}
                <span
                  className={cn(
                    "relative flex-1 text-[15px] leading-snug text-pretty transition-colors duration-200",
                    on ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {t}
                </span>
                <span
                  className={cn(
                    "relative mt-0.5 text-[12px] tabular-nums",
                    t.length > 70 ? "text-warning" : "text-muted-foreground/70",
                  )}
                  title="YouTube shows about 70 characters"
                >
                  {t.length}
                </span>
              </button>
            );
          })}
        </div>
      </Block>

      <Block
        label="Description"
        action={
          <CopyButton text={meta.description} what="description" variant="ghost" className={copyClass} />
        }
      >
        <div className="max-h-56 overflow-y-auto rounded-[14px] bg-sand/45 px-3.5 py-3 text-[14px] leading-relaxed whitespace-pre-wrap text-pretty text-foreground/90 ring-1 ring-border">
          {meta.description}
        </div>
      </Block>

      <Block
        label="Tags"
        action={
          <CopyButton text={tags} what="all tags" label="Copy all" variant="ghost" className={copyClass} />
        }
      >
        <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
          {meta.tags.map((t) => (
            <li key={t} className="rounded-full bg-sand/70 px-3 py-1 text-[13px] text-foreground/90">
              {t}
            </li>
          ))}
        </ul>
      </Block>

      <Block
        label="Hashtags"
        action={
          <CopyButton
            text={hashtags}
            what="all hashtags"
            label="Copy all"
            variant="ghost"
            className={copyClass}
          />
        }
      >
        <ul className="flex flex-wrap gap-1.5" aria-label="Hashtags">
          {meta.hashtags.map((t) => (
            <li key={t} className="rounded-full bg-orange-soft/60 px-3 py-1 text-[13px] text-orange-ink">
              {t}
            </li>
          ))}
        </ul>
      </Block>

      <Block
        label="Thumbnail"
        action={
          <Button
            variant="ghost"
            className={copyClass}
            disabled={!thumbnail || downloading}
            onClick={async () => {
              setDownloading(true);
              setDownloadError(await downloadFile(thumbnail, `${slugify(title)}-thumbnail.png`, "thumbnail"));
              setDownloading(false);
            }}
          >
            <SwapText>{downloading ? "Downloading…" : "Download"}</SwapText>
          </Button>
        }
      >
        <InlineMessage message={downloadError} className="-mt-1 pb-2" />
        {thumbnail ? (
          <img
            src={thumbnail}
            alt={`Thumbnail: ${meta.thumbnailText}`}
            className={cn(
              "rounded-[14px] bg-sand object-cover ring-1 ring-border",
              format === "short" ? "aspect-[9/16] w-40" : "aspect-video w-full",
            )}
          />
        ) : (
          <p className="text-[14px] text-muted-foreground">No thumbnail yet.</p>
        )}
      </Block>

      {(meta.sensitiveWarning || meta.disclosure) && (
        <div className="mt-6 grid gap-2.5">
          {meta.sensitiveWarning && (
            <p className="flex gap-2.5 rounded-[14px] bg-warning/8 px-3.5 py-3 text-[14px] text-pretty ring-1 ring-warning/30">
              <span aria-hidden className="mt-[7px] size-[7px] shrink-0 rounded-full bg-warning" />
              {meta.sensitiveWarning}
            </p>
          )}
          {meta.disclosure && (
            <p className="rounded-[14px] px-3.5 py-3 text-[14px] text-pretty text-muted-foreground ring-1 ring-border">
              {meta.disclosure}
            </p>
          )}
        </div>
      )}

      <CopyButton
        text={everything}
        what="title, description and tags"
        label="Copy title, description and tags"
        variant="outline"
        className="mt-6 h-10 w-full rounded-[12px]"
      />
    </div>
  );

  if (always) return body;
  return (
    <section aria-label="Post by hand" className="border-t border-border pt-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-baseline justify-between gap-3 rounded-[8px] text-left outline-none focus-visible:ring-2 focus-visible:ring-orange"
      >
        <span className="text-[14px] text-muted-foreground transition-colors hover:text-foreground">
          Post by hand
        </span>
        <span className="text-[13px] text-muted-foreground/70">
          <SwapText>{open ? "Hide" : "Copy and paste"}</SwapText>
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="hand" {...fold} className="overflow-hidden">
            {body}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
