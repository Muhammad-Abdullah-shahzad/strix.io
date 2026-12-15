"use client";

/**
 * The calendar's planner as one prompt box that asks one thing at a time (owner, 2026-12-15: "like a
 * prompt box… one by one, not many things at once"). It is the Product link half of Make (/new), under
 * Make's switch at the top of the box. 1, the product: paste its link (or plan by a theme); Strix reads
 * the page and moves on by itself once it has it. 2, the style. 3, posting, and "Generate a month
 * calendar", which starts writing and opens the Calendar, where the days fill in. The number of days,
 * how often the product appears and an angle wait behind "More options". Each answer folds into a small
 * chip under the switch that takes you back to change it.
 *
 * Its logic (usePlanChoices, usePlanDays, usePlannerFlow) and the AutoUpload and PlanOptions controls are
 * shared with Make's Calendar mode, which asks the same questions as a chat (new-video/calendar-chat.tsx).
 */
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { autoPlanStyles, type CalendarView, type PlanStyles } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { useMe } from "@/lib/account";
import { connectUrl, useYouTubeStatus } from "@/lib/youtube";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { isReadableProductUrl, normalizeProductUrl } from "@/components/new-video/form-model";
import type { ProductPreview } from "@/components/new-video/product-source";
import { PremiumMark } from "@/components/upgrade/premium-mark";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { PLAN_HREF, addDays, browserZone, timeNowIn, timeWords, todayIn } from "./calendar-model";
import { Choice, inputClass } from "./fields";
import { problemOf, useLatestPlan, type useCalendarChanges } from "./use-calendar";

/** What the planner asks for, kept by whoever shows it (Make's chat keeps them across its messages). */
export function usePlanChoices() {
  const [mode, setMode] = useState<"product" | "theme">("product");
  /** The theme (Plan by theme), or the optional angle for a product. */
  const [theme, setTheme] = useState("");
  const [styles, setStyles] = useState<PlanStyles>("auto");
  const [days, setDays] = useState(30);
  const [mix, setMix] = useState<"all" | "some">("all");
  const [replace, setReplace] = useState(false);
  return {
    mode,
    setMode,
    theme,
    setTheme,
    styles,
    setStyles,
    days,
    setDays,
    mix,
    setMix,
    replace,
    setReplace,
  };
}
export type PlanChoices = ReturnType<typeof usePlanChoices>;

/** Today in the calendar's zone, moving on at midnight. */
function useToday(zone: string): string {
  const [today, setToday] = useState(() => todayIn(zone));
  useEffect(() => {
    setToday(todayIn(zone));
    const t = setInterval(() => setToday(todayIn(zone)), 60_000);
    return () => clearInterval(t);
  }, [zone]);
  return today;
}

/** What the planner needs from the calendar: today, the days already taken, and whether today's post time has passed. */
export function usePlanDays(view: CalendarView) {
  const zone = view.settings?.timezone ?? browserZone();
  const today = useToday(zone);
  const taken = useMemo(
    () => new Set(view.entries.filter((e) => e.date >= today).map((e) => e.date)),
    [view.entries, today],
  );
  // Today counts as open only while its post time is still ahead (the AI doesn't plan a day already gone).
  const todayGone = timeNowIn(zone) >= (view.settings?.postTime ?? "18:00");
  return { today, taken, todayGone };
}

export interface PlannerInput {
  view: CalendarView;
  changes: ReturnType<typeof useCalendarChanges>;
  /** The first day to plan: today in the calendar's zone. */
  today: string;
  /** Dates that already have a video planned. */
  taken: ReadonlySet<string>;
  /** Today's post time has passed, so today can't be planned any more. */
  todayGone: boolean;
  link: string;
  preview: ProductPreview;
  onSettings: () => void;
  choices: PlanChoices;
}

/**
 * The planner's logic, shared by the step-by-step box and Make's chat: what was read, how many days the
 * plan fills, uploading by itself, and starting the plan (the one real API call).
 */
