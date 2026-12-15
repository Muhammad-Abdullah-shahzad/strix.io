"use client";

/**
 * Pick a narration voice, with a play button per voice and an optional speed control.
 * Two shapes:
 * - `VoicePicker`: a compact trigger that opens a searchable list (Settings, the editor's voice swap, presets).
 * - `VoiceRows`: the whole list laid out in place (New Video's sentence opens it inline).
 *
 * Only one sample plays at a time across the whole app (a shared player below).
 */
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Play, Square } from "lucide-react";
import type { Voice, VoiceConfig } from "@strix/shared";
import { api, ApiRequestError, qk } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";

export interface VoicePickerProps {
  value: VoiceConfig;
  onChange: (voice: VoiceConfig) => void;
  /** Only show voices for this language code (e.g. "en", "es"); all voices when unset. */
  language?: string;
  /** Show the speed slider (0.8–1.2). Default true. */
  showSpeed?: boolean;
  disabled?: boolean;
  className?: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
const reveal = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: "auto" },
  exit: { opacity: 0, height: 0 },
  transition: { duration: 0.22, ease: EASE },
} as const;

/* ---------- Languages and accents ---------- */

/** The languages the voice service speaks (Kokoro). Codes are what VideoInput.language takes. */
export const VOICE_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "hi", label: "Hindi" },
  { code: "it", label: "Italian" },
  { code: "ja", label: "Japanese" },
  { code: "pt", label: "Portuguese" },
  { code: "zh", label: "Chinese" },
] as const;

/** Voice-service language codes → accent names. */
const ACCENTS: Record<string, string> = {
  "en-us": "American",
  "en-gb": "British",
  es: "Spanish",
  "fr-fr": "French",
  hi: "Hindi",
  it: "Italian",
  ja: "Japanese",
  "pt-br": "Brazilian",
  cmn: "Mandarin",
};

/** Kokoro's voice-id prefix letter → its language (used before the voice list has loaded). */
const PREFIX_LANG: Record<string, string> = {
  a: "en-us",
  b: "en-gb",
  e: "es",
  f: "fr-fr",
  h: "hi",
  i: "it",
  j: "ja",
  p: "pt-br",
  z: "cmn",
};

/** "en-GB" → "en"; "cmn" → "zh". */
export function baseLanguage(code: string): string {
  const primary = code.trim().toLowerCase().split(/[-_]/)[0] ?? "en";
  return primary === "cmn" ? "zh" : primary;
}

/** "en" → "English". */
export function languageLabel(code: string | undefined): string {
  return VOICE_LANGUAGES.find((l) => l.code === baseLanguage(code ?? ""))?.label ?? code ?? "";
}

/** The voice-service language of a voice ("en-us", "en-gb", "es", …). */
export function voiceLangOf(voiceId: string, voices: Voice[] | undefined): string | null {
  const v = voices?.find((x) => x.id === voiceId);
  if (v) return v.lang.toLowerCase();
  return PREFIX_LANG[voiceId[0] ?? ""] ?? null;
}

export function voiceMatchesLanguage(voice: Voice, language: string | undefined): boolean {
  if (!language) return true;
  return baseLanguage(voice.lang) === baseLanguage(language);
}

export function accentOf(voice: Voice): string {
  return ACCENTS[voice.lang.toLowerCase()] ?? voice.lang;
}

/** "Heart (US)" → "Heart". */
export function voiceName(voice: Voice): string {
  return voice.label.replace(/\s*\([^)]*\)\s*$/, "") || voice.id;
}

