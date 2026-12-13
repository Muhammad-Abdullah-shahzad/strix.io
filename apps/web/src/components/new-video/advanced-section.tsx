"use client";

/**
 * "More options": every advanced setting, in a drawer that opens in place under the sentence.
 * Choices are segmented controls with a sliding selection; keywords are chips that animate in and out.
 */
import { useId } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { PACING_SCENE_SEC, type CaptionLook } from "@strix/shared";
import { Slider } from "@/components/ui/slider";
import { SwapText } from "@/components/motion/swap-text";
import { Segmented, TextLine } from "./controls";
import { describedBy, OptionGroup, OptionRow } from "./field";
import { ChipInput, LinkListInput } from "./list-inputs";
import {
  ADVANCED_FIELDS,
  advancedChangedCount,
  fieldId,
  type CaptionPosition,
  type CaptionStyle,
  type FieldErrors,
  type FormState,
  type HookStyle,
  type Pacing,
} from "./form-model";
import { EASE } from "./motion";

export const CAPTION_LABELS: Record<CaptionLook, string> = {
  "bold-pop": "Bold pop",
  minimal: "Minimal",
  karaoke: "Karaoke",
  "single-word": "One word",
  "two-word": "Two words",
};

const HOOK_OPTIONS: { value: HookStyle; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "question", label: "A question" },
  { value: "shocking-fact", label: "A surprising fact" },
  { value: "story", label: "A short story" },
  { value: "contrarian", label: "A contrarian take" },
];

const PACING_OPTIONS: { value: Pacing; label: string }[] = [
  { value: "fast", label: "Fast" },
  { value: "medium", label: "Medium" },
  { value: "slow", label: "Slow" },
];

const POSITION_OPTIONS: { value: CaptionPosition; label: string }[] = [
  { value: "top", label: "Top" },
  { value: "center", label: "Middle" },
  { value: "bottom", label: "Bottom" },
];

/** Moods that have a music track (assets/music). The engine also matches free text against tags. */
const MOODS = [
  { value: "mysterious", label: "Mysterious" },
  { value: "calm", label: "Calm" },
  { value: "dramatic", label: "Dramatic" },
  { value: "epic-dark", label: "Epic and dark" },
  { value: "inspiring", label: "Inspiring" },
  { value: "playful", label: "Playful" },
  { value: "tense", label: "Tense" },
  { value: "uplifting", label: "Uplifting" },
];

const HEX = /^#[0-9a-fA-F]{6}$/;

