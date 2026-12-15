import fs from "node:fs";
import path from "node:path";
import { and, desc, eq, isNotNull, projects, videos, type DB } from "./db-exports";
import { THEMES, type BrandKit, type Style, type Theme } from "@strix/shared";
import { getConfig } from "./config";

export interface NarrativeTemplate {
  id: string;
  name: string;
  hookTypes: Array<"question" | "shocking-fact" | "story" | "contrarian">;
  beats: string[];
  /** Only for these video styles (a style with its own formats uses only those). Absent = any other style. */
  styles?: Style[];
  /** Extra narration rules for this format (voice, person, tense, sentence shape). */
  voice?: string;
}

export function loadTemplates(version = "v1"): NarrativeTemplate[] {
  const file = path.join(getConfig().promptsDir, `narrative-templates.${version}.json`);
  return (JSON.parse(fs.readFileSync(file, "utf8")) as { templates: NarrativeTemplate[] }).templates;
}

/** Narrative templates used by the last `limit` videos of a channel profile (or of unprofiled local videos). */
export async function recentTemplateIds(
  db: DB,
  channelProfileId: string | undefined,
  limit = 5,
): Promise<string[]> {
  const rows = channelProfileId
    ? await db
        .select({ t: videos.narrativeTemplateId })
        .from(videos)
        .innerJoin(projects, eq(projects.id, videos.projectId))
        .where(and(eq(projects.channelProfileId, channelProfileId), isNotNull(videos.narrativeTemplateId)))
        .orderBy(desc(videos.createdAt))
        .limit(limit)
    : await db
        .select({ t: videos.narrativeTemplateId })
        .from(videos)
        .where(isNotNull(videos.narrativeTemplateId))
        .orderBy(desc(videos.createdAt))
        .limit(limit);
  return rows.map((r) => r.t).filter((t): t is string => Boolean(t));
}

/** Pick a template not used in the recent window; prefer ones that suit the requested hook style. */
export function pickTemplate(
  templates: NarrativeTemplate[],
  recent: string[],
  seed: number,
  hookStyle: string,
  style?: Style,
): NarrativeTemplate {
  // A style with its own formats (the owner's reference channels) always uses one of them; every other
  // style uses the general formats.
  const own = style ? templates.filter((t) => t.styles?.includes(style)) : [];
  const candidates = own.length ? own : templates.filter((t) => !t.styles);
  let pool = candidates.filter((t) => !recent.includes(t.id));
  if (!pool.length) pool = candidates;
  if (hookStyle !== "auto") {
    const suited = pool.filter((t) =>
      t.hookTypes.includes(hookStyle as NarrativeTemplate["hookTypes"][number]),
    );
    if (suited.length) pool = suited;
  }
  return pool[seed % pool.length]!;
}

export function pickHookType(
  template: NarrativeTemplate,
  hookStyle: string,
  seed: number,
): NarrativeTemplate["hookTypes"][number] {
  if (hookStyle !== "auto") return hookStyle as NarrativeTemplate["hookTypes"][number];
  return template.hookTypes[(seed >> 3) % template.hookTypes.length]!;
}

/** Seeded palette, with brand-kit colours applied on top. */
export function pickTheme(seed: number, brandKit?: BrandKit): Theme {
  const base = THEMES[seed % THEMES.length]!;
  if (!brandKit) return base;
  return {
    ...base,
    id: `${base.id}+brand`,
    accent: brandKit.accent ?? base.accent,
    background: brandKit.background ?? base.background,
    text: brandKit.text ?? base.text,
    fontDisplay: brandKit.font ?? base.fontDisplay,
  };
}