/** A display name for a voice id, before or after the list has loaded ("am_michael" → "Michael"). */
export function voiceNameOf(voiceId: string, voices: Voice[] | undefined): string {
  const v = voices?.find((x) => x.id === voiceId);
  if (v) return voiceName(v);
  const raw = voiceId.split("_")[1] ?? voiceId;
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

const genderLabel = (g: string) => (g === "female" ? "Female" : g === "male" ? "Male" : "Other");

/**
 * A voice for this language: the preferred one if it fits, else the first female voice, else the first.
 * For screens that change the language and need the voice to follow.
 */
export function pickVoiceForLanguage(voices: Voice[], language: string, preferred?: string): Voice | null {
  const fits = voices.filter((v) => voiceMatchesLanguage(v, language));
  return fits.find((v) => v.id === preferred) ?? fits.find((v) => v.gender === "female") ?? fits[0] ?? null;
}

/* ---------- One sample at a time ---------- */

type SampleState = {
  key: string | null;
  voiceId: string | null;
  status: "idle" | "loading" | "playing" | "error";
};

let current: HTMLAudioElement | null = null;
const IDLE: SampleState = { key: null, voiceId: null, status: "idle" };
let sampleState: SampleState = IDLE;
const listeners = new Set<() => void>();

function setSample(next: SampleState) {
  sampleState = next;
  listeners.forEach((l) => l());
}

export function stopVoiceSample() {
  if (current) {
    current.onplaying = current.onended = current.onerror = null;
    current.pause();
    current = null;
  }
  if (sampleState.status !== "idle") setSample(IDLE);
}

/** The sample failed: the button and its picker show it in place until the next play. */
function failSample(key: string, voiceId: string) {
  stopVoiceSample();
  setSample({ key, voiceId, status: "error" });
}

function playVoiceSample(voiceId: string, speed: number) {
  stopVoiceSample();
  const key = sampleKey(voiceId, speed);
  const audio = new Audio(api.voiceSampleUrl(voiceId, speed));
  current = audio;
  setSample({ key, voiceId, status: "loading" });
  audio.onplaying = () => current === audio && setSample({ key, voiceId, status: "playing" });
  audio.onended = () => current === audio && stopVoiceSample();
  audio.onerror = () => current === audio && failSample(key, voiceId);
  audio.play().catch((err: unknown) => {
    if (current !== audio) return;
    if (err instanceof DOMException && err.name === "AbortError") return;
    failSample(key, voiceId);
  });
}

const sampleKey = (voiceId: string, speed: number) => `${voiceId}@${speed.toFixed(2)}`;

function useSample(): SampleState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => sampleState,
    () => IDLE,
  );
}

/** Four bars that move while a sample is playing (the button's own state, not decoration). */
function Equalizer() {
  return (
    <span aria-hidden className="flex h-3.5 items-end gap-[2.5px]">
      {[0, 1, 2, 3].map((i) => (
        <motion.span
          key={i}
          className="w-[2.5px] rounded-full bg-current"
          animate={{ height: ["30%", "100%", "45%", "85%", "30%"] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.12, ease: "easeInOut" }}
        />
      ))}
    </span>
  );
}

const SAMPLE_SIZES = {
  "icon-xs": "size-7 [&_svg]:size-3",
  "icon-sm": "size-8 [&_svg]:size-3.5",
  icon: "size-10 [&_svg]:size-4",
} as const;

