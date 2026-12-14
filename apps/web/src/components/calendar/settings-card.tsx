"use client";

/**
 * How the calendar makes and posts: zone, time, channel preset, style, format, YouTube channel, the
 * made-for-kids answer, and the two automatic switches. Turning "Post to YouTube automatically" on says
 * exactly what will happen before it's saved. Free sees the switches; using them opens the upgrade popup.
 */
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useQuery } from "@tanstack/react-query";
import {
  planAllowsStyle,
  type CalendarSettings,
  type CalendarSettingsInput,
  type CalendarView,
  type Format,
  type Style,
} from "@strix/shared";
import { api, qk } from "@/lib/api";
import { useMe } from "@/lib/account";
import { useYouTubeStatus } from "@/lib/youtube";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { SwapText } from "@/components/motion/swap-text";
import { PremiumMark } from "@/components/upgrade/premium-mark";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { STYLE_CHOICES, allZones, browserZone, styleLabel, timeWords, zoneWords } from "./calendar-model";
import { Choice, Field, NativeSelect, inputClass } from "./fields";
import { problemOf, useCalendarChanges } from "./use-calendar";

type Draft = Omit<CalendarSettingsInput, "madeForKids"> & { madeForKids: boolean | null };

function draftOf(s: CalendarSettings | null): Draft {
  return s
    ? { ...s }
    : {
        timezone: browserZone(),
        postTime: "18:00",
        channelProfileId: null,
        style: "kinetic-explainer",
        format: "short",
        connectionId: null,
        madeForKids: null,
        autoMake: false,
        autoPost: false,
        makeAheadDays: 2,
      };
}

const same = (a: Draft, s: CalendarSettings | null) => {
  if (!s) return false;
  return (Object.keys(a) as (keyof Draft)[]).every((k) => a[k] === s[k]);
};

export function SettingsCard({ view, onSaved }: { view: CalendarView; onSaved?: () => void }) {
  return <SettingsForm key={view.settings?.updatedAt ?? "new"} view={view} onSaved={onSaved} />;
}

