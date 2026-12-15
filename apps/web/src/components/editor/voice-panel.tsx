"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import type { JobState, VoiceConfig } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { VoicePicker } from "@/components/voice-picker";
import { SwapText as Swap } from "@/components/motion/swap-text";
import { EASE, InlineMessage, SwapText } from "./feedback";
import { PanelLayout } from "./panel";
import { errorText } from "./video-utils";

const sameVoice = (a: VoiceConfig, b: VoiceConfig) =>
  a.voiceId === b.voiceId && a.provider === b.provider && Math.abs(a.speed - b.speed) < 0.001;

export function VoicePanel({
  videoId,
  current,
  language,
  busy,
  onJob,
}: {
  videoId: string;
  current: VoiceConfig;
  language: string;
  busy: boolean;
  onJob: (job: JobState) => void;
}) {
  const [voice, setVoice] = useState<VoiceConfig>(current);
  const voices = useQuery({ queryKey: qk.voices, queryFn: api.voices, staleTime: 5 * 60_000 });
  const label = (v: VoiceConfig) => voices.data?.find((x) => x.id === v.voiceId)?.label ?? v.voiceId;
  const changed = !sameVoice(voice, current);

  const swap = useMutation({
    mutationFn: () => api.swapVoice(videoId, { voice }),
    onSuccess: ({ job }) => onJob(job),
  });
  // While our swap runs, say so where the button is; the banner above shows the progress.
  const swapping = busy && swap.isSuccess;

  return (
    <PanelLayout
      footer={
        <div>
          <InlineMessage message={swap.isError ? errorText(swap.error) : null} className="-mt-1.5 pb-3" />
          <InlineMessage
            message={busy && !swapping ? "Wait for the current change to finish." : null}
            tone="muted"
            className="-mt-1.5 pb-3"
          />
          <div className="flex items-center gap-2">
            <Button
              onClick={() => swap.mutate()}
              disabled={!changed || busy || swap.isPending}
              className="h-10 rounded-[12px] px-5"
            >
              <SwapText>
                {swap.isPending
                  ? "Starting…"
                  : swapping
                    ? `Switching to ${label(voice)}…`
                    : changed
                      ? `Re-record with ${label(voice)}`
                      : "Re-record with a new voice"}
              </SwapText>
            </Button>
            <AnimatePresence initial={false}>
              {changed && !busy && !swap.isPending && (
                <motion.span
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -6 }}
                  transition={{ duration: 0.18, ease: EASE }}
                >
                  <Button variant="ghost" onClick={() => setVoice(current)} className="h-10 rounded-[12px]">
                    Keep the current one
                  </Button>
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>
      }
    >
      <p className="text-[13px] text-muted-foreground">Told by</p>
      <p className="display mt-1 text-[30px] leading-tight">
        <Swap value={label(current)} />
        {current.speed !== 1 && (
          <span className="ml-2 text-[16px] font-normal tracking-normal text-muted-foreground">
            at {current.speed.toFixed(2)} times speed
          </span>
        )}
      </p>
      <p className="mt-3 text-[14px] leading-relaxed text-pretty text-muted-foreground">
        Pick another voice and Strix records every scene again with it, re-times the captions and re-renders
        the video. The script stays the same. It takes a few minutes.
      </p>
      <div className="mt-6">
        <VoicePicker
          value={voice}
          onChange={setVoice}
          language={language.split("-")[0]}
          disabled={busy || swap.isPending}
        />
      </div>
    </PanelLayout>
  );
}
