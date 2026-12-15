import React, { useMemo } from "react";
import { Easing, useCurrentFrame, useVideoConfig } from "remotion";
import type { Theme, VideoCaptions, VideoScene, WordTiming } from "@strix/shared";
import type { Layout } from "../layout";
import { PAGING, activeWordIndex, normalizeWord, pageAt, paginateWords, type CaptionPage } from "./paginate";
import { fitText, measureLine } from "../lib/fit";
import { bodyType, displayType, type TypeSpec } from "../lib/typography";
import { fadeIn, lerp, springAt } from "../lib/motion";
import { alpha, mix, onColor } from "../lib/color";
import { FittedText } from "../ui/text";
import { fontStack } from "../font-families";

type PresetProps = {
  page: CaptionPage;
  tMs: number;
  /** Frames since the page appeared. */
  pageFrame: number;
  fps: number;
  theme: Theme;
  layout: Layout;
  highlight: boolean;
  isEmphasis: (w: WordTiming) => boolean;
  /** True when the word starts a sentence (first word of the scene, or after . ! ?). */
  startsSentence: (w: WordTiming) => boolean;
};

/**
 * Captions for ONE scene, rendered inside that scene's <Sequence>: only the scene's own words are used
 * and pages are clipped to the scene end, so a scene segment never depends on its neighbours.
 */
