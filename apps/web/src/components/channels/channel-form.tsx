"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import {
  ChannelProfileInputSchema,
  type ChannelProfile,
  type ChannelProfileInput,
  type Style,
  type VoiceConfig,
} from "@strix/shared";
import { api, ApiRequestError, qk } from "@/lib/api";
import { VoicePicker } from "@/components/voice-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { EASE, SwapText } from "@/components/settings/feedback";
import { isHexColor } from "./color";
import { ColorField } from "./color-field";
import { inputClass } from "./field-styles";
import { LanguagePills } from "./language-pills";
import { voiceMatchesLanguage } from "./languages";
import { StylePicker } from "./style-picker";
import { TopicChips } from "./topic-chips";

const FALLBACK_VOICE: VoiceConfig = { provider: "kokoro", voiceId: "af_heart", speed: 1 };

/** What the form edits. Empty strings mean "not set". */
interface Draft {
  name: string;
  niche: string;
  audience: string;
  tone: string;
  language: string;
  voice: VoiceConfig;
  defaultStyle: Style;
  accent: string;
  handle: string;
  bannedTopics: string[];
}

type FieldKey =
  | "name"
  | "niche"
  | "audience"
  | "tone"
  | "language"
  | "voice"
  | "defaultStyle"
  | "accent"
  | "handle"
  | "bannedTopics";
type Errors = Partial<Record<FieldKey | "form", string>>;

/** Order the fields appear in, so the first error gets focus. */
const FIELD_ORDER: FieldKey[] = [
  "name",
  "niche",
  "audience",
  "tone",
  "language",
  "bannedTopics",
  "defaultStyle",
  "voice",
  "accent",
  "handle",
];

function draftFrom(
  profile: ChannelProfile | null,
  defaults: { language: string; voice: VoiceConfig; style: Style },
): Draft {
  return {
    name: profile?.name ?? "",
    niche: profile?.niche ?? "",
    audience: profile?.audience ?? "",
    tone: profile?.tone ?? "",
    language: profile?.language ?? defaults.language,
    voice: profile?.voice ?? defaults.voice,
    defaultStyle: profile?.defaultStyle ?? defaults.style,
    accent: profile?.brandKit?.accent ?? "",
    handle: profile?.brandKit?.handle ?? "",
    bannedTopics: profile?.bannedTopics ?? [],
  };
}

/** The request body. Keeps brand kit fields this form doesn't edit (font, intro text…). */
function toInput(draft: Draft, base: ChannelProfile | null): ChannelProfileInput {
  const brandKit = {
    ...(base?.brandKit ?? {}),
    accent: draft.accent.trim() || undefined,
    handle: draft.handle.trim() || undefined,
  };
  const hasBrand = Object.values(brandKit).some((v) => v !== undefined && v !== "");
  const orNull = (s: string) => s.trim() || null;
  return {
    name: draft.name,
    niche: orNull(draft.niche),
    audience: orNull(draft.audience),
    tone: orNull(draft.tone),
    language: draft.language,
    voice: draft.voice,
    brandKit: hasBrand ? brandKit : null,
    defaultStyle: draft.defaultStyle,
    bannedTopics: draft.bannedTopics,
  };
}

/** Which form field a schema path ("brandKit.accent", ["voice", "voiceId"]) belongs to. */
function fieldFor(path: ReadonlyArray<PropertyKey>): FieldKey | "form" {
  const [head, next] = path;
  if (head === "brandKit") return next === "accent" || next === "handle" ? next : "form";
  if (typeof head === "string" && (FIELD_ORDER as string[]).includes(head)) return head as FieldKey;
  return "form";
}

/** Plain-language messages for the schema's limits. */
function friendly(field: FieldKey | "form", code: string, fallback: string): string {
  switch (field) {
    case "name":
      return code === "too_big" ? "Keep the name to 60 characters or fewer" : "Give the channel a name";
    case "niche":
    case "audience":
    case "tone":
      return code === "too_big" ? "Keep this to 120 characters or fewer" : fallback;
    case "handle":
      return code === "too_big" ? "Keep the handle to 30 characters or fewer" : fallback;
    case "accent":
      return "Use a hex colour like #2350ff";
    case "bannedTopics":
      return code === "too_big" ? "Add up to 50 topics" : "Topics can't be empty";
    default:
      return fallback;
  }
}

function validate(input: ChannelProfileInput): Errors {
  const result = ChannelProfileInputSchema.safeParse(input);
  if (result.success) return {};
  const errors: Errors = {};
  for (const issue of result.error.issues) {
    const field = fieldFor(issue.path);
    errors[field] ??= friendly(field, issue.code, issue.message);
  }
  return errors;
}

