"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { ChannelProfile, StyleCard, Voice } from "@strix/shared";
import { cn } from "@/lib/utils";
import { useFlash } from "@/components/settings/feedback";
import { AutoHeight } from "./auto-height";
import { ChannelBanner } from "./channel-banner";
import { ChannelForm } from "./channel-form";
import { isHexColor } from "./color";
import { styleStill } from "./style-picker";

/** Channels without an accent glow in Strix's own flame. */
const NO_ACCENT = "#FF8A2B";

/**
 * One channel's place in the list. It shows the banner, and opens into the form in place: the frame
 * stays, its height follows the content, and the glow on its left edge follows the accent colour as
 * you type it. A new channel starts here as an open form and settles into its banner once created.
 */
export function ChannelSlot({
  channel,
  formKey,
  styles,
  voices,
  onCreated,
  onCancelCreate,
  onDeleted,
}: {
  /** The channel, or null for a new one being created. */
  channel: ChannelProfile | null;
  formKey: string;
  styles?: StyleCard[];
  voices?: Voice[];
  onCreated?: (profile: ChannelProfile) => void;
  onCancelCreate?: () => void;
  onDeleted?: () => void;
}) {
  const [editing, setEditing] = useState(channel === null);
  // A just-created channel, shown until the list query carries it.
  const [created, setCreated] = useState<ChannelProfile | null>(null);
  const [typedAccent, setTypedAccent] = useState<string | null>(null);
  const [justSaved, flashSaved] = useFlash(1800);
  const headingId = useId();
  const editRef = useRef<HTMLButtonElement>(null);
  const newVideoRef = useRef<HTMLAnchorElement>(null);
  const focusAfterClose = useRef<"edit" | "new-video" | null>(null);

  const shown = channel ?? created;
  const accent = editing ? typedAccent : (shown?.brandKit?.accent ?? null);
  const glow = isHexColor(accent) ? accent : NO_ACCENT;
  const still = shown && !editing ? styleStill(shown.defaultStyle, styles) : null;

  // Closing the form hands focus back to what opened it (or, after creating, to "New video").
  useEffect(() => {
    if (editing || !focusAfterClose.current) return;
    const target = focusAfterClose.current === "edit" ? editRef.current : newVideoRef.current;
    focusAfterClose.current = null;
    target?.focus({ preventScroll: true });
  }, [editing]);

  function openForm() {
    setTypedAccent(shown?.brandKit?.accent ?? null);
    setEditing(true);
  }

  function cancel() {
    if (!shown) {
      onCancelCreate?.();
      return;
    }
    focusAfterClose.current = "edit";
    setEditing(false);
  }

  function saved(profile: ChannelProfile) {
    if (!shown) {
      setCreated(profile);
      focusAfterClose.current = "new-video";
      setEditing(false);
      onCreated?.(profile);
      return;
    }
    focusAfterClose.current = "edit";
    setEditing(false);
    flashSaved();
  }

  return (
    <article
      id={`${formKey}-slot`}
      aria-labelledby={editing ? undefined : headingId}
      aria-label={editing ? (shown ? `Editing ${shown.name}` : "New channel") : undefined}
      className={cn(
        "relative isolate scroll-mt-10 overflow-hidden rounded-[26px] bg-card/75 ring-1 ring-border",
        editing && "ember-edge bg-card/90",
      )}
    >
      {/* A soft glow of the channel's colour from the left edge: a tint, never a fill. */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 -z-10 w-[75%]"
        initial={false}
        animate={{ color: glow, opacity: editing ? 0.16 : 0.24 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        style={{ background: "radial-gradient(55% 130% at 0% 50%, currentColor, transparent 72%)" }}
      />
      <motion.span
        aria-hidden
        className="pointer-events-none absolute top-8 bottom-8 left-0 w-[3px] rounded-r-full"
        initial={false}
        animate={{ backgroundColor: glow, boxShadow: `0 0 22px 2px ${glow}` }}
        transition={{ duration: 0.45, ease: "easeOut" }}
      />
      {/* The channel's world, faint on the right, like a banner image. */}
      <AnimatePresence>
        {still && (
          <motion.img
            key={still}
            src={still}
            alt=""
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.2 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-[42%] object-cover object-[50%_18%] [mask-image:linear-gradient(90deg,transparent,#000_70%)]"
          />
        )}
      </AnimatePresence>

      <AutoHeight>
        <AnimatePresence mode="popLayout" initial={false}>
          {editing || !shown ? (
            <motion.div
              key="form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChannelForm
                profile={shown}
                formKey={formKey}
                onCancel={cancel}
                onSaved={saved}
                onAccentChange={setTypedAccent}
              />
            </motion.div>
          ) : (
            <motion.div
              key="banner"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChannelBanner
                channel={shown}
                headingId={headingId}
                styles={styles}
                voices={voices}
                justSaved={justSaved}
                editRef={editRef}
                newVideoRef={newVideoRef}
                onEdit={openForm}
                onDeleted={() => onDeleted?.()}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </AutoHeight>
    </article>
  );
}
