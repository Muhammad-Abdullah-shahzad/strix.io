"use client";

/**
 * New Video (docs/decisions/phase-3.md §4): a stage. The topic is typed straight onto the page in
 * front of the drifting worlds wall; the settings read as one sentence whose underlined words open
 * their pickers in place; the chosen world plays in the stage frame on the right.
 *
 * The form logic (defaults, presets, validation, server errors) lives in form-model.ts.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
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
import { cn } from "@/lib/utils";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import {
  baseLanguage,
  languageLabel,
  pickVoiceForLanguage,
  stopVoiceSample,
  VoiceRows,
  voiceNameOf,
} from "@/components/voice-picker";
import { AdvancedSection } from "./advanced-section";
import { Token } from "./controls";
import { EngineOffline } from "./engine-offline";
import { FieldError } from "./field";
import {
  ADVANCED_FIELDS,
  buildInput,
  countWords,
  estimateScriptSec,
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
  type SourceMode,
} from "./form-model";
import { MakeArea } from "./make-area";
import { EASE, reveal, rise } from "./motion";
import { FormatPicker, LanguagePicker, LengthPicker, PresetPicker } from "./pickers";
import { PlanLine } from "./plan-line";
import { ScriptEditor, TopicPrompt } from "./prompt";
import { ProductSource, useProductPreview } from "./product-source";
import { SourceSwitch } from "./source-switch";
import { StylePicker } from "./style-picker";
import { lengthWords, stylePhrase } from "./style-words";
import { StageFrame, WorldsWall } from "./worlds-wall";

const EXAMPLE_TOPICS = [
  "How a con man sold the Eiffel Tower twice",
  "A town where every lie makes you shrink",
  "What if you never needed to sleep",
];

type Panel = "preset" | "format" | "style" | "length" | "voice" | "language";

/** Sentence settings: the error key → the token (and picker) it belongs to. */
const PANEL_OF: Partial<Record<FieldKey, Panel>> = {
  style: "style",
  duration: "length",
  voice: "voice",
  language: "language",
};
const SENTENCE_ERRORS: FieldKey[] = ["style", "duration", "voice", "language"];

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

const isOffline = (err: unknown) => err instanceof ApiRequestError && err.offline;

/** Focus a field by id: the element itself if it takes focus, else its first focusable child. */
function focusField(id: string, fallbackId?: string) {
  const el = document.getElementById(id) ?? (fallbackId ? document.getElementById(fallbackId) : null);
  if (!el) return;
  const target = el.matches("input, textarea, button, [tabindex]")
    ? el
    : el.querySelector<HTMLElement>('[tabindex="0"], input, textarea, button');
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  (target ?? el).focus({ preventScroll: true });
}

const subscribeNothing = () => () => {};

/**
 * The stage renders on the client only: it reads the shared query cache (status, styles, presets),
 * which can fill up while this Suspense boundary waits to hydrate, so server HTML would not match.
 */
export function NewVideoForm() {
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  return hydrated ? <NewVideoStage /> : <NewVideoSkeleton />;
}

/** The stage before it's ready: the prompt's placeholder, nothing else. */
export function NewVideoSkeleton() {
  return (
    <div className="mx-auto max-w-[1440px] px-6 pt-[12vh] sm:px-10 lg:px-20" aria-label="Loading" aria-busy="true">
      <p className="display max-w-[700px] text-[clamp(38px,4.4vw,64px)] leading-[1.08] text-muted-foreground/55">
        What should the video be about?
      </p>
      <div className="mt-4 h-[2px] max-w-[700px] rounded-full bg-foreground/12" />
    </div>
  );
}

