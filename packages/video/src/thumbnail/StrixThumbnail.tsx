import React from "react";
import { AbsoluteFill, type CalculateMetadataFunction } from "remotion";
import { FrameOverride } from "../lib/frame";
import type { KineticVisual, ProductVisual, Theme, ThumbnailProps } from "@strix/shared";
import { getCartoonThumbFrame, getLayout, type Layout, type Rect } from "../layout";
import { HostFigure } from "../host/HostLayer";
import { POSES } from "../host/rig";
import { useFontsReady } from "../fonts";
import { Background } from "../background/Background";
import { fitText, measureLine } from "../lib/fit";
import { displayType } from "../lib/typography";
import { alpha, mix } from "../lib/color";
import { formatNumber } from "../lib/format";
import { FittedText, pickHighlightWord } from "../ui/text";
import { Chip, IconBadge } from "../ui/surfaces";
import { Glyph } from "../ui/Glyph";
import { MapPin } from "../components/kinetic/MapPin";
import { BarChart } from "../components/kinetic/BarChart";
import { CartoonStill, packFor } from "../cartoon/stage";
import { Scene3DStill } from "../three/stage";
import { is3DLook } from "../three/types";
import { ProductThumbHero } from "../product/ProductThumb";

const DEFAULT_ICON: Record<KineticVisual["component"], string> = {
  TitleCard: "Sparkles",
  BigNumber: "TrendingUp",
  BulletReveal: "ListChecks",
  QuoteCard: "Quote",
  Comparison: "Swords",
  Timeline: "Hourglass",
  MapPin: "MapPin",
  BarChart: "ChartColumn",
  IconGrid: "LayoutGrid",
  ImageFrame: "Image",
  Outro: "UserPlus",
};

const iconOf = (v: KineticVisual): string => {
  const p = v.props as { icon?: string };
  if (p.icon) return p.icon;
  if (v.component === "IconGrid") return v.props.items[0]?.icon ?? DEFAULT_ICON.IconGrid;
  if (v.component === "Comparison") return v.props.right.icon ?? DEFAULT_ICON.Comparison;
  return DEFAULT_ICON[v.component];
};