export function usePlannerFlow({
  view,
  changes,
  today,
  taken,
  todayGone,
  link,
  preview,
  onSettings,
  choices,
}: PlannerInput) {
  const { plan, saveSettings } = changes;
  const { mode, theme, styles, days, mix, replace } = choices;
  const latest = useLatestPlan();
  const me = useMe();
  const yt = useYouTubeStatus();
  const upgrade = useUpgrade();
  const channels = useQuery({ queryKey: qk.channels, queryFn: api.channels });

  const s = view.settings;
  const account = me.data?.usage.plan ?? "free";
  const premium = account === "premium";
  const format = s?.format ?? "short";
  const productMode = mode === "product";
  const hasLink = productMode && isReadableProductUrl(link);
  const badLink = productMode && !!link.trim() && !hasLink;
  const niche = channels.data?.find((c) => c.id === s?.channelProfileId)?.niche?.trim() ?? "";
  const brief = productMode && preview.status === "ready" ? preview.brief : null;
  const readyUrl = productMode && preview.status === "ready" ? preview.url : null;
  const campaign = !!brief && mix === "all";
  const sourceDone = productMode ? !!brief : !!theme.trim() || !!niche;

  const range = Array.from({ length: days }, (_, i) => addDays(today, i)).filter(
    (d) => !(d === today && todayGone),
  );
  const free = range.filter((d) => !taken.has(d)).length;
  const someTaken = free < range.length;
  const count = replace ? range.length : free;
  const full = !!s && count === 0;
  // A plan started earlier is still being written (you came back from the Calendar): one at a time.
  const busy = latest?.status === "pending";

  /* ----- Uploading to YouTube by itself ----- */
  const connections = yt.data?.connections ?? [];
  const ytOff = yt.data?.mode === "off";
  const autoOn = !!s?.autoMake && !!s?.autoPost;
  const channel = connections.find((c) => c.id === s?.connectionId) ?? null;
  const setAuto = (on: boolean) => {
    if (on && !premium) return upgrade.open("schedule", { from: "calendar" });
    if (!s) return onSettings();
    const connectionId =
      s.connectionId ?? connections.find((c) => c.status === "active")?.id ?? connections[0]?.id ?? null;
    saveSettings.mutate({ ...s, autoMake: on, autoPost: on, connectionId });
  };
  const autoHint = !s
    ? "Set up the calendar first."
    : ytOff
      ? "YouTube posting is off on this computer."
      : autoOn
        ? channel
          ? `To ${channel.title}, public at ${timeWords(s.postTime)}.`
          : "Posting waits for a channel."
        : "Off: each video waits in your Library for you to post.";
  const canConnect = !!s && !ytOff && !connections.length && yt.isSuccess;

  /** Start writing the plan. False when it can't start yet (the settings dialog opens if they're missing). */
  const generate = (): boolean => {
    if (!s) {
      onSettings();
      return false;
    }
    if (busy || count === 0 || (hasLink && !brief)) return false;
    plan.mutate({
      startDate: today,
      days,
      theme: theme.trim() || undefined,
      productUrl: brief ? normalizeProductUrl(link) : undefined,
      productDays: campaign ? "all" : "some",
      styles,
      replace,
    });
    return true;
  };

  const name = brief?.name ?? "the product";
  const span = days === 30 ? "month" : `${days} days`;
  const styleHint =
    styles === "auto"
      ? `Auto mixes ${autoPlanStyles(account, format).length} styles that suit ${format === "short" ? "Shorts" : "long videos"}.`
      : styles.length > 1
        ? "The days take turns through the styles you picked."
        : "Every day in this style. Pick more to mix them.";
  const planHint = saveSettings.isError
    ? problemOf(saveSettings.error)
    : busy
      ? "Strix is still writing your last plan. It fills in on your Calendar."
      : !s
        ? "The calendar needs your time zone and post time once."
        : full
          ? `Every day in the next ${days} is planned. Tick Replace to plan them again.`
          : campaign
            ? `${count} ${count === 1 ? "video" : "videos"} about ${name}${someTaken && !replace ? `; ${range.length - free} days already planned stay as they are` : ""}.`
            : `${count} ${count === 1 ? "day" : "days"}${brief ? `, about one in five on ${name}` : ""}.`;
  const planHintTone: "muted" | "error" = saveSettings.isError || full ? "error" : "muted";
  const generateLabel = !s
    ? "Set up the calendar"
    : days === 30
      ? "Generate a month calendar"
      : `Generate ${days} days`;

  return {
    settings: s,
    account,
    premium,
    format,
    productMode,
    hasLink,
    badLink,
    niche,
    brief,
    readyUrl,
    sourceDone,
    range,
    free,
    someTaken,
    count,
    full,
    busy,
    autoOn,
    ytOff,
    setAuto,
    autoHint,
    canConnect,
    savingSettings: saveSettings.isPending,
    generate,
    name,
    span,
    styleHint,
    planHint,
    planHintTone,
    generateLabel,
  };
}
export type PlannerFlow = ReturnType<typeof usePlannerFlow>;

