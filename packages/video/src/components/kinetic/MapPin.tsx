import React, { useMemo } from "react";
import { Easing, useVideoConfig } from "remotion";
import { useSceneFrame } from "../../lib/frame";
import { geoContains, geoGraticule10, geoMercator, geoNaturalEarth1, geoPath } from "d3-geo";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import type { KineticSceneProps } from "./types";
import { REGIONS, regionBoundsWithPins } from "./map/regions";
import { fitText, type FitResult } from "../../lib/fit";
import { bodyType, displayType } from "../../lib/typography";
import { fadeIn, lerp, sceneProgress, springAt, variantOf } from "../../lib/motion";
import { alpha, mix } from "../../lib/color";
import { BoxFrame, glassStyle } from "../../ui/surfaces";
import { FittedText, blurIn } from "../../ui/text";

let countriesCache: Feature<Geometry>[] | null = null;
function countries(): Feature<Geometry>[] {
  if (countriesCache) return countriesCache;
  const topo = world as unknown as Topology<{ countries: GeometryCollection }>;
  const fc = feature(topo, topo.objects.countries) as FeatureCollection<Geometry>;
  // Antarctica only eats space at these zoom levels.
  countriesCache = fc.features.filter((f) => String(f.id) !== "010");
  return countriesCache;
}

type Pin = KineticSceneProps<"MapPin">["pins"][number];

function buildMap(
  region: KineticSceneProps<"MapPin">["region"],
  pins: readonly Pin[],
  width: number,
  height: number,
) {
  const [w, s, e, n] = regionBoundsWithPins(region, pins);
  const spec = REGIONS[region];
  const centerLon = (w + e) / 2;
  const proj = (spec.projection === "naturalEarth" ? geoNaturalEarth1() : geoMercator()).rotate([
    -centerLon,
    0,
  ]);
  const pts: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const lon = w + ((e - w) * i) / 8;
    pts.push([lon, s], [lon, n]);
  }
  for (let i = 0; i <= 6; i++) {
    const lat = s + ((n - s) * i) / 6;
    pts.push([w, lat], [e, lat]);
  }
  const pad = Math.min(width, height) * 0.06;
  proj.fitExtent(
    [
      [pad, pad],
      [width - pad, height - pad],
    ],
    { type: "MultiPoint", coordinates: pts },
  );
  const path = geoPath(proj);
  const feats = countries();
  const hot = new Set<number>();
  pins.forEach((p) => {
    feats.forEach((f, i) => {
      if (geoContains(f, [p.lon, p.lat])) hot.add(i);
    });
  });
  return {
    countries: feats.map((f, i) => ({ d: path(f) ?? "", hot: hot.has(i) })).filter((c) => c.d),
    graticule: path(geoGraticule10()) ?? "",
    pins: pins.map((p) => {
      const xy = proj([p.lon, p.lat]) ?? [width / 2, height / 2];
      return { ...p, x: xy[0], y: xy[1] };
    }),
  };
}

/**
 * Map with animated pins: countries as subtle fills (pinned countries lit), pins drop and pulse, labels
 * call out, and the camera pushes in slowly toward the pins.
 * Variants: 0 framed glass map · 1 borderless map with edge fade · 2 framed, dotted graticule.
 */