/**
 * Create or edit a channel preset, in place: it opens inside the channel's banner (or a new one at the
 * end of the list). The name is the banner's big title, made editable.
 */
export function ChannelForm({
  profile,
  formKey,
  onCancel,
  onSaved,
  onAccentChange,
}: {
  /** The preset to edit, or null to create one. */
  profile: ChannelProfile | null;
  /** Unique per form on the page; prefixes every field id. */
  formKey: string;
  onCancel: () => void;
  onSaved: (profile: ChannelProfile) => void;
  /** The accent colour as typed (a valid hex or null), so the banner's glow can follow it. */
  onAccentChange?: (hex: string | null) => void;
}) {
  const qc = useQueryClient();
  const settings = useQuery({ queryKey: qk.settings, queryFn: api.settings });
  const styles = useQuery({ queryKey: qk.styles, queryFn: api.styles, staleTime: 5 * 60_000 });
  const voices = useQuery({ queryKey: qk.voices, queryFn: api.voices, staleTime: 5 * 60_000 });
  const fieldId = (key: FieldKey) => `${formKey}-${key}`;
  const nameRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const [draft, setDraft] = useState<Draft>(() =>
    draftFrom(profile, {
      language: settings.data?.defaultLanguage ?? "en",
      voice: settings.data?.defaultVoice ?? FALLBACK_VOICE,
      style: settings.data?.defaultStyle ?? "kinetic-explainer",
    }),
  );
  const [touched, setTouched] = useState<Set<FieldKey>>(() => new Set());
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [nameFocused, setNameFocused] = useState(false);

  const input = useMemo(() => toInput(draft, profile), [draft, profile]);
  const errors = useMemo(() => validate(input), [input]);

  // Opening puts the cursor in the name. A new channel opens at the end of the list, so bring it into view.
  useEffect(() => {
    nameRef.current?.focus({ preventScroll: true });
    if (profile) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(
      () =>
        formRef.current
          ?.closest("article")
          ?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" }),
      // After the new banner has mostly opened, so there is room to scroll to it.
      reduce ? 0 : 320,
    );
    return () => clearTimeout(t);
    // Only on open: `profile` only changes after a save, when this form is already closing.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, when the form opens
  }, []);

  const save = useMutation({
    mutationFn: (body: ChannelProfileInput) =>
      profile ? api.updateChannel(profile.id, body) : api.createChannel(body),
    onSuccess: (saved) => {
      qc.setQueryData<ChannelProfile[]>(qk.channels, (list) => {
        if (!list) return list;
        return profile ? list.map((c) => (c.id === saved.id ? saved : c)) : [...list, saved];
      });
      void qc.invalidateQueries({ queryKey: qk.channels });
      onSaved(saved);
    },
    onError: (err) => {
      const next: Errors = {};
      if (err instanceof ApiRequestError && err.issues?.length) {
        for (const issue of err.issues) next[fieldFor(issue.path.split("."))] ??= issue.message;
      }
      // Field problems show on their fields; anything else (offline, server error) by the Save button.
      if (!Object.keys(next).some((k) => k !== "form"))
        next.form ??= `${profile ? "Couldn't save" : "Couldn't create"} the channel: ${err.message}`;
      setServerErrors(next);
      focusFirstError(next);
    },
  });

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    if (key === "accent") onAccentChange?.(isHexColor(value as string) ? (value as string) : null);
    if (key in serverErrors || serverErrors.form)
      setServerErrors(({ [key as FieldKey]: _, form: _form, ...rest }) => rest);
  }

  function touch(key: FieldKey) {
    setTouched((t) => (t.has(key) ? t : new Set(t).add(key)));
  }

  /** Language changed: keep the voice if it speaks it, else switch to the first voice that does. */
  function setLanguage(language: string) {
    setDraft((d) => {
      const list = voices.data;
      const current = list?.find((v) => v.id === d.voice.voiceId);
      if (!list || (current && voiceMatchesLanguage(current.lang, language))) return { ...d, language };
      const match = list.find((v) => voiceMatchesLanguage(v.lang, language));
      return { ...d, language, voice: match ? { ...d.voice, voiceId: match.id } : d.voice };
    });
  }

  function errorFor(key: FieldKey): string | undefined {
    return serverErrors[key] ?? (submitted || touched.has(key) ? errors[key] : undefined);
  }

  function focusFirstError(errs: Errors) {
    const first = FIELD_ORDER.find((k) => errs[k]);
    const el = first ? document.getElementById(fieldId(first)) : null;
    if (!el) return;
    el.focus({ preventScroll: true });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) {
      focusFirstError(errors);
      return;
    }
    save.mutate(input);
  }

  const formError = serverErrors.form ?? (submitted ? errors.form : undefined);
  const nameError = errorFor("name");
  const nicheError = errorFor("niche");
  const control = (key: FieldKey, hint?: boolean) => {
    const error = errorFor(key);
    return {
      id: fieldId(key),
      "aria-invalid": error ? (true as const) : undefined,
      "aria-describedby": error ? `${fieldId(key)}-error` : hint ? `${fieldId(key)}-hint` : undefined,
    };
  };

  return (
    <form
      ref={formRef}
      id={`${formKey}-form`}
      noValidate
      onSubmit={onSubmit}
      className="relative px-8 pt-8 pb-7 sm:px-11"
    >
      <p className="text-[14px] text-orange-ink">{profile ? "Editing this preset" : "New channel preset"}</p>

      {/* The name: the banner's title, now editable. */}
      <label htmlFor={fieldId("name")} className="sr-only">
        Channel name
      </label>
      <input
        ref={nameRef}
        {...control("name")}
        value={draft.name}
        onChange={(e) => set("name", e.target.value)}
        onFocus={() => setNameFocused(true)}
        onBlur={() => {
          setNameFocused(false);
          touch("name");
        }}
        placeholder="Name your channel"
        autoComplete="off"
        className="display mt-1 block w-full bg-transparent text-[clamp(26px,2.4vw,32px)] leading-[1.15] caret-ember outline-none placeholder:text-muted-foreground/55"
      />
      <div className="relative mt-2 h-[2px] overflow-hidden rounded-full bg-foreground/8">
        <motion.div
          className={cn("absolute inset-0 origin-left", !nameError && "fire-bar")}
          style={nameError ? { background: "var(--destructive)" } : undefined}
          initial={false}
          animate={{ scaleX: nameError || nameFocused ? 1 : 0 }}
          transition={{ duration: 0.4, ease: EASE }}
        />
      </div>
      <FieldMessage id={fieldId("name")} error={nameError} />

      <label htmlFor={fieldId("niche")} className="sr-only">
        Niche
      </label>
      <input
        {...control("niche")}
        value={draft.niche}
        onChange={(e) => set("niche", e.target.value)}
        onBlur={() => touch("niche")}
        placeholder="What it's about, in a line (optional)"
        autoComplete="off"
        className="mt-4 block w-full max-w-[64ch] bg-transparent text-[17px] text-foreground/85 caret-ember outline-none placeholder:text-muted-foreground/75"
      />
      <FieldMessage id={fieldId("niche")} error={nicheError} />

      <div className="mt-10 grid gap-x-14 gap-y-8 lg:grid-cols-2">
        <div className="grid content-start gap-7">
          <Field label="Audience" optional controlId={fieldId("audience")} error={errorFor("audience")}>
            <Input
              {...control("audience")}
              value={draft.audience}
              onChange={(e) => set("audience", e.target.value)}
              onBlur={() => touch("audience")}
              placeholder="Curious teens and adults"
              autoComplete="off"
              className={inputClass}
            />
          </Field>
          <Field label="Tone" optional controlId={fieldId("tone")} error={errorFor("tone")}>
            <Input
              {...control("tone")}
              value={draft.tone}
              onChange={(e) => set("tone", e.target.value)}
              onBlur={() => touch("tone")}
              placeholder="Warm and a little playful"
              autoComplete="off"
              className={inputClass}
            />
          </Field>
          <Field label="Language" group controlId={fieldId("language")} error={errorFor("language")}>
            <LanguagePills
              id={fieldId("language")}
              layoutKey={formKey}
              labelledBy={`${fieldId("language")}-label`}
              value={draft.language}
              onChange={setLanguage}
            />
          </Field>
          <Field
            label="Topics to avoid"
            optional
            controlId={fieldId("bannedTopics")}
            hint="The script never goes near these. Type one and press Enter."
            error={errorFor("bannedTopics")}
          >
            <TopicChips
              id={fieldId("bannedTopics")}
              value={draft.bannedTopics}
              onChange={(t) => set("bannedTopics", t)}
              placeholder="Type a topic and press Enter"
              invalid={!!errorFor("bannedTopics")}
              describedBy={control("bannedTopics", true)["aria-describedby"]}
            />
          </Field>
        </div>

        <div className="grid content-start gap-7">
          <Field
            label="Default style"
            group
            controlId={fieldId("defaultStyle")}
            error={errorFor("defaultStyle")}
          >
            <StylePicker
              id={fieldId("defaultStyle")}
              layoutKey={formKey}
              labelledBy={`${fieldId("defaultStyle")}-label`}
              describedBy={control("defaultStyle")["aria-describedby"]}
              invalid={!!errorFor("defaultStyle")}
              value={draft.defaultStyle}
              onChange={(s) => set("defaultStyle", s)}
              styles={styles.data}
            />
          </Field>
          <Field label="Voice" group controlId={fieldId("voice")} error={errorFor("voice")}>
            <div
              id={fieldId("voice")}
              role="group"
              aria-labelledby={`${fieldId("voice")}-label`}
              tabIndex={-1}
              className="outline-none"
            >
              <VoicePicker value={draft.voice} onChange={(v) => set("voice", v)} language={draft.language} />
            </div>
          </Field>
          <div className="grid gap-7 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-8">
            <Field
              label="Accent colour"
              optional
              controlId={fieldId("accent")}
              hint="For highlights in the video"
              error={errorFor("accent")}
            >
              <ColorField
                id={fieldId("accent")}
                value={draft.accent}
                onChange={(v) => set("accent", v)}
                onBlur={() => touch("accent")}
                invalid={!!errorFor("accent")}
                describedBy={control("accent", true)["aria-describedby"]}
              />
            </Field>
            <Field
              label="Handle"
              optional
              controlId={fieldId("handle")}
              hint="Shown on the end card"
              error={errorFor("handle")}
            >
              <Input
                {...control("handle", true)}
                value={draft.handle}
                onChange={(e) => set("handle", e.target.value)}
                onBlur={() => {
                  const h = draft.handle.trim();
                  if (h && !h.startsWith("@")) set("handle", `@${h}`);
                  touch("handle");
                }}
                placeholder="@tinyhistory"
                autoComplete="off"
                spellCheck={false}
                className={inputClass}
              />
            </Field>
          </div>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-x-3 gap-y-3 border-t border-border/70 pt-6">
        <div className="mr-auto min-w-0 flex-1 basis-72 text-[14px]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={formError ?? "note"}
              role={formError ? "alert" : undefined}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: EASE }}
              className={cn("text-pretty", formError ? "text-destructive" : "text-muted-foreground")}
            >
              {formError ??
                (profile
                  ? "Changes apply to new videos. Videos you already made stay as they are."
                  : "Pick this preset on the New Video screen and the form fills itself in.")}
            </motion.p>
          </AnimatePresence>
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          className="h-12 rounded-[12px] px-5 text-[15px]"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={save.isPending}
          className="h-12 min-w-40 rounded-[14px] px-6 text-[15px]"
        >
          <SwapText>{save.isPending ? "Saving" : profile ? "Save changes" : "Create preset"}</SwapText>
        </Button>
      </div>
    </form>
  );
}

