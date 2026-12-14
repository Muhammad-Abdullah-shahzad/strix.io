"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import type { ChannelProfile, StyleCard, Voice } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { EASE, InlineMessage, SwapText, useCollapse } from "@/components/settings/feedback";
import { languageLabel } from "./languages";
import { styleLabel, WorldDot } from "./style-picker";

export function voiceLabel(voice: ChannelProfile["voice"], voices?: Voice[]): string {
  if (!voice) return "App default";
  const name = voices?.find((v) => v.id === voice.voiceId)?.label ?? voice.voiceId;
  return voice.speed !== 1 ? `${name}, ${voice.speed}× speed` : name;
}

/**
 * What a channel is, read like a banner: the name big, what it's about, then how its videos look and
 * sound. "New video" starts one with this preset; Delete asks in place before it goes.
 */
export function ChannelBanner({
  channel,
  headingId,
  styles,
  voices,
  justSaved,
  editRef,
  newVideoRef,
  onEdit,
  onDeleted,
}: {
  channel: ChannelProfile;
  headingId: string;
  styles?: StyleCard[];
  voices?: Voice[];
  /** Edit reads "Saved" for a moment after an edit lands. */
  justSaved: boolean;
  editRef: React.Ref<HTMLButtonElement>;
  newVideoRef: React.Ref<HTMLAnchorElement>;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const handle = channel.brandKit?.handle;
  const [confirming, setConfirming] = useState(false);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const collapse = useCollapse();

  return (
    <div>
      <div className="relative grid gap-x-10 gap-y-7 px-8 py-8 sm:px-11 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h2 id={headingId} className="display min-w-0 text-[clamp(26px,2.4vw,32px)] leading-[1.15] break-words">
              {channel.name}
            </h2>
            {handle && <span className="text-[16px] text-muted-foreground">{handle}</span>}
          </div>
          <p className={channel.niche ? "mt-1.5 max-w-[64ch] text-[17px] text-pretty text-foreground/80" : "mt-1.5 text-[17px] text-muted-foreground"}>
            {channel.niche || "No niche yet"}
          </p>

          <dl className="mt-7 flex flex-wrap gap-x-11 gap-y-4">
            <Fact label="Style">
              <span className="flex items-center gap-2">
                <WorldDot style={channel.defaultStyle} />
                {styleLabel(channel.defaultStyle, styles)}
              </span>
            </Fact>
            <Fact label="Voice">{voiceLabel(channel.voice, voices)}</Fact>
            <Fact label="Language">{languageLabel(channel.language)}</Fact>
            <Fact label="Videos">
              <SwapText>{channel.videoCount === 0 ? "None yet" : String(channel.videoCount)}</SwapText>
            </Fact>
          </dl>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:flex-col lg:items-end">
          <Button asChild className="h-12 rounded-[14px] px-6 text-[15px]">
            <Link
              ref={newVideoRef}
              href={`/new?channel=${encodeURIComponent(channel.id)}`}
              aria-label={`New video for ${channel.name}`}
            >
              New video
            </Link>
          </Button>
          <div className="flex gap-1">
            <Button
              ref={editRef}
              variant="ghost"
              onClick={onEdit}
              aria-label={`Edit ${channel.name}`}
              className={justSaved ? "h-10 min-w-16 text-orange-ink" : "h-10 min-w-16 text-muted-foreground hover:text-foreground"}
            >
              <SwapText>{justSaved ? "Saved" : "Edit"}</SwapText>
            </Button>
            <Button
              ref={deleteRef}
              variant="ghost"
              onClick={() => setConfirming(true)}
              aria-expanded={confirming}
              aria-label={`Delete ${channel.name}`}
              className="h-10 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              Delete
            </Button>
          </div>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {confirming && (
          <motion.div key="confirm" {...collapse} className="overflow-clip">
            <ConfirmDelete
              channel={channel}
              onKeep={() => {
                setConfirming(false);
                deleteRef.current?.focus();
              }}
              onDeleted={onDeleted}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-[15px]">{children}</dd>
    </div>
  );
}

/** "Delete this channel?", asked inside the banner. The videos made with it stay in the library. */
function ConfirmDelete({
  channel,
  onKeep,
  onDeleted,
}: {
  channel: ChannelProfile;
  onKeep: () => void;
  onDeleted: () => void;
}) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    keepRef.current?.focus({ preventScroll: true });
  }, []);

  const remove = useMutation({
    mutationFn: () => api.deleteChannel(channel.id),
    onMutate: () => setError(null),
    onSuccess: () => {
      // The banner animates out as it leaves the list, and the list closes the gap.
      qc.setQueryData<ChannelProfile[]>(qk.channels, (list) => list?.filter((c) => c.id !== channel.id));
      void qc.invalidateQueries({ queryKey: qk.channels });
      onDeleted();
    },
    onError: (err) => setError(`Couldn't delete it: ${err.message}`),
  });

  const videos = channel.videoCount;

  return (
    <div className="px-8 pb-8 sm:px-11">
      <motion.div
        role="group"
        aria-labelledby={titleId}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onKeep();
          }
        }}
        initial={{ boxShadow: "0 0 0 1px rgba(212,42,30,0), 0 12px 30px -16px rgba(27,18,12,0)" }}
        animate={{ boxShadow: "0 0 0 1px rgba(212,42,30,.4), 0 12px 30px -16px rgba(27,18,12,.28)" }}
        transition={{ duration: 0.3, ease: EASE }}
        className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[16px] bg-card px-5 py-4"
      >
        <p id={titleId} className="mr-auto min-w-0 flex-1 basis-80 text-[15px] text-pretty">
          Delete this channel?{" "}
          <span className="text-muted-foreground">
            Only the preset goes.{" "}
            {videos === 0
              ? "Videos you made with it, if any, stay in your library."
              : `The ${videos === 1 ? "video" : `${videos} videos`} you made with it stay${videos === 1 ? "s" : ""} in your library.`}
          </span>
        </p>
        <Button ref={keepRef} type="button" variant="ghost" onClick={onKeep} className="h-10">
          Keep it
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
          className="h-10 min-w-36 rounded-[10px] font-semibold"
        >
          <SwapText>{remove.isPending ? "Deleting" : error ? "Try again" : "Delete channel"}</SwapText>
        </Button>
        <div className="basis-full">
          <InlineMessage className="pt-0">{error}</InlineMessage>
        </div>
      </motion.div>
    </div>
  );
}
