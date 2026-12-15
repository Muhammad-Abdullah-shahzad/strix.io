/** Channel profiles: presets that prefill the New Video form (channel_profiles, one user's). */
import crypto from "node:crypto";
import { and, channelProfiles, eq, inArray, projects, sql, videos, type DB } from "@strix/db";
import { ChannelProfileInputSchema, StyleSchema, type ChannelProfile } from "@strix/shared";
import { HttpError, issuesFromZod, notFound } from "./http";

type Row = typeof channelProfiles.$inferSelect;
type ChannelInput = ReturnType<typeof ChannelProfileInputSchema.parse>;

function toProfile(r: Row, videoCount: number): ChannelProfile {
  const style = StyleSchema.safeParse(r.defaultStyle);
  return {
    id: r.id,
    name: r.name,
    niche: r.niche,
    audience: r.audience,
    tone: r.tone,
    language: r.language,
    voice: (r.voiceJson ?? null) as ChannelProfile["voice"],
    brandKit: (r.brandKitJson ?? null) as ChannelProfile["brandKit"],
    defaultStyle: style.success ? style.data : "kinetic-explainer",
    bannedTopics: r.bannedTopics ?? [],
    createdAt: r.createdAt,
    videoCount,
  };
}

const columns = (v: ChannelInput) => ({
  name: v.name,
  niche: v.niche || null,
  audience: v.audience || null,
  tone: v.tone || null,
  language: v.language,
  voiceJson: v.voice,
  brandKitJson: v.brandKit,
  defaultStyle: v.defaultStyle,
  bannedTopics: v.bannedTopics,
});

export class ChannelService {
  constructor(private readonly db: DB) {}

  validate(body: unknown): ChannelInput {
    const parsed = ChannelProfileInputSchema.safeParse(body);
    if (!parsed.success) throw new HttpError(400, "The channel has problems", issuesFromZod(parsed.error));
    return parsed.data;
  }

  /** The user's videos per channel, from each video's input.channelProfileId. */
  private async counts(userId: string): Promise<Map<string, number>> {
    const ch = sql<string | null>`json_extract(${videos.inputJson}, '$.channelProfileId')`;
    const mine = this.db.select({ id: projects.id }).from(projects).where(eq(projects.userId, userId));
    const rows = await this.db
      .select({ id: ch, n: sql<number>`count(*)` })
      .from(videos)
      .where(inArray(videos.projectId, mine))
      .groupBy(ch);
    return new Map(rows.filter((r) => r.id).map((r) => [r.id!, Number(r.n)]));
  }

  async list(userId: string): Promise<ChannelProfile[]> {
    const rows = await this.db
      .select()
      .from(channelProfiles)
      .where(eq(channelProfiles.userId, userId))
      .orderBy(channelProfiles.createdAt);
    const counts = await this.counts(userId);
    return rows.map((r) => toProfile(r, counts.get(r.id) ?? 0));
  }

  /** The user's channel, or a 404 (also when it is someone else's). */
  async get(id: string, userId: string): Promise<ChannelProfile> {
    const row = (
      await this.db
        .select()
        .from(channelProfiles)
        .where(and(eq(channelProfiles.id, id), eq(channelProfiles.userId, userId)))
    )[0];
    if (!row) throw notFound(`Channel "${id}"`);
    return toProfile(row, (await this.counts(userId)).get(id) ?? 0);
  }

  /** Create a channel (the caller checks the plan's channel limit first). */
  async create(body: unknown, userId: string): Promise<ChannelProfile> {
    const v = this.validate(body);
    const id = `ch_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
    await this.db.insert(channelProfiles).values({ id, userId, ...columns(v) });
    return this.get(id, userId);
  }

  async update(id: string, body: unknown, userId: string): Promise<ChannelProfile> {
    await this.get(id, userId);
    const v = this.validate(body);
    await this.db
      .update(channelProfiles)
      .set(columns(v))
      .where(and(eq(channelProfiles.id, id), eq(channelProfiles.userId, userId)));
    return this.get(id, userId);
  }

  async remove(id: string, userId: string): Promise<void> {
    await this.get(id, userId);
    await this.db
      .delete(channelProfiles)
      .where(and(eq(channelProfiles.id, id), eq(channelProfiles.userId, userId)));
  }
}
