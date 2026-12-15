"use client";

/**
 * Make's One video form (docs/decisions/phase-3.md §4): the bar's text, the settings column, and making
 * the video. The text decides what the video comes from (form-model.ts composerFields): a prompt, a product
 * link, or the person's own script. Defaults come from Settings, onboarding's choices, a ?channel= preset
 * and ?topic= / ?style= / ?voice=.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IMPLEMENTED_STYLES,
  PLANS,
  STYLE_INFO,
  StyleSchema,
  planStyles,
  type ChannelProfile,
  type StyleCard,
  type VideoInputRaw,
} from "@strix/shared";
import { api, ApiRequestError, qk } from "@/lib/api";
import { atVideoLimit, canUseStyle, useMe } from "@/lib/account";
import { paywallOf } from "@/lib/paywall";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { stopVoiceSample } from "@/components/voice-picker";
import {
  ADVANCED_FIELDS,
  buildInput,
  composerFields,
  fieldId,
  initialFormState,
  presetFields,
  serverFieldErrors,
  settingsFields,
  targetSec,
  validateForm,
  type FieldErrors,
  type FieldKey,
  type FormState,
} from "./form-model";

/** Form fields → the error key they clear when edited. */
const FIELD_OF: Partial<Record<keyof FormState, FieldKey>> = {
  topic: "topic",
  script: "script",
  productUrl: "productUrl",
  source: "topic",
  format: "duration",
  durations: "duration",
  style: "style",
  language: "language",
  voice: "voice",
  audience: "audience",
  tone: "tone",
  cta: "cta",
  sources: "sources",
  include: "include",
  avoid: "avoid",
  brandHandle: "brandHandle",
  brandAccent: "brandAccent",
  musicMood: "music",
  musicVolume: "music",
  captionStyle: "captions",
  captionPosition: "captions",
};

/** In page order, for focusing the first error. */
const ERROR_ORDER: FieldKey[] = [
  "topic",
  "script",
  "productUrl",
  "style",
  "duration",
  "voice",
  "language",
  "audience",
  "tone",
  "captions",
  "music",
  "cta",
  "sources",
  "include",
  "avoid",
  "brandHandle",
  "brandAccent",
];

/** What the bar's text is checked as. */
export const SOURCE_ERRORS: readonly FieldKey[] = ["topic", "script", "productUrl"];
/** What the settings column holds. */
export const SETTINGS_ERRORS: readonly FieldKey[] = ["style", "duration", "voice", "language"];

/** Style cards from the shared table, for when the engine can't be reached. */
const FALLBACK_STYLES: StyleCard[] = StyleSchema.options.map((id) => ({
  id,
  label: STYLE_INFO[id].label,
  description: "",
  family: STYLE_INFO[id].family,
  look: STYLE_INFO[id].look ?? null,
  built: IMPLEMENTED_STYLES.includes(id),
  defaultCaptions: STYLE_INFO[id].captions,
  bestFor: STYLE_INFO[id].bestFor,
  previewUrl: null,
  stillUrl: null,
}));

/** The bar's text box, focused when what it holds needs fixing. */
export const COMPOSER_ID = "nv-composer";

const isOffline = (err: unknown) => err instanceof ApiRequestError && err.offline;

/** Focus a field by id: the element itself if it takes focus, else its first focusable child. */
function focusField(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const target = el.matches("input, textarea, button, [tabindex]")
    ? el
    : el.querySelector<HTMLElement>('[tabindex="0"], input, textarea, button');
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  (target ?? el).focus({ preventScroll: true });
}

/**
 * revealSettings: called when a setting needs fixing, so a folded settings sheet opens before its field
 * is focused.
 */
