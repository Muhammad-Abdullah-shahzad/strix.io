"use client";

/**
 * The fields of a YouTube post, filled in and checked as you type: the channel, the title (any of the
 * package's three, or your own), description, tags, category, visibility (Schedule is Premium), the
 * "made for kids" answer YouTube requires, the synthetic-content disclosure, and the Strix thumbnail.
 */
import { useId } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  YOUTUBE_CATEGORIES,
  type Format,
  type Meta,
  type YouTubeConnection,
  type YouTubeStatus,
} from "@strix/shared";
import { cn } from "@/lib/utils";
import { atConnectionLimit, connectYouTube, localWhen } from "@/lib/youtube";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { EASE, InlineMessage } from "@/components/editor/feedback";
import { ChannelPicture } from "./channel-picture";
import {
  SCHEDULE_LEAD_MS,
  tagList,
  toLocalInput,
  type PublishDraft,
  type Problems,
  type Visibility,
} from "./publish-draft";

const SPRING = { type: "spring", stiffness: 520, damping: 42 } as const;

export const FIELD =
  "w-full rounded-[12px] bg-card px-3.5 text-[15px] text-foreground ring-1 ring-border outline-none transition-[box-shadow] duration-200 placeholder:text-muted-foreground/60 focus:ring-2 focus:ring-orange/60 aria-[invalid=true]:ring-destructive/60";
export const QUIET_LINK =
  "rounded-[6px] text-[13px] text-muted-foreground underline decoration-ink/20 underline-offset-4 outline-none transition-colors hover:text-foreground hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange";

const VISIBILITY: Array<{ id: Visibility; label: string; line: string }> = [
  { id: "private", label: "Private", line: "Only you can watch it." },
  { id: "unlisted", label: "Unlisted", line: "Anyone with the link can watch it." },
  { id: "public", label: "Public", line: "Everyone can find and watch it." },
  {
    id: "schedule",
    label: "Schedule",
    line: "It uploads now as private and goes public at the time you pick.",
  },
];