/** Play/stop a voice sample. Only one sample plays at a time. */
export function VoiceSampleButton({
  voiceId,
  speed = 1,
  name,
  className,
  size = "icon-sm",
  tabIndex,
  disabled,
  buttonRef,
}: {
  voiceId: string;
  speed?: number;
  name: string;
  className?: string;
  size?: keyof typeof SAMPLE_SIZES;
  tabIndex?: number;
  disabled?: boolean;
  buttonRef?: (el: HTMLButtonElement | null) => void;
}) {
  const sample = useSample();
  const mine = sample.key === sampleKey(voiceId, speed) && sample.status !== "error";
  const failed = sample.key === sampleKey(voiceId, speed) && sample.status === "error";
  const loading = mine && sample.status === "loading";
  const playing = mine && sample.status === "playing";
  const icon = loading ? "loading" : playing ? "playing" : "play";
  return (
    <button
      ref={buttonRef}
      type="button"
      tabIndex={tabIndex}
      disabled={disabled}
      className={cn(
        "group/sample relative flex shrink-0 items-center justify-center rounded-full bg-card text-orange-ink ring-1 ring-border outline-none",
        "transition-[background-color,box-shadow,color] duration-200 hover:bg-background hover:ring-orange/50 focus-visible:ring-2 focus-visible:ring-orange",
        "disabled:pointer-events-none disabled:opacity-50",
        SAMPLE_SIZES[size],
        mine && "bg-ink text-on-ink ring-ink hover:bg-ink",
        failed && "text-destructive ring-destructive/50",
        className,
      )}
      aria-label={
        mine
          ? `Stop sample of ${name}`
          : failed
            ? `Couldn't play ${name}. Try again`
            : `Play sample of ${name}`
      }
      aria-pressed={mine}
      onClick={(e) => {
        e.stopPropagation();
        if (mine) stopVoiceSample();
        else playVoiceSample(voiceId, speed);
      }}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={icon}
          className="flex items-center justify-center"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.16, ease: EASE }}
        >
          {icon === "loading" ? (
            <span aria-hidden className="skeleton block size-3.5 rounded-full" />
          ) : icon === "playing" ? (
            <>
              <span className="group-hover/sample:hidden group-focus-visible/sample:hidden">
                <Equalizer />
              </span>
              <Square
                className="hidden fill-current group-hover/sample:block group-focus-visible/sample:block"
                aria-hidden
              />
            </>
          ) : (
            <Play className="translate-x-[1px] fill-current" aria-hidden />
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

/* ---------- Shared list logic ---------- */

type Row = { kind: "group"; label: string; id: string } | { kind: "voice"; voice: Voice };

const roundSpeed = (n: number) => Math.round(n * 100) / 100;

function useVoiceRows(voices: Voice[] | undefined, language: string | undefined, query: string) {
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (voices ?? [])
      .filter((v) => voiceMatchesLanguage(v, language))
      .filter((v) => !q || [v.id, v.label, accentOf(v), v.gender].some((s) => s.toLowerCase().includes(q)));
  }, [voices, language, query]);

  const rows = useMemo<Row[]>(() => {
    const groups = new Map<string, Voice[]>();
    for (const v of filtered) {
      const g = `${accentOf(v)} ${genderLabel(v.gender).toLowerCase()}`;
      const list = groups.get(g) ?? [];
      list.push(v);
      groups.set(g, list);
    }
    const out: Row[] = [];
    for (const [label, list] of groups) {
      out.push({ kind: "group", label, id: label });
      list.sort((a, b) => voiceName(a).localeCompare(voiceName(b)));
      for (const voice of list) out.push({ kind: "voice", voice });
    }
    return out;
  }, [filtered]);

  return { filtered, rows };
}

/** The sample error and the "doesn't speak this language" warning, in place under the picker. */
function VoiceNotes({
  value,
  language,
  voices,
  filtered,
}: {
  value: VoiceConfig;
  language: string | undefined;
  voices: Voice[] | undefined;
  filtered: Voice[];
}) {
  const sample = useSample();
  const selected = voices?.find((v) => v.id === value.voiceId) ?? null;
  const fitsLanguage = !selected || voiceMatchesLanguage(selected, language);
  const langLabel = languageLabel(language);
  const sampleFailed =
    sample.status === "error" &&
    (sample.voiceId === value.voiceId || filtered.some((v) => v.id === sample.voiceId));
  const failedName = sample.voiceId ? voiceNameOf(sample.voiceId, voices) : "";
  return (
    <AnimatePresence initial={false}>
      {sampleFailed && (
        <motion.p
          key="sample-error"
          role="alert"
          {...reveal}
          className="overflow-hidden text-[13px] text-destructive"
        >
          Couldn&apos;t play {failedName}. The voice service may still be starting: try again in a moment.
        </motion.p>
      )}
      {!fitsLanguage && selected && (
        <motion.p
          key="lang-warning"
          role="status"
          {...reveal}
          className="overflow-hidden text-[13px] text-orange-ink"
        >
          {voiceName(selected)} doesn&apos;t speak {langLabel}. Pick a {langLabel} voice.
        </motion.p>
      )}
    </AnimatePresence>
  );
}

