import type { MapRegion } from "@strix/shared";

export type RegionSpec = {
  /** [west, south, east, north] in degrees. East may exceed 180 for regions across the antimeridian. */
  bbox: readonly [number, number, number, number];
  projection: "mercator" | "naturalEarth";
};

export const REGIONS: Record<MapRegion, RegionSpec> = {
  world: { bbox: [-168, -56, 190, 78], projection: "naturalEarth" },
  europe: { bbox: [-11, 35, 40, 64], projection: "mercator" },
  mediterranean: { bbox: [-9, 29, 37, 47], projection: "mercator" },
  "middle-east": { bbox: [25, 12, 63, 42], projection: "mercator" },
  asia: { bbox: [28, -8, 146, 56], projection: "mercator" },
  africa: { bbox: [-19, -35, 52, 37], projection: "mercator" },
  "north-america": { bbox: [-165, 10, -52, 72], projection: "mercator" },
  "south-america": { bbox: [-82, -55, -34, 12], projection: "mercator" },
  oceania: { bbox: [110, -47, 180, -5], projection: "mercator" },
};

/** Region bbox grown to include every pin (with a margin) so pins are never off-map. */
export function regionBoundsWithPins(
  region: MapRegion,
  pins: readonly { lat: number; lon: number }[],
): [number, number, number, number] {
  const [w0, s0, e0, n0] = REGIONS[region].bbox;
  let [w, s, e, n] = [w0, s0, e0, n0];
  const centerLon = (w0 + e0) / 2;
  for (const p of pins) {
    // Express the pin longitude near the region centre (handles the antimeridian).
    let lon = p.lon;
    while (lon - centerLon > 180) lon -= 360;
    while (lon - centerLon < -180) lon += 360;
    w = Math.min(w, lon - 4);
    e = Math.max(e, lon + 4);
    s = Math.max(-80, Math.min(s, p.lat - 4));
    n = Math.min(84, Math.max(n, p.lat + 4));
  }
  return [w, s, e, n];
}
