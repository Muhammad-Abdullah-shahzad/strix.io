"use client";

/**
 * A day's side panel: it slides in from the right (full width on phones). An open day gets "Add a video";
 * a day that can still change gets its topic, time, style, format and product link, "Move to…" (the
 * keyboard's way to drag), Skip, Make now and Remove; a day on its way shows what happens next and its video.
 */
import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  planAllowsStyle,
  type CalendarEntry,
  type CalendarView,
  type Format,
  type Style,
} from "@strix/shared";
import { useMe, videosLeft } from "@/lib/account";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SwapText } from "@/components/motion/swap-text";
import { PremiumMark } from "@/components/upgrade/premium-mark";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import {
  STYLE_CHOICES,
  canMakeNow,
  dayWords,
  isEditable,
  isRemovable,
  localEcho,
  nextWords,
  problemWords,
  styleLabel,
  timeOf,
  timeWords,
  zoneWords,
} from "./calendar-model";
import { Choice, Field, NativeSelect, inputClass } from "./fields";
import { StatusMark } from "./status-mark";
import { problemOf, useCalendarChanges } from "./use-calendar";

const EASE = [0.22, 1, 0.36, 1] as const;

export function DayPanel({
  date,
  view,
  today,
  onClose,
  onMoved,
}: {
  date: string | null;
  view: CalendarView;
  today: string;
  onClose: () => void;
  /** The day moved to another date (the panel follows it). */
  onMoved: (date: string) => void;
}) {
  const reduce = useReducedMotion();
  const entry = date ? view.entries.find((e) => e.date === date) : undefined;
  // The edit form starts fresh whenever the day changes; "Saved" survives that for the save that caused it.
  const [savedStamp, setSavedStamp] = useState<string | null>(null);
  const open = date !== null;
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-[rgb(243_247_255/0.55)] backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              />
            </DialogPrimitive.Overlay>
            <DialogPrimitive.Content asChild forceMount aria-describedby={undefined}>
              <motion.aside
                className="fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-y-auto border-l border-border bg-white shadow-[0_0_60px_-20px_rgb(11_20_48/0.35)] outline-none sm:w-[440px] sm:rounded-l-[22px]"
                initial={reduce ? { opacity: 0 } : { x: "100%" }}
                animate={reduce ? { opacity: 1 } : { x: 0 }}
                exit={reduce ? { opacity: 0 } : { x: "100%" }}
                transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 340, damping: 36 }}
              >
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(120%_100%_at_70%_0%,rgb(35_80_255/0.16),transparent_70%)]"
                />
                {date && (
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={`${date}-${entry?.id ?? "open"}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.22, ease: EASE }}
                      className="relative flex flex-1 flex-col"
                    >
                      <PanelHead date={date} entry={entry} view={view} />
                      {entry ? (
                        <DayDetails
                          key={`${entry.id}-${entry.updatedAt}`}
                          entry={entry}
                          view={view}
                          today={today}
                          onClose={onClose}
                          onMoved={onMoved}
                          justSaved={savedStamp === entry.updatedAt}
                          onSaved={setSavedStamp}
                        />
                      ) : (
                        <AddDay date={date} today={today} view={view} />
                      )}
                    </motion.div>
                  </AnimatePresence>
                )}
              </motion.aside>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}

function PanelHead({
  date,
  entry,
  view,
}: {
  date: string;
  entry: CalendarEntry | undefined;
  view: CalendarView;
}) {
  const words = dayWords(date);
  const zone = view.settings?.timezone;
  const echo = entry && zone ? localEcho(entry.publishAt, zone) : null;
  return (
    <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
      <div className="min-w-0">
        <p className="text-[12px] font-semibold tracking-[0.08em] text-orange-ink uppercase">{words.long}</p>
        <DialogPrimitive.Title className="display mt-1 text-[28px] leading-tight text-foreground">
          {words.dayMonth}
        </DialogPrimitive.Title>
        {entry && (
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
            <StatusMark status={entry.status} size="md" />
            <span aria-hidden>·</span>
            <span>
              {timeWords(timeOf(entry, view.settings))}
              {zone ? `, ${zoneWords(zone)}` : ""}
              {echo ? ` (${echo})` : ""}
            </span>
          </p>
        )}
      </div>
      <DialogPrimitive.Close asChild>
        <button
          type="button"
          className="-mr-2 rounded-full px-3 py-1.5 text-[13px] font-semibold text-muted-foreground outline-none transition-colors hover:bg-sand/60 hover:text-foreground focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.3)]"
        >
          Close
        </button>
      </DialogPrimitive.Close>
    </div>
  );
}

/* ---------- An open day ---------- */

function AddDay({ date, today, view }: { date: string; today: string; view: CalendarView }) {
  const { add } = useCalendarChanges();
  const [topic, setTopic] = useState("");
  const [product, setProduct] = useState("");
  if (date < today)
    return (
      <p className="px-6 text-[14px] text-muted-foreground">
        This day has passed. Pick today or a later day to plan a video.
      </p>
    );
  if (!view.settings)
    return (
      <p className="px-6 text-[14px] text-muted-foreground">
        Save the calendar settings first: Strix needs your time zone and post time.
      </p>
    );
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    add.mutate({ date, topic: topic.trim(), productUrl: product.trim() || null });
  };
  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-5 px-6 pb-6">
      <p className="text-[14px] text-muted-foreground">Nothing is planned for this day yet.</p>
      <Field label="Topic" error={add.isError ? problemOf(add.error) : null}>
        {({ id, describedBy, invalid }) => (
          <textarea
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            rows={3}
            maxLength={200}
            placeholder="Why Venice was built on ten million tree trunks"
            className={cn(inputClass, "h-auto resize-none py-2.5 leading-snug")}
          />
        )}
      </Field>
      <Field label="Product link (optional)" hint="Makes this a product video from that page.">
        {({ id, describedBy }) => (
          <input
            id={id}
            aria-describedby={describedBy}
            type="url"
            inputMode="url"
            value={product}
            onChange={(e) => setProduct(e.target.value)}
            placeholder="https://"
            className={inputClass}
          />
        )}
      </Field>
      <div className="mt-auto">
        <Button
          type="submit"
          disabled={topic.trim().length < 3 || add.isPending}
          className="h-11 w-full rounded-[12px] text-[15px]"
        >
          <SwapText value={add.isPending ? "Adding" : "Add to this day"} />
        </Button>
      </div>
    </form>
  );
}

/* ---------- A planned day ---------- */

function DayDetails({
  entry,
  view,
  today,
  onClose,
  onMoved,
  justSaved,
  onSaved,
}: {
  entry: CalendarEntry;
  view: CalendarView;
  today: string;
  onClose: () => void;
  onMoved: (date: string) => void;
  justSaved: boolean;
  onSaved: (updatedAt: string) => void;
}) {
  const { update, remove, makeNow } = useCalendarChanges();
  const me = useMe();
  const upgrade = useUpgrade();
  const plan = me.data?.usage.plan ?? "free";
  const settings = view.settings;
  const editable = isEditable(entry.status);

  const [topic, setTopic] = useState(entry.topic);
  const [time, setTime] = useState(entry.postTime ?? "");
  const [style, setStyle] = useState<Style | "">(entry.style ?? "");
  const [format, setFormat] = useState<Format | "default">(entry.format ?? "default");
  const [product, setProduct] = useState(entry.productUrl ?? "");
  const [moveTo, setMoveTo] = useState(entry.date);

  const dirty =
    topic.trim() !== entry.topic ||
    (time || null) !== entry.postTime ||
    (style || null) !== entry.style ||
    (format === "default" ? null : format) !== entry.format ||
    (product.trim() || null) !== entry.productUrl;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    update.mutate(
      {
        id: entry.id,
        patch: {
          topic: topic.trim(),
          postTime: time || null,
          style: style || null,
          format: format === "default" ? null : format,
          productUrl: product.trim() || null,
        },
      },
      { onSuccess: (d) => onSaved(d.updatedAt) },
    );
  };

  const move = () => {
    if (!moveTo || moveTo === entry.date) return;
    update.mutate({ id: entry.id, patch: { date: moveTo } }, { onSuccess: (d) => onMoved(d.date) });
  };

  const pickStyle = (v: string) => {
    if (v && !planAllowsStyle(plan, v as Style)) {
      upgrade.open("locked-style", { style: v as Style, from: "calendar" });
      return;
    }
    setStyle(v as Style | "");
  };

  const left = videosLeft(me.data?.usage);
  const problem = problemWords(entry.errorCode, entry.error);
  const busy = update.isPending || remove.isPending || makeNow.isPending;
  const actionError = [update, remove, makeNow]
    .map((m) => (m.isError ? problemOf(m.error) : null))
    .find(Boolean);

  return (
    <div className="flex flex-1 flex-col">
      <AnimatePresence initial={false}>
        {problem && entry.status !== "skipped" && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mx-6 mb-4 rounded-[12px] border border-destructive/25 bg-destructive/[0.05] px-3.5 py-2.5 text-[13.5px] leading-snug text-foreground"
          >
            {problem}
          </motion.p>
        )}
      </AnimatePresence>

      {editable ? (
        <form onSubmit={save} className="flex flex-col gap-5 px-6">
          <Field label="Topic">
            {({ id, describedBy }) => (
              <textarea
                id={id}
                aria-describedby={describedBy}
                value={topic}
                onChange={(e) => {
                  setTopic(e.target.value);
                }}
                rows={3}
                maxLength={200}
                className={cn(inputClass, "h-auto resize-none py-2.5 text-[15px] leading-snug")}
              />
            )}
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field
              label="Goes live at"
              hint={
                time
                  ? "This day only."
                  : `The calendar's time${settings ? `, ${timeWords(settings.postTime)}` : ""}.`
              }
            >
              {({ id, describedBy }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  type="time"
                  value={time || settings?.postTime || "18:00"}
                  onChange={(e) => {
                    setTime(e.target.value === settings?.postTime ? "" : e.target.value);
                  }}
                  className={cn(inputClass, "tabular-nums")}
                />
              )}
            </Field>
            <Field label="Format">
              {({ describedBy }) => (
                <Choice
                  name={`format-${entry.id}`}
                  label="Format"
                  describedBy={describedBy}
                  value={format}
                  options={[
                    { value: "default", label: settings?.format === "long" ? "Long" : "Short" },
                    {
                      value: settings?.format === "long" ? "short" : "long",
                      label: settings?.format === "long" ? "Short" : "Long",
                    },
                  ]}
                  onChange={(v) => {
                    setFormat(v as Format | "default");
                  }}
                />
              )}
            </Field>
          </div>
          <Field label="Style">
            {({ id, describedBy }) => (
              <NativeSelect
                id={id}
                aria-describedby={describedBy}
                value={style}
                onChange={(e) => {
                  pickStyle(e.target.value);
                }}
              >
                <option value="">
                  The calendar&apos;s style{settings ? ` (${styleLabel(settings.style)})` : ""}
                </option>
                {STYLE_CHOICES.map((s) => (
                  <option key={s} value={s}>
                    {styleLabel(s)}
                    {planAllowsStyle(plan, s) ? "" : " (Premium)"}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Product link" hint="With a link, the video is made from that product page.">
            {({ id, describedBy }) => (
              <input
                id={id}
                aria-describedby={describedBy}
                type="url"
                inputMode="url"
                value={product}
                placeholder="https://"
                onChange={(e) => {
                  setProduct(e.target.value);
                }}
                className={inputClass}
              />
            )}
          </Field>
          <Button
            type="submit"
            variant={dirty ? "default" : "outline"}
            disabled={!dirty || topic.trim().length < 3 || busy}
            className="h-10 self-start rounded-[11px] px-5"
          >
            <SwapText
              value={
                update.isPending && update.variables?.patch.topic !== undefined
                  ? "Saving"
                  : justSaved && !dirty
                    ? "Saved"
                    : "Save changes"
              }
            />
          </Button>

          <div className="h-px bg-border" />

          <Field
            label="Move to…"
            hint="Or drag the day in the month. A day already planned there swaps with this one."
          >
            {({ id, describedBy }) => (
              <div className="flex gap-2">
                <input
                  id={id}
                  aria-describedby={describedBy}
                  type="date"
                  min={today}
                  value={moveTo}
                  onChange={(e) => setMoveTo(e.target.value)}
                  className={cn(inputClass, "tabular-nums")}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={move}
                  disabled={!moveTo || moveTo === entry.date || moveTo < today || busy}
                  className="h-10 rounded-[11px] px-4"
                >
                  Move
                </Button>
              </div>
            )}
          </Field>
        </form>
      ) : (
        <div className="flex flex-col gap-3 px-6">
          <p className="text-[17px] leading-snug font-semibold text-pretty text-foreground">{entry.topic}</p>
          <p className="text-[13.5px] text-muted-foreground">
            {styleLabel(entry.style ?? settings?.style ?? "kinetic-explainer")}
            {(entry.format ?? settings?.format) === "long" ? ", long-form" : ", Short"}
            {entry.productUrl ? ", product video" : ""}
          </p>
        </div>
      )}

      <div className={cn("flex flex-col gap-3 px-6 pb-6", editable ? "mt-auto pt-8" : "pt-6")}>
        <p className="text-[13.5px] leading-snug text-muted-foreground">{nextWords(entry, view)}</p>
        {actionError && (
          <p role="alert" className="text-[13px] font-medium text-destructive">
            {actionError}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {entry.videoId && (
            <Button
              asChild
              variant={canMakeNow(entry.status) ? "outline" : "default"}
              className="h-11 rounded-[12px] px-5 text-[14.5px]"
            >
              <Link href={`/videos/${encodeURIComponent(entry.videoId)}`}>Open the video</Link>
            </Button>
          )}
          {canMakeNow(entry.status) && (
            <Button
              type="button"
              onClick={() => makeNow.mutate(entry.id)}
              disabled={busy || dirty}
              className="h-11 rounded-[12px] px-5 text-[14.5px]"
            >
              <SwapText value={makeNow.isPending ? "Starting" : "Make it now"} />
            </Button>
          )}
          {editable && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => update.mutate({ id: entry.id, patch: { skipped: entry.status !== "skipped" } })}
              className="h-11 rounded-[12px] px-5 text-[14.5px]"
            >
              {entry.status === "skipped" ? "Bring the day back" : "Skip this day"}
            </Button>
          )}
          {isRemovable(entry.status) && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => remove.mutate(entry.id, { onSuccess: onClose })}
              className="h-11 rounded-[12px] px-4 text-[14.5px] text-muted-foreground hover:text-destructive"
            >
              Remove
            </Button>
          )}
        </div>
        {canMakeNow(entry.status) && (
          <p className="text-[12.5px] text-muted-foreground">
            {dirty ? "Save your changes first. " : ""}
            {left === null
              ? "It counts as one of this month's videos."
              : `It counts as one of your videos (${left} left).`}
            {plan === "free" && (
              <span className="mt-1.5 flex items-center gap-1.5">
                With <PremiumMark /> Strix makes and posts each day by itself.
              </span>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