/** The switch that lets the calendar make and upload each day's video by itself (Premium). */
export function AutoUpload({ flow, id = "cal-auto" }: { flow: PlannerFlow; id?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Switch
        id={id}
        checked={flow.autoOn}
        disabled={flow.savingSettings || (flow.ytOff && !flow.autoOn)}
        onCheckedChange={flow.setAuto}
        aria-describedby={`${id}-hint`}
        className="data-[size=default]:h-[22px] data-[size=default]:w-[38px] data-[state=checked]:bg-orange [&_[data-slot=switch-thumb]]:size-[18px]"
      />
      <div className="min-w-0">
        <label htmlFor={id} className="flex items-center gap-2 text-[13.5px] font-semibold text-foreground">
          Upload to YouTube automatically
          {!flow.premium && <PremiumMark />}
        </label>
        <p id={`${id}-hint`} className="text-[12.5px] leading-snug text-muted-foreground">
          {flow.autoHint}{" "}
          {flow.canConnect && (
            <a
              href={connectUrl(PLAN_HREF)}
              className="font-semibold whitespace-nowrap text-orange-ink underline decoration-orange/40 underline-offset-[3px] hover:decoration-orange"
            >
              Connect YouTube
            </a>
          )}
        </p>
      </div>
    </div>
  );
}

/** The plan's quieter choices: how many days, how often the product, an angle, and replacing planned days. */
export function PlanOptions({
  flow,
  choices,
  stacked = false,
  idPrefix = "cal",
}: {
  flow: PlannerFlow;
  choices: PlanChoices;
  /** Labels above the controls (a narrow column). */
  stacked?: boolean;
  idPrefix?: string;
}) {
  const { days, setDays, mix, setMix, theme, setTheme, replace, setReplace } = choices;
  return (
    <div className="flex flex-col gap-4">
      <Row label="Days" stacked={stacked}>
        <Choice
          name={`${idPrefix}-days`}
          label="How many days"
          value={String(days) as "7" | "14" | "30"}
          options={[
            { value: "7", label: "7 days" },
            { value: "14", label: "14 days" },
            { value: "30", label: "A month" },
          ]}
          onChange={(v) => setDays(Number(v))}
        />
      </Row>
      {flow.brief && (
        <Row label="The product" stacked={stacked}>
          <Choice
            name={`${idPrefix}-mix`}
            label="How often the product"
            value={mix}
            options={[
              { value: "all", label: "Every day" },
              { value: "some", label: "1 day in 5" },
            ]}
            onChange={setMix}
          />
        </Row>
      )}
      {flow.productMode && (
        <Row label="Angle" stacked={stacked}>
          <label htmlFor={`${idPrefix}-angle`} className="sr-only">
            An angle for the videos (optional)
          </label>
          <input
            id={`${idPrefix}-angle`}
            value={theme}
            maxLength={200}
            onChange={(e) => setTheme(e.target.value)}
            placeholder="Optional: for podcasters, for beginners…"
            className={cn(inputClass, "h-10 rounded-[11px]", !stacked && "sm:max-w-[380px]")}
          />
        </Row>
      )}
      {flow.someTaken && (
        <Row label="Planned days" stacked={stacked}>
          <label className="flex min-h-10 cursor-pointer items-center gap-2 text-[13.5px] text-foreground">
            <input
              type="checkbox"
              checked={replace}
              onChange={(e) => setReplace(e.target.checked)}
              className="size-4 shrink-0 accent-[var(--orange)]"
            />
            Replace the {flow.range.length - flow.free} {flow.range.length - flow.free === 1 ? "day" : "days"}{" "}
            already planned
          </label>
        </Row>
      )}
    </div>
  );
}

/** A setting on the last step: its name on the left, the control beside it (stacked on phones). */
function Row({ label, stacked, children }: { label: string; stacked?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1.5", !stacked && "sm:flex-row sm:items-center sm:gap-4")}>
      <span
        className={cn(
          "text-[13px] font-semibold text-muted-foreground",
          !stacked && "sm:w-[110px] sm:shrink-0",
        )}
      >
        {label}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