export function useVideoForm({ revealSettings }: { revealSettings: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();

  const settings = useQuery({ queryKey: qk.settings, queryFn: api.settings });
  const styles = useQuery({ queryKey: qk.styles, queryFn: api.styles, staleTime: 5 * 60_000 });
  const voices = useQuery({ queryKey: qk.voices, queryFn: api.voices, staleTime: 5 * 60_000 });
  const channels = useQuery({ queryKey: qk.channels, queryFn: api.channels });
  const status = useQuery({ queryKey: qk.status, queryFn: api.status, refetchInterval: 15_000 });
  const me = useMe();
  const upgrade = useUpgrade();

  const [state, setState] = useState<FormState>(initialFormState);
  /** The bar's own text (the form's topic, link or script follow it). */
  const [text, setTextState] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [blurred, setBlurred] = useState<ReadonlySet<FieldKey>>(new Set());
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [submitOffline, setSubmitOffline] = useState(false);
  /** What went wrong on the last submit, shown under the bar. */
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [presetMissing, setPresetMissing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** Bumped to shake the bar when what it holds needs fixing. */
  const [shake, setShake] = useState(0);
  const touched = useRef(new Set<keyof FormState>());

  const patch = useCallback((p: Partial<FormState>) => {
    for (const k of Object.keys(p) as (keyof FormState)[]) touched.current.add(k);
    setState((s) => ({ ...s, ...p }));
    setServerErrors((errs) => {
      const keys = (Object.keys(p) as (keyof FormState)[]).map((k) => FIELD_OF[k]).filter(Boolean);
      if (!keys.some((k) => k && errs[k])) return errs;
      const next = { ...errs };
      for (const k of keys) if (k) delete next[k];
      return next;
    });
  }, []);

  const script = state.source === "script";
  const setText = useCallback(
    (v: string) => {
      setTextState(v);
      patch(composerFields(v, script));
      setSubmitError(null);
    },
    [patch, script],
  );
  const setScript = (on: boolean) => {
    if (on === script) return;
    patch(composerFields(text, on));
  };

  /* ----- ?topic=, ?style= and ?voice= (from Home, onboarding and ideas), once ----- */
  const init = useRef({ params: false, settings: false, preset: false });
  useEffect(() => {
    if (init.current.params) return;
    init.current.params = true;
    const topic = params.get("topic")?.trim().slice(0, 200);
    const style = StyleSchema.safeParse(params.get("style"));
    const voiceId = params.get("voice")?.trim();
    const okStyle = style.success && IMPLEMENTED_STYLES.includes(style.data);
    if (okStyle) touched.current.add("style");
    if (voiceId) touched.current.add("voice");
    if (topic) {
      setTextState(topic);
      patch(composerFields(topic, false));
    }
    setState((s) => ({
      ...s,
      style: okStyle ? style.data : s.style,
      voice: voiceId ? { ...s.voice, voiceId } : s.voice,
    }));
  }, [params, patch]);

  /* ----- Defaults from Settings, then the ?channel= preset (once each) ----- */
  const channelParam = params.get("channel");
  useEffect(() => {
    // Settings may arrive late (engine started after the page): fields the user or a preset set stay.
    // The style and voice this person chose in onboarding come before the computer-wide Settings.
    if (!init.current.settings && settings.data && (me.data || me.isError)) {
      init.current.settings = true;
      const fields = settingsFields(settings.data);
      const chose = me.data?.user.onboarding;
      const choseStyle =
        chose?.style && IMPLEMENTED_STYLES.includes(chose.style) && canUseStyle(me.data, chose.style)
          ? chose.style
          : null;
      setState((s) => ({
        ...s,
        style: touched.current.has("style") ? s.style : (choseStyle ?? fields.style),
        voice: touched.current.has("voice")
          ? s.voice
          : chose?.voiceId
            ? { ...fields.voice, voiceId: chose.voiceId }
            : fields.voice,
        language: touched.current.has("language") ? s.language : fields.language,
      }));
    }
    if (!init.current.preset && channels.data && (settings.data || settings.isError)) {
      init.current.preset = true;
      if (channelParam) {
        const ch = channels.data.find((c) => c.id === channelParam);
        if (ch) {
          const fields = presetFields(ch, settings.data);
          for (const k of Object.keys(fields) as (keyof FormState)[]) touched.current.add(k);
          setState((s) => ({ ...s, ...fields, channelId: ch.id }));
        } else setPresetMissing(true);
      }
    }
  }, [settings.data, settings.isError, channels.data, channelParam, me.data, me.isError]);

  // A default style the plan doesn't include (Settings, set before plans existed) falls back to a free one.
  // A style the person chose stays; making the video then opens the upgrade.
  const plan = me.data?.usage.plan;
  useEffect(() => {
    if (!plan || touched.current.has("style")) return;
    setState((s) => (canUseStyle(me.data, s.style) ? s : { ...s, style: planStyles(plan)[0] ?? s.style }));
  }, [plan, me.data, state.style]);

  const applyPreset = (ch: ChannelProfile | null) => {
    const fields = presetFields(ch, settings.data);
    for (const k of Object.keys(fields) as (keyof FormState)[]) touched.current.add(k);
    setState((s) => ({ ...s, ...fields, channelId: ch?.id ?? null }));
    setServerErrors({});
    setPresetMissing(false);
    const url = new URL(window.location.href);
    if (ch) url.searchParams.set("channel", ch.id);
    else url.searchParams.delete("channel");
    window.history.replaceState(window.history.state, "", url);
  };

  /* ----- Validation: a field's problem shows once it was left, or after the first try ----- */
  const clientErrors = useMemo(() => validateForm(state, voices.data), [state, voices.data]);
  const errors: FieldErrors = useMemo(() => {
    const shown: FieldErrors = {};
    for (const key of Object.keys(clientErrors) as FieldKey[]) {
      if (attempted || blurred.has(key)) shown[key] = clientErrors[key];
    }
    return { ...shown, ...serverErrors };
  }, [clientErrors, serverErrors, attempted, blurred]);
  const blur = useCallback((key: FieldKey) => setBlurred((b) => (b.has(key) ? b : new Set(b).add(key))), []);

  const focusFirstError = (errs: FieldErrors) => {
    const first = ERROR_ORDER.find((k) => errs[k]) ?? null;
    if (!first) return;
    if (SOURCE_ERRORS.includes(first)) {
      setShake((n) => n + 1);
      document.getElementById(COMPOSER_ID)?.focus({ preventScroll: true });
      return;
    }
    const advanced = ADVANCED_FIELDS.includes(first);
    if (advanced) setAdvancedOpen(true);
    else revealSettings();
    // After the dialog (or the folded settings) has opened.
    window.setTimeout(() => focusField(fieldId(first)), advanced ? 380 : 280);
  };

  /* ----- Submit ----- */
  const create = useMutation({
    // Free videos carry the watermark (the engine enforces it too); unknown plan: ask for it, never 402 on it.
    mutationFn: (input: VideoInputRaw) =>
      api.createVideo({ input, watermark: me.data ? PLANS[me.data.usage.plan].limits.watermark : true }),
    onSuccess: (res) => {
      // The bar keeps saying it's starting until the progress page takes over.
      setLeaving(true);
      void qc.invalidateQueries({ queryKey: qk.videos });
      void qc.invalidateQueries({ queryKey: qk.status });
      router.push(`/videos/${encodeURIComponent(res.id)}`);
    },
    onError: (err) => {
      // A plan refusal opens the upgrade popup (global hook); nothing to say here.
      if (paywallOf(err)) {
        setSubmitError(null);
        return;
      }
      if (isOffline(err)) {
        setSubmitOffline(true);
        setSubmitError("Can't reach the engine. Start it with pnpm dev, then try again.");
        return;
      }
      if (err instanceof ApiRequestError && err.status === 400) {
        const mapped = serverFieldErrors(err.issues);
        const fieldKeys = Object.keys(mapped).filter((k) => k !== "form");
        setServerErrors(mapped);
        if (fieldKeys.length) focusFirstError(mapped);
        else setSubmitError(mapped.form ?? err.message);
        return;
      }
      setSubmitError(`Couldn't start the video: ${err.message}`);
    },
  });
  const submitting = create.isPending || leaving;

  const submit = () => {
    if (submitting) return;
    setAttempted(true);
    setServerErrors({});
    if (Object.keys(clientErrors).length) {
      focusFirstError(clientErrors);
      return;
    }
    // Ask before the engine has to refuse.
    if (me.data && !canUseStyle(me.data, state.style)) {
      upgrade.open("locked-style", { style: state.style, from: "make" });
      return;
    }
    if (me.data && atVideoLimit(me.data.usage)) {
      upgrade.open("video-limit", { from: "make" });
      return;
    }
    stopVoiceSample();
    setSubmitOffline(false);
    setSubmitError(null);
    create.mutate(buildInput(state, voices.data));
  };

  /* ----- Derived display values ----- */
  const offline = submitOffline || [settings, styles, voices, channels].some((q) => isOffline(q.error));
  const styleCards = styles.data ?? (styles.isError ? FALLBACK_STYLES : undefined);
  const styleCard = styleCards?.find((s) => s.id === state.style);
  const styleLabel = styleCard?.label ?? STYLE_INFO[state.style].label;
  const autoCaptions = styleCard?.defaultCaptions ?? STYLE_INFO[state.style].captions;
  const errorCount = Object.keys(errors).filter((k) => k !== "form").length;

  const minutes = Math.max(2, Math.round((targetSec(state) / 60) * 3.5));
  const ahead = (status.data?.queue.running ? 1 : 0) + (status.data?.queue.queued ?? 0);
  const estimate = `About ${minutes} minutes on this computer${
    ahead
      ? `, once the ${ahead === 1 ? "video" : `${ahead} videos`} ahead ${ahead === 1 ? "is" : "are"} done`
      : ""
  }`;

  const retryAll = () => {
    setSubmitOffline(false);
    setSubmitError(null);
    void Promise.all([
      settings.refetch(),
      styles.refetch(),
      voices.refetch(),
      channels.refetch(),
      qc.invalidateQueries({ queryKey: qk.status }),
    ]);
  };
  const retrying = [settings, styles, voices, channels].some((q) => q.isFetching);

  return {
    state,
    patch,
    text,
    setText,
    script,
    setScript,
    errors,
    blur,
    attempted,
    errorCount,
    shake,
    submit,
    submitting,
    leaving,
    submitError: submitError ?? errors.form ?? null,
    offline,
    retryAll,
    retrying,
    estimate,
    me: me.data,
    upgrade,
    settings: settings.data,
    voices: voices.data,
    channels: channels.data,
    applyPreset,
    presetMissing,
    styleCards,
    styleLabel,
    autoCaptions,
    advancedOpen,
    setAdvancedOpen,
  };
}
export type VideoForm = ReturnType<typeof useVideoForm>;