function SpeedControl({
  value,
  onChange,
  disabled,
  className,
}: {
  value: VoiceConfig;
  onChange: (voice: VoiceConfig) => void;
  disabled?: boolean;
  className?: string;
}) {
  const speedId = useId();
  const speedText = Math.abs(value.speed - 1) < 0.001 ? "Normal" : `${value.speed.toFixed(2)}×`;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between text-[14px]">
        <label id={speedId} className="text-muted-foreground">
          Speed
        </label>
        <span className="text-foreground tabular-nums">{speedText}</span>
      </div>
      <Slider
        aria-labelledby={speedId}
        aria-valuetext={speedText}
        min={0.8}
        max={1.2}
        step={0.05}
        value={[value.speed]}
        disabled={disabled}
        onValueChange={([s]) => {
          if (s === undefined) return;
          stopVoiceSample();
          onChange({ ...value, speed: roundSpeed(s) });
        }}
      />
      <div className="flex justify-between text-[12px] text-muted-foreground">
        <span>Slower</span>
        <span>Faster</span>
      </div>
    </div>
  );
}

/* ---------- Inline rows (New Video) ---------- */

/**
 * Every voice for the language, in place: grouped by accent, two columns, a play button per row.
 * A radiogroup: arrow keys move the choice, Tab reaches the chosen voice's play button.
 */
