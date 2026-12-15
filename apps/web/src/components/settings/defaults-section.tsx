"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import type { AppSettings, Style, VoiceConfig } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { VoicePicker } from "@/components/voice-picker";
import { Button } from "@/components/ui/button";
import { LanguagePills } from "@/components/channels/language-pills";
import { voiceMatchesLanguage } from "@/components/channels/languages";
import { StylePicker } from "@/components/channels/style-picker";
import { InlineMessage, SwapText, useCollapse, useFlash } from "./feedback";
import { SettingsRow, SettingsSection } from "./section";
import { useSaveSettings } from "./use-save-settings";

interface Defaults {
  defaultStyle: Style;
  defaultVoice: VoiceConfig;
  defaultLanguage: string;
}

const pick = (s: AppSettings): Defaults => ({
  defaultStyle: s.defaultStyle,
  defaultVoice: s.defaultVoice,
  defaultLanguage: s.defaultLanguage,
});

const sameVoice = (a: VoiceConfig, b: VoiceConfig) =>
  a.provider === b.provider && a.voiceId === b.voiceId && a.speed === b.speed;
const same = (a: Defaults, b: Defaults) =>
  a.defaultStyle === b.defaultStyle &&
  a.defaultLanguage === b.defaultLanguage &&
  sameVoice(a.defaultVoice, b.defaultVoice);

/** What a new video starts with. Edits collect in a draft; a save bar rises in to send them. */
export function DefaultsSection({ settings }: { settings: AppSettings }) {
  const styles = useQuery({ queryKey: qk.styles, queryFn: api.styles, staleTime: 5 * 60_000 });
  const voices = useQuery({ queryKey: qk.voices, queryFn: api.voices, staleTime: 5 * 60_000 });
  const save = useSaveSettings();
  const [saved, flashSaved] = useFlash(1800);
  const [error, setError] = useState<string | null>(null);
  const collapse = useCollapse();

  const current = pick(settings);
  const [draft, setDraft] = useState<Defaults>(current);
  const [base, setBase] = useState<Defaults>(current);

  // Follow the server when it changes underneath us, unless there are unsaved edits.
  if (!same(current, base)) {
    setBase(current);
    if (same(draft, base)) setDraft(current);
  }

  const dirty = !same(draft, current);
  const barOpen = dirty || saved || save.isPending || !!error;

  function setLanguage(language: string) {
    setDraft((d) => {
      const list = voices.data;
      const voice = list?.find((v) => v.id === d.defaultVoice.voiceId);
      if (!list || (voice && voiceMatchesLanguage(voice.lang, language)))
        return { ...d, defaultLanguage: language };
      const match = list.find((v) => voiceMatchesLanguage(v.lang, language));
      return {
        ...d,
        defaultLanguage: language,
        defaultVoice: match ? { ...d.defaultVoice, voiceId: match.id } : d.defaultVoice,
      };
    });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!dirty) return;
    setError(null);
    save.mutate(draft, {
      onSuccess: flashSaved,
      onError: (err) => setError(`Couldn't save the defaults: ${err.message}`),
    });
  }

  return (
    <SettingsSection
      id="defaults"
      index={1}
      title="Defaults"
      description="What a new video starts with. A channel's own choices win when you pick one."
    >
      <form onSubmit={onSubmit}>
        <SettingsRow label="Style" labelId="settings-style-label">
          <StylePicker
            layoutKey="settings-style"
            labelledBy="settings-style-label"
            value={draft.defaultStyle}
            onChange={(s) => setDraft((d) => ({ ...d, defaultStyle: s }))}
            styles={styles.data}
          />
        </SettingsRow>
        <SettingsRow label="Language" labelId="settings-language-label">
          <LanguagePills
            layoutKey="settings"
            labelledBy="settings-language-label"
            value={draft.defaultLanguage}
            onChange={setLanguage}
          />
        </SettingsRow>
        <SettingsRow
          label="Voice"
          labelId="settings-voice-label"
          hint="Only voices that speak the language above"
        >
          <div role="group" aria-labelledby="settings-voice-label">
            <VoicePicker
              value={draft.defaultVoice}
              onChange={(v) => setDraft((d) => ({ ...d, defaultVoice: v }))}
              language={draft.defaultLanguage}
            />
          </div>
        </SettingsRow>

        <AnimatePresence initial={false}>
          {barOpen && (
            <motion.div key="save-bar" {...collapse} className="overflow-clip">
              <div className="mt-6 flex flex-wrap items-center justify-end gap-2 rounded-[16px] bg-[#f3f7ff] py-2 pr-2 pl-4">
                <p className="mr-auto text-[14px] text-muted-foreground" aria-live="polite">
                  <SwapText className={!dirty && saved ? "text-orange-ink" : undefined}>
                    {dirty ? "You have unsaved changes" : saved ? "Saved. New videos start with these." : " "}
                  </SwapText>
                </p>
                <AnimatePresence initial={false}>
                  {dirty && !save.isPending && (
                    <motion.div
                      key="discard"
                      initial={{ opacity: 0, x: 6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 6 }}
                      transition={{ duration: 0.16 }}
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-11"
                        onClick={() => setDraft(current)}
                      >
                        Discard
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>
                <Button
                  type="submit"
                  disabled={!dirty || save.isPending}
                  className="h-11 min-w-36 rounded-[12px] px-5 text-[15px]"
                >
                  <SwapText>
                    {save.isPending ? "Saving" : saved && !dirty ? "Saved" : "Save defaults"}
                  </SwapText>
                </Button>
              </div>
              <InlineMessage className="text-right">{error}</InlineMessage>
            </motion.div>
          )}
        </AnimatePresence>
      </form>
    </SettingsSection>
  );
}