/**
 * Label, control and one line under it: the error if there is one, else the hint.
 * `group` is for controls that aren't a single input (pills, stills, the voice picker): the label is
 * then a plain caption the group points at.
 */
function Field({
  label,
  controlId,
  optional,
  hint,
  error,
  group,
  children,
}: {
  label: string;
  controlId: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  group?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="grid content-start gap-2.5">
      <div className="flex items-baseline justify-between gap-2">
        {group ? (
          <span id={`${controlId}-label`} className="text-[15px] leading-none">
            {label}
          </span>
        ) : (
          <Label htmlFor={controlId} className="text-[15px] font-normal">
            {label}
          </Label>
        )}
        {optional && <span className="text-[13px] text-muted-foreground">Optional</span>}
      </div>
      {children}
      <FieldMessage id={controlId} error={error} hint={hint} />
    </div>
  );
}

/** The error replaces the hint in place, with a short cross-fade. */
function FieldMessage({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  const text = error ?? hint;
  return (
    <AnimatePresence initial={false} mode="wait">
      {text ? (
        <motion.p
          key={error ? `e:${error}` : "hint"}
          id={error ? `${id}-error` : `${id}-hint`}
          initial={{ opacity: 0, y: -3 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: EASE }}
          className={cn("pt-1 text-[13px]", error ? "text-destructive" : "text-muted-foreground")}
        >
          {text}
        </motion.p>
      ) : null}
    </AnimatePresence>
  );
}
