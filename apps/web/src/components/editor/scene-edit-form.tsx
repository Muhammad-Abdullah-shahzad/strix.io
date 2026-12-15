"use client";

/**
 * Edit one scene in place, in the side panel: its narration and on-screen text. A line under the
 * fields says what will be redone, and changes as you type.
 */
import { useEffect, useId, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import type { EditSceneRequest, JobState, SceneDetail } from "@strix/shared";
import { api } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { EASE, InlineMessage, SwapText } from "./feedback";
import { Block, PanelLayout } from "./panel";
import { errorText } from "./video-utils";

const NARRATION_MAX = 1200;
const TEXT_MAX = 120;

/** "subtitle" → "Subtitle", "bubbleText" → "Bubble text", "items.0" → "Items 1". */
export function fieldLabel(key: string): string {
  const words = key
    .replace(/\.(\d+)/g, (_, n: string) => ` ${Number(n) + 1}`)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_\-.]+/g, " ")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const field =
  "w-full rounded-[12px] bg-card px-3.5 py-2.5 text-[15px] text-foreground ring-1 ring-input outline-none transition-shadow duration-200 placeholder:text-muted-foreground focus:ring-2 focus:ring-orange/70 aria-invalid:ring-destructive";

export function SceneEditForm({
  videoId,
  scene,
  busy,
  onCancel,
  onJob,
}: {
  videoId: string;
  scene: SceneDetail;
  busy: boolean;
  onCancel: () => void;
  onJob: (job: JobState) => void;
}) {
  const uid = useId();
  const n = scene.index + 1;
  const [narration, setNarration] = useState(scene.narration);
  const [texts, setTexts] = useState<Record<string, string>>(scene.onScreenText);
  const keys = Object.keys(scene.onScreenText);
  const narrationRef = useRef<HTMLTextAreaElement>(null);
  // Focus the words without scrolling the page.
  useEffect(() => narrationRef.current?.focus({ preventScroll: true }), []);

  const narrationChanged = narration.trim() !== scene.narration.trim();
  const changedTexts = Object.fromEntries(
    keys.filter((k) => (texts[k] ?? "") !== scene.onScreenText[k]).map((k) => [k, texts[k] ?? ""]),
  );
  const textChanged = Object.keys(changedTexts).length > 0;
  const narrationError = !narration.trim()
    ? "The narration can't be empty."
    : narration.length > NARRATION_MAX
      ? `Keep it under ${NARRATION_MAX} characters.`
      : null;
  const textError = keys.some((k) => (texts[k] ?? "").length > TEXT_MAX);

  const save = useMutation({
    mutationFn: () => {
      const body: EditSceneRequest = {};
      if (narrationChanged) body.narration = narration.trim();
      if (textChanged) body.onScreenText = changedTexts;
      return api.editScene(videoId, scene.index, body);
    },
    onSuccess: ({ job }) => onJob(job),
  });

  const canSave =
    (narrationChanged || textChanged) && !narrationError && !textError && !busy && !save.isPending;

  const consequence = narrationChanged
    ? "Strix records this scene's voice again and re-renders it. Captions follow the new words, and later scenes shift if the length changes."
    : textChanged
      ? "Strix re-renders this scene only. The voice stays as it is."
      : "Change the narration or the on-screen text. Only this scene is redone.";

  return (
    <form
      className="h-full"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSave) save.mutate();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      }}
    >
      <PanelLayout
        footer={
          <div>
            <InlineMessage message={save.isError ? errorText(save.error) : null} className="-mt-1.5 pb-3" />
            <InlineMessage
              message={busy ? "Another change is still running. Save once it finishes." : null}
              tone="muted"
              className="-mt-1.5 pb-3"
            />
            <div className="flex items-center gap-2">
              <Button type="submit" disabled={!canSave} className="h-10 rounded-[12px] px-5">
                <SwapText>
                  {save.isPending
                    ? "Starting…"
                    : narrationChanged
                      ? "Save and re-voice"
                      : "Save and re-render"}
                </SwapText>
              </Button>
              <Button type="button" variant="ghost" onClick={onCancel} className="h-10 rounded-[12px]">
                Cancel
              </Button>
            </div>
          </div>
        }
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="display text-[28px] leading-none">Editing scene {n}</h2>
          <span className="text-[14px] text-muted-foreground tabular-nums">
            {formatDuration(scene.startSec)} to {formatDuration(scene.endSec)}
          </span>
        </div>

        <Block
          label="Narration"
          className="mt-6"
          action={
            <span
              className={cn(
                "text-[12px] tabular-nums",
                narration.length > NARRATION_MAX ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {narration.length} of {NARRATION_MAX}
            </span>
          }
        >
          <textarea
            id={`${uid}-narration`}
            aria-label="Narration"
            value={narration}
            onChange={(e) => setNarration(e.target.value)}
            ref={narrationRef}
            rows={5}
            aria-invalid={!!narrationError}
            aria-describedby={`${uid}-narration-help`}
            className={cn(field, "resize-y leading-relaxed")}
          />
          <p
            id={`${uid}-narration-help`}
            className={cn(
              "mt-1.5 text-[13px]",
              narrationError ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {narrationError ?? "Exactly what the voice says in this scene."}
          </p>
        </Block>

        {keys.length > 0 && (
          <Block label="On-screen text">
            <div className="grid gap-3">
              {keys.map((k) => {
                const value = texts[k] ?? "";
                const tooLong = value.length > TEXT_MAX;
                return (
                  <label key={k} className="grid gap-1.5">
                    <span className="flex items-baseline justify-between text-[13px] text-muted-foreground">
                      {fieldLabel(k)}
                      {tooLong && (
                        <span className="text-destructive">Keep it under {TEXT_MAX} characters.</span>
                      )}
                    </span>
                    <input
                      value={value}
                      aria-invalid={tooLong}
                      onChange={(e) => setTexts((t) => ({ ...t, [k]: e.target.value }))}
                      className={field}
                    />
                  </label>
                );
              })}
            </div>
          </Block>
        )}

        <motion.p
          layout
          className="mt-6 rounded-[14px] bg-background px-4 py-3 text-[14px] leading-relaxed text-pretty text-muted-foreground ring-1 ring-border"
          aria-live="polite"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={consequence}
              className={cn("block", (narrationChanged || textChanged) && "text-foreground")}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE }}
            >
              {consequence}
            </motion.span>
          </AnimatePresence>
        </motion.p>
      </PanelLayout>
    </form>
  );
}