export function PublishForm({
  videoId,
  meta,
  format,
  thumbnail,
  status,
  connection,
  draft,
  problems,
  disabled,
}: {
  videoId: string;
  meta: Meta;
  format: Format;
  thumbnail: string | null;
  status: YouTubeStatus;
  connection: YouTubeConnection | null;
  draft: PublishDraft;
  /** The draft's own problems plus any the last Post found. */
  problems: Problems;
  disabled: boolean;
}) {
  const { draft: d, set } = draft;
  const upgrade = useUpgrade();
  const returnPath = `/videos/${encodeURIComponent(videoId)}`;
  const ids = { title: useId(), desc: useId(), tags: useId(), when: useId() };

  const chooseVisibility = (v: Visibility) => {
    if (v === "schedule" && !status.canSchedule) {
      upgrade.open("schedule", { from: "publish", onUpgraded: () => set("visibility", "schedule") });
      return;
    }
    set("visibility", v);
  };

  const otherTitles = meta.titles.map((t, i) => ({ t, i })).filter(({ t }) => t !== d.title);
  const tagChars = tagList(d.tags).join(",").length;

  return (
    <fieldset disabled={disabled} className="grid gap-7 disabled:opacity-70">
      <legend className="sr-only">Post to YouTube</legend>

      <ChannelPicker
        status={status}
        connection={connection}
        onPick={(id) => set("connectionId", id)}
        problem={problems.connection ?? null}
        onConnectAnother={() =>
          atConnectionLimit(status)
            ? upgrade.open("youtube-channel", {
                from: "publish",
                onUpgraded: () => connectYouTube(returnPath),
              })
            : connectYouTube(returnPath)
        }
        onReconnect={() => connectYouTube(returnPath)}
      />

      {meta.sensitiveWarning && (
        <p className="flex gap-2.5 rounded-[14px] bg-warning/8 px-3.5 py-3 text-[14px] text-pretty ring-1 ring-warning/30">
          <span aria-hidden className="mt-[7px] size-[7px] shrink-0 rounded-full bg-warning" />
          {meta.sensitiveWarning}
        </p>
      )}

      <Field
        label="Title"
        htmlFor={ids.title}
        count={`${d.title.trim().length}/100`}
        over={d.title.trim().length > 100}
        problem={problems.title}
      >
        <input
          id={ids.title}
          value={d.title}
          onChange={(e) => set("title", e.target.value)}
          aria-invalid={!!problems.title}
          className={cn(FIELD, "h-11")}
        />
        {otherTitles.length > 0 && (
          <div className="mt-2 grid gap-0.5">
            <p className="text-[12px] text-muted-foreground/80">Or use</p>
            {otherTitles.map(({ t, i }) => (
              <motion.button
                key={i}
                layout="position"
                type="button"
                onClick={() => draft.pick(i)}
                transition={SPRING}
                className="rounded-[10px] px-2 py-1.5 -mx-2 text-left text-[14px] leading-snug text-pretty text-muted-foreground outline-none transition-colors hover:bg-sand/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange"
              >
                {t}
              </motion.button>
            ))}
          </div>
        )}
      </Field>

      <Field
        label="Description"
        htmlFor={ids.desc}
        count={
          new TextEncoder().encode(d.description).length > 4500
            ? `${new TextEncoder().encode(d.description).length}/5000`
            : undefined
        }
        over={new TextEncoder().encode(d.description).length > 5000}
        problem={problems.description}
      >
        <textarea
          id={ids.desc}
          value={d.description}
          onChange={(e) => set("description", e.target.value)}
          aria-invalid={!!problems.description}
          rows={7}
          className={cn(FIELD, "max-h-72 min-h-32 resize-y py-3 text-[14px] leading-relaxed")}
        />
      </Field>

      <Field
        label="Tags"
        htmlFor={ids.tags}
        hint="Separated by commas"
        count={`${tagChars}/500`}
        over={tagChars > 500}
        problem={problems.tags}
      >
        <textarea
          id={ids.tags}
          value={d.tags}
          onChange={(e) => set("tags", e.target.value)}
          aria-invalid={!!problems.tags}
          rows={2}
          className={cn(FIELD, "resize-none py-2.5 text-[14px] leading-relaxed")}
        />
      </Field>

      <div className="grid gap-2">
        <span className="text-[13px] text-muted-foreground" id={`${ids.title}-cat`}>
          Category
        </span>
        <Select value={d.categoryId} onValueChange={(v) => set("categoryId", v)} disabled={disabled}>
          <SelectTrigger
            aria-labelledby={`${ids.title}-cat`}
            className="h-11! w-full rounded-[12px] border-0 bg-card text-[15px] shadow-none ring-1 ring-border hover:bg-accent/60"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            {YOUTUBE_CATEGORIES.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <span className="text-[13px] text-muted-foreground" id={`${ids.when}-vis`}>
          Visibility
        </span>
        <Segmented
          label={`${ids.when}-vis`}
          name="visibility"
          value={d.visibility}
          options={VISIBILITY.map((v) => ({
            id: v.id,
            label: v.label,
            muted: v.id === "schedule" && !status.canSchedule,
          }))}
          onChange={chooseVisibility}
        />
        <Swap text={VISIBILITY.find((v) => v.id === d.visibility)?.line ?? ""} />
        <AnimatePresence initial={false}>
          {d.visibility === "schedule" && (
            <motion.div
              key="when"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.26, ease: EASE }}
              className="overflow-hidden"
            >
              <div className="grid gap-1.5 pt-2">
                <label htmlFor={ids.when} className="text-[13px] text-muted-foreground">
                  Goes public
                </label>
                <input
                  id={ids.when}
                  type="datetime-local"
                  value={d.when}
                  min={toLocalInput(new Date(Date.now() + SCHEDULE_LEAD_MS))}
                  onChange={(e) => set("when", e.target.value)}
                  aria-invalid={!!problems.when}
                  className={cn(FIELD, "h-11 [color-scheme:dark] tabular-nums")}
                />
                {!problems.when && d.when && !Number.isNaN(new Date(d.when).getTime()) && (
                  <p className="text-[13px] text-muted-foreground">
                    {cap(localWhen(new Date(d.when).toISOString()))}, your time.
                  </p>
                )}
                <InlineMessage message={problems.when ?? null} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="grid gap-2">
        <span className="text-[13px] text-muted-foreground" id={`${ids.when}-kids`}>
          Made for kids?
        </span>
        <Segmented
          label={`${ids.when}-kids`}
          name="kids"
          value={d.madeForKids === null ? null : d.madeForKids ? "yes" : "no"}
          options={[
            { id: "yes", label: "Yes" },
            { id: "no", label: "No" },
          ]}
          onChange={(v) => set("madeForKids", v === "yes")}
          invalid={!!problems.madeForKids}
        />
        <p className="text-[13px] text-pretty text-muted-foreground">
          YouTube asks this of every video. Choose Yes only if it&apos;s made for children.
        </p>
        <InlineMessage message={problems.madeForKids ?? null} className="-mt-1" />
      </div>

      <div className="grid gap-4">
        <Toggle
          on={d.synthetic}
          onChange={(v) => set("synthetic", v)}
          label="Contains realistic altered or synthetic content"
          line="Turn on if it shows realistic people, places or events that didn't happen. Cartoon and animated styles usually don't need it."
        />
        {thumbnail && (
          <Toggle
            on={d.thumbnail}
            onChange={(v) => set("thumbnail", v)}
            label="Use the Strix thumbnail"
            aside={
              <img
                src={thumbnail}
                alt=""
                className={cn(
                  "rounded-[8px] bg-sand object-cover ring-1 ring-border transition-opacity duration-200",
                  format === "short" ? "aspect-[9/16] w-9" : "aspect-video w-16",
                  !d.thumbnail && "opacity-40",
                )}
              />
            }
          />
        )}
      </div>
    </fieldset>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- The channel ---------- */

function ChannelPicker({
  status,
  connection,
  onPick,
  onConnectAnother,
  onReconnect,
  problem,
}: {
  status: YouTubeStatus;
  connection: YouTubeConnection | null;
  onPick: (id: string) => void;
  onConnectAnother: () => void;
  onReconnect: () => void;
  problem: string | null;
}) {
  const many = status.connections.length > 1;
  const broken = connection && connection.status !== "active";
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-muted-foreground">{many ? "Post to" : "Posting to"}</span>
        <button type="button" onClick={onConnectAnother} className={QUIET_LINK}>
          Connect another
        </button>
      </div>
      {many ? (
        <div role="radiogroup" aria-label="Channel" className="grid gap-1">
          {status.connections.map((c) => {
            const on = connection?.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onPick(c.id)}
                className="relative flex items-center gap-3 rounded-[14px] px-3 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-orange"
              >
                {on && (
                  <motion.span
                    layoutId="yt-channel-pick"
                    aria-hidden
                    className="absolute inset-0 rounded-[14px] bg-orange-soft/50 ring-1 ring-orange/45"
                    transition={SPRING}
                  />
                )}
                <ChannelPicture
                  title={c.title}
                  src={c.thumbnailUrl}
                  size={30}
                  dim={c.status !== "active"}
                  className="relative"
                />
                <span
                  className={cn(
                    "relative min-w-0 flex-1 truncate text-[15px] transition-colors",
                    on ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {c.title}
                </span>
                {c.status !== "active" && (
                  <span className="relative text-[12px] text-warning">
                    {c.status === "expired" ? "Expired" : "Revoked"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        connection && (
          <div className="flex items-center gap-3 rounded-[14px] bg-sand/45 px-3 py-2.5">
            <ChannelPicture title={connection.title} src={connection.thumbnailUrl} size={34} dim={!!broken} />
            <span className="min-w-0 flex-1 truncate text-[15px] text-foreground">{connection.title}</span>
          </div>
        )
      )}
      <AnimatePresence initial={false}>
        {(broken || problem) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-1">
              <p role="alert" className="text-[14px] text-pretty text-destructive">
                {broken ? "This connection stopped working." : problem}
              </p>
              {broken && (
                <button
                  type="button"
                  onClick={onReconnect}
                  className="h-9 rounded-[11px] bg-card px-4 text-[14px] font-medium text-foreground ring-1 ring-orange/45 outline-none transition-shadow hover:ring-orange focus-visible:ring-2 focus-visible:ring-orange"
                >
                  Reconnect
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Small controls ---------- */

function Field({
  label,
  htmlFor,
  hint,
  count,
  over,
  problem,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  count?: string;
  over?: boolean;
  problem?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-[13px] text-muted-foreground">
          {label}
          {hint && <span className="text-muted-foreground/60">, {hint.toLowerCase()}</span>}
        </label>
        {count && (
          <span
            className={cn(
              "text-[12px] tabular-nums transition-colors",
              over ? "text-destructive" : "text-muted-foreground/70",
            )}
          >
            {count}
          </span>
        )}
      </div>
      {children}
      <InlineMessage message={problem ?? null} className="-mt-1" />
    </div>
  );
}

/** A quiet segmented choice whose selection slides; it can start with nothing chosen. */
function Segmented<T extends string>({
  label,
  name,
  value,
  options,
  onChange,
  invalid,
}: {
  label: string;
  name: string;
  value: T | null;
  options: Array<{ id: T; label: string; muted?: boolean }>;
  onChange: (v: T) => void;
  invalid?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={label}
      aria-invalid={invalid || undefined}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      className={cn(
        "grid gap-1 rounded-[14px] bg-sand/60 p-1 ring-1 transition-[box-shadow]",
        invalid ? "ring-destructive/55" : "ring-transparent",
      )}
    >
      {options.map((o, i) => {
        const on = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (value === null && i === 0) ? 0 : -1}
            onClick={() => onChange(o.id)}
            onKeyDown={(e) => {
              const dir =
                e.key === "ArrowRight" || e.key === "ArrowDown"
                  ? 1
                  : e.key === "ArrowLeft" || e.key === "ArrowUp"
                    ? -1
                    : 0;
              if (!dir) return;
              e.preventDefault();
              const next = options[(i + dir + options.length) % options.length];
              if (next && !next.muted) onChange(next.id);
              (
                e.currentTarget.parentElement?.children[(i + dir + options.length) % options.length] as
                  HTMLElement | undefined
              )?.focus();
            }}
            className="relative flex h-9 min-w-0 items-center justify-center rounded-[10px] px-1.5 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-orange"
          >
            {on && (
              <motion.span
                layoutId={`seg-${name}`}
                aria-hidden
                className="absolute inset-0 rounded-[10px] bg-card shadow-card ring-1 ring-orange/40"
                transition={SPRING}
              />
            )}
            <span
              className={cn(
                "relative truncate transition-colors duration-200",
                on
                  ? "text-foreground"
                  : o.muted
                    ? "text-muted-foreground/60 hover:text-muted-foreground"
                    : "text-muted-foreground hover:text-foreground",
              )}
            >
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** A switch row: what it is, one line on when it applies, and a knob that slides. */
function Toggle({
  on,
  onChange,
  label,
  line,
  aside,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
  line?: string;
  aside?: React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3.5">
      {aside && <div className="shrink-0 pt-0.5">{aside}</div>}
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block cursor-pointer text-[14px] leading-snug text-foreground">
          {label}
        </label>
        {line && <p className="mt-1 text-[13px] leading-snug text-pretty text-muted-foreground">{line}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => onChange(!on)}
        className={cn(
          "relative mt-0.5 flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 ring-1 outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-orange",
          on ? "justify-end bg-orange ring-orange" : "justify-start bg-ink/15 ring-transparent",
        )}
      >
        <motion.span
          layout
          transition={SPRING}
          className="block size-5 rounded-full bg-card shadow-[0_1px_2px_rgb(11_20_48/0.3)]"
        />
      </button>
    </div>
  );
}

/** A line that slides when it changes. */
function Swap({ text }: { text: string }) {
  return (
    <div className="relative min-h-5 overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.p
          key={text}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: EASE }}
          className="text-[13px] text-pretty text-muted-foreground"
        >
          {text}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