/** The big graphic behind/beside the thumbnail text. */
const Hero: React.FC<{
  visual: KineticVisual | null;
  theme: Theme;
  box: Rect;
  layout: Layout;
  seed: number;
}> = ({ visual, theme, box, layout, seed }) => {
  const u = layout.scale;
  const m = Math.min(box.width, box.height);

  if (visual?.component === "MapPin" || visual?.component === "BarChart") {
    // The real component, pinned to its settled state (title dropped: the thumbnail text is the title).
    return (
      <FrameOverride.Provider value={75}>
        {visual.component === "MapPin" ? (
          <MapPin
            {...visual.props}
            title={undefined}
            theme={theme}
            box={box}
            layout={layout}
            durationInFrames={150}
            seed={seed}
            sceneIndex={0}
          />
        ) : (
          <BarChart
            {...visual.props}
            title={undefined}
            theme={theme}
            box={box}
            layout={layout}
            durationInFrames={150}
            seed={seed}
            sceneIndex={0}
          />
        )}
      </FrameOverride.Provider>
    );
  }

  if (visual?.component === "BigNumber") {
    const p = visual.props;
    const text = `${p.prefix?.trim() ?? ""}${formatNumber(p.value, p.decimals ?? (Number.isInteger(p.value) ? 0 : 1))}${(p.suffix ?? "").trim().length <= 3 ? (p.suffix ?? "").trim() : ""}`;
    const type = displayType(theme, { lineHeight: 1 });
    const ring = m * 0.96;
    const size = Math.min(ring * 0.42, (ring * 0.74 * 100) / Math.max(1, measureLine(text, type, 100)));
    return (
      <div
        style={{
          position: "absolute",
          left: box.x,
          top: box.y,
          width: box.width,
          height: box.height,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            position: "absolute",
            width: ring * 1.25,
            height: ring * 1.25,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${alpha(theme.accent, 0.38)}, transparent 62%)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            width: ring,
            height: ring,
            borderRadius: "50%",
            border: `${14 * u}px solid ${theme.accent}`,
            boxShadow: `0 0 ${60 * u}px ${alpha(theme.accent, 0.9)}, inset 0 0 ${50 * u}px ${alpha(theme.accent, 0.45)}`,
          }}
        />
        <div
          style={{
            position: "absolute",
            width: ring * 1.12,
            height: ring * 1.12,
            borderRadius: "50%",
            border: `${3 * u}px dashed ${alpha(theme.text, 0.25)}`,
          }}
        />
        <span
          style={{
            fontFamily: type.fontFamily,
            fontWeight: type.fontWeight,
            fontSize: size,
            lineHeight: 1,
            color: theme.text,
            whiteSpace: "nowrap",
            textShadow: `0 ${8 * u}px 0 ${alpha("#000", 0.5)}, 0 0 ${26 * u}px ${alpha(theme.accent, 0.4)}`,
          }}
        >
          {text}
        </span>
      </div>
    );
  }

  if (visual?.component === "Comparison") {
    const s = m * 0.5;
    return (
      <div
        style={{
          position: "absolute",
          left: box.x,
          top: box.y,
          width: box.width,
          height: box.height,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: m * 0.04,
        }}
      >
        <IconBadge
          theme={{ ...theme, accent: theme.accentAlt }}
          icon={visual.props.left.icon}
          fallback="Circle"
          size={s}
          glow={1.2}
        />
        <div
          style={{
            width: m * 0.26,
            height: m * 0.26,
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: theme.accent,
            color: theme.background,
            fontFamily: displayType(theme).fontFamily,
            fontWeight: displayType(theme).fontWeight,
            fontSize: m * 0.11,
            boxShadow: `0 0 ${60 * u}px ${theme.accent}`,
            zIndex: 2,
            margin: `0 ${-m * 0.08}px`,
          }}
        >
          VS
        </div>
        <IconBadge theme={theme} icon={visual.props.right.icon} fallback="Square" size={s} glow={1.2} />
      </div>
    );
  }

  const icon = visual ? iconOf(visual) : "Sparkles";
  const size = m * 0.62;
  return (
    <div
      style={{
        position: "absolute",
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {[1, 0.78, 0.56].map((r, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            width: m * r,
            height: m * r,
            borderRadius: "50%",
            border: `${2 * u}px solid ${alpha(theme.accent, 0.25 + i * 0.15)}`,
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          width: m * 0.9,
          height: m * 0.9,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${alpha(theme.accent, 0.42)}, transparent 65%)`,
        }}
      />
      <div style={{ filter: `drop-shadow(0 0 ${36 * u}px ${theme.accent})`, transform: "rotate(-6deg)" }}>
        <Glyph name={icon} size={size} color={mix(theme.accent, "#ffffff", 0.3)} strokeWidth={1.6} />
      </div>
    </div>
  );
};

/**
 * Still thumbnail: huge 2–5 word text with one accent word, kicker chip, hero graphic, aurora backdrop.
 * Story styles (stage + cast): the hero scene's stage, frozen at an expressive moment, fills the frame
 * behind the same title treatment.
 */
export const StrixThumbnail: React.FC<ThumbnailProps> = ({
  width,
  height,
  theme,
  text,
  kicker,
  visual,
  seed,
  host,
  stage,
  cast,
  storyLook,
  product,
}) => {
  const ready = useFontsReady();
  const layout = getLayout(width, height, "center");
  const u = layout.scale;
  const landscape = layout.orientation === "landscape";
  const padX = width * (landscape ? 0.06 : 0.07);

  const heroBox: Rect = landscape
    ? { x: width * 0.55, y: height * 0.1, width: width * 0.41, height: height * 0.8 }
    : { x: width * 0.07, y: height * 0.07, width: width * 0.86, height: height * 0.43 };
  const textBox: Rect = landscape
    ? { x: padX, y: height * 0.12, width: width * 0.54 - padX, height: height * 0.76 }
    : { x: padX, y: height * 0.52, width: width - padX * 2, height: height * 0.4 };

  const cartoon = stage && cast && cast.length > 0 ? { stage, cast } : null;
  return (
    <AbsoluteFill style={{ backgroundColor: theme.background, overflow: "hidden" }}>
      {cartoon ? (
        is3DLook(storyLook) ? (
          <Scene3DStill
            stage={cartoon.stage}
            cast={cartoon.cast}
            look={storyLook}
            theme={theme}
            sf={getCartoonThumbFrame(width, height)}
            seed={seed}
            width={width}
            height={height}
          />
        ) : (
          <CartoonStill
            stage={cartoon.stage}
            cast={cartoon.cast}
            pack={packFor(storyLook)}
            theme={theme}
            sf={getCartoonThumbFrame(width, height)}
            seed={seed}
            width={width}
            height={height}
          />
        )
      ) : (
        <Background theme={theme} seed={seed} frame={137} intensity={1.35} particles grain />
      )}
      {ready ? (
        <ThumbnailContent
          {...{
            theme,
            text,
            kicker,
            visual,
            seed,
            layout,
            heroBox,
            textBox,
            landscape,
            u,
            host: Boolean(host),
            cartoon: Boolean(cartoon),
            product: product?.images.length ? product : null,
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

const ThumbnailContent: React.FC<{
  theme: Theme;
  text: string;
  kicker: string | null;
  visual: KineticVisual | null;
  seed: number;
  layout: Layout;
  heroBox: Rect;
  textBox: Rect;
  landscape: boolean;
  u: number;
  host: boolean;
  /** The stage is the hero (drawn behind): no hero graphic, stronger scrim behind the title. */
  cartoon?: boolean;
  /** Product videos: the product's picture is the hero (over the stage too). */
  product?: ProductVisual | null;
}> = ({
  theme,
  text,
  kicker,
  visual,
  seed,
  layout,
  heroBox,
  textBox,
  landscape,
  u,
  host,
  cartoon = false,
  product = null,
}) => {
  const type = displayType(theme, {
    uppercase: true,
    lineHeight: theme.fontDisplay === "Anton" ? 1.02 : 0.98,
  });
  const chipH = kicker ? 56 * u * 1.3 + 28 * u : 0;
  const fit = fitText({
    text,
    type,
    maxWidth: textBox.width,
    maxHeight: textBox.height - chipH,
    maxFontSize: (landscape ? 230 : 250) * u,
    maxLines: 3,
  });
  const hi = pickHighlightWord(fit.words);
  const align = landscape ? "left" : "center";
  return (
    <>
      {cartoon ? (
        !landscape ? (
          <AbsoluteFill
            style={{
              background: `linear-gradient(180deg, transparent 50%, ${alpha(theme.background, 0.55)} 62%, ${alpha(theme.background, 0.78)} 78%, ${alpha(theme.background, 0.6)} 100%)`,
            }}
          />
        ) : (
          <AbsoluteFill
            style={{
              background: `linear-gradient(90deg, ${alpha(theme.background, 0.82)} 0%, ${alpha(theme.background, 0.6)} 38%, transparent 56%)`,
            }}
          />
        )
      ) : !landscape ? (
        <AbsoluteFill
          style={{
            background: `linear-gradient(180deg, transparent 48%, ${alpha(theme.background, 0.7)} 66%, ${alpha(theme.background, 0.25)} 100%)`,
          }}
        />
      ) : (
        <AbsoluteFill
          style={{
            background: `linear-gradient(90deg, ${alpha(theme.background, 0.7)} 0%, ${alpha(theme.background, 0.3)} 45%, transparent 58%)`,
          }}
        />
      )}
      {product ? (
        <ProductThumbHero product={product} theme={theme} box={heroBox} layout={layout} />
      ) : cartoon ? null : host ? (
        <HostFigure
          rig={{ ...POSES.surprised, lookX: landscape ? -0.35 : 0, lookY: 0.15 }}
          theme={theme}
          rect={heroBox}
          layout={layout}
          t={0.35}
          level={0.6}
          blink={0}
          leftWingFront={false}
        />
      ) : (
        <Hero visual={visual} theme={theme} box={heroBox} layout={layout} seed={seed} />
      )}
      <div
        style={{
          position: "absolute",
          left: textBox.x,
          top: textBox.y,
          width: textBox.width,
          height: textBox.height,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: landscape ? "flex-start" : "center",
          gap: 28 * u,
        }}
      >
        {kicker ? (
          <div style={{ transform: `scale(1.3)`, transformOrigin: landscape ? "left center" : "center" }}>
            <Chip theme={theme} text={kicker} scale={u} variant="accent" />
          </div>
        ) : null}
        <FittedText
          fit={fit}
          type={type}
          align={align}
          color={theme.text}
          style={{
            WebkitTextStroke: `${0.06 * fit.fontSize}px ${alpha("#000", 0.85)}`,
            paintOrder: "stroke fill",
            textShadow: `0 ${0.05 * fit.fontSize}px 0 ${alpha("#000", 0.6)}, 0 0 ${0.4 * fit.fontSize}px ${alpha("#000", 0.55)}`,
          }}
          wordStyle={({ index }) =>
            index === hi
              ? {
                  color: theme.accent,
                  textShadow: `0 ${0.05 * fit.fontSize}px 0 ${alpha("#000", 0.6)}, 0 0 ${0.35 * fit.fontSize}px ${alpha(theme.accent, 0.75)}`,
                }
              : undefined
          }
        />
      </div>
    </>
  );
};

export const calculateThumbnailMetadata: CalculateMetadataFunction<ThumbnailProps> = ({ props }) => ({
  width: props.width,
  height: props.height,
  durationInFrames: 1,
  fps: 30,
});