export const SceneCaptions: React.FC<{
  scene: VideoScene;
  words: readonly WordTiming[];
  config: VideoCaptions;
  theme: Theme;
  layout: Layout;
}> = ({ scene, words, config, theme, layout }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sceneEndMs = ((scene.startFrame + scene.durationInFrames) / fps) * 1000;
  const pages = useMemo(
    () => paginateWords(words, PAGING[config.style], () => sceneEndMs),
    [words, config.style, sceneEndMs],
  );
  const emphasisSet = useMemo(() => new Set(scene.emphasisWords.map(normalizeWord)), [scene.emphasisWords]);
  const sentenceStarts = useMemo(
    () => new Set(words.filter((w, i) => i === 0 || /[.!?…]["'”’)\]]*$/.test(words[i - 1]!.text))),
    [words],
  );
  const tMs = ((scene.startFrame + frame) / fps) * 1000;
  const page = pageAt(pages, tMs);
  if (!page) return null;
  const pageFrame = ((tMs - page.startMs) / 1000) * fps;
  const isEmphasis = (w: WordTiming) => w.emphasis ?? emphasisSet.has(normalizeWord(w.text));
  const startsSentence = (w: WordTiming) => sentenceStarts.has(w);
  const props: PresetProps = {
    page,
    tMs,
    pageFrame,
    fps,
    theme,
    layout,
    highlight: config.highlightWords,
    isEmphasis,
    startsSentence,
  };
  const band = layout.caption;
  return (
    <div
      style={{
        position: "absolute",
        left: band.x,
        top: band.y,
        width: band.width,
        height: band.height,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      {config.style === "minimal" ? (
        <Minimal {...props} />
      ) : config.style === "karaoke" ? (
        <Karaoke {...props} />
      ) : config.style === "single-word" ? (
        <SingleWord {...props} />
      ) : config.style === "two-word" ? (
        <TwoWord {...props} />
      ) : (
        <BoldPop {...props} />
      )}
    </div>
  );
};

const pageText = (page: CaptionPage) => page.words.map((w) => w.text).join(" ");
const wordFrame = (w: WordTiming, tMs: number, fps: number) => ((tMs - w.startMs) / 1000) * fps;

/** Big uppercase display type, heavy outline, active word in accent with a spring pop, emphasis pills. */
const BoldPop: React.FC<PresetProps> = ({
  page,
  tMs,
  pageFrame,
  fps,
  theme,
  layout,
  highlight,
  isEmphasis,
}) => {
  const u = layout.scale;
  const type: TypeSpec = displayType(theme, {
    uppercase: true,
    lineHeight: 1.14,
    letterSpacingEm: theme.fontDisplay === "Anton" ? 0.01 : -0.01,
  });
  const pill = 0.4;
  const breathing = 0.1;
  const fit = fitText({
    text: pageText(page),
    type,
    maxWidth: layout.caption.width,
    maxHeight: layout.caption.height * 0.92,
    maxFontSize: (layout.orientation === "landscape" ? 78 : theme.fontDisplay === "Anton" ? 100 : 88) * u,
    maxLines: 2,
    wordPadEm: page.words.map((w) => (isEmphasis(w) ? pill : breathing)),
  });
  const active = highlight ? activeWordIndex(page, tMs) : -1;
  const enter = springAt(pageFrame, fps, 0, "pop");
  const space = measureLine("a a", type, fit.fontSize) - measureLine("aa", type, fit.fontSize);
  return (
    <div style={{ transform: `scale(${0.82 + 0.18 * enter})`, opacity: fadeIn(pageFrame, 0, 2) }}>
      <FittedText
        fit={fit}
        type={type}
        color={theme.text}
        style={{
          WebkitTextStroke: `${0.11 * fit.fontSize}px ${alpha("#000000", 0.92)}`,
          paintOrder: "stroke fill",
          textShadow: `0 ${0.06 * fit.fontSize}px 0 ${alpha("#000", 0.55)}, 0 0 ${0.35 * fit.fontSize}px ${alpha("#000", 0.45)}`,
        }}
        wordStyle={({ index }) => {
          const w = page.words[index];
          if (!w) return undefined;
          const isActive = index === active;
          const emph = isEmphasis(w);
          const pop = isActive ? springAt(wordFrame(w, tMs, fps), fps, 0, "pop") : 0;
          // Grow at most into the spare room around the word so it never collides with its neighbours.
          const wordW = measureLine(w.text, type, fit.fontSize) + (emph ? pill : 0) * fit.fontSize;
          const room = space * 0.7 + (emph ? 0 : breathing * fit.fontSize);
          const maxScale = Math.min(0.14, room / Math.max(1, wordW));
          const scale = isActive ? 1 + maxScale * pop : 1;
          const base: React.CSSProperties = {
            margin: emph ? undefined : `0 ${breathing / 2}em`,
            transform: `scale(${scale}) translateY(${-0.04 * pop}em)`,
            transformOrigin: "50% 60%",
            position: "relative",
            zIndex: isActive ? 2 : 1,
          };
          if (emph) {
            return {
              ...base,
              color: onColor(theme.accent),
              background: isActive ? mix(theme.accent, "#ffffff", 0.12) : theme.accent,
              WebkitTextStroke: "0px transparent",
              textShadow: "none",
              padding: `0 ${pill / 2}em`,
              borderRadius: "0.16em",
              boxShadow: `0 ${0.06}em 0 ${alpha("#000", 0.6)}, 0 0 ${0.5}em ${alpha(theme.accent, isActive ? 0.7 : 0.35)}`,
              transform: `${base.transform} rotate(-2deg)`,
            };
          }
          return { ...base, color: isActive ? theme.accent : theme.text };
        }}
      />
    </div>
  );
};

/** Clean sentence case on a soft backdrop; the active word is fully lit with a thin accent underline. */
const Minimal: React.FC<PresetProps> = ({ page, tMs, pageFrame, fps, theme, layout, highlight }) => {
  const u = layout.scale;
  const type = bodyType(theme, 600, { lineHeight: 1.28, letterSpacingEm: -0.01 });
  const fs = (layout.orientation === "landscape" ? 46 : 54) * u;
  const fit = fitText({
    text: pageText(page),
    type,
    maxWidth: layout.caption.width * 0.9,
    maxHeight: layout.caption.height * 0.8,
    maxFontSize: fs,
    maxLines: 2,
  });
  const active = highlight ? activeWordIndex(page, tMs) : -1;
  const k = fadeIn(pageFrame, 0, 4);
  return (
    <div
      style={{
        padding: `${0.32 * fit.fontSize}px ${0.7 * fit.fontSize}px`,
        borderRadius: 0.55 * fit.fontSize,
        background: alpha(theme.background, 0.62),
        boxShadow: `inset 0 0 0 ${1.5 * u}px ${alpha(theme.text, 0.08)}, 0 ${10 * u}px ${30 * u}px ${alpha("#000", 0.35)}`,
        opacity: k,
        transform: `translateY(${(1 - k) * 12 * u}px)`,
      }}
    >
      <FittedText
        fit={fit}
        type={type}
        color={theme.text}
        wordStyle={({ index }) => {
          const w = page.words[index];
          if (!w || active < 0) return undefined;
          const isActive = index === active;
          const under = isActive ? lerp(wordFrame(w, tMs, fps), [0, 4], [0, 1], Easing.out(Easing.cubic)) : 0;
          return {
            color: isActive ? theme.text : alpha(theme.text, index < active ? 0.86 : 0.62),
            backgroundImage: isActive ? `linear-gradient(${theme.accent}, ${theme.accent})` : undefined,
            backgroundRepeat: "no-repeat",
            backgroundSize: `${under * 100}% ${Math.max(2, 0.07 * fit.fontSize)}px`,
            backgroundPosition: "50% 100%",
          };
        }}
      />
    </div>
  );
};

/** The whole line is visible; a fill sweeps across each word over its spoken duration. */
const Karaoke: React.FC<PresetProps> = ({ page, tMs, pageFrame, theme, layout, highlight }) => {
  const u = layout.scale;
  const type = bodyType(theme, 800, { lineHeight: 1.18, letterSpacingEm: -0.02 });
  const fs = (layout.orientation === "landscape" ? 62 : 74) * u;
  const fit = fitText({
    text: pageText(page),
    type,
    maxWidth: layout.caption.width * 0.94,
    maxHeight: layout.caption.height * 0.85,
    maxFontSize: fs,
    maxLines: 2,
  });
  const k = fadeIn(pageFrame, 0, 3);
  const sung = theme.accent;
  const unsung = alpha(theme.text, 0.92);
  return (
    <div style={{ opacity: k, transform: `scale(${0.96 + 0.04 * k})` }}>
      <FittedText
        fit={fit}
        type={type}
        color={unsung}
        style={{
          WebkitTextStroke: `${0.075 * fit.fontSize}px ${alpha("#000", 0.75)}`,
          paintOrder: "stroke fill",
          filter: `drop-shadow(0 ${4 * u}px ${10 * u}px ${alpha("#000", 0.5)})`,
        }}
        wordStyle={({ index }) => {
          const w = page.words[index];
          if (!w || !highlight) return undefined;
          if (tMs >= w.endMs) return { color: sung };
          if (tMs < w.startMs) return undefined;
          return { position: "relative" };
        }}
        renderWord={({ index, word }) => {
          const w = page.words[index];
          if (!w || !highlight || tMs < w.startMs || tMs >= w.endMs) return word;
          const p = Math.max(0, Math.min(1, (tMs - w.startMs) / Math.max(1, w.endMs - w.startMs)));
          // Same glyphs twice: the sung copy on top, revealed left → right (keeps the outline intact).
          return (
            <>
              {word}
              <span
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  color: sung,
                  clipPath: `inset(-0.3em ${(1 - p) * 100}% -0.3em -0.2em)`,
                }}
              >
                {word}
              </span>
            </>
          );
        }}
      />
    </div>
  );
};

/** Heavy geometric sans for the one- and two-word looks (Inter Black). */
const heavyType = (uppercase: boolean): TypeSpec => ({
  fontFamily: fontStack("Inter"),
  fontWeight: 900,
  letterSpacingEm: -0.02,
  lineHeight: 1.05,
  uppercase,
});

/** Trailing commas and full stops are dropped; ? and ! stay. */
const stripPunct = (t: string) => t.replace(/[.,;:…"'”’)\]]+$/u, "").replace(/^["'“‘([]+/u, "");

/**
 * Spoken-word captions shown lowercase, the way the blocky shorts reference sets them: a capitalised word
 * is lowered only when it is capitalised because it starts a sentence. Names, "I", acronyms and numbers
 * keep their form.
 */
const casualCase = (w: WordTiming, startsSentence: boolean) => {
  const t = stripPunct(w.text);
  if (startsSentence && /^[A-Z][a-z'’]+$/.test(t) && t !== "I") return t.toLowerCase();
  return t;
};

const CHARTREUSE = "#E2FD20";
const STICK_YELLOW = "#FFD21F";

/**
 * One word at a time, on the exact word: chartreuse fill, thick black outline, soft drop shadow, a quick
 * pop on every word; key words ~1.4× bigger. (blocky-3d / lowpoly-3d default)
 */
const SingleWord: React.FC<PresetProps> = ({ page, pageFrame, fps, layout, isEmphasis, startsSentence }) => {
  const w = page.words[0];
  if (!w) return null;
  const type = heavyType(false);
  const emph = isEmphasis(w);
  const base = layout.height * (layout.orientation === "landscape" ? 0.072 : 0.05);
  const fit = fitText({
    text: casualCase(w, startsSentence(w)),
    type,
    maxWidth: layout.caption.width * 0.96,
    maxHeight: layout.caption.height,
    maxFontSize: base * (emph ? 1.4 : 1),
    maxLines: 1,
  });
  const pop = springAt(pageFrame, fps, 0, "pop");
  const fs = fit.fontSize;
  return (
    <div
      style={{
        transform: `scale(${0.72 + 0.28 * pop}) rotate(${emph ? -3 * (1 - pop) : 0}deg)`,
        opacity: fadeIn(pageFrame, 0, 1.5),
      }}
    >
      <FittedText
        fit={fit}
        type={type}
        color={CHARTREUSE}
        style={{
          WebkitTextStroke: `${0.13 * fs}px #000`,
          paintOrder: "stroke fill",
          textShadow: `0 ${0.07 * fs}px ${0.12 * fs}px ${alpha("#000", 0.55)}`,
        }}
      />
    </div>
  );
};

/**
 * Two words at a time, uppercase, white with a black outline; key words in yellow. A short rise on each
 * page. (stick-story / pixel-story default)
 */
const TwoWord: React.FC<PresetProps> = ({ page, pageFrame, fps, layout, isEmphasis }) => {
  const type = heavyType(true);
  const base = layout.height * (layout.orientation === "landscape" ? 0.085 : 0.052);
  const fit = fitText({
    text: page.words.map((w) => stripPunct(w.text)).join(" "),
    type,
    maxWidth: layout.caption.width * 0.94,
    maxHeight: layout.caption.height,
    maxFontSize: base,
    maxLines: 1,
  });
  const k = springAt(pageFrame, fps, 0, "snappy");
  const fs = fit.fontSize;
  return (
    <div
      style={{
        transform: `translateY(${(1 - k) * 0.18 * fs}px) scale(${0.94 + 0.06 * k})`,
        opacity: fadeIn(pageFrame, 0, 2),
      }}
    >
      <FittedText
        fit={fit}
        type={type}
        color="#FFFFFF"
        style={{
          WebkitTextStroke: `${0.1 * fs}px #000`,
          paintOrder: "stroke fill",
          textShadow: `0 ${0.06 * fs}px 0 ${alpha("#000", 0.7)}, 0 0 ${0.3 * fs}px ${alpha("#000", 0.45)}`,
        }}
        wordStyle={({ index }) => {
          const w = page.words[index];
          return w && isEmphasis(w) ? { color: STICK_YELLOW } : undefined;
        }}
      />
    </div>
  );
};
