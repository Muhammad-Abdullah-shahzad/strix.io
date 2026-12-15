"use client";

/** The settings column's pickers (settings-column.tsx): shape, length, language, captions and channel preset. */
import { useId, useRef } from "react";
import { motion } from "motion/react";
import type { CaptionLook, ChannelProfile, Format } from "@strix/shared";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { VOICE_LANGUAGES } from "@/components/voice-picker";
import { CAPTION_LABELS } from "./advanced-section";
import { AnimatedNumber } from "./controls";
import { DURATION_RANGE, type CaptionStyle } from "./form-model";
import { SPRING } from "./motion";
import { lengthShort, lengthWords } from "./style-words";

const FORMATS: { id: Format; name: string; ratio: string; box: { width: number; height: number } }[] = [
  { id: "short", name: "Short", ratio: "9:16", box: { width: 12, height: 20 } },
  { id: "long", name: "Long", ratio: "16:9", box: { width: 22, height: 13 } },
];

/** A quiet boxed select, the column's own size. */
export const SELECT_TRIGGER =
  "h-10 w-full rounded-[12px] border-0 bg-white px-3 text-[13.5px] text-foreground shadow-[0_1px_2px_rgb(11_20_48/5%)] ring-1 ring-border transition-[box-shadow] hover:ring-orange/40 focus-visible:ring-2 focus-visible:ring-orange";

/** Shape: a vertical Short or a widescreen long video, each drawn at its own ratio. */
export function FormatPicker({
  id,
  labelledBy,
  value,
  onChange,
}: {
  id?: string;
  labelledBy?: string;
  value: Format;
  onChange: (format: Format) => void;
}) {
  const refs = useRef(new Map<Format, HTMLButtonElement>());
  const layoutId = useId();
  const onKey = (e: React.KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const next: Format = value === "short" ? "long" : "short";
    onChange(next);
    refs.current.get(next)?.focus();
  };
  return (
    <div
      id={id}
      role="radiogroup"
      aria-labelledby={labelledBy}
      onKeyDown={onKey}
      className="grid grid-cols-2 gap-1 rounded-[14px] bg-white p-1 ring-1 ring-border"
    >
      {FORMATS.map((o) => {
        const on = value === o.id;
        return (
          <button
            key={o.id}
            ref={(el) => {
              if (el) refs.current.set(o.id, el);
              else refs.current.delete(o.id);
            }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${o.name}, ${o.ratio}`}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.id)}
            className="group relative flex h-11 items-center gap-2.5 rounded-[10px] px-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-orange"
          >
            {on && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-[10px] bg-orange/8 ring-1 ring-orange/40"
                transition={SPRING}
              />
            )}
            <span className="relative flex w-6 justify-center" aria-hidden>
              <motion.span
                className="block rounded-[3px] border-[1.5px]"
                style={o.box}
                initial={false}
                animate={{ borderColor: on ? "#2350ff" : "rgba(11,20,48,.3)" }}
              />
            </span>
            <span className="relative leading-tight">
              <span
                className={cn(
                  "block text-[13px] font-semibold transition-colors",
                  on ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
                )}
              >
                {o.ratio}
              </span>
              <span className="block text-[11.5px] text-muted-foreground">{o.name}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Length: the number springs as the slider moves; the ends of the format's range under it. */
export function LengthPicker({
  id,
  format,
  value,
  onChange,
}: {
  id?: string;
  format: Format;
  value: number;
  onChange: (sec: number) => void;
}) {
  const r = DURATION_RANGE[format];
  const labelId = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span id={labelId} className="text-[12.5px] font-semibold text-muted-foreground">
          Length
        </span>
        <span className="text-[13px] font-semibold text-foreground" aria-hidden>
          <AnimatedNumber value={value} format={(n) => lengthShort(n)} />
        </span>
      </div>
      <Slider
        id={id}
        aria-labelledby={labelId}
        aria-valuetext={lengthWords(value)}
        min={r.min}
        max={r.max}
        step={r.step}
        value={[value]}
        onValueChange={([v]) => v !== undefined && onChange(v)}
        className="py-3"
      />
      <div className="flex justify-between text-[11.5px] text-muted-foreground">
        <span>{lengthShort(r.min)}</span>
        <span>{lengthShort(r.max)}</span>
      </div>
    </div>
  );
}

export function LanguagePicker({
  id,
  labelledBy,
  value,
  onChange,
}: {
  id?: string;
  labelledBy?: string;
  value: string;
  onChange: (language: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} aria-labelledby={labelledBy} className={SELECT_TRIGGER}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {VOICE_LANGUAGES.map((l) => (
          <SelectItem key={l.code} value={l.code}>
            {l.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Captions: Auto (the style's own look) or one look for every video. */
export function CaptionPicker({
  id,
  labelledBy,
  value,
  autoLook,
  onChange,
}: {
  id?: string;
  labelledBy?: string;
  value: CaptionStyle;
  /** What Auto means for the chosen style. */
  autoLook: CaptionLook;
  onChange: (captions: CaptionStyle) => void;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as CaptionStyle)}>
      <SelectTrigger id={id} aria-labelledby={labelledBy} className={SELECT_TRIGGER}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="auto">Auto ({CAPTION_LABELS[autoLook].toLowerCase()})</SelectItem>
        {(Object.keys(CAPTION_LABELS) as CaptionLook[]).map((c) => (
          <SelectItem key={c} value={c}>
            {CAPTION_LABELS[c]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function PresetPicker({
  id,
  labelledBy,
  channels,
  value,
  onChange,
}: {
  id?: string;
  labelledBy?: string;
  channels: ChannelProfile[];
  value: string | null;
  onChange: (channel: ChannelProfile | null) => void;
}) {
  return (
    <Select
      value={value ?? "none"}
      onValueChange={(v) => onChange(v === "none" ? null : (channels.find((c) => c.id === v) ?? null))}
    >
      <SelectTrigger id={id} aria-labelledby={labelledBy} className={SELECT_TRIGGER}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">No channel</SelectItem>
        {channels.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
