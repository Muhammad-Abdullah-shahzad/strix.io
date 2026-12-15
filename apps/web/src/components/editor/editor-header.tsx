"use client";

/**
 * Top of the editor: the video's title, fire-lit; its style, shape and length in plain words; and
 * the two things you do with a finished video: download it, or make another from it.
 */
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import type { DuplicateRequest, Style, VideoDetail } from "@strix/shared";
import { api, assetUrl, qk } from "@/lib/api";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { VideoStatusBadge, isJobActive } from "@/components/video-status-badge";
import { EASE, InlineMessage, SwapText } from "./feedback";
import { StyleTag } from "./style-tag";
import { paywallOf } from "@/lib/paywall";
import {
  BUILT_STYLES,
  downloadFile,
  errorText,
  formatWords,
  lengthWords,
  slugify,
  styleLabel,
  worldColor,
} from "./video-utils";

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 14, filter: "blur(6px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  transition: { delay, duration: 0.6, ease: EASE },
});

export function EditorHeader({
  detail,
  versioned,
}: {
  detail: VideoDetail;
  versioned: (path: string | null) => string | null;
}) {
  const { summary } = detail;
  const created = new Date(summary.createdAt);
  const [message, setMessage] = useState<string | null>(null);
  const length = lengthWords(summary.durationSec);
  const showStatus = summary.status !== "ready" && !isJobActive(summary.job);

  return (
    <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pt-7 pb-5">
      <div className="min-w-[min(100%,22rem)] flex-1">
        <motion.div {...rise(0)}>
          <Link
            href="/library"
            className="-ml-1 rounded-[6px] px-1 text-[14px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            Library
          </Link>
        </motion.div>
        <motion.h1
          {...rise(0.05)}
          className="display fire-text mt-1.5 pb-1 text-[clamp(28px,2.9vw,44px)] leading-[1.06]"
        >
          {summary.title}
        </motion.h1>
        <motion.p
          {...rise(0.12)}
          className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] text-muted-foreground"
        >
          <span>
            <StyleTag style={summary.style} className="text-foreground" />
            <span>
              , {formatWords(summary.format)}
              {length ? `, ${length} long` : ""}. Made{" "}
              <time dateTime={summary.createdAt} title={created.toLocaleString()}>
                {formatRelative(summary.createdAt)}
              </time>
              .
            </span>
          </span>
          {showStatus && <VideoStatusBadge status={summary.status} job={summary.job} />}
        </motion.p>
      </div>

      <motion.div {...rise(0.18)} className="flex max-w-sm shrink-0 flex-col items-end pb-1">
        <div className="flex items-center gap-2">
          <DuplicateMenu detail={detail} onError={setMessage} />
          <DownloadMenu detail={detail} versioned={versioned} onError={setMessage} />
        </div>
        <InlineMessage message={message} className="text-right" />
      </motion.div>
    </header>
  );
}

function DownloadMenu({
  detail,
  versioned,
  onError,
}: {
  detail: VideoDetail;
  versioned: (path: string | null) => string | null;
  onError: (message: string | null) => void;
}) {
  const name = slugify(detail.summary.title);
  const [busy, setBusy] = useState(false);
  const download = async (path: string | null, filename: string, what: string) => {
    onError(null);
    setBusy(true);
    onError(await downloadFile(versioned(path), filename, what));
    setBusy(false);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button disabled={busy} className="h-11 rounded-[14px] px-6 text-[15px]">
          <SwapText>{busy ? "Downloading…" : "Download"}</SwapText>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-[14px] p-1.5">
        <MenuItem
          disabled={!detail.files.video}
          onSelect={() => void download(detail.files.video, `${name}.mp4`, "video")}
          title="The video"
          note="MP4, ready to upload"
        />
        <MenuItem
          disabled={!detail.files.srt}
          onSelect={() => void download(detail.files.srt, `${name}.srt`, "captions")}
          title="Captions"
          note="SRT file"
        />
        <MenuItem
          disabled={!detail.files.thumbnail}
          onSelect={() => void download(detail.files.thumbnail, `${name}-thumbnail.png`, "thumbnail")}
          title="Thumbnail"
          note="PNG image"
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MenuItem({
  title,
  note,
  ...props
}: React.ComponentProps<typeof DropdownMenuItem> & { title: string; note: string }) {
  return (
    <DropdownMenuItem className="flex-col items-start gap-0.5 rounded-[10px] px-3 py-2" {...props}>
      <span className="text-[14px]">{title}</span>
      <span className="text-[12px] text-muted-foreground">{note}</span>
    </DropdownMenuItem>
  );
}

function DuplicateMenu({
  detail,
  onError,
}: {
  detail: VideoDetail;
  onError: (message: string | null) => void;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const [styleOpen, setStyleOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const id = detail.summary.id;

  const duplicate = useMutation({
    mutationFn: (req: DuplicateRequest) => api.duplicate(id, req),
    onMutate: () => onError(null),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: qk.videos });
      setOpening(true);
      setStyleOpen(false);
      router.push(`/videos/${encodeURIComponent(res.id)}`);
    },
    onError: (err) => {
      // A plan refusal opens the upgrade popup (lib/paywall.ts), so it needs no error text of its own.
      if (paywallOf(err)) {
        setStyleOpen(false);
        return;
      }
      if (!styleOpen) onError(`Couldn't duplicate: ${errorText(err)}`);
    },
  });

  const label = opening ? "Opening the copy…" : duplicate.isPending ? "Duplicating…" : "Duplicate";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            disabled={duplicate.isPending || opening}
            className="h-11 rounded-[14px] px-5 text-[15px]"
          >
            <SwapText>{label}</SwapText>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72 rounded-[14px] p-1.5">
          <MenuItem
            onSelect={() => duplicate.mutate({ fresh: false })}
            title="Same video again"
            note="Same script and scenes, rendered again."
          />
          <MenuItem
            onSelect={() => duplicate.mutate({ fresh: true })}
            title="New take"
            note="Same brief, a fresh script and scenes."
          />
          <DropdownMenuSeparator />
          <MenuItem
            onSelect={() => {
              duplicate.reset();
              setStyleOpen(true);
            }}
            title="In another style…"
            note="Same script, drawn in a different style."
          />
        </DropdownMenuContent>
      </DropdownMenu>

      <StyleDialog
        open={styleOpen}
        onOpenChange={setStyleOpen}
        current={detail.summary.style}
        format={detail.summary.format}
        pending={duplicate.isPending || opening}
        error={duplicate.isError && !paywallOf(duplicate.error) ? errorText(duplicate.error) : null}
        onPick={(style) => duplicate.mutate({ fresh: false, patch: { style } })}
      />
    </>
  );
}

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

