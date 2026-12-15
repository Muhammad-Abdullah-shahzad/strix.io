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

/** Channels without an accent are tinted in Strix's own orange. */
const NO_ACCENT = "#2350ff";

/**
 * One channel's place in the list. It shows the banner, and opens into the form in place: the frame
 * stays, its height follows the content, and the tint on its left edge follows the accent colour as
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
      data-editing={editing || !shown}
      aria-labelledby={editing ? undefined : headingId}
      aria-label={editing ? (shown ? `Editing ${shown.name}` : "New channel preset") : undefined}
      className={cn(
        "relative isolate scroll-mt-10 overflow-hidden rounded-[24px] bg-card shadow-card ring-1 ring-border transition-shadow duration-300",
        editing ? "shadow-lift" : "hover:shadow-lift",
      )}
    >
      {/* The cover: the channel's look, washed in its colour, with its first letter on top. */}
      <AnimatePresence initial={false}>
        {shown && !editing && (
          <motion.div
            key="cover"
            aria-hidden
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 96 }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden"
          >
            {still && (
              <img src={still} alt="" className="absolute inset-0 size-full object-cover object-[50%_30%]" />
            )}
            <span
              className="absolute inset-0"
              style={{ background: `linear-gradient(100deg, ${glow} 0%, ${glow}cc 35%, ${glow}33 100%)` }}
            />
          </motion.div>
        )}
        {shown && !editing && (
          <motion.span
            key="mark"
            aria-hidden
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="display absolute top-[68px] left-6 z-10 grid size-14 place-items-center rounded-[16px] bg-card text-[24px] shadow-card ring-4 ring-card"
            style={{ color: glow }}
          >
            {shown.name.trim().charAt(0).toUpperCase() || "C"}
          </motion.span>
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
