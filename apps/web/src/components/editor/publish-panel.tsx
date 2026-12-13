"use client";

/**
 * Everything to paste into YouTube: pick a title, copy the description, tags and hashtags, save the
 * thumbnail. Every copy button says "Copied" in place.
 */
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import type { Format, Meta } from "@strix/shared";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CopyButton, InlineMessage, SwapText } from "./feedback";
import { Block, PanelLayout } from "./panel";
import { downloadFile, slugify } from "./video-utils";

const SPRING = { type: "spring", stiffness: 520, damping: 42 } as const;
const copyClass = "h-8 rounded-[10px] px-3 text-[13px]";

export function PublishPanel({
  videoId,
  meta,
  format,
  thumbnail,
  fallbackTitle,
}: {
  videoId: string;
  meta: Meta | null;
  format: Format;
  thumbnail: string | null;
  fallbackTitle: string;
}) {
  const storageKey = `strix:title:${videoId}`;
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [picked, setPicked] = useState(0);
  useEffect(() => {
    const saved = Number(window.localStorage.getItem(storageKey));
    if (Number.isInteger(saved) && saved > 0) setPicked(saved);
  }, [storageKey]);

  if (!meta) {
    return (
      <PanelLayout>
        <p className="pt-10 text-center text-[15px] text-pretty text-muted-foreground">Titles, description and tags appear here once the video is packaged.</p>
      </PanelLayout>
    );
  }

  const title = meta.titles[picked] ?? meta.titles[0] ?? fallbackTitle;
  const tags = meta.tags.join(", ");
  const hashtags = meta.hashtags.join(" ");
  const everything = [title, "", meta.description, "", `Tags: ${tags}`].join("\n");
  const pick = (i: number) => {
    setPicked(i);
    window.localStorage.setItem(storageKey, String(i));
  };

  return (
    <PanelLayout footer={<CopyButton text={everything} what="title, description and tags" label="Copy title, description and tags" variant="outline" className="h-10 w-full rounded-[12px]" />}>
      <Block label="Title" action={<CopyButton text={title} what="title" variant="ghost" className={copyClass} />}>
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
                onClick={() => pick(i)}
                onKeyDown={(e) => {
                  const dir = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
                  if (!dir) return;
                  e.preventDefault();
                  const next = (i + dir + meta.titles.length) % meta.titles.length;
                  pick(next);
                  (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
                }}
                className="relative flex items-start gap-3 rounded-[14px] px-3.5 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {on && <motion.span layoutId={`title-pick-${videoId}`} aria-hidden className="absolute inset-0 rounded-[14px] bg-raised ring-1 ring-flame/50" transition={SPRING} />}
                <span className={cn("relative flex-1 text-[15px] leading-snug text-pretty transition-colors duration-200", on ? "text-foreground" : "text-muted-foreground")}>{t}</span>
                <span className={cn("relative mt-0.5 text-[12px] tabular-nums", t.length > 70 ? "text-warning" : "text-muted-foreground/70")} title="YouTube shows about 70 characters">
                  {t.length}
                </span>
              </button>
            );
          })}
        </div>
      </Block>

      <Block label="Description" action={<CopyButton text={meta.description} what="description" variant="ghost" className={copyClass} />}>
        <div className="max-h-56 overflow-y-auto rounded-[14px] bg-raised/50 px-3.5 py-3 text-[14px] leading-relaxed whitespace-pre-wrap text-pretty text-foreground/90 ring-1 ring-border">
          {meta.description}
        </div>
      </Block>

      <Block label="Tags" action={<CopyButton text={tags} what="all tags" label="Copy all" variant="ghost" className={copyClass} />}>
        <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
          {meta.tags.map((t) => (
            <li key={t} className="rounded-full bg-raised/70 px-3 py-1 text-[13px] text-foreground/90 ring-1 ring-border">
              {t}
            </li>
          ))}
        </ul>
      </Block>

      <Block label="Hashtags" action={<CopyButton text={hashtags} what="all hashtags" label="Copy all" variant="ghost" className={copyClass} />}>
        <ul className="flex flex-wrap gap-1.5" aria-label="Hashtags">
          {meta.hashtags.map((t) => (
            <li key={t} className="rounded-full bg-raised/70 px-3 py-1 text-[13px] text-flame ring-1 ring-border">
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
            className={cn("rounded-[14px] bg-raised object-cover ring-1 ring-border", format === "short" ? "aspect-[9/16] w-40" : "aspect-video w-full")}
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
          {meta.disclosure && <p className="rounded-[14px] px-3.5 py-3 text-[14px] text-pretty text-muted-foreground ring-1 ring-border">{meta.disclosure}</p>}
        </div>
      )}
    </PanelLayout>
  );
}