function StyleDialog({
  open,
  onOpenChange,
  current,
  format,
  pending,
  error,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  current: Style;
  format: "short" | "long";
  pending: boolean;
  error: string | null;
  onPick: (style: Style) => void;
}) {
  const styles = useQuery({ queryKey: qk.styles, queryFn: api.styles, staleTime: 5 * 60_000, enabled: open });
  const options = (
    styles.data
      ?.filter((s) => s.built)
      .map((s) => ({ id: s.id, description: s.description as string | null, still: assetUrl(s.stillUrl) })) ??
    BUILT_STYLES.map((s) => ({ id: s, description: null as string | null, still: null as string | null }))
  ).filter((s) => s.id !== current);
  const [picked, setPicked] = useState<Style | null>(null);
  const choice = picked && options.some((o) => o.id === picked) ? picked : null;
  const info = options.find((o) => o.id === choice);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[28px] sm:max-w-[720px]">
        <DialogHeader>
          <DialogTitle className="display text-[28px] leading-tight">Make it in another style</DialogTitle>
          <DialogDescription className="text-[15px]">
            Strix keeps the script and the voice and draws every scene again in the new style. This{" "}
            {format === "short" ? "short" : "video"} stays as it is.
          </DialogDescription>
        </DialogHeader>
        <div role="radiogroup" aria-label="Style" className="flex gap-3 overflow-x-auto pt-1 pb-2">
          {options.map((o, i) => {
            const on = choice === o.id;
            return (
              <motion.button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPicked(o.id)}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...SPRING, delay: i * 0.035 }}
                className="w-[92px] shrink-0 rounded-[16px] text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="relative block aspect-[9/16] overflow-hidden rounded-[16px] bg-sand shadow-card">
                  {o.still && (
                    <img
                      src={o.still}
                      alt=""
                      className={cn(
                        "absolute inset-0 size-full object-cover transition-opacity duration-300",
                        on ? "opacity-100" : "opacity-60",
                      )}
                    />
                  )}
                  {on && (
                    <motion.span
                      layoutId="another-style"
                      className="absolute inset-0 rounded-[16px] ring-2 ring-orange-deep ring-inset"
                      transition={SPRING}
                    />
                  )}
                </span>
                <span className="mt-2 flex items-center gap-1.5 text-[13px] leading-tight">
                  <span
                    aria-hidden
                    className="size-[7px] shrink-0 rounded-full"
                    style={{ background: worldColor(o.id) }}
                  />
                  <span className={on ? "text-foreground" : "text-muted-foreground"}>{styleLabel(o.id)}</span>
                </span>
              </motion.button>
            );
          })}
        </div>
        <p className="min-h-6 text-[14px] text-pretty text-muted-foreground">
          {info?.description ?? (choice ? null : "Pick a style to see what it looks like.")}
        </p>
        <InlineMessage message={error} className="-mt-2" />
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="h-10 rounded-[12px]">
            Cancel
          </Button>
          <Button
            disabled={!choice || pending}
            onClick={() => choice && onPick(choice)}
            className="h-10 rounded-[12px] px-5"
          >
            <SwapText>
              {pending ? "Starting…" : choice ? `Make it in ${styleLabel(choice)}` : "Pick a style"}
            </SwapText>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
