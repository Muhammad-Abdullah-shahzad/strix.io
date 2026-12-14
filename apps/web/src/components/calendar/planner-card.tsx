"use client";

/**
 * The planner: paste a product's link (Strix reads the page; the card beside this one shows what it found)
 * and/or write a theme, choose the styles and how many days, and Strix writes a topic for each open day.
 * With a link, every day is a video about the product from a different angle (or about one day in five,
 * with a theme for the rest). The switch turns on automatic making and uploading to YouTube. What will
 * happen is said in one line above the button; a problem is said there too.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { CalendarView, PlanStyles } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { useMe } from "@/lib/account";
import { connectUrl, useYouTubeStatus } from "@/lib/youtube";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Panel } from "@/components/shell/panel";
import { SwapText } from "@/components/motion/swap-text";
import { isReadableProductUrl, normalizeProductUrl } from "@/components/new-video/form-model";
import type { ProductPreview } from "@/components/new-video/product-source";
import { PremiumMark } from "@/components/upgrade/premium-mark";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { addDays, timeWords } from "./calendar-model";
import { NativeSelect, inputClass } from "./fields";
import { StylePopover, stylesWord } from "./style-popover";
import { problemOf, type useCalendarChanges } from "./use-calendar";

const SMALL = "h-9 rounded-[10px] text-[13px]";

export function PlannerCard({
  view,
  changes,
  today,
  taken,
  todayGone,
  link,
  onLink,
  onPaste,
  preview,
  onStart,
  onDone,
  onSettings,
}: {
  view: CalendarView;
  changes: ReturnType<typeof useCalendarChanges>;
  /** The first day to plan: today in the calendar's zone. */
  today: string;
  /** Dates that already have a video planned. */
  taken: ReadonlySet<string>;
  /** Today's post time has passed, so today can't be planned any more. */
  todayGone: boolean;
  link: string;
  onLink: (v: string) => void;
  onPaste: () => void;
  preview: ProductPreview;
  /** Planning starts: the days that are about to get a topic. */
  onStart: (dates: string[]) => void;
  onDone: (ids: string[]) => void;
  onSettings: () => void;
}) {
  const { plan, saveSettings } = changes;
  const me = useMe();
  const yt = useYouTubeStatus();
  const upgrade = useUpgrade();
  const channels = useQuery({ queryKey: qk.channels, queryFn: api.channels });
  const [theme, setTheme] = useState("");
  const [styles, setStyles] = useState<PlanStyles>("auto");
  const [days, setDays] = useState(14);
  const [mix, setMix] = useState<"all" | "some">("all");
  const [replace, setReplace] = useState(false);
  const [tried, setTried] = useState(false);

  const s = view.settings;
  const account = me.data?.usage.plan ?? "free";
  const premium = account === "premium";
  const running = plan.isPending;
  const hasLink = isReadableProductUrl(link);
  const badLink = !!link.trim() && !hasLink;
  const niche = channels.data?.find((c) => c.id === s?.channelProfileId)?.niche?.trim();
  const campaign = hasLink && mix === "all";
  const needsTheme = !campaign && !theme.trim() && !niche;

  const range = Array.from({ length: days }, (_, i) => addDays(today, i)).filter((d) => !(d === today && todayGone));
  const open = range.filter((d) => !taken.has(d)).length;
  const count = replace ? range.length : open;

  /* ----- Uploading to YouTube by itself ----- */
  const connections = yt.data?.connections ?? [];
  const ytOff = yt.data?.mode === "off";
  const autoOn = !!s?.autoMake && !!s?.autoPost;
  const channel = connections.find((c) => c.id === s?.connectionId) ?? null;
  const setAuto = (on: boolean) => {
    if (on && !premium) return upgrade.open("schedule", { from: "calendar" });
    if (!s) return onSettings();
    const connectionId = s.connectionId ?? connections.find((c) => c.status === "active")?.id ?? connections[0]?.id ?? null;
    saveSettings.mutate({ ...s, autoMake: on, autoPost: on, connectionId });
  };
  const autoHint = !s
    ? "Set up the calendar first."
    : ytOff
      ? "YouTube posting is off on this computer."
      : autoOn
        ? channel
          ? `To ${channel.title}, public at ${timeWords(s.postTime)} on each day.`
          : "Posting waits for a channel."
        : `Strix makes each video ahead and posts it at ${timeWords(s.postTime)}.`;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (running) return;
    if (!s) return onSettings();
    setTried(true);
    if (badLink || needsTheme || count === 0) return;
    if (hasLink && preview.status !== "ready") return;
    onStart(replace ? range : range.filter((d) => !taken.has(d)));
    plan.mutate(
      {
        startDate: today,
        days,
        theme: theme.trim() || undefined,
        productUrl: hasLink ? normalizeProductUrl(link) : undefined,
        productDays: campaign ? "all" : "some",
        styles,
        replace,
      },
      {
        onSuccess: (made) => {
          setTried(false);
          onDone(made.map((d) => d.id));
        },
      },
    );
  };

  const name = preview.status === "ready" ? preview.brief.name : "the product";
  const error = plan.isError ? problemOf(plan.error) : saveSettings.isError ? problemOf(saveSettings.error) : null;
  const problem =
    error ??
    (badLink
      ? "That isn't a web address. Paste the product's full link."
      : hasLink && preview.status === "error"
        ? "Strix couldn't read that page, so it can't plan videos about it."
        : tried && needsTheme
          ? "Paste a product link, or write what the days are about."
          : tried && count === 0 && s
            ? "Every day in that range is planned. Tick Replace to plan them again."
            : null);
  const summary = running
    ? `Strix is writing ${count} ${count === 1 ? "topic" : "topics"}. The days fill in as soon as it's done.`
    : !s
      ? "The calendar needs your time zone and post time once."
      : count === 0
        ? `The next ${days} days are all planned. Tick Replace to give them new topics.`
        : hasLink && preview.status === "reading"
        ? "Reading the product's page first."
        : campaign
          ? `${count} ${count === 1 ? "video" : "videos"} about ${name}, ${stylesWord(styles).toLowerCase()} ${styles === "auto" ? "styles" : ""}, live at ${timeWords(s.postTime)}.`
          : `${count} ${count === 1 ? "day" : "days"}${hasLink ? `, about one in five on ${name}` : ""}, live at ${timeWords(s.postTime)}.`;

  const blocked = running || (!!s && (count === 0 || badLink || (hasLink && preview.status !== "ready")));
  const label = running
    ? "Planning"
    : !s
      ? "Set up the calendar"
      : count === 0
        ? "All planned"
        : campaign
          ? `Plan ${count} product ${count === 1 ? "video" : "videos"}`
          : `Plan ${count} ${count === 1 ? "day" : "days"}`;

  return (
    <Panel title="Plan from a product" titleId="cal-plan" className="h-full" bodyClassName="pb-4">
      <form onSubmit={submit} noValidate aria-busy={running} className="flex min-h-0 flex-1 flex-col justify-between gap-2">
        <div className="flex flex-col gap-2">
          <label htmlFor="cal-link" className="sr-only">
            Link to the product&apos;s page
          </label>
          <input
            id="cal-link"
            type="url"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={link}
            maxLength={2000}
            disabled={running}
            aria-invalid={badLink || (hasLink && preview.status === "error") || undefined}
            aria-describedby="cal-plan-note"
            onChange={(e) => onLink(e.target.value)}
            onPaste={onPaste}
            placeholder="Paste a link to the product's page"
            className={inputClass}
          />
          <label htmlFor="cal-theme" className="sr-only">
            Theme or angle
          </label>
          <input
            id="cal-theme"
            value={theme}
            maxLength={200}
            disabled={running}
            aria-invalid={(tried && needsTheme) || undefined}
            onChange={(e) => setTheme(e.target.value)}
            placeholder={hasLink ? "An angle for the videos (optional)" : niche ? `Theme (empty uses "${niche}")` : "Or a theme: strange history of everyday things"}
            className={inputClass}
          />
          <div className="flex min-w-0 gap-1.5">
            <StylePopover value={styles} onChange={setStyles} plan={account} format={s?.format ?? "short"} disabled={running} />
            <NativeSelect
              aria-label="How many days"
              value={days}
              disabled={running}
              onChange={(e) => setDays(Number(e.target.value))}
              className={cn(SMALL, "w-[98px] pr-7 pl-2.5")}
            >
              {[7, 14, 30].map((n) => (
                <option key={n} value={n}>
                  {n} days
                </option>
              ))}
            </NativeSelect>
            {hasLink && (
              <NativeSelect
                aria-label="How often the product"
                value={mix}
                disabled={running}
                onChange={(e) => setMix(e.target.value as "all" | "some")}
                className={cn(SMALL, "w-[112px] pr-7 pl-2.5")}
              >
                <option value="all">Every day</option>
                <option value="some">1 day in 5</option>
              </NativeSelect>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Switch
            id="cal-auto"
            checked={autoOn}
            disabled={saveSettings.isPending || (ytOff && !autoOn)}
            onCheckedChange={setAuto}
            aria-describedby="cal-auto-hint"
            className="data-[size=default]:h-[22px] data-[size=default]:w-[38px] data-[state=checked]:bg-orange [&_[data-slot=switch-thumb]]:size-[18px]"
          />
          <div className="min-w-0 flex-1">
            <label htmlFor="cal-auto" className="flex items-center gap-2 text-[13.5px] font-semibold text-foreground">
              <span className="truncate">Upload to YouTube automatically</span>
              {!premium && <PremiumMark />}
            </label>
            <p id="cal-auto-hint" className="flex items-baseline gap-1.5 text-[12px] text-muted-foreground">
              <span className="min-w-0 truncate">{autoHint}</span>
              {s && !ytOff && !connections.length && yt.isSuccess && (
                <a
                  href={connectUrl("/calendar")}
                  className="shrink-0 font-semibold text-orange-ink underline decoration-orange/40 underline-offset-[3px] hover:decoration-orange"
                >
                  Connect YouTube
                </a>
              )}
            </p>
          </div>
        </div>

        <div>
          <p
            id="cal-plan-note"
            role={problem ? "alert" : "status"}
            className={cn("mb-2 line-clamp-2 min-h-[17px] text-[12.5px] leading-snug", problem ? "font-medium text-destructive" : "text-muted-foreground")}
          >
            {problem ?? summary}
          </p>
          <div className="flex items-center justify-between gap-3">
            <label className="flex min-w-0 cursor-pointer items-center gap-2 text-[13px] text-foreground">
              <input
                type="checkbox"
                checked={replace}
                disabled={running}
                onChange={(e) => setReplace(e.target.checked)}
                className="size-4 shrink-0 accent-[#2350ff]"
              />
              <span className="truncate">Replace planned</span>
            </label>
            <button
              type="submit"
              disabled={blocked}
              className="fire inline-flex h-10 shrink-0 items-center rounded-full px-5 text-[14px] font-semibold outline-none transition-[transform,filter] duration-200 hover:brightness-105 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
            >
              <SwapText value={label} />
            </button>
          </div>
        </div>
      </form>
    </Panel>
  );
}