export const MapPin: React.FC<KineticSceneProps<"MapPin">> = ({
  title,
  region,
  pins,
  theme,
  box,
  layout,
  durationInFrames,
  seed,
  sceneIndex,
}) => {
  const frame = useSceneFrame();
  const { fps } = useVideoConfig();
  const u = layout.scale;
  const variant = variantOf(seed, sceneIndex, "MapPin", 3);

  const titleType = displayType(theme);
  const titleFit = title
    ? fitText({
        text: title,
        type: titleType,
        maxWidth: box.width,
        maxHeight: Math.min(160 * u, box.height * 0.18),
        maxFontSize: 84 * u,
        maxLines: 2,
      })
    : null;
  const titleH = titleFit ? titleFit.height + 28 * u : 0;
  const mapW = box.width;
  const mapH = box.height - titleH;

  const pinsKey = JSON.stringify(pins);
  const map = useMemo(
    () => buildMap(region, JSON.parse(pinsKey) as Pin[], mapW, mapH),
    [region, pinsKey, mapW, mapH],
  );

  // Camera: drift toward the pins' centroid and push in, never pushing a pin out of frame.
  const cx = mapW / 2;
  const cy = mapH / 2;
  const fxPins = map.pins.reduce((a, p) => a + p.x, 0) / map.pins.length;
  const fyPins = map.pins.reduce((a, p) => a + p.y, 0) / map.pins.length;
  const prog = sceneProgress(frame, durationInFrames);
  const ease = Easing.inOut(Easing.sin)(prog);
  const intro = springAt(frame, fps, 0, "heavy");
  const m = 0.25 + 0.45 * ease;
  const fx = cx + (fxPins - cx) * m;
  const fy = cy + (fyPins - cy) * m;
  let zMax = 1.6;
  for (const p of map.pins) {
    const dx = Math.abs(p.x - fx);
    const dy = Math.abs(p.y - fy);
    if (dx > 1) zMax = Math.min(zMax, (mapW / 2 - 150 * u) / dx);
    if (dy > 1) zMax = Math.min(zMax, (mapH / 2 - 120 * u) / dy);
  }
  const zTarget = (map.pins.length === 1 ? 1.25 : 1.08) + 0.14 * ease;
  const z = Math.max(1, Math.min(zTarget, zMax)) * (0.94 + 0.06 * intro);
  const toScreen = (x: number, y: number) => ({ X: cx + (x - fx) * z, Y: cy + (y - fy) * z });

  const n = map.pins.length;
  const stagger = Math.max(3, Math.min(0.4 * fps, (durationInFrames * 0.4) / n));
  const dropAt = (i: number) => 4 + i * stagger;

  // Labels: fit, then place above (or below) each pin, clamped inside the map, avoiding overlaps.
  const labelType = bodyType(theme, 700, { lineHeight: 1.1, letterSpacingEm: -0.005 });
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  const pinSize = 64 * u;
  const labels = map.pins.map((p) => {
    const fit: FitResult = fitText({
      text: p.label,
      type: labelType,
      maxWidth: Math.min(380 * u, mapW * 0.5),
      maxHeight: 76 * u,
      maxFontSize: 32 * u,
      maxLines: 2,
    });
    const w = fit.width + 44 * u;
    const h = fit.height + 26 * u;
    const { X, Y } = toScreen(p.x, p.y);
    let lx = Math.max(16 * u, Math.min(mapW - w - 16 * u, X - w / 2));
    let ly = Y - pinSize - 22 * u - h;
    let below = false;
    if (ly < 16 * u) {
      ly = Y + 30 * u;
      below = true;
    }
    for (const r of placed) {
      const overlap = lx < r.x + r.w && r.x < lx + w && ly < r.y + r.h && r.y < ly + h;
      if (overlap) {
        const alt = below ? Y - pinSize - 22 * u - h : Y + 30 * u;
        if (alt >= 16 * u && alt + h <= mapH - 16 * u) {
          ly = alt;
          below = !below;
        } else ly = r.y + r.h + 10 * u;
      }
    }
    ly = Math.max(12 * u, Math.min(mapH - h - 12 * u, ly));
    lx = Math.max(12 * u, lx);
    placed.push({ x: lx, y: ly, w, h });
    return { fit, x: lx, y: ly, w, h, below, X, Y };
  });

  const framed = variant !== 1;
  const fadeMask = "radial-gradient(ellipse 72% 70% at 50% 50%, black 55%, transparent 100%)";

  return (
    <BoxFrame box={box}>
      {titleFit ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: box.width }}>
          <FittedText
            fit={titleFit}
            type={titleType}
            color={theme.text}
            wordStyle={({ index }) => blurIn(frame, index * 1.5, { blurPx: 12 * u })}
          />
        </div>
      ) : null}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: titleH,
          width: mapW,
          height: mapH,
          overflow: "hidden",
          opacity: fadeIn(frame, 0, 6),
          ...(framed
            ? {
                ...glassStyle(theme, u, { radius: 40 * u, strength: 0.9 }),
                background: `radial-gradient(ellipse at 50% 40%, ${alpha(mix(theme.surface, theme.accent, 0.12), 0.9)}, ${alpha(theme.background, 0.92)})`,
              }
            : { WebkitMaskImage: fadeMask, maskImage: fadeMask }),
        }}
      >
        <svg width={mapW} height={mapH} style={{ position: "absolute", inset: 0 }}>
          <g transform={`translate(${cx} ${cy}) scale(${z}) translate(${-fx} ${-fy})`}>
            <path
              d={map.graticule}
              fill="none"
              stroke={alpha(theme.text, variant === 2 ? 0.12 : 0.06)}
              strokeWidth={1.2 * u}
              strokeDasharray={variant === 2 ? `${2 * u} ${6 * u}` : undefined}
              vectorEffect="non-scaling-stroke"
            />
            {map.countries.map((c, i) => (
              <path
                key={i}
                d={c.d}
                fill={
                  c.hot
                    ? alpha(theme.accent, 0.1 + 0.22 * fadeIn(frame, dropAt(0) + 6, 12))
                    : alpha(theme.text, 0.075)
                }
                stroke={c.hot ? alpha(theme.accent, 0.9) : alpha(theme.text, 0.2)}
                strokeWidth={(c.hot ? 2 : 1) * u}
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
              />
            ))}
          </g>
        </svg>
        {map.pins.map((p, i) => {
          const { X, Y } = toScreen(p.x, p.y);
          return (
            <PinMarker
              key={i}
              x={X}
              y={Y}
              size={pinSize}
              at={dropAt(i)}
              frame={frame}
              fps={fps}
              theme={theme}
              u={u}
            />
          );
        })}
        {labels.map((l, i) => {
          const at = dropAt(i) + 6;
          const k = springAt(frame, fps, at, "snappy");
          return (
            <React.Fragment key={i}>
              <svg
                width={mapW}
                height={mapH}
                style={{ position: "absolute", inset: 0, overflow: "visible", opacity: fadeIn(frame, at, 6) }}
              >
                <line
                  x1={l.X}
                  y1={l.below ? l.Y + 8 * u : l.Y - pinSize - 4 * u}
                  x2={Math.max(l.x + 20 * u, Math.min(l.x + l.w - 20 * u, l.X))}
                  y2={l.below ? l.y : l.y + l.h}
                  stroke={alpha(theme.accent, 0.8)}
                  strokeWidth={2 * u}
                  strokeDasharray={`${4 * u} ${4 * u}`}
                />
              </svg>
              <div
                style={{
                  position: "absolute",
                  left: l.x,
                  top: l.y,
                  width: l.w,
                  height: l.h,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: fadeIn(frame, at, 5),
                  transform: `translateY(${(1 - k) * (l.below ? -14 : 14) * u}px) scale(${0.85 + 0.15 * k})`,
                  ...glassStyle(theme, u, { radius: 18 * u, active: 0.5, tint: 0.4 }),
                }}
              >
                <FittedText fit={l.fit} type={labelType} color={theme.text} />
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </BoxFrame>
  );
};

/** Teardrop pin that drops in, bounces, and pulses rings at its base. */
const PinMarker: React.FC<{
  x: number;
  y: number;
  size: number;
  at: number;
  frame: number;
  fps: number;
  theme: KineticSceneProps<"MapPin">["theme"];
  u: number;
}> = ({ x, y, size, at, frame, fps, theme, u }) => {
  if (frame < at) return null;
  const drop = springAt(frame, fps, at, "pop");
  const fall = (1 - drop) * -140 * u;
  const land = frame - at;
  const period = Math.round(1.5 * fps);
  const rings = [0, 0.5].map((off) => (((land / period + off) % 1) + 1) % 1);
  const w = size * 0.72;
  return (
    <>
      <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0 }}>
        {land > 4
          ? rings.map((r, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: -40 * u,
                  top: -16 * u,
                  width: 80 * u,
                  height: 32 * u,
                  borderRadius: "50%",
                  border: `${2.5 * u}px solid ${theme.accent}`,
                  transform: `scale(${0.3 + r * 1.6})`,
                  opacity: (1 - r) * 0.9,
                }}
              />
            ))
          : null}
        <div
          style={{
            position: "absolute",
            left: -14 * u,
            top: -6 * u,
            width: 28 * u,
            height: 12 * u,
            borderRadius: "50%",
            background: alpha("#000", 0.45),
            transform: `scale(${0.4 + 0.6 * drop})`,
          }}
        />
      </div>
      <svg
        width={w}
        height={size}
        viewBox="0 0 36 50"
        style={{
          position: "absolute",
          left: x - w / 2,
          top: y - size + fall,
          overflow: "visible",
          filter: `drop-shadow(0 0 ${14 * u}px ${alpha(theme.accent, 0.8)})`,
          transform: `scale(${lerp(drop, [0, 1], [0.8, 1])}, ${lerp(frame, [at + 5, at + 8, at + 12], [1, 0.86, 1])})`,
          transformOrigin: "50% 100%",
        }}
      >
        <defs>
          <linearGradient id={`pin-${x.toFixed(0)}-${y.toFixed(0)}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={mix(theme.accent, "#ffffff", 0.3)} />
            <stop offset="100%" stopColor={theme.accent} />
          </linearGradient>
        </defs>
        <path
          d="M18 49 C18 49 2 30 2 18 A16 16 0 0 1 34 18 C34 30 18 49 18 49 Z"
          fill={`url(#pin-${x.toFixed(0)}-${y.toFixed(0)})`}
          stroke={mix(theme.accent, "#ffffff", 0.5)}
          strokeWidth={1.5}
        />
        <circle cx={18} cy={18} r={6.5} fill={theme.background} />
      </svg>
    </>
  );
};