export function VoiceRows({
  value,
  onChange,
  language,
  showSpeed = true,
  disabled,
  className,
  id,
  invalid,
}: VoicePickerProps & { id?: string; invalid?: boolean }) {
  const voices = useQuery({ queryKey: qk.voices, queryFn: api.voices, staleTime: 5 * 60_000 });
  const [query, setQuery] = useState("");
  const { filtered, rows } = useVoiceRows(voices.data, language, query);
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const layoutId = useId();
  const searchId = useId();

  // Stop a playing sample when the rows go away.
  useEffect(() => () => stopVoiceSample(), []);

  // Bring the chosen voice into view inside the scroll box when it opens.
  const scrolled = useRef(false);
  useEffect(() => {
    if (scrolled.current || !voices.data) return;
    scrolled.current = true;
    const el = refs.current.get(value.voiceId);
    const box = el?.closest<HTMLElement>("[data-voice-scroll]");
    if (el && box) {
      const offset = el.getBoundingClientRect().top - box.getBoundingClientRect().top;
      box.scrollTop = Math.max(0, box.scrollTop + offset - box.clientHeight / 2 + 24);
    }
  }, [voices.data, value.voiceId]);

  const order = filtered.length ? rows.flatMap((r) => (r.kind === "voice" ? [r.voice] : [])) : [];
  const tabStop = order.some((v) => v.id === value.voiceId) ? value.voiceId : order[0]?.id;

  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).getAttribute("role") !== "radio") return;
    const i = order.findIndex((v) => v.id === (e.target as HTMLElement).dataset.voice);
    let next: Voice | undefined;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") next = order[(i + 1) % order.length];
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft")
      next = order[(i - 1 + order.length) % order.length];
    else if (e.key === "Home") next = order[0];
    else if (e.key === "End") next = order[order.length - 1];
    if (!next) return;
    e.preventDefault();
    stopVoiceSample();
    onChange({ ...value, voiceId: next.id });
    refs.current.get(next.id)?.focus();
  };

  const langLabel = languageLabel(language);

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {(voices.data?.filter((v) => voiceMatchesLanguage(v, language)).length ?? 0) > 10 && (
        <div className="flex items-center gap-3">
          <label htmlFor={searchId} className="sr-only">
            Search voices
          </label>
          <input
            id={searchId}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${langLabel} voices`}
            autoComplete="off"
            className="h-10 w-64 rounded-[12px] bg-card px-3.5 text-[14px] ring-1 ring-input outline-none transition-shadow duration-200 placeholder:text-muted-foreground/80 focus:ring-2 focus:ring-orange/70"
          />
        </div>
      )}

      {voices.isPending ? (
        <div className="grid max-w-[640px] gap-2 sm:grid-cols-2" aria-label="Loading voices">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14 rounded-[14px]" />
          ))}
        </div>
      ) : voices.isError ? (
        <div className="flex flex-wrap items-center gap-3 text-[14px]">
          <p className="text-muted-foreground">
            {voices.error instanceof ApiRequestError && voices.error.offline
              ? "Voices load when the engine is running."
              : "Couldn't load the voices."}
          </p>
          <Button type="button" size="sm" variant="outline" onClick={() => void voices.refetch()}>
            Try again
          </Button>
        </div>
      ) : order.length === 0 ? (
        <p className="text-[14px] text-muted-foreground">
          {query ? `No voices match "${query}".` : `No ${langLabel} voices yet.`}
        </p>
      ) : (
        <div
          id={id}
          role="radiogroup"
          aria-label="Voice"
          aria-invalid={invalid || undefined}
          onKeyDown={onKey}
          data-voice-scroll
          className="relative -mx-1 max-h-[340px] max-w-[600px] overflow-y-auto px-1 pb-2 [mask-image:linear-gradient(180deg,#000_calc(100%-28px),transparent)]"
        >
          {groupRows(rows).map((g) => (
            <div key={g.label} className="pb-3">
              <p className="px-1 pt-1 pb-1.5 text-[13px] text-muted-foreground">
                {g.label.charAt(0).toUpperCase() + g.label.slice(1)}
              </p>
              <div className="grid gap-1 sm:grid-cols-2">
                {g.voices.map((v) => {
                  const on = v.id === value.voiceId;
                  const name = voiceName(v);
                  return (
                    <div
                      key={v.id}
                      className="relative flex items-center gap-3 rounded-[14px] py-1.5 pr-1.5 pl-4"
                    >
                      {on && (
                        <motion.span
                          layoutId={`${layoutId}-voice`}
                          className="absolute inset-0 rounded-[14px] bg-card shadow-card ring-1 ring-orange/45"
                          transition={SPRING}
                        />
                      )}
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        data-voice={v.id}
                        tabIndex={v.id === tabStop ? 0 : -1}
                        disabled={disabled}
                        ref={(el) => {
                          if (el) refs.current.set(v.id, el);
                          else refs.current.delete(v.id);
                        }}
                        onClick={() => onChange({ ...value, voiceId: v.id })}
                        className="relative min-w-0 flex-1 rounded-[8px] py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-orange"
                      >
                        <span
                          className={cn(
                            "block truncate text-[16px] transition-colors duration-200",
                            on ? "text-foreground" : "text-foreground/75 hover:text-foreground",
                          )}
                        >
                          {name}
                        </span>
                      </button>
                      <VoiceSampleButton
                        voiceId={v.id}
                        speed={value.speed}
                        name={name}
                        size="icon"
                        tabIndex={on ? 0 : -1}
                        disabled={disabled}
                        className="relative"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <VoiceNotes value={value} language={language} voices={voices.data} filtered={filtered} />

      {showSpeed && (
        <SpeedControl value={value} onChange={onChange} disabled={disabled} className="max-w-[320px]" />
      )}
    </div>
  );
}

function groupRows(rows: Row[]): { label: string; voices: Voice[] }[] {
  const out: { label: string; voices: Voice[] }[] = [];
  for (const r of rows) {
    if (r.kind === "group") out.push({ label: r.label, voices: [] });
    else out[out.length - 1]?.voices.push(r.voice);
  }
  return out;
}

/* ---------- Compact picker (Settings, editor, presets) ---------- */

export function VoicePicker({
  value,
  onChange,
  language,
  showSpeed = true,
  disabled,
  className,
}: VoicePickerProps) {
  const voices = useQuery({ queryKey: qk.voices, queryFn: api.voices, staleTime: 5 * 60_000 });
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { filtered, rows } = useVoiceRows(voices.data, language, query);

  // Stop a playing sample when the picker goes away.
  useEffect(() => () => stopVoiceSample(), []);

  const selected = voices.data?.find((v) => v.id === value.voiceId) ?? null;
  const fitsLanguage = !selected || voiceMatchesLanguage(selected, language);
  const selectedName = voiceNameOf(value.voiceId, voices.data);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center gap-2">
        <Popover
          open={open}
          onOpenChange={(o) => {
            setOpen(o);
            if (!o) setQuery("");
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Voice: ${selectedName}`}
              disabled={disabled}
              className={cn(
                "flex h-11 min-w-0 flex-1 items-center gap-3 rounded-[12px] bg-card px-3.5 text-left text-[15px] ring-1 ring-input transition-[box-shadow,background-color] duration-200 outline-none",
                "hover:ring-orange/40 focus-visible:ring-2 focus-visible:ring-orange disabled:cursor-not-allowed disabled:opacity-50",
                !fitsLanguage && "ring-orange/60",
              )}
            >
              {voices.isPending ? (
                <Skeleton className="h-4 w-32" />
              ) : (
                <span className="flex min-w-0 flex-1 items-baseline gap-2">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={value.voiceId}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16, ease: EASE }}
                      className="flex min-w-0 items-baseline gap-2"
                    >
                      <span className="truncate font-medium">{selectedName}</span>
                      {selected && (
                        <span className="truncate text-[13px] text-muted-foreground">
                          {accentOf(selected)} {genderLabel(selected.gender).toLowerCase()}
                        </span>
                      )}
                    </motion.span>
                  </AnimatePresence>
                </span>
              )}
              <span className="shrink-0 text-[13px] text-orange-ink">Change</span>
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-(--radix-popover-trigger-width) min-w-72 overflow-hidden rounded-[16px] border-0 p-0 ring-1 ring-border shadow-lift"
          >
            <VoiceList
              rows={rows}
              state={voices.isPending ? "loading" : voices.isError ? "error" : "ready"}
              error={voices.error}
              onRetry={() => void voices.refetch()}
              query={query}
              onQuery={setQuery}
              value={value}
              languageLabel={languageLabel(language)}
              onPick={(v) => {
                onChange({ ...value, voiceId: v.id });
                setOpen(false);
                setQuery("");
              }}
            />
          </PopoverContent>
        </Popover>
        <VoiceSampleButton
          voiceId={value.voiceId}
          speed={value.speed}
          name={selectedName}
          size="icon"
          disabled={disabled}
        />
      </div>

      <VoiceNotes value={value} language={language} voices={voices.data} filtered={filtered} />

      {showSpeed && <SpeedControl value={value} onChange={onChange} disabled={disabled} />}
    </div>
  );
}

