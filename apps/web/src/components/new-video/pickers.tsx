"use client";

/** The pickers that open in place under the settings sentence: format, length, language and channel preset. */
import { useId, useRef } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import type { ChannelProfile, Format } from "@strix/shared";
import { cn } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";
import { VOICE_LANGUAGES } from "@/components/voice-picker";
import { AnimatedNumber, Segmented } from "./controls";
import { DURATION_RANGE } from "./form-model";
import { SPRING } from "./motion";
import { lengthShort, lengthWords } from "./style-words";

const FORMATS: { id: Format; name: string; note: string; box: { width: number; height: number } }[] = [
  { id: "short", name: "Short", note: "Vertical 9:16, 15 seconds to 3 minutes", box: { width: 18, height: 32 } },
  { id: "long", name: "Long", note: "Widescreen 16:9, 1 to 20 minutes", box: { width: 40, height: 23 } },
];

export function FormatPicker({
  id,
  value,
  onChange,
}: {
  id?: string;
  value: Format;
  onChange: (format: Format) => void;
}) {
  const refs = useRef(new Map<Format, HTMLButtonElement>());
  const onKey = (e: React.KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const next: Format = value === "short" ? "long" : "short";
    onChange(next);
    refs.current.get(next)?.focus();
  };
  return (
    <div id={id} role="radiogroup" aria-label="Format" onKeyDown={onKey} className="flex flex-wrap gap-3">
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
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.id)}
            className="group relative flex min-w-[260px] items-center gap-4 rounded-[16px] px-5 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-glow"
          >
            {on && (
              <motion.span
                layoutId="nv-format-on"
                className="absolute inset-0 rounded-[16px] bg-raised ring-1 ring-flame/40 shadow-[0_0_30px_-10px_rgba(255,77,26,.7)]"
                transition={SPRING}
              />
            )}
            <span className="relative flex w-10 justify-center">
              <motion.span
                className="block rounded-[4px] border-2"
                style={o.box}
                initial={false}
                animate={{
                  borderColor: on ? "#FF8A2B" : "rgba(184,167,156,.45)",
                  boxShadow: on ? "0 0 14px -2px rgba(255,77,26,.7)" : "0 0 0 0 rgba(255,77,26,0)",
                }}
              />
            </span>
            <span className="relative">
              <span className="block text-[17px] text-foreground">{o.name}</span>
              <span className="block text-[14px] text-muted-foreground">{o.note}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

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
    <div className="flex max-w-[640px] flex-wrap items-center gap-x-8 gap-y-3">
      <span id={labelId} className="sr-only">
        Length
      </span>
      <div className="display w-[160px] text-[56px] leading-none text-foreground" aria-hidden>
        <AnimatedNumber value={value} format={(n) => lengthShort(n)} />
      </div>
      <div className="min-w-[260px] flex-1">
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
        <div className="mt-1 flex justify-between text-[13px] text-muted-foreground">
          <span>{lengthShort(r.min)}</span>
          <span>{lengthShort(r.max)}</span>
        </div>
      </div>
    </div>
  );
}

export function LanguagePicker({
  id,
  value,
  onChange,
}: {
  id?: string;
  value: string;
  onChange: (language: string) => void;
}) {
  return (
    <div className="flex flex-col items-start gap-3">
      <Segmented
        id={id}
        label="Language"
        size="lg"
        options={VOICE_LANGUAGES.map((l) => ({ value: l.code, label: l.label }))}
        value={value}
        onChange={onChange}
      />
      <p className="text-[14px] text-muted-foreground">The voice changes with the language.</p>
    </div>
  );
}

export function PresetPicker({
  id,
  channels,
  value,
  onChange,
}: {
  id?: string;
  channels: ChannelProfile[];
  value: string | null;
  onChange: (channel: ChannelProfile | null) => void;
}) {
  const options = [{ value: "none", label: "No channel" }, ...channels.map((c) => ({ value: c.id, label: c.name }))];
  return (
    <div className="flex flex-col items-start gap-3">
      <Segmented
        id={id}
        label="Channel preset"
        size="lg"
        options={options}
        value={value ?? "none"}
        onChange={(v) => onChange(v === "none" ? null : (channels.find((c) => c.id === v) ?? null))}
      />
      <p className="text-[14px] text-muted-foreground">
        {value ? null : <>A preset fills in the audience, tone, language, voice, style and brand. </>}
        <Link
          href="/channels"
          className={cn(
            "rounded-[4px] text-foreground/85 underline decoration-flame/40 underline-offset-[5px] outline-none transition-colors",
            "hover:text-foreground hover:decoration-flame focus-visible:ring-2 focus-visible:ring-glow",
          )}
        >
          Edit presets
        </Link>
      </p>
    </div>
  );
}
