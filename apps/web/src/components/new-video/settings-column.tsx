"use client";

/**
 * Make's settings (owner, 2026-12-15: "a settings column on the right: aspect ratio, length, style, voice
 * and other defaults"). One video's settings here; the calendar's are in plan-settings.tsx. On wide screens
 * they sit in a column beside the chat, on narrower ones they fold into the bar's Settings sheet.
 */
import { useId, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { canUseStyle } from "@/lib/account";
import { assetUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { baseLanguage, pickVoiceForLanguage, VoicePicker } from "@/components/voice-picker";
import { AdvancedDialog } from "./advanced-dialog";
import { AdvancedSection, advancedSummary } from "./advanced-section";
import { FieldError } from "./field";
import { fieldId, type FieldKey, type FormState } from "./form-model";
import { EASE, reveal } from "./motion";
import { CaptionPicker, FormatPicker, LanguagePicker, LengthPicker, PresetPicker } from "./pickers";
import { StylePicker } from "./style-picker";
import type { VideoForm } from "./use-video-form";

const QUIET_LINK =
  "rounded-[6px] text-[12.5px] font-semibold text-orange-ink outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange";

/** One labelled setting: the name over the control, its problem under it. */
export function Setting({
  label,
  labelId,
  error,
  errorKey,
  aside,
  children,
}: {
  label: string;
  labelId: string;
  error?: string;
  errorKey?: FieldKey;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span id={labelId} className="text-[12.5px] font-semibold text-muted-foreground">
          {label}
        </span>
        {aside}
      </div>
      {children}
      {errorKey && (
        <FieldError id={`${fieldId(errorKey)}-error`} className="text-[12.5px]">
          {error}
        </FieldError>
      )}
    </div>
  );
}

export function VideoSettings({ form }: { form: VideoForm }) {
  const { state, patch, errors } = form;
  const ids = {
    channel: useId(),
    shape: useId(),
    style: useId(),
    voice: useId(),
    language: useId(),
    captions: useId(),
  };
  const [styleOpen, setStyleOpen] = useState(false);
  const applied = form.channels?.find((c) => c.id === state.channelId) ?? null;
  const showPreset = (form.channels?.length ?? 0) > 0 || form.presetMissing;
  const card = form.styleCards?.find((s) => s.id === state.style);
  const still = assetUrl(card?.stillUrl);
  const more = advancedSummary(state, errors);

  const setLanguage = (language: string) => {
    const next: Partial<FormState> = { language };
    const list = form.voices ?? [];
    const current = list.find((v) => v.id === state.voice.voiceId);
    if (list.length && (!current || baseLanguage(current.lang) !== baseLanguage(language))) {
      const pick = pickVoiceForLanguage(list, language, form.settings?.defaultVoice.voiceId);
      if (pick) next.voice = { ...state.voice, voiceId: pick.id };
    }
    patch(next);
  };

  return (
    <div className="flex flex-col gap-5">
      {showPreset && (
        <Setting label="Channel" labelId={ids.channel}>
          {form.channels && form.channels.length > 0 && (
            <PresetPicker
              id="nv-preset"
              labelledBy={ids.channel}
              channels={form.channels}
              value={state.channelId}
              onChange={form.applyPreset}
            />
          )}
          <AnimatePresence initial={false} mode="wait">
            {applied ? (
              <motion.p
                key={`applied-${applied.id}`}
                role="status"
                {...reveal}
                className="overflow-clip pt-1.5 text-[12px] leading-snug text-muted-foreground"
              >
                Audience, tone, language, voice, style and brand from {applied.name}.
              </motion.p>
            ) : form.presetMissing ? (
              <motion.p
                key="missing"
                role="alert"
                {...reveal}
                className="overflow-clip pt-1.5 text-[12px] leading-snug text-orange-ink"
              >
                That preset no longer exists, so your defaults are used.
              </motion.p>
            ) : (
              <motion.p key="edit" {...reveal} className="overflow-clip pt-1.5">
                <Link href="/channels" className={QUIET_LINK}>
                  Edit presets
                </Link>
              </motion.p>
            )}
          </AnimatePresence>
        </Setting>
      )}

      <Setting label="Shape" labelId={ids.shape}>
        <FormatPicker
          id="nv-format"
          labelledBy={ids.shape}
          value={state.format}
          onChange={(format) => patch({ format })}
        />
      </Setting>

      <AnimatePresence initial={false} mode="wait">
        {form.script ? (
          <motion.p key="script" {...reveal} className="overflow-clip text-[12.5px] text-muted-foreground">
            <span className="font-semibold">Length</span> follows your script.
          </motion.p>
        ) : (
          <motion.div key="length" {...reveal} className="overflow-clip">
            <LengthPicker
              id={fieldId("duration")}
              format={state.format}
              value={state.durations[state.format]}
              onChange={(v) => patch({ durations: { ...state.durations, [state.format]: v } })}
            />
            <FieldError id={`${fieldId("duration")}-error`} className="text-[12.5px]">
              {errors.duration}
            </FieldError>
          </motion.div>
        )}
      </AnimatePresence>

      <Setting
        label="Style"
        labelId={ids.style}
        error={errors.style}
        errorKey="style"
        aside={
          <button
            type="button"
            aria-expanded={styleOpen}
            aria-controls="nv-style-options"
            onClick={() => setStyleOpen((o) => !o)}
            className={QUIET_LINK}
          >
            <SwapText value={styleOpen ? "Done" : "Change"} />
          </button>
        }
      >
        <button
          id={fieldId("style")}
          type="button"
          aria-expanded={styleOpen}
          aria-controls="nv-style-options"
          aria-label={`Style: ${form.styleLabel}. Change it`}
          aria-invalid={!!errors.style || undefined}
          onClick={() => setStyleOpen((o) => !o)}
          className={cn(
            "flex w-full items-center gap-3 rounded-[14px] bg-white p-1.5 pr-3 text-left ring-1 outline-none transition-shadow hover:ring-orange/40 focus-visible:ring-2 focus-visible:ring-orange",
            errors.style ? "ring-destructive" : "ring-border",
          )}
        >
          <span className="relative h-12 w-[27px] shrink-0 overflow-hidden rounded-[7px] bg-sand">
            {still && <img src={still} alt="" className="absolute inset-0 size-full object-cover" />}
          </span>
          <span className="min-w-0 truncate text-[13.5px] font-semibold text-foreground">
            <SwapText value={form.styleLabel} />
          </span>
        </button>
        <AnimatePresence initial={false}>
          {styleOpen && (
            <motion.div key="styles" {...reveal} className="overflow-clip">
              <StylePicker
                id="nv-style-options"
                size="sm"
                styles={form.styleCards}
                loading={!form.styleCards}
                value={state.style}
                onChange={(style) => patch({ style })}
                format={state.format}
                invalid={!!errors.style}
                locked={(s) => !canUseStyle(form.me, s)}
                onLocked={(s) =>
                  form.upgrade.open("locked-style", {
                    style: s,
                    from: "make",
                    onUpgraded: () => patch({ style: s }),
                  })
                }
              />
            </motion.div>
          )}
        </AnimatePresence>
      </Setting>

      <Setting label="Voice" labelId={ids.voice} error={errors.voice} errorKey="voice">
        {/* The column is narrow: the voice's name stays, its accent line gives way (the list shows it). */}
        <div
          id={fieldId("voice")}
          aria-labelledby={ids.voice}
          role="group"
          className="[&_button_.truncate.text-muted-foreground]:hidden"
        >
          <VoicePicker value={state.voice} onChange={(voice) => patch({ voice })} language={state.language} />
        </div>
      </Setting>

      <Setting label="Language" labelId={ids.language} error={errors.language} errorKey="language">
        <LanguagePicker
          id={fieldId("language")}
          labelledBy={ids.language}
          value={state.language}
          onChange={setLanguage}
        />
      </Setting>

      <Setting label="Captions" labelId={ids.captions}>
        <CaptionPicker
          labelledBy={ids.captions}
          value={state.captionStyle}
          autoLook={form.autoCaptions}
          onChange={(captionStyle) => patch({ captionStyle })}
        />
      </Setting>

      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => form.setAdvancedOpen(true)}
        className="flex h-10 items-center justify-between rounded-[12px] bg-white px-3 text-[13.5px] font-semibold text-foreground ring-1 ring-border outline-none transition-shadow hover:ring-orange/40 focus-visible:ring-2 focus-visible:ring-orange"
      >
        More options
        <AnimatePresence initial={false}>
          {more.text && (
            <motion.span
              key="summary"
              initial={{ opacity: 0, x: 6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 6 }}
              transition={{ duration: 0.2, ease: EASE }}
              className={cn(
                "text-[12.5px] font-medium",
                more.error ? "text-destructive" : "text-muted-foreground",
              )}
            >
              <SwapText value={more.text} />
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AdvancedDialog open={form.advancedOpen} onOpenChange={form.setAdvancedOpen} summary={more}>
        <AdvancedSection
          state={state}
          patch={patch}
          errors={errors}
          onBlurField={form.blur}
          autoCaptions={form.autoCaptions}
          styleLabel={form.styleLabel}
        />
      </AdvancedDialog>
    </div>
  );
}
