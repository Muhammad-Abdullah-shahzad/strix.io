"use client";

/**
 * The one bold moment of New Video (docs/decisions/phase-3.md §4, Look v3 in phase-5.md): a slowly
 * drifting, slightly tilted wall of the real style worlds, laid on the page behind the prompt like prints
 * on a desk, fading out towards the prompt so the page's own warm light shows through. The stage frame on the right shows the chosen
 * world in the chosen shape (it stays dark, so the clip reads well).
 *
 * Performance: idle tiles are still frames; only the chosen style's tiles play their clip.
 */
import { useMemo, type CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Format, Style, StyleCard } from "@strix/shared";
import { assetUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { EASE, SOFT } from "./motion";
import { worldColor } from "./style-words";
import "./new-video.css";

const COLUMNS = 5;
const ROWS = 4;
/**
 * Hides the wall behind the prompt and lets it show, faintly, towards the stage on the right. On narrow
 * screens the prompt spans the width, so the wall stays a faint texture everywhere.
 */
const WALL_MASK =
  "[mask-image:linear-gradient(90deg,transparent_0%,rgb(0_0_0/12%)_45%,rgb(0_0_0/18%)_100%)] lg:[mask-image:linear-gradient(90deg,transparent_0%,transparent_46%,rgb(0_0_0/38%)_70%,rgb(0_0_0/22%)_100%)]";

function WallTile({ card, active }: { card: StyleCard; active: boolean }) {
  const reduce = useReducedMotion();
  const still = assetUrl(card.stillUrl);
  const clip = assetUrl(card.previewUrl);
  return (
    <motion.div
      className="relative w-[150px] shrink-0 overflow-hidden rounded-[18px] bg-sand shadow-card ring-1 ring-black/5"
      style={{ aspectRatio: "9 / 16" }}
      initial={false}
      animate={{ opacity: active ? 0.7 : 0.26, scale: active ? 1 : 0.94 }}
      transition={{ duration: 0.7, ease: EASE }}
    >
      {still && (
        <img
          src={still}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {active && clip && !reduce && (
        <video
          src={clip}
          poster={still ?? undefined}
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-0 size-full object-cover"
        />
      )}
    </motion.div>
  );
}

/**
 * The drifting wall, masked so it fades out behind the prompt (no wash over the page: the page's warm
 * gradients stay visible), plus a little extra warmth at the base while the prompt has focus.
 */
export function WorldsWall({
  cards,
  style,
  heat,
}: {
  cards: StyleCard[] | undefined;
  style: Style;
  heat: number;
}) {
  const columns = useMemo(() => {
    const built = (cards ?? []).filter((c) => c.built && c.stillUrl);
    if (!built.length) return [];
    return Array.from({ length: COLUMNS }, (_, c) =>
      Array.from({ length: ROWS }, (_, r) => built[(c * 3 + r * 2) % built.length]).filter(
        (x): x is StyleCard => !!x,
      ),
    );
  }, [cards]);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {columns.length > 0 && (
        <div className={cn("absolute inset-0", WALL_MASK)}>
          <motion.div
            className="absolute -top-[30%] left-[34%] flex gap-[14px]"
            initial={{ opacity: 0, rotate: -2, scale: 1.12 }}
            animate={{ opacity: 1, rotate: -9, scale: 1 }}
            transition={{ duration: 1.8, ease: EASE }}
          >
            {columns.map((col, i) => (
              <div
                key={i}
                className="nv-wall-col flex flex-col gap-[14px]"
                data-dir={i % 2 ? "down" : "up"}
                style={{ "--dur": `${84 + i * 14}s` } as CSSProperties}
              >
                {[...col, ...col].map((card, j) => (
                  <WallTile key={j} card={card} active={card.id === style} />
                ))}
              </div>
            ))}
          </motion.div>
        </div>
      )}
      {/* Extra warmth at the base: more while the prompt has focus, most while the video starts. */}
      <motion.div
        className="absolute inset-x-0 bottom-0 h-[70%]"
        style={{
          background:
            "radial-gradient(60% 78% at 24% 100%, rgb(35 80 255 / 22%), rgb(61 123 255 / 8%) 46%, transparent 74%), radial-gradient(40% 55% at 86% 100%, rgb(134 180 255 / 18%), transparent 70%)",
        }}
        initial={false}
        animate={{ opacity: 0.25 + heat * 0.75 }}
        transition={{ duration: 0.9, ease: EASE }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-px"
        style={{
          background:
            "linear-gradient(90deg, transparent, rgb(35 80 255 / 35%) 30%, rgb(35 80 255 / 45%) 50%, rgb(35 80 255 / 30%) 70%, transparent)",
        }}
      />
    </div>
  );
}

/**
 * The chosen world on a stage: the frame morphs between 9:16 and 16:9 with the format, and the clip
 * cross-fades when the style changes.
 */
export function StageFrame({
  card,
  style,
  label,
  format,
}: {
  card: StyleCard | undefined;
  style: Style;
  label: string;
  format: Format;
}) {
  const reduce = useReducedMotion();
  const short = format === "short";
  const clip = assetUrl(card?.previewUrl);
  const still = assetUrl(card?.stillUrl);
  const fits = !card || card.bestFor === "both" || card.bestFor === format;
  return (
    <motion.figure
      initial={{ opacity: 0, y: 40, rotate: 3 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ delay: 0.4, duration: 1, ease: EASE }}
      className="relative"
    >
      <motion.div
        className="relative overflow-hidden bg-ink shadow-lift ring-1 ring-black/10"
        style={{ borderRadius: 28 }}
        initial={false}
        animate={{ width: short ? 300 : 500, height: short ? 534 : 281 }}
        transition={SOFT}
      >
        <AnimatePresence initial={false}>
          {clip && !reduce ? (
            <motion.video
              key={style}
              src={clip}
              poster={still ?? undefined}
              autoPlay
              muted
              loop
              playsInline
              className="absolute inset-0 size-full object-cover"
              initial={{ opacity: 0, scale: 1.1 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: EASE }}
            />
          ) : still ? (
            <motion.img
              key={style}
              src={still}
              alt=""
              className="absolute inset-0 size-full object-cover"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
            />
          ) : null}
        </AnimatePresence>
      </motion.div>
      <figcaption className="paper mt-3 min-h-[96px] max-w-[330px] rounded-[16px] p-4">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={style}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: EASE }}
          >
            <div className="display flex items-center gap-3 text-[26px] leading-tight">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: worldColor(style) }} />
              {label}
            </div>
            {card?.description && (
              <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{card.description}</p>
            )}
            {!fits && card && (
              <p className="mt-1 text-[14px] text-orange-ink">
                Best for {card.bestFor === "short" ? "shorts" : "long videos"}.
              </p>
            )}
          </motion.div>
        </AnimatePresence>
      </figcaption>
    </motion.figure>
  );
}
