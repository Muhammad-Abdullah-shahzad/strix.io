"use client";

/**
 * A post on its way and where it landed: the bytes going up, then "Processing on YouTube", then "Live"
 * or "Scheduled for …" with links to the video and to Studio (none in test mode). Cancel while it's
 * waiting or uploading. A failure says what happened in plain words and offers the one next step.
 */
import { AnimatePresence, motion } from "motion/react";
import type { ComponentProps } from "react";
import type { Publish } from "@strix/shared";
import { cn } from "@/lib/utils";
import {
  bytesText,
  canCancelPublish,
  connectYouTube,
  localWhen,
  sinceWhen,
  useCancelPublish,
} from "@/lib/youtube";
import { ToneMark } from "@/components/video-status-badge";
import { EASE, InlineMessage, SwapText } from "@/components/editor/feedback";
import { errorText } from "@/components/editor/video-utils";
import { failureWords, PRIVACY_WORD, STATUS_WORD } from "./words";

const SOFT = { type: "spring", stiffness: 260, damping: 32 } as const;

const OUTLINE =
  "inline-flex h-9 items-center rounded-[11px] bg-card px-4 text-[14px] font-medium text-foreground shadow-[0_1px_2px_rgb(11_20_48/0.05)] ring-1 ring-border outline-none transition-shadow hover:ring-orange/50 focus-visible:ring-2 focus-visible:ring-orange disabled:opacity-60";

