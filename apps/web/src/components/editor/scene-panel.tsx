"use client";

/**
 * The scene at the playhead, beside the player: what the voice says, the words on screen and who is on
 * stage, with the scene's own actions. Edit opens the fields in place; Re-stage asks once, in place.
 * The details follow playback, and slide when the scene changes.
 */
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import type { JobState, SceneDetail } from "@strix/shared";
import { api } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { ToneMark } from "@/components/video-status-badge";
import { EASE, InlineMessage, SwapText } from "./feedback";
import { Block, PanelLayout } from "./panel";
import { fieldLabel, SceneEditForm } from "./scene-edit-form";
import { errorText } from "./video-utils";

/** "BigNumber" → "Big number"; "Stage" stays "Stage". */
export function visualLabel(type: string): string {
  const words = type.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const words = (id: string) => id.replace(/[-_]+/g, " ").trim();
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Which scene a change is redoing, and how. */
export type Redoing = { index: number; kind: "edit" | "restage" };

export function ScenePanel({
  videoId,
  scene,
  count,
  editing,
  busy,
  redoing,
  onEdit,
  onCancelEdit,
  onJob,
}: {
  videoId: string;
  scene: SceneDetail | null;
  count: number;
  editing: boolean;
  /** A job is running: actions that would start another one are disabled. */
  busy: boolean;
  redoing: Redoing | null;
  onEdit: () => void;
  onCancelEdit: () => void;
  onJob: (kind: Redoing["kind"], index: number, job: JobState) => void;
}) {
  if (!scene) {
    return (
      <PanelLayout>
        <p className="pt-10 text-center text-[15px] text-muted-foreground">
          This video has no scene list yet.
        </p>
      </PanelLayout>
    );
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {editing ? (
        <motion.div
          key={`edit-${scene.id}`}
          className="h-full"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.22, ease: EASE }}
        >
          <SceneEditForm
            videoId={videoId}
            scene={scene}
            busy={busy}
            onCancel={onCancelEdit}
            onJob={(job) => onJob("edit", scene.index, job)}
          />
        </motion.div>
      ) : (
        <motion.div
          key="view"
          className="h-full"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.22, ease: EASE }}
        >
          <SceneView
            videoId={videoId}
            scene={scene}
            count={count}
            busy={busy}
            redoing={redoing?.index === scene.index ? redoing.kind : null}
            onEdit={onEdit}
            onRestaged={(job) => onJob("restage", scene.index, job)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SceneView({
  videoId,
  scene,
  count,
  busy,
  redoing,
  onEdit,
  onRestaged,
}: {
  videoId: string;
  scene: SceneDetail;
  count: number;
  busy: boolean;
  redoing: Redoing["kind"] | null;
  onEdit: () => void;
  onRestaged: (job: JobState) => void;
}) {
  const n = scene.index + 1;
  const [confirming, setConfirming] = useState<number | null>(null);
  const confirm = confirming === scene.index && !busy;

  const restage = useMutation({
    mutationFn: () => api.regenerateScene(videoId, scene.index),
    onSuccess: ({ job }) => {
      setConfirming(null);
      onRestaged(job);
    },
  });

  return (
    <PanelLayout
      footer={
        <div>
          <AnimatePresence initial={false}>
            {redoing ? (
              <motion.p
                key="redoing"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: EASE }}
                className="overflow-hidden"
                role="status"
              >
                <span className="flex items-start gap-2.5 pb-3 text-[14px] text-foreground">
                  <ToneMark tone="live" className="mt-[7px]" />
                  {redoing === "edit" ? "Re-rendering this scene." : "Staging this scene again."} The player
                  loads the new version by itself.
                </span>
              </motion.p>
            ) : confirm ? (
              <motion.div
                key="confirm"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: EASE }}
                className="overflow-hidden"
              >
                <div className="pb-4">
                  <p className="text-[15px] text-foreground">Stage scene {n} again?</p>
                  <p className="mt-1 text-[14px] text-pretty text-muted-foreground">
                    Strix draws a new visual for this scene and re-renders it. The words and the voice stay
                    the same.
                  </p>
                  <InlineMessage message={restage.isError ? errorText(restage.error) : null} />
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {confirm ? (
            <div className="flex items-center gap-2">
              <Button
                onClick={() => restage.mutate()}
                disabled={restage.isPending || busy}
                className="h-10 rounded-[12px] px-5"
              >
                <SwapText>{restage.isPending ? "Starting…" : `Re-stage scene ${n}`}</SwapText>
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(null)} className="h-10 rounded-[12px]">
                Keep it
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={onEdit}
                disabled={busy}
                className="h-10 rounded-[12px] px-5"
                aria-label={`Edit scene ${n}`}
              >
                Edit
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  restage.reset();
                  setConfirming(scene.index);
                }}
                disabled={busy}
                className="h-10 rounded-[12px]"
                aria-label={`Re-stage scene ${n}`}
              >
                Re-stage
              </Button>
              {busy && !redoing && (
                <span className="ml-auto text-right text-[13px] text-muted-foreground">
                  Paused while a change runs
                </span>
              )}
            </div>
          )}
        </div>
      }
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={scene.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.22, ease: EASE }}
        >
          <SceneDetails scene={scene} count={count} />
        </motion.div>
      </AnimatePresence>
    </PanelLayout>
  );
}

