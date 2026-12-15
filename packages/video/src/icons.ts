/**
 * Lucide icon lookup. Node-safe (lucide-react only needs React, no DOM), so the engine can validate
 * LLM-chosen icon names with `isKnownIcon` before rendering.
 */
import * as Lucide from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type IconComponent = LucideIcon;

/** Icon used when a name can't be resolved. */
export const FALLBACK_ICON_NAME = "Sparkles";

/** Common names LLMs reach for that Lucide spells differently (or dropped, like brand logos). */
const SYNONYMS: Record<string, string> = {
  barchart: "ChartColumn",
  chart: "ChartColumn",
  graph: "ChartLine",
  money: "Banknote",
  dollar: "DollarSign",
  cash: "Banknote",
  coin: "Coins",
  sword: "Sword",
  war: "Swords",
  battle: "Swords",
  temple: "Landmark",
  column: "Landmark",
  columns: "Landmark",
  government: "Landmark",
  empire: "Crown",
  king: "Crown",
  queen: "Crown",
  person: "User",
  people: "Users",
  population: "Users",
  world: "Globe",
  earth: "Earth",
  planet: "Earth",
  science: "FlaskConical",
  idea: "Lightbulb",
  warning: "TriangleAlert",
  alert: "TriangleAlert",
  danger: "TriangleAlert",
  death: "Skull",
  fire: "Flame",
  time: "Clock",
  calendar: "Calendar",
  ship: "Ship",
  boat: "Sailboat",
  plane: "Plane",
  car: "Car",
  robot: "Bot",
  ai: "BrainCircuit",
  computer: "Monitor",
  phone: "Smartphone",
  youtube: "Play",
  tiktok: "Music2",
  instagram: "Camera",
  twitter: "AtSign",
  x: "AtSign",
  follow: "UserPlus",
  subscribe: "BellRing",
  like: "Heart",
  growth: "TrendingUp",
  decline: "TrendingDown",
  check: "Check",
  question: "CircleHelp",
  home: "House",
};

type IconRecord = Record<string, unknown>;

const isIconComponent = (v: unknown): v is IconComponent =>
  typeof v === "object" && v !== null && "$$typeof" in v && "render" in v;

const canonical = (Lucide as unknown as { icons?: IconRecord }).icons ?? {};
const everything = Lucide as unknown as IconRecord;

let lowerIndex: Map<string, string> | null = null;
/** Lower-case name (no separators) → canonical/alias export name. Built lazily on first lookup. */
function getLowerIndex(): Map<string, string> {
  if (lowerIndex) return lowerIndex;
  const map = new Map<string, string>();
  for (const key of Object.keys(everything)) {
    if (!/^[A-Z]/.test(key) || key.startsWith("Lucide") || key.endsWith("Icon")) continue;
    if (key === "Icon" || !isIconComponent(everything[key])) continue;
    map.set(key.toLowerCase(), key);
  }
  for (const key of Object.keys(canonical)) map.set(key.toLowerCase(), key);
  lowerIndex = map;
  return map;
}

/**
 * Normalise an icon name to PascalCase: "bar-chart-3" → "BarChart3", "map_pin" → "MapPin",
 * "crown" → "Crown", "LucideCrown"/"CrownIcon" → "Crown". PascalCase input is returned unchanged.
 */
export function normalizeIconName(name: string): string {
  let n = name.trim();
  if (!n) return "";
  if (/[-_\s.]/.test(n)) {
    n = n
      .split(/[-_\s.]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join("");
  } else {
    n = n.charAt(0).toUpperCase() + n.slice(1);
  }
  if (n.length > 6 && n.startsWith("Lucide")) n = n.slice(6);
  if (n.length > 4 && n.endsWith("Icon")) n = n.slice(0, -4);
  return n;
}

function lookup(name: string): IconComponent | null {
  const pascal = normalizeIconName(name);
  if (!pascal) return null;
  const direct = canonical[pascal] ?? everything[pascal];
  if (isIconComponent(direct)) return direct;
  const key = pascal.toLowerCase();
  const index = getLowerIndex();
  const hit = index.get(key) ?? index.get(key.replace(/\d+$/, ""));
  if (hit && isIconComponent(everything[hit] ?? canonical[hit]))
    return (everything[hit] ?? canonical[hit]) as IconComponent;
  const syn = SYNONYMS[key];
  if (syn) {
    const s = canonical[syn] ?? everything[syn];
    if (isIconComponent(s)) return s;
  }
  return null;
}

/** True when `name` (PascalCase, kebab-case, …) resolves to a real Lucide icon (synonyms included). */
export const isKnownIcon = (name: string | null | undefined): boolean => !!name && lookup(name) !== null;

/** Resolve an icon name to a Lucide component; unknown or empty names fall back to Sparkles. */
export function resolveIcon(
  name: string | null | undefined,
  fallback: string = FALLBACK_ICON_NAME,
): IconComponent {
  const found = name ? lookup(name) : null;
  if (found) return found;
  const fb = lookup(fallback) ?? lookup(FALLBACK_ICON_NAME);
  if (!fb) throw new Error("lucide-react is missing the fallback icon");
  return fb;
}