export function AdvancedSection({
  state,
  patch,
  errors,
  onBlurField,
  open,
  onOpenChange,
  autoCaptions,
  styleLabel,
}: {
  state: FormState;
  patch: (p: Partial<FormState>) => void;
  errors: FieldErrors;
  onBlurField: (key: keyof FieldErrors) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The caption look "auto" resolves to for the chosen style. */
  autoCaptions: CaptionLook;
  styleLabel: string;
}) {
  const changed = advancedChangedCount(state);
  const errorCount = Object.keys(errors).filter((k) => ADVANCED_FIELDS.includes(k as keyof FieldErrors)).length;
  const ids = { hook: useId(), pacing: useId(), captions: useId(), position: useId(), mood: useId(), volume: useId() };
  const drawerId = useId();
  const moodOptions = MOODS.some((m) => m.value === state.musicMood)
    ? MOODS
    : [...MOODS, { value: state.musicMood, label: state.musicMood }];
  const pace = PACING_SCENE_SEC[state.pacing];
  const summary =
    errorCount > 0
      ? errorCount === 1
        ? "1 to fix"
        : `${errorCount} to fix`
      : changed > 0
        ? changed === 1
          ? "1 changed"
          : `${changed} changed`
        : "";

  return (
    <div>
      <div className="flex items-baseline gap-4">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={drawerId}
          onClick={() => onOpenChange(!open)}
          className="rounded-[6px] text-[15px] text-muted-foreground underline decoration-[rgba(255,180,140,.25)] underline-offset-[6px] outline-none transition-colors duration-200 hover:text-foreground hover:decoration-flame focus-visible:ring-2 focus-visible:ring-glow"
        >
          <SwapText value={open ? "Fewer options" : "More options"} />
        </button>
        <AnimatePresence initial={false}>
          {summary && (
            <motion.span
              key="summary"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -6 }}
              transition={{ duration: 0.2, ease: EASE }}
              className={errorCount > 0 ? "text-[14px] text-destructive" : "text-[14px] text-muted-foreground/80"}
            >
              <SwapText value={summary} />
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={drawerId}
            key="drawer"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.34, ease: EASE }}
            className="overflow-clip"
          >
            <div className="grid gap-10 pt-7 pb-2">
              <OptionGroup title="Story">
                <OptionRow id={fieldId("audience")} label="Audience" error={errors.audience} hint="Who it's for, in a few words.">
                  <TextLine
                    id={fieldId("audience")}
                    value={state.audience}
                    maxLength={120}
                    invalid={!!errors.audience}
                    aria-describedby={describedBy(fieldId("audience"), { hint: true, error: errors.audience })}
                    onChange={(e) => patch({ audience: e.target.value })}
                    onBlur={() => onBlurField("audience")}
                    className="max-w-[440px]"
                  />
                </OptionRow>
                <OptionRow id={fieldId("tone")} label="Tone" error={errors.tone} hint="How it should feel.">
                  <TextLine
                    id={fieldId("tone")}
                    value={state.tone}
                    maxLength={120}
                    invalid={!!errors.tone}
                    aria-describedby={describedBy(fieldId("tone"), { hint: true, error: errors.tone })}
                    onChange={(e) => patch({ tone: e.target.value })}
                    onBlur={() => onBlurField("tone")}
                    className="max-w-[440px]"
                  />
                </OptionRow>
                <OptionRow id="nv-hook" labelId={ids.hook} label="Opening" hint="How the first seconds grab attention.">
                  <Segmented
                    id="nv-hook"
                    labelledBy={ids.hook}
                    describedBy="nv-hook-hint"
                    options={HOOK_OPTIONS}
                    value={state.hookStyle}
                    onChange={(hookStyle) => patch({ hookStyle })}
                  />
                </OptionRow>
                <OptionRow
                  id="nv-pacing"
                  labelId={ids.pacing}
                  label="Pacing"
                  hint={`Scenes of about ${pace.min} to ${pace.max} seconds.`}
                >
                  <Segmented
                    id="nv-pacing"
                    labelledBy={ids.pacing}
                    describedBy="nv-pacing-hint"
                    options={PACING_OPTIONS}
                    value={state.pacing}
                    onChange={(pacing) => patch({ pacing })}
                  />
                </OptionRow>
              </OptionGroup>

              <OptionGroup title="Captions">
                <OptionRow
                  id={fieldId("captions")}
                  labelId={ids.captions}
                  label="Look"
                  error={errors.captions}
                  hint={
                    state.captionStyle === "auto"
                      ? `Auto uses ${CAPTION_LABELS[autoCaptions].toLowerCase()} for ${styleLabel}.`
                      : undefined
                  }
                >
                  <Segmented<CaptionStyle>
                    id={fieldId("captions")}
                    labelledBy={ids.captions}
                    describedBy={describedBy(fieldId("captions"), {
                      hint: state.captionStyle === "auto",
                      error: errors.captions,
                    })}
                    options={[
                      { value: "auto", label: "Auto" },
                      ...(Object.keys(CAPTION_LABELS) as CaptionLook[]).map((c) => ({
                        value: c,
                        label: CAPTION_LABELS[c],
                      })),
                    ]}
                    value={state.captionStyle}
                    onChange={(captionStyle) => patch({ captionStyle })}
                  />
                </OptionRow>
                <OptionRow id="nv-caption-position" labelId={ids.position} label="Position">
                  <Segmented
                    id="nv-caption-position"
                    labelledBy={ids.position}
                    options={POSITION_OPTIONS}
                    value={state.captionPosition}
                    onChange={(captionPosition) => patch({ captionPosition })}
                  />
                </OptionRow>
              </OptionGroup>

              <OptionGroup title="Music">
                <OptionRow id={fieldId("music")} labelId={ids.mood} label="Mood" error={errors.music}>
                  <Segmented
                    id={fieldId("music")}
                    labelledBy={ids.mood}
                    options={moodOptions}
                    value={state.musicMood}
                    onChange={(musicMood) => patch({ musicMood })}
                  />
                </OptionRow>
                <OptionRow
                  id="nv-volume"
                  labelId={ids.volume}
                  label="Volume"
                  hint="Under the voice. Slide to zero for no music."
                  aside={<SwapText value={state.musicVolume === 0 ? "Off" : `${Math.round(state.musicVolume * 100)}%`} />}
                >
                  <Slider
                    aria-labelledby={ids.volume}
                    aria-describedby="nv-volume-hint"
                    aria-valuetext={state.musicVolume === 0 ? "Off" : `${Math.round(state.musicVolume * 100)} percent`}
                    min={0}
                    max={0.4}
                    step={0.01}
                    value={[state.musicVolume]}
                    onValueChange={([v]) => v !== undefined && patch({ musicVolume: Math.round(v * 100) / 100 })}
                    className="max-w-[320px] py-3"
                  />
                </OptionRow>
              </OptionGroup>

              <OptionGroup title="Ending and research">
                <OptionRow
                  id={fieldId("cta")}
                  label="Last line"
                  error={errors.cta}
                  hint="The call to action the video ends on."
                  aside={state.cta.length > 60 ? `${80 - state.cta.length} left` : undefined}
                >
                  <TextLine
                    id={fieldId("cta")}
                    value={state.cta}
                    maxLength={80}
                    invalid={!!errors.cta}
                    aria-describedby={describedBy(fieldId("cta"), { hint: true, error: errors.cta })}
                    onChange={(e) => patch({ cta: e.target.value })}
                    onBlur={() => onBlurField("cta")}
                    className="max-w-[440px]"
                  />
                </OptionRow>
                <OptionRow
                  id={fieldId("sources")}
                  label="Sources"
                  error={errors.sources}
                  hint="Pages the research should read first. Up to 10."
                >
                  <LinkListInput
                    id={fieldId("sources")}
                    value={state.sources}
                    onChange={(sources) => patch({ sources })}
                    invalid={!!errors.sources}
                    describedBy={describedBy(fieldId("sources"), { hint: true, error: errors.sources })}
                  />
                </OptionRow>
              </OptionGroup>

              <OptionGroup title="Keywords">
                <OptionRow
                  id={fieldId("include")}
                  label="Mention"
                  error={errors.include}
                  hint="Names, facts or phrases it must include. Press Enter or a comma after each."
                >
                  <ChipInput
                    id={fieldId("include")}
                    label="keyword"
                    value={state.include}
                    onChange={(include) => patch({ include })}
                    placeholder="Add a keyword"
                    invalid={!!errors.include}
                    describedBy={describedBy(fieldId("include"), { hint: true, error: errors.include })}
                  />
                </OptionRow>
                <OptionRow id={fieldId("avoid")} label="Stay away from" error={errors.avoid} hint="Topics or words to leave out.">
                  <ChipInput
                    id={fieldId("avoid")}
                    label="topic"
                    value={state.avoid}
                    onChange={(avoid) => patch({ avoid })}
                    placeholder="Add a topic"
                    invalid={!!errors.avoid}
                    describedBy={describedBy(fieldId("avoid"), { hint: true, error: errors.avoid })}
                  />
                </OptionRow>
              </OptionGroup>

              <OptionGroup title="Brand">
                <OptionRow
                  id={fieldId("brandHandle")}
                  label="Handle"
                  error={errors.brandHandle}
                  hint="Shown on screen, like @yourchannel."
                >
                  <TextLine
                    id={fieldId("brandHandle")}
                    value={state.brandHandle}
                    maxLength={30}
                    placeholder="@yourchannel"
                    invalid={!!errors.brandHandle}
                    aria-describedby={describedBy(fieldId("brandHandle"), { hint: true, error: errors.brandHandle })}
                    onChange={(e) => patch({ brandHandle: e.target.value })}
                    onBlur={() => onBlurField("brandHandle")}
                    className="max-w-[280px]"
                  />
                </OptionRow>
                <OptionRow
                  id={fieldId("brandAccent")}
                  label="Accent colour"
                  error={errors.brandAccent}
                  hint="Optional. Used for highlights in the video."
                >
                  <div className="flex items-center gap-2.5">
                    <label className="relative size-11 shrink-0 cursor-pointer overflow-hidden rounded-[12px] bg-card ring-1 ring-border transition-shadow hover:ring-flame/50 focus-within:ring-2 focus-within:ring-glow">
                      <span className="sr-only">Pick a colour</span>
                      <motion.span
                        className="absolute inset-[5px] rounded-[8px]"
                        initial={false}
                        animate={{
                          backgroundColor: HEX.test(state.brandAccent) ? state.brandAccent : "rgba(42,31,26,1)",
                        }}
                        transition={{ duration: 0.25, ease: EASE }}
                        aria-hidden
                      />
                      <input
                        type="color"
                        value={HEX.test(state.brandAccent) ? state.brandAccent.toLowerCase() : "#ff4d1a"}
                        onChange={(e) => patch({ brandAccent: e.target.value.toUpperCase() })}
                        className="absolute inset-0 size-full cursor-pointer opacity-0"
                      />
                    </label>
                    <TextLine
                      id={fieldId("brandAccent")}
                      value={state.brandAccent}
                      maxLength={7}
                      placeholder="#RRGGBB"
                      invalid={!!errors.brandAccent}
                      aria-describedby={describedBy(fieldId("brandAccent"), { hint: true, error: errors.brandAccent })}
                      onChange={(e) => {
                        const v = e.target.value.trim();
                        patch({ brandAccent: v && !v.startsWith("#") ? `#${v}` : v });
                      }}
                      onBlur={() => onBlurField("brandAccent")}
                      className="w-32 uppercase"
                    />
                    <AnimatePresence initial={false}>
                      {state.brandAccent && (
                        <motion.button
                          key="clear"
                          type="button"
                          aria-label="Clear accent colour"
                          onClick={() => patch({ brandAccent: "" })}
                          initial={{ opacity: 0, scale: 0.7 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.7 }}
                          transition={{ duration: 0.16, ease: EASE }}
                          className="flex size-9 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-raised hover:text-foreground focus-visible:ring-2 focus-visible:ring-glow"
                        >
                          <X className="size-4" aria-hidden />
                        </motion.button>
                      )}
                    </AnimatePresence>
                  </div>
                </OptionRow>
              </OptionGroup>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