function SceneDetails({ scene, count }: { scene: SceneDetail; count: number }) {
  const n = scene.index + 1;
  const texts = Object.entries(scene.onScreenText).filter(([, v]) => v.trim());
  const stage = scene.stage;
  const where = stage ? sentence([words(stage.set), stage.time].filter(Boolean).join(", ")) : null;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="display text-[30px] leading-none">
          Scene {n}{" "}
          <span className="text-[17px] font-normal tracking-normal text-muted-foreground">of {count}</span>
        </h2>
        <span className="text-[14px] text-muted-foreground tabular-nums">
          {formatDuration(scene.startSec)} to {formatDuration(scene.endSec)}
        </span>
      </div>
      <p className="mt-2 text-[13px] text-muted-foreground">
        {scene.visualType === "Stage" ? "Acted out on stage" : visualLabel(scene.visualType)}
        {scene.regeneratedCount > 0 &&
          `, redone ${scene.regeneratedCount === 1 ? "once" : `${scene.regeneratedCount} times`}`}
      </p>

      <Block label="Narration" className="mt-6">
        <p className="text-[18px] leading-[1.55] text-pretty text-foreground">{scene.narration}</p>
      </Block>

      {texts.length > 0 && (
        <Block label="On-screen text">
          <dl className="grid gap-2.5">
            {texts.map(([k, v]) => (
              <div key={k} className="rounded-[12px] bg-background px-3.5 py-2.5 ring-1 ring-border">
                <dt className="text-[12px] text-muted-foreground">{fieldLabel(k)}</dt>
                <dd className="mt-0.5 text-[15px] text-pretty text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </Block>
      )}

      {stage && (stage.actors.length > 0 || where) && (
        <Block label="On stage">
          <ul className="grid gap-1.5 text-[15px]">
            {stage.actors.map((a, i) => (
              <li key={`${a.name}-${i}`} className="text-pretty">
                <span className="text-foreground">{a.name}</span>
                <span className="text-muted-foreground">
                  , {words(a.action)}
                  {a.holding ? `, holding ${words(a.holding)}` : ""}
                </span>
              </li>
            ))}
          </ul>
          {where && <p className="mt-2 text-[14px] text-muted-foreground">{where}</p>}
        </Block>
      )}

      {scene.visualPrompt && (
        <Block label="The picture">
          <p className="text-[14px] leading-relaxed text-pretty text-muted-foreground">
            {scene.visualPrompt}
          </p>
        </Block>
      )}
    </div>
  );
}