function SettingsForm({ view, onSaved }: { view: CalendarView; onSaved?: () => void }) {
  const { saveSettings } = useCalendarChanges();
  const me = useMe();
  const upgrade = useUpgrade();
  const yt = useYouTubeStatus();
  const channels = useQuery({ queryKey: qk.channels, queryFn: api.channels });
  const plan = me.data?.usage.plan ?? "free";
  const premium = plan === "premium";

  const [d, setD] = useState<Draft>(() => draftOf(view.settings));
  const [tried, setTried] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const zones = useMemo(() => allZones(view.settings?.timezone ?? browserZone()), [view.settings?.timezone]);
  const here = browserZone();

  const connections = yt.data?.connections ?? [];
  const ytOff = yt.data?.mode === "off";
  const connection = connections.find((c) => c.id === d.connectionId) ?? null;

  const kidsMissing = d.madeForKids === null;
  const channelMissing = d.autoPost && !d.connectionId;
  const dirty = !same(d, view.settings);
  const postingNew = d.autoPost && !view.settings?.autoPost;
  const makingNew = d.autoMake && !view.settings?.autoMake;

  const premiumSwitch = (k: "autoMake" | "autoPost", on: boolean) => {
    if (on && !premium) {
      upgrade.open("schedule", { from: "calendar" });
      return;
    }
    set(k, on);
  };

  const pickStyle = (v: Style) => {
    if (!planAllowsStyle(plan, v)) {
      upgrade.open("locked-style", { style: v, from: "calendar" });
      return;
    }
    set("style", v);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (kidsMissing) return;
    saveSettings.mutate({ ...d, madeForKids: d.madeForKids! }, { onSuccess: () => onSaved?.() });
  };

  const time = timeWords(d.postTime ?? "18:00");
  const zone = d.timezone;
  const ahead = d.makeAheadDays ?? 2;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Time zone"
          hint={zone === here ? "This computer's zone." : `This computer is on ${zoneWords(here)} time.`}
        >
          {({ id, describedBy }) => (
            <NativeSelect
              id={id}
              aria-describedby={describedBy}
              value={zone}
              onChange={(e) => set("timezone", e.target.value)}
            >
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z.replace(/_/g, " ")}
                  {z === here ? " (this computer)" : ""}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Goes live at" hint="Each day's video, on the calendar's clock.">
          {({ id, describedBy }) => (
            <input
              id={id}
              aria-describedby={describedBy}
              type="time"
              required
              value={d.postTime ?? "18:00"}
              onChange={(e) => set("postTime", e.target.value || "18:00")}
              className={cn(inputClass, "tabular-nums")}
            />
          )}
        </Field>
        <Field
          label="Channel preset"
          hint="Its audience, tone, voice and colours, and its niche for planning."
        >
          {({ id, describedBy }) => (
            <NativeSelect
              id={id}
              aria-describedby={describedBy}
              value={d.channelProfileId ?? ""}
              onChange={(e) => set("channelProfileId", e.target.value || null)}
            >
              <option value="">None</option>
              {(channels.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.niche ? `, ${c.niche}` : ""}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Style">
          {({ id, describedBy }) => (
            <NativeSelect
              id={id}
              aria-describedby={describedBy}
              value={d.style}
              onChange={(e) => pickStyle(e.target.value as Style)}
            >
              {STYLE_CHOICES.map((s) => (
                <option key={s} value={s}>
                  {styleLabel(s)}
                  {planAllowsStyle(plan, s) ? "" : " (Premium)"}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Format">
          {({ describedBy }) => (
            <Choice<Format>
              name="cal-format"
              label="Format"
              describedBy={describedBy}
              value={d.format ?? "short"}
              options={[
                { value: "short", label: "Shorts" },
                { value: "long", label: "Long-form" },
              ]}
              onChange={(v) => set("format", v)}
            />
          )}
        </Field>
        <Field
          label="Made for kids?"
          hint="YouTube asks this for every upload."
          error={tried && kidsMissing ? "Answer this once for YouTube." : null}
        >
          {({ describedBy, invalid }) => (
            <Choice<"yes" | "no">
              name="cal-kids"
              label="Made for kids?"
              describedBy={describedBy}
              invalid={invalid}
              value={d.madeForKids === null ? null : d.madeForKids ? "yes" : "no"}
              options={[
                { value: "no", label: "No" },
                { value: "yes", label: "Yes" },
              ]}
              onChange={(v) => set("madeForKids", v === "yes")}
            />
          )}
        </Field>
      </div>

      <div className="h-px bg-border" />

      <div className="flex flex-col gap-4">
        <SwitchRow
          label="Make videos automatically"
          hint={`Strix makes each day's video ${ahead === 1 ? "a day" : `${ahead} days`} before it goes live, while this computer is on.`}
          checked={d.autoMake ?? false}
          premium={!premium}
          onChange={(on) => premiumSwitch("autoMake", on)}
        />
        <AnimatePresence initial={false}>
          {d.autoMake && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <Field label="Make ahead" className="max-w-[260px] pl-[52px]">
                {({ id }) => (
                  <NativeSelect
                    id={id}
                    value={ahead}
                    onChange={(e) => set("makeAheadDays", Number(e.target.value))}
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                      <option key={n} value={n}>
                        {n === 1 ? "1 day before" : `${n} days before`}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
            </motion.div>
          )}
        </AnimatePresence>
        <SwitchRow
          label="Post to YouTube automatically"
          hint="Each finished video uploads with its time set, so YouTube posts it on the day even if this computer is off then."
          checked={d.autoPost ?? false}
          premium={!premium}
          onChange={(on) => premiumSwitch("autoPost", on)}
        />
        <AnimatePresence initial={false}>
          {d.autoPost && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex flex-col gap-4 pl-[52px]">
                <Field
                  label="YouTube channel"
                  hint={
                    ytOff
                      ? "YouTube posting is turned off on this computer."
                      : connections.length === 0
                        ? "No channel is connected yet. Videos are still made; posting waits until you connect one."
                        : channelMissing
                          ? "Pick the channel the videos go to. Until then, videos are made but not posted."
                          : undefined
                  }
                >
                  {({ id, describedBy, invalid }) => (
                    <NativeSelect
                      id={id}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      value={d.connectionId ?? ""}
                      onChange={(e) => set("connectionId", e.target.value || null)}
                    >
                      <option value="">Pick a channel</option>
                      {connections.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                          {c.status === "expired" ? " (reconnect)" : ""}
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                </Field>
                <motion.p
                  key={`${time}-${zone}-${ahead}-${connection?.id ?? ""}`}
                  initial={{ opacity: 0.4 }}
                  animate={{ opacity: 1 }}
                  className="rounded-[12px] border border-orange/30 bg-orange-soft/45 px-3.5 py-3 text-[13.5px] leading-relaxed text-foreground"
                >
                  {d.autoMake
                    ? `Each video is made ${ahead === 1 ? "a day" : `${ahead} days`} ahead, uploads as private${connection ? ` to ${connection.title}` : ""}, and goes public on its day at ${time}, ${zone.replace(/_/g, " ")}. `
                    : `Each video you make from the calendar uploads as private${connection ? ` to ${connection.title}` : ""} and goes public on its day at ${time}, ${zone.replace(/_/g, " ")}. `}
                  {`Made for kids: ${d.madeForKids === null ? "not answered yet" : d.madeForKids ? "yes" : "no"}.`}
                </motion.p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          disabled={saveSettings.isPending || (!dirty && !!view.settings)}
          className="h-11 rounded-[12px] px-6 text-[14.5px]"
        >
          <SwapText
            value={
              saveSettings.isPending
                ? "Saving"
                : !view.settings
                  ? "Save settings"
                  : postingNew
                    ? "Save and post automatically"
                    : makingNew
                      ? "Save and make automatically"
                      : dirty
                        ? "Save settings"
                        : "Saved"
            }
          />
        </Button>
        {saveSettings.isError && problemOf(saveSettings.error) && (
          <p role="alert" className="text-[13px] font-medium text-destructive">
            {problemOf(saveSettings.error)}
          </p>
        )}
      </div>
    </form>
  );
}

function SwitchRow({
  label,
  hint,
  checked,
  premium,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  premium: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = `sw-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className="flex items-start gap-3.5">
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        aria-describedby={`${id}-hint`}
        className="mt-0.5 data-[size=default]:h-[22px] data-[size=default]:w-[38px] data-[state=checked]:bg-orange [&_[data-slot=switch-thumb]]:size-[18px]"
      />
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="flex flex-wrap items-center gap-2 text-[14.5px] font-semibold text-foreground"
        >
          {label}
          {premium && <PremiumMark />}
        </label>
        <p id={`${id}-hint`} className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
          {hint}
        </p>
      </div>
    </div>
  );
}
