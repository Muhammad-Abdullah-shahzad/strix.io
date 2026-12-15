"use client";

/**
 * The chosen day, beside the month on wide screens (dashboard drop, 2026-12-15: "better, but neither
 * complex nor too simple"). A click on a day shows it here: its clip playing in a 9:16 frame, the topic,
 * when it goes live and what happens next, with "Edit the day" (the full side panel) and "Open the video".
 * An open day offers "Add a video". Under it, the next few days, each one click away.
 */
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { CalendarEntry, CalendarView } from "@strix/shared";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  PLAN_HREF,
  dayWords,
  formatOf,
  isEditable,
  nextWords,
  problemWords,
  styleLabel,
  styleOf,
  timeOf,
  timeWords,
  whenWords,
  zoneWords,
} from "./calendar-model";
import { DayThumb, type DayMedia } from "./day-media";
import { hostOf } from "./planner-parts";
import { StatusMark } from "./status-mark";

const EASE = [0.22, 1, 0.36, 1] as const;

export function DaySpotlight({
  date,
  view,
  today,
  todayGone,
  writing,
  media,
  upcoming,
  onSelect,
  onEdit,
}: {
  date: string;
  view: CalendarView;
  today: string;
  todayGone: boolean;
  /** The AI is writing this day's topic right now. */
  writing: boolean;
  media: (entry: CalendarEntry) => DayMedia;
  /** The days after this one that have a video, soonest first. */
  upcoming: CalendarEntry[];
  onSelect: (date: string) => void;
  onEdit: (date: string) => void;
}) {
  const reduce = useReducedMotion();
  const entry = view.entries.find((e) => e.date === date);
  const words = dayWords(date);
  const s = view.settings;
  return (
    <aside
      aria-label="The chosen day"
      className="sticky top-4 flex flex-col overflow-hidden rounded-[22px] border border-border bg-white shadow-[0_1px_2px_rgb(11_20_48/3%),0_16px_40px_-28px_rgb(11_20_48/22%)]"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${date}-${entry?.id ?? "open"}`}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: EASE }}
          className="flex flex-col p-4"
        >
          <p className="px-1 text-[12px] font-semibold text-muted-foreground">
            {date === today ? `Today · ${words.long}` : words.long}
          </p>
          <h2 className="display px-1 text-[22px] leading-tight text-foreground">{words.dayMonth}</h2>

          {entry ? (
            <Planned entry={entry} view={view} media={media(entry)} onEdit={() => onEdit(date)} />
          ) : (
            <OpenDay
              past={date < today || (date === today && todayGone)}
              writing={writing}
              onAdd={() => onEdit(date)}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {upcoming.length > 0 && (
        <div className="px-4 pb-4">
          <p className="px-1 pb-1.5 text-[12px] font-semibold text-muted-foreground">Coming up</p>
          <ul className="flex flex-col gap-0.5">
            {upcoming.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => onSelect(e.date)}
                  className="group/day flex w-full items-center gap-3 rounded-[12px] px-1 py-1.5 text-left outline-none transition-colors hover:bg-[#f4f6fb] focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.3)]"
                >
                  <DayThumb media={media(e)} className="h-[38px] w-[22px] rounded-[5px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11.5px] font-semibold text-muted-foreground">
                      {whenWords(e.date, today)} · {timeWords(timeOf(e, s))}
                    </span>
                    <span className="block truncate text-[13px] font-medium text-foreground">{e.topic}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}

function Planned({
  entry,
  view,
  media,
  onEdit,
}: {
  entry: CalendarEntry;
  view: CalendarView;
  media: DayMedia;
  onEdit: () => void;
}) {
  const s = view.settings;
  const problem = entry.status === "skipped" ? null : problemWords(entry.errorCode, entry.error);
  const quiet = entry.status === "skipped" || entry.status === "missed";
  return (
    <>
      <Clip media={media} quiet={quiet} />
      <div className="mt-3.5 flex flex-col gap-1.5 px-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted-foreground">
          <StatusMark status={entry.status} />
          <span aria-hidden>·</span>
          <span className="tabular-nums">
            {timeWords(timeOf(entry, s))}
            {s ? `, ${zoneWords(s.timezone)}` : ""}
          </span>
        </div>
        <p
          className={cn(
            "text-[15px] leading-snug font-semibold text-pretty text-foreground",
            quiet && "text-muted-foreground line-through decoration-[1.5px]",
          )}
        >
          {entry.topic}
        </p>
        <p className="truncate text-[12.5px] text-muted-foreground">
          {styleLabel(styleOf(entry, s))}
          {formatOf(entry, s) === "long" ? " · Long" : " · Short"}
          {entry.productUrl ? ` · ${hostOf(entry.productUrl)}` : ""}
        </p>
        {problem && (
          <p className="mt-1 rounded-[12px] bg-destructive/[0.06] px-3 py-2 text-[12.5px] leading-snug text-foreground">
            {problem}
          </p>
        )}
        <p className="mt-1 text-[12.5px] leading-snug text-muted-foreground">{nextWords(entry, view)}</p>
      </div>
      <div className="mt-4 flex gap-2">
        <Button
          type="button"
          variant={entry.videoId ? "outline" : "default"}
          onClick={onEdit}
          className="h-10 flex-1 rounded-[12px] text-[14px]"
        >
          {isEditable(entry.status) ? "Edit the day" : "Open the day"}
        </Button>
        {entry.videoId && (
          <Button asChild className="h-10 flex-1 rounded-[12px] text-[14px]">
            <Link href={`/videos/${encodeURIComponent(entry.videoId)}`}>Open the video</Link>
          </Button>
        )}
      </div>
    </>
  );
}

/** The day playing, muted, on a soft backdrop of its own picture. */
function Clip({ media, quiet }: { media: DayMedia; quiet: boolean }) {
  return (
    <div className="relative mt-3 grid h-[268px] place-items-center overflow-hidden rounded-[16px] bg-[#eef2fb]">
      {media.still && (
        <img
          src={media.still}
          alt=""
          aria-hidden
          draggable={false}
          className="absolute inset-0 size-full scale-125 object-cover opacity-45 blur-2xl"
        />
      )}
      <div
        className={cn(
          "relative h-[236px] w-[133px] overflow-hidden rounded-[12px] bg-[#0b1430] shadow-[0_18px_40px_-18px_rgb(11_20_48/0.55)]",
          quiet && "grayscale",
        )}
      >
        {media.still && (
          <img
            src={media.still}
            alt=""
            className="absolute inset-0 size-full object-cover"
            draggable={false}
          />
        )}
        {media.clip && (
          <video
            key={media.clip}
            src={media.clip}
            poster={media.still ?? undefined}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            className="absolute inset-0 size-full object-cover"
          />
        )}
        {!media.made && (
          <span className="absolute inset-x-1.5 bottom-1.5 rounded-full bg-white/85 px-2 py-0.5 text-center text-[10.5px] font-semibold text-foreground backdrop-blur-sm">
            The look
          </span>
        )}
      </div>
    </div>
  );
}

function OpenDay({ past, writing, onAdd }: { past: boolean; writing: boolean; onAdd: () => void }) {
  if (writing)
    return (
      <div aria-hidden className="mt-3 flex flex-col gap-2 px-1">
        <span className="skeleton h-[200px] rounded-[16px]" />
        <span className="skeleton h-3 w-[85%] rounded-full" />
        <span className="skeleton h-3 w-[55%] rounded-full" />
      </div>
    );
  return (
    <>
      <div className="mt-3 grid h-[168px] place-items-center rounded-[16px] border-[1.5px] border-dashed border-[#c5d2ee] bg-[#f7f9ff] px-6 text-center text-[13px] text-muted-foreground">
        {past ? "This day has passed." : "Nothing planned for this day yet."}
      </div>
      {!past && (
        <div className="mt-4 flex gap-2">
          <Button type="button" onClick={onAdd} className="h-10 flex-1 rounded-[12px] text-[14px]">
            Add a video
          </Button>
          <Button asChild variant="outline" className="h-10 flex-1 rounded-[12px] text-[14px]">
            <Link href={PLAN_HREF}>Plan more</Link>
          </Button>
        </div>
      )}
    </>
  );
}