/**
 * The popover's list: a search box, then voices grouped by accent and gender.
 * Keyboard: Down from the search box enters the list; Up/Down move between voices,
 * Left/Right between a voice and its play button; Enter picks.
 */
function VoiceList({
  rows,
  state,
  error,
  onRetry,
  query,
  onQuery,
  value,
  languageLabel,
  onPick,
}: {
  rows: Row[];
  state: "loading" | "error" | "ready";
  error: Error | null;
  onRetry: () => void;
  query: string;
  onQuery: (q: string) => void;
  value: VoiceConfig;
  languageLabel: string | undefined;
  onPick: (v: Voice) => void;
}) {
  const voiceRows = rows.filter((r): r is Extract<Row, { kind: "voice" }> => r.kind === "voice");
  const selectedIdx = Math.max(
    0,
    voiceRows.findIndex((r) => r.voice.id === value.voiceId),
  );
  const [focus, setFocus] = useState<{ row: number; col: 0 | 1 }>({ row: selectedIdx, col: 0 });
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const searchRef = useRef<HTMLInputElement>(null);
  const searchId = useId();
  const layoutId = useId();

  const row = Math.min(focus.row, Math.max(0, voiceRows.length - 1));

  const focusCell = (r: number, col: 0 | 1) => {
    const target = voiceRows[r];
    if (!target) return;
    setFocus({ row: r, col });
    refs.current.get(`${target.voice.id}:${col}`)?.focus();
  };

  // Bring the selected voice into view when the list opens (and once the voices arrive).
  const selectedId = voiceRows[selectedIdx]?.voice.id;
  const scrolledRef = useRef(false);
  useEffect(() => {
    if (scrolledRef.current || !selectedId) return;
    scrolledRef.current = true;
    refs.current.get(`${selectedId}:0`)?.scrollIntoView({ block: "center" });
  }, [selectedId]);

  const onListKey = (e: React.KeyboardEvent) => {
    const last = voiceRows.length - 1;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusCell(Math.min(last, row + 1), focus.col);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (row === 0) searchRef.current?.focus();
      else focusCell(row - 1, focus.col);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focusCell(row, 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focusCell(row, 0);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusCell(0, focus.col);
    } else if (e.key === "End") {
      e.preventDefault();
      focusCell(last, focus.col);
    }
  };

  return (
    <div className="flex flex-col bg-popover">
      <div className="flex items-center gap-2 border-b px-3.5">
        <label htmlFor={searchId} className="sr-only">
          Search voices
        </label>
        <input
          id={searchId}
          ref={searchRef}
          value={query}
          onChange={(e) => {
            onQuery(e.target.value);
            setFocus({ row: 0, col: 0 });
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              focusCell(0, 0);
            } else if (e.key === "Enter") {
              e.preventDefault();
              const first = voiceRows[0];
              if (first) onPick(first.voice);
            }
          }}
          placeholder="Search voices"
          autoComplete="off"
          className="h-11 w-full bg-transparent text-[14px] outline-none placeholder:text-muted-foreground/80"
        />
      </div>

      <div className="max-h-72 overflow-y-auto p-1.5" onKeyDown={onListKey}>
        {state === "loading" && (
          <div className="flex flex-col gap-1 p-1" aria-label="Loading voices">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-9 w-full rounded-[10px]" />
            ))}
          </div>
        )}
        {state === "error" && (
          <div className="flex flex-col items-start gap-2 p-3 text-[14px]">
            <p className="text-muted-foreground">
              {error instanceof ApiRequestError && error.offline
                ? "Voices load when the engine is running."
                : "Couldn't load the voices."}
            </p>
            <Button size="sm" variant="outline" onClick={onRetry}>
              Try again
            </Button>
          </div>
        )}
        {state === "ready" && voiceRows.length === 0 && (
          <p className="p-3 text-[14px] text-muted-foreground">
            {query ? `No voices match "${query}".` : `No ${languageLabel ?? ""} voices yet.`}
          </p>
        )}
        {state === "ready" && voiceRows.length > 0 && (
          <ul aria-label="Voices" className="flex flex-col">
            {rows.map((r) => {
              if (r.kind === "group") {
                return (
                  <li
                    key={`g-${r.id}`}
                    role="presentation"
                    className="px-2.5 pt-3 pb-1 text-[12.5px] text-muted-foreground first:pt-1"
                  >
                    {r.label.charAt(0).toUpperCase() + r.label.slice(1)}
                  </li>
                );
              }
              const v = r.voice;
              const idx = voiceRows.indexOf(r);
              const isSelected = v.id === value.voiceId;
              const name = voiceName(v);
              return (
                <li
                  key={v.id}
                  className="isolate flex items-center gap-1 rounded-[10px] pr-1 hover:bg-sand/60"
                >
                  <button
                    type="button"
                    ref={(el) => {
                      if (el) refs.current.set(`${v.id}:0`, el);
                      else refs.current.delete(`${v.id}:0`);
                    }}
                    tabIndex={idx === row && focus.col === 0 ? 0 : -1}
                    aria-pressed={isSelected}
                    aria-label={`${name}, ${accentOf(v)} ${genderLabel(v.gender).toLowerCase()}`}
                    onClick={() => onPick(v)}
                    onFocus={() => setFocus({ row: idx, col: 0 })}
                    className={cn(
                      "relative flex h-9 min-w-0 flex-1 items-center rounded-[10px] px-2.5 text-left text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-orange",
                      isSelected
                        ? "font-medium text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId={`${layoutId}-selected`}
                        className="absolute inset-0 -z-10 rounded-[10px] bg-orange-soft/60 ring-1 ring-orange/30"
                        transition={SPRING}
                      />
                    )}
                    <span className="truncate">{name}</span>
                    {isSelected && (
                      <span className="ml-auto pl-2 text-[12px] font-normal text-orange-ink">Chosen</span>
                    )}
                  </button>
                  <VoiceSampleButton
                    voiceId={v.id}
                    speed={value.speed}
                    name={name}
                    size="icon-xs"
                    tabIndex={idx === row && focus.col === 1 ? 0 : -1}
                    buttonRef={(el) => {
                      if (el) refs.current.set(`${v.id}:1`, el);
                      else refs.current.delete(`${v.id}:1`);
                    }}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