function NewVideoStage() {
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
  const [attempted, setAttempted] = useState(false);
  const [blurred, setBlurred] = useState<ReadonlySet<FieldKey>>(new Set());
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [panel, setPanel] = useState<Panel | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [submitOffline, setSubmitOffline] = useState(false);
  /** What went wrong on the last submit, shown next to the button. */
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [presetMissing, setPresetMissing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** Bumped to shake what needs fixing: the prompt, or a sentence token. */
  const [shake, setShake] = useState<{ source: number } & Partial<Record<Panel, number>>>({ source: 0 });
  const touched = useRef(new Set<keyof FormState>());
  const sourceRef = useRef<HTMLTextAreaElement>(null);
  const productRef = useRef<HTMLInputElement>(null);
  /** When a link was last pasted (a paste is read at once; typing waits until it stops). */
  const [pastedAt, setPastedAt] = useState(0);
  const typer = useRef<number | null>(null);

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

  /* ----- ?topic=, ?product=, ?style= and ?voice= (from Home, onboarding and ideas), once ----- */
  const init = useRef({ params: false, settings: false, preset: false });
  useEffect(() => {
    if (init.current.params) return;
    init.current.params = true;
    const topic = params.get("topic")?.trim();
    const product = params.get("product")?.trim();
    const style = StyleSchema.safeParse(params.get("style"));
    const voiceId = params.get("voice")?.trim();
    if (topic) touched.current.add("topic");
    if (product) touched.current.add("productUrl");
    if (style.success && IMPLEMENTED_STYLES.includes(style.data)) touched.current.add("style");
    if (voiceId) touched.current.add("voice");
    setState((s) => ({
      ...s,
      topic: topic ? topic.slice(0, 200) : s.topic,
      ...(product && !topic ? { source: "product" as const, productUrl: product.slice(0, 2000) } : {}),
      style: style.success && IMPLEMENTED_STYLES.includes(style.data) ? style.data : s.style,
      voice: voiceId ? { ...s.voice, voiceId } : s.voice,
    }));
  }, [params]);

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
        chose?.style && IMPLEMENTED_STYLES.includes(chose.style) && canUseStyle(me.data, chose.style) ? chose.style : null;
      setState((s) => ({
        ...s,
        style: touched.current.has("style") ? s.style : (choseStyle ?? fields.style),
        voice: touched.current.has("voice") ? s.voice : chose?.voiceId ? { ...fields.voice, voiceId: chose.voiceId } : fields.voice,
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
    window.history.replaceState(null, "", url);
  };

  /* ----- Example topics type themselves in ----- */
  const stopTyping = () => {
    if (typer.current) window.clearInterval(typer.current);
    typer.current = null;
  };
  useEffect(() => () => stopTyping(), []);
  const typeIn = (text: string) => {
    stopTyping();
    sourceRef.current?.focus({ preventScroll: true });
    let i = 0;
    typer.current = window.setInterval(() => {
      i += 1;
      patch({ topic: text.slice(0, i) });
      if (i >= text.length) stopTyping();
    }, 18);
  };

  /* ----- The product page, read while the link is in the box ----- */
  const preview = useProductPreview(state.productUrl, state.source === "product", pastedAt);

  /* ----- Validation ----- */
  const clientErrors = useMemo(() => {
    const errs = validateForm(state, voices.data);
    // A page Strix can't use stops the video before it starts (the preview already says why).
    if (state.source === "product" && !errs.productUrl && preview.status === "error") errs.productUrl = preview.message;
    return errs;
  }, [state, voices.data, preview]);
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
    const advanced = ADVANCED_FIELDS.includes(first);
    const tokenPanel = PANEL_OF[first];
    if (first === "topic" || first === "script" || first === "productUrl") setShake((s) => ({ ...s, source: s.source + 1 }));
    if (tokenPanel) {
      setPanel(tokenPanel);
      setShake((s) => ({ ...s, [tokenPanel]: (s[tokenPanel] ?? 0) + 1 }));
    }
    if (advanced) setAdvancedOpen(true);
    // After the drawer (or the picker) has opened.
    window.setTimeout(() => focusField(fieldId(first), "nv-format"), advanced ? 380 : 0);
  };

  /* ----- Submit ----- */
  const create = useMutation({
    // Free videos carry the watermark (the engine enforces it too); unknown plan: ask for it, never 402 on it.
    mutationFn: (input: VideoInputRaw) =>
      api.createVideo({ input, watermark: me.data ? PLANS[me.data.usage.plan].limits.watermark : true }),
    onSuccess: (res) => {
      // The panel keeps saying it's starting until the progress stage takes over.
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
        // The white panel (#main) is the scroller, not the window.
        document.getElementById("main")?.scrollTo({ top: 0, behavior: "smooth" });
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
    stopTyping();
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
    setPanel(null);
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
  const words = countWords(state.script);
  const scriptSec = estimateScriptSec(words, state.voice.speed);
  const errorCount = Object.keys(errors).filter((k) => k !== "form").length;
  const applied = channels.data?.find((c) => c.id === state.channelId) ?? null;
  const showPresetLine = (channels.data?.length ?? 0) > 0 || presetMissing;
  const script = state.source === "script";
  const product = state.source === "product";
  // The box shows the reader's own message itself; this is the form's check (empty, not a web address) or the server's.
  const productFieldError =
    errors.productUrl && !(preview.status === "error" && errors.productUrl === preview.message) ? errors.productUrl : undefined;

  const minutes = Math.max(2, Math.round((targetSec(state) / 60) * 3.5));
  const ahead = (status.data?.queue.running ? 1 : 0) + (status.data?.queue.queued ?? 0);
  const estimate = `About ${minutes} minutes on this computer${
    ahead ? `, once the ${ahead === 1 ? "video" : `${ahead} videos`} ahead ${ahead === 1 ? "is" : "are"} done` : ""
  }`;
  const makeTitle = script
    ? state.script.trim().split(/\s+/).slice(0, 12).join(" ")
    : product
      ? preview.status === "ready"
        ? preview.brief.name
        : state.productUrl.trim()
      : state.topic.trim();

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

  /** Open a picker (focus moves to its current choice, so Tab and arrows work there), or close it. */
  const toggle = (p: Panel) => {
    if (panel === p) {
      setPanel(null);
      return;
    }
    setPanel(p);
    // Pickers under the sentence swap one after the other, so wait until the new one is in.
    let tries = 0;
    const focusChoice = () => {
      const root = document.getElementById(p === "preset" ? "nv-preset-picker" : "nv-picker");
      const target = root?.querySelector<HTMLElement>(
        `[data-panel="${p}"] :is([role="radio"][aria-checked="true"], [role="slider"], [tabindex="0"])`,
      );
      if (target) target.focus({ preventScroll: true });
      else if (++tries < 20) window.setTimeout(focusChoice, 40);
    };
    window.setTimeout(focusChoice, 30);
  };
  const closePanel = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape" || !panel) return;
    e.stopPropagation();
    const token = panel === "preset" ? "nv-preset" : panel === "length" ? fieldId("duration") : panel === "format" ? "nv-format" : fieldId(panel);
    setPanel(null);
    document.getElementById(token)?.focus();
  };

  const switchSource = (source: SourceMode) => {
    if (source === state.source) return;
    stopTyping();
    patch({ source });
    // Focus the new box once it's in.
    window.setTimeout(() => (source === "product" ? productRef : sourceRef).current?.focus({ preventScroll: true }), 60);
  };

  const heat = submitting ? 1 : focused ? 0.6 : 0.25;
  const sentenceErrors = SENTENCE_ERRORS.filter((k) => errors[k]);

  const tokenProps = (p: Panel, key?: FieldKey) => ({
    open: panel === p,
    onToggle: () => toggle(p),
    controls: p === "preset" ? "nv-preset-picker" : "nv-picker",
    invalid: key ? !!errors[key] : false,
    shake: shake[p] ?? 0,
    describedBy: key && errors[key] ? `${fieldId(key)}-error` : undefined,
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      noValidate
      aria-label="New video"
      className="relative min-h-dvh overflow-clip"
    >
      <WorldsWall cards={styleCards} style={state.style} heat={heat} />

      <div className="relative z-10 mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-16 px-6 pt-[12vh] sm:px-10 lg:grid-cols-[minmax(0,1fr)_500px] lg:px-20">
        <section aria-label="What to make" className="min-w-0 max-w-[760px]">
          <h1 className="sr-only">Make a new video</h1>

          <AnimatePresence initial={false}>
            {offline && (
              <motion.div key="offline" {...reveal} className="overflow-clip">
                <div className="pb-10">
                  <EngineOffline onRetry={retryAll} retrying={retrying} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ----- What it's about: the topic, the user's own script, or a product page ----- */}
          <motion.div {...rise(0.1)}>
            <AnimatePresence initial={false}>
              {product ? (
                <motion.div key="product" {...reveal} className="overflow-clip px-1 pt-1 pb-2 -mx-1 -mt-1">
                  <ProductSource
                    id={fieldId("productUrl")}
                    value={state.productUrl}
                    onChange={(v) => patch({ productUrl: v })}
                    onPaste={() => setPastedAt(Date.now())}
                    error={productFieldError}
                    shake={shake.source}
                    preview={preview}
                    onFocusChange={setFocused}
                    onBlurField={() => state.productUrl && blur("productUrl")}
                    onSubmitShortcut={submit}
                    inputRef={productRef}
                  />
                </motion.div>
              ) : script ? (
                <motion.div key="script" {...reveal} className="overflow-clip px-1 pt-1 pb-2 -mx-1 -mt-1">
                  <ScriptEditor
                    id={fieldId("script")}
                    value={state.script}
                    onChange={(v) => patch({ script: v })}
                    error={errors.script}
                    shake={shake.source}
                    words={words}
                    seconds={scriptSec}
                    onBlurField={() => state.script && blur("script")}
                    onFocusChange={setFocused}
                    inputRef={sourceRef}
                  />
                </motion.div>
              ) : (
                <motion.div key="topic" {...reveal} className="overflow-clip">
                  <TopicPrompt
                    id={fieldId("topic")}
                    value={state.topic}
                    onChange={(v) => {
                      stopTyping();
                      patch({ topic: v });
                    }}
                    error={errors.topic}
                    shake={shake.source}
                    onFocusChange={setFocused}
                    onBlurField={() => state.topic && blur("topic")}
                    onSubmitShortcut={submit}
                    inputRef={sourceRef}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <motion.div {...rise(0.25)} className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-2 text-[15px]">
            <AnimatePresence initial={false} mode="popLayout">
              {!script && !product && (
                <motion.span
                  key="or-try"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: EASE }}
                  className="text-muted-foreground"
                >
                  Or try
                </motion.span>
              )}
              {!script &&
                !product &&
                EXAMPLE_TOPICS.map((ex) => (
                  <motion.button
                    key={ex}
                    type="button"
                    onClick={() => typeIn(ex)}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className="rounded-[6px] text-foreground/80 underline decoration-orange/60 decoration-1 underline-offset-[5px] outline-none transition-colors duration-200 hover:text-foreground hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange"
                  >
                    {ex}
                  </motion.button>
                ))}
            </AnimatePresence>
            <motion.div layout className="ml-auto">
              <SourceSwitch value={state.source} onChange={switchSource} />
            </motion.div>
          </motion.div>

          {/* ----- Channel preset: a quiet line, only when there are presets ----- */}
          <AnimatePresence initial={false}>
            {showPresetLine && (
              <motion.div key="preset" {...reveal} className="overflow-clip">
                <div className="pt-12 text-[clamp(17px,1.4vw,19px)] leading-[2] text-muted-foreground">
                  For
                  <Token id="nv-preset" label="Channel preset" {...tokenProps("preset")}>
                    {applied?.name ?? "No channel"}
                  </Token>
                </div>
                <AnimatePresence initial={false} mode="wait">
                  {applied ? (
                    <motion.p
                      key={`applied-${applied.id}`}
                      role="status"
                      {...reveal}
                      className="overflow-clip text-[14px] text-muted-foreground"
                    >
                      Filled in from {applied.name}: audience, tone, language, voice, style and brand.
                    </motion.p>
                  ) : presetMissing ? (
                    <motion.p key="missing" role="alert" {...reveal} className="overflow-clip text-[14px] text-orange-ink">
                      That preset no longer exists, so your defaults are used.
                    </motion.p>
                  ) : null}
                </AnimatePresence>
                <div id="nv-preset-picker" onKeyDown={closePanel}>
                  <AnimatePresence initial={false}>
                    {panel === "preset" && channels.data && (
                      <motion.div key="presets" {...reveal} className="overflow-clip">
                        <div className="pt-5 pb-2" data-panel="preset">
                          <PresetPicker
                            id="nv-preset-options"
                            channels={channels.data}
                            value={state.channelId}
                            onChange={applyPreset}
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ----- The settings, as a sentence ----- */}
          <motion.p
            {...rise(0.4)}
            className={cn(
              showPresetLine ? "mt-3" : "mt-12",
              "text-[clamp(19px,1.7vw,24px)] leading-[2] text-muted-foreground",
            )}
          >
            Make a
            <Token id="nv-format" label="Format" {...tokenProps("format")}>
              {state.format}
            </Token>
            <Token id={fieldId("style")} label="Style" {...tokenProps("style", "style")}>
              {stylePhrase(state.style)}
            </Token>
            {script ? (
              <>video from my script, told by</>
            ) : (
              <>
                video, about
                <Token id={fieldId("duration")} label="Length" {...tokenProps("length", "duration")}>
                  {lengthWords(state.durations[state.format])}
                </Token>
                long, told by
              </>
            )}
            <Token id={fieldId("voice")} label="Voice" {...tokenProps("voice", "voice")}>
              {voiceNameOf(state.voice.voiceId, voices.data)}
            </Token>
            in
            <Token id={fieldId("language")} label="Language" {...tokenProps("language", "language")}>
              {languageLabel(state.language)}
            </Token>
            <span className="-ml-[9px]">.</span>
          </motion.p>

          {sentenceErrors.map((k) => (
            <FieldError key={k} id={`${fieldId(k)}-error`}>
              {errors[k]}
            </FieldError>
          ))}

          <div id="nv-picker" onKeyDown={closePanel}>
            <AnimatePresence mode="wait" initial={false}>
              {panel && panel !== "preset" && (
                <motion.div
                  key={panel}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.26, ease: EASE }}
                  className="overflow-clip"
                >
                  <div className="pt-6 pb-2" data-panel={panel}>
                    {panel === "format" && (
                      <FormatPicker id="nv-format-options" value={state.format} onChange={(format) => patch({ format })} />
                    )}
                    {panel === "style" && (
                      <StylePicker
                        id="nv-style-options"
                        styles={styleCards}
                        loading={!styleCards}
                        value={state.style}
                        onChange={(style) => patch({ style })}
                        format={state.format}
                        invalid={!!errors.style}
                        locked={(s) => !canUseStyle(me.data, s)}
                        onLocked={(s) =>
                          upgrade.open("locked-style", { style: s, from: "make", onUpgraded: () => patch({ style: s }) })
                        }
                      />
                    )}
                    {panel === "length" && (
                      <LengthPicker
                        id="nv-length-options"
                        format={state.format}
                        value={state.durations[state.format]}
                        onChange={(v) => patch({ durations: { ...state.durations, [state.format]: v } })}
                      />
                    )}
                    {panel === "voice" && (
                      <VoiceRows
                        id="nv-voice-options"
                        value={state.voice}
                        onChange={(v) => patch({ voice: v })}
                        language={state.language}
                        invalid={!!errors.voice}
                      />
                    )}
                    {panel === "language" && (
                      <LanguagePicker
                        id="nv-language-options"
                        value={state.language}
                        onChange={(language) => {
                          const next: Partial<FormState> = { language };
                          const list = voices.data ?? [];
                          const current = list.find((v) => v.id === state.voice.voiceId);
                          if (list.length && (!current || baseLanguage(current.lang) !== baseLanguage(language))) {
                            const pick = pickVoiceForLanguage(list, language, settings.data?.defaultVoice.voiceId);
                            if (pick) next.voice = { ...state.voice, voiceId: pick.id };
                          }
                          patch(next);
                        }}
                      />
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <motion.div {...rise(0.55)} className="mt-9">
            <AdvancedSection
              state={state}
              patch={patch}
              errors={errors}
              onBlurField={blur}
              open={advancedOpen}
              onOpenChange={setAdvancedOpen}
              autoCaptions={autoCaptions}
              styleLabel={styleLabel}
            />
          </motion.div>

          <motion.div {...rise(0.7)} className="mt-12">
            <MakeArea
              phase={leaving ? "leaving" : create.isPending ? "sending" : "idle"}
              estimate={estimate}
              title={makeTitle}
              error={submitError ?? errors.form ?? null}
              fixCount={attempted ? errorCount : 0}
            />
            <PlanLine me={me.data} hidden={submitting} />
          </motion.div>
        </section>

        <aside aria-label="Style preview" className="sticky top-[8vh] hidden justify-end lg:flex">
          <StageFrame card={styleCard} style={state.style} label={styleLabel} format={state.format} />
        </aside>
      </div>
    </form>
  );
}