export function PublishStatus({ publish: p, returnPath }: { publish: Publish; returnPath: string }) {
  const cancel = useCancelPublish();
  const live = p.status === "queued" || p.status === "uploading" || p.status === "processing";
  const fraction = p.bytesTotal > 0 ? Math.min(1, p.bytesSent / p.bytesTotal) : 0;

  return (
    <section
      aria-label="YouTube post"
      aria-live="polite"
      className={cn(
        "relative overflow-hidden rounded-[20px] bg-card p-5 shadow-card",
        p.status === "failed" ? "ring-1 ring-destructive/35" : "ember-edge",
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={p.status}
          initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -10, filter: "blur(6px)" }}
          transition={SOFT}
        >
          <Heading p={p} />
        </motion.div>
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {live && (
          <motion.div
            key="bar"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="pt-4">
              <div
                role="progressbar"
                aria-label={p.status === "uploading" ? "Upload" : STATUS_WORD[p.status]}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={p.status === "uploading" ? Math.round(fraction * 100) : undefined}
                className="relative h-[5px] overflow-hidden rounded-full bg-sand"
              >
                {p.status === "uploading" ? (
                  <motion.span
                    className="fire-bar absolute inset-y-0 left-0 w-full origin-left rounded-full"
                    initial={false}
                    animate={{ scaleX: Math.max(0.02, fraction) }}
                    transition={{ type: "spring", stiffness: 120, damping: 26 }}
                  />
                ) : (
                  <motion.span
                    className="fire-bar absolute inset-y-0 w-2/5 rounded-full"
                    initial={{ x: "-110%" }}
                    animate={{ x: "260%" }}
                    transition={{ duration: 1.6, ease: "easeInOut", repeat: Infinity }}
                  />
                )}
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-3 text-[13px] text-muted-foreground tabular-nums">
                <span>
                  {p.status === "uploading" && p.bytesTotal > 0
                    ? `${bytesText(p.bytesSent)} of ${bytesText(p.bytesTotal)}`
                    : p.status === "queued"
                      ? "It starts by itself."
                      : "Usually a minute or two."}
                </span>
                {canCancelPublish(p) && (
                  <button
                    type="button"
                    onClick={() => cancel.mutate(p.id)}
                    disabled={cancel.isPending}
                    className="rounded-[6px] text-[13px] text-muted-foreground underline decoration-ink/20 underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange disabled:opacity-60"
                  >
                    <SwapText>{cancel.isPending ? "Cancelling" : "Cancel"}</SwapText>
                  </button>
                )}
              </div>
              <InlineMessage
                message={cancel.isError ? `Couldn't cancel: ${errorText(cancel.error)}` : null}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {(p.status === "published" || p.status === "scheduled") && (
          <motion.div
            key="links"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: EASE, delay: 0.08 }}
            className="overflow-hidden"
          >
            <div className="pt-4">
              {p.fake ? (
                <p className="text-[13px] text-muted-foreground">Test mode: nothing went to YouTube.</p>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5">
                  {p.url && (
                    <ExternalLink href={p.url} className="fire h-9 rounded-[11px] px-4 text-[14px]">
                      Watch on YouTube
                    </ExternalLink>
                  )}
                  {p.studioUrl && (
                    <ExternalLink href={p.studioUrl} className={OUTLINE}>
                      Open in Studio
                    </ExternalLink>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {p.status === "failed" && <Failure p={p} returnPath={returnPath} />}

      <InlineMessage
        tone="muted"
        message={
          p.thumbnailError
            ? `The video is up, but YouTube didn't take the thumbnail. You can set one in Studio.`
            : null
        }
        className="pt-2"
      />
    </section>
  );
}

function Heading({ p }: { p: Publish }) {
  const pct = p.bytesTotal > 0 ? Math.round((p.bytesSent / p.bytesTotal) * 100) : 0;
  switch (p.status) {
    case "queued":
      return <Head title="Waiting to upload" line={`To ${p.channelTitle}`} />;
    case "uploading":
      return (
        <div className="flex items-end justify-between gap-4">
          <Head title="Uploading" line={`To ${p.channelTitle}`} />
          <span className="display fire-text text-[34px] leading-none tabular-nums">{pct}%</span>
        </div>
      );
    case "processing":
      return <Head title="Processing on YouTube" line={`On ${p.channelTitle}`} />;
    case "published":
      return (
        <div>
          <p className="display fire-text text-[40px] leading-none">Live</p>
          <p className="mt-2 text-[14px] text-pretty text-muted-foreground">
            {PRIVACY_WORD[p.privacy]} on <span className="text-foreground">{p.channelTitle}</span>.
          </p>
        </div>
      );
    case "scheduled":
      return (
        <div>
          <p className="text-[13px] text-muted-foreground">Scheduled</p>
          <p className="display fire-text mt-1 text-[24px] leading-tight text-pretty">
            {p.publishAt ? `Goes public ${localWhen(p.publishAt)}` : "Goes public later"}
          </p>
          <p className="mt-1.5 text-[14px] text-muted-foreground">
            On <span className="text-foreground">{p.channelTitle}</span>, private until then.
          </p>
        </div>
      );
    case "failed":
      return <Head title="Didn't post" line={`To ${p.channelTitle}`} tone="danger" />;
    case "cancelled":
      return <Head title="Cancelled" line="Nothing was posted." />;
  }
}

function Head({ title, line, tone }: { title: string; line: string; tone?: "danger" }) {
  return (
    <div className="min-w-0">
      <p
        className={cn(
          "display text-[22px] leading-tight",
          tone === "danger" ? "text-foreground" : "fire-text",
        )}
      >
        {title}
      </p>
      <p className="mt-1 truncate text-[14px] text-muted-foreground">{line}</p>
    </div>
  );
}

function Failure({ p, returnPath }: { p: Publish; returnPath: string }) {
  const { line, next } = failureWords(p);
  return (
    <div className="pt-3">
      <p role="alert" className="text-[14px] text-pretty text-foreground/90">
        {line}
      </p>
      {next === "reconnect" ? (
        <button
          type="button"
          onClick={() => connectYouTube(returnPath)}
          className="fire mt-3.5 h-9 rounded-[11px] px-4 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-orange"
        >
          Reconnect YouTube
        </button>
      ) : next === "retry" ? (
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          The fields below are as you left them. Post again when you&apos;re ready.
        </p>
      ) : null}
    </div>
  );
}

function ExternalLink({ className, children, ...rest }: ComponentProps<"a">) {
  return (
    <a
      {...rest}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "inline-flex items-center outline-none transition-transform duration-200 hover:scale-[1.02] focus-visible:ring-2 focus-visible:ring-orange active:scale-[0.97] motion-reduce:transition-none",
        className,
      )}
    >
      {children}
    </a>
  );
}

/* ---------- Earlier posts of this video ---------- */

const TONE = {
  published: "success",
  scheduled: "live",
  failed: "danger",
  cancelled: "muted",
  queued: "neutral",
  uploading: "live",
  processing: "live",
} as const;

export function PastPosts({ posts }: { posts: Publish[] }) {
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby="past-posts" className="grid gap-2">
      <h3 id="past-posts" className="text-[13px] text-muted-foreground">
        Earlier posts
      </h3>
      <ul className="grid">
        <AnimatePresence initial={false}>
          {posts.map((p) => (
            <motion.li
              key={p.id}
              layout="position"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: EASE }}
              className="overflow-hidden border-t border-border first:border-t-0"
            >
              <div className="flex items-center gap-3 py-2.5">
                <ToneMark tone={TONE[p.status]} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] text-foreground">
                    {STATUS_WORD[p.status]}
                    <span className="text-muted-foreground"> on {p.channelTitle}</span>
                  </p>
                  <p className="text-[12px] text-muted-foreground/80">
                    {p.status === "scheduled" && p.publishAt
                      ? `Goes public ${localWhen(p.publishAt)}`
                      : sinceWhen(p.finishedAt ?? p.createdAt)}
                    {p.fake ? ", test mode" : ""}
                  </p>
                </div>
                {p.url && !p.fake && (
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 rounded-[6px] text-[13px] text-muted-foreground underline decoration-ink/20 underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange"
                  >
                    Watch
                  </a>
                )}
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
