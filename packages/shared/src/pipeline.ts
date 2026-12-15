import { z } from "zod";
import { KineticComponentSchema, KineticVisualSchema, SfxSchema, TransitionSchema } from "./visuals";

/* ---------- Step 1: research ---------- */

export const FactSchema = z.object({
  claim: z.string().min(1),
  source: z.string().min(1).describe("URL, or a named source such as a book, paper or institution"),
  confidence: z.enum(["high", "medium", "low"]),
});
export type Fact = z.infer<typeof FactSchema>;

export const ResearchSchema = z.object({
  angle: z.string().min(1).describe("The specific, non-obvious angle this video takes"),
  facts: z.array(FactSchema).min(3).max(20),
  sensitive: z
    .object({
      isSensitive: z.boolean(),
      category: z.enum(["none", "health", "finance", "legal", "news"]),
      note: z.string(),
    })
    .describe("Whether the topic is health, finance, legal or news"),
});
export type Research = z.infer<typeof ResearchSchema>;

/* ---------- Step 2: script ---------- */

export const ScriptSchema = z.object({
  templateId: z.string().min(1).describe("Id of the narrative template used"),
  hookType: z.enum(["question", "shocking-fact", "story", "contrarian"]),
  hook: z.string().min(1).describe("Spoken in the first ~3 seconds"),
  body: z.array(z.string().min(1)).min(1).describe("Body beats, in order"),
  payoff: z.string().min(1),
  cta: z.string().min(1),
  /** Full narration, exactly what will be spoken: hook + body + payoff + cta. */
  fullText: z.string().min(1),
  factRefs: z.array(z.number().int().min(0)).describe("Indexes into research.facts that the script uses"),
});
export type Script = z.infer<typeof ScriptSchema>;

/* ---------- Step 3: scene plan ---------- */

export const ScenePlanItemSchema = z.object({
  id: z.string().min(1).describe('"s1", "s2", ...'),
  narration: z
    .string()
    .min(1)
    .describe("Exact words spoken during this scene; all scenes together = the script"),
  durationHint: z.number().min(1).max(30).describe("Seconds"),
  visualType: KineticComponentSchema,
  visualPrompt: z.string().min(1).describe("One sentence describing what the viewer sees"),
  onScreenText: z.string().max(40).describe("Short kicker label (1-4 words) or empty string"),
  emphasisWords: z.array(z.string()).max(4).describe("Words from the narration to highlight in captions"),
  transition: TransitionSchema,
  sfx: SfxSchema,
  visual: KineticVisualSchema,
});
export type ScenePlanItem = z.infer<typeof ScenePlanItemSchema>;

export const ScenePlanSchema = z.object({
  scenes: z.array(ScenePlanItemSchema).min(3).max(60),
});
export type ScenePlan = z.infer<typeof ScenePlanSchema>;

/** LLM output when regenerating the visual of a single scene. */
export const VisualRegenSchema = z.object({
  visualPrompt: z.string().min(1),
  onScreenText: z.string().max(40),
  transition: TransitionSchema,
  sfx: SfxSchema,
  visual: KineticVisualSchema,
});
export type VisualRegen = z.infer<typeof VisualRegenSchema>;

/* ---------- Step 4/5: voice + align ---------- */

export const WordTimingSchema = z.object({
  text: z.string(),
  /** Milliseconds from the start of the video. */
  startMs: z.number(),
  endMs: z.number(),
  sceneIndex: z.number().int().min(0),
  emphasis: z.boolean().optional(),
});
export type WordTiming = z.infer<typeof WordTimingSchema>;

/* ---------- Step 10: package ---------- */

export const MetaLLMSchema = z.object({
  titles: z.array(z.string().min(1).max(100)).length(3),
  description: z.string().min(1).max(4000).describe("Without the sources list; the engine appends sources"),
  tags: z.array(z.string().min(1).max(40)).min(5).max(20),
  hashtags: z
    .array(z.string().regex(/^#\S+$/))
    .min(1)
    .max(6),
  thumbnailText: z.string().min(1).max(40).describe("2-5 punchy words for the thumbnail"),
});
export type MetaLLM = z.infer<typeof MetaLLMSchema>;

export const MetaSchema = MetaLLMSchema.extend({
  sources: z.array(z.string()),
  narrativeTemplateId: z.string(),
  disclosure: z.string(),
  sensitiveWarning: z.string().nullable(),
});
export type Meta = z.infer<typeof MetaSchema>;

/* ---------- Step 9: QA ---------- */

export const QACheckSchema = z.object({
  id: z.enum([
    "duration",
    "caption-sync",
    "blank-frames",
    "loudness",
    "scene-visuals",
    "narration-match",
    "storyboard",
  ]),
  passed: z.boolean(),
  value: z.union([z.number(), z.string(), z.null()]),
  threshold: z.string(),
  details: z.string(),
  /** Scene indexes (0-based) implicated in a failure, used by the auto-fix loop. */
  scenes: z.array(z.number().int()).optional(),
});
export type QACheck = z.infer<typeof QACheckSchema>;

export const QAReportSchema = z.object({
  passed: z.boolean(),
  needsReview: z.boolean(),
  attempts: z.number().int(),
  checks: z.array(QACheckSchema),
  fixes: z.array(
    z.object({ attempt: z.number().int(), scenes: z.array(z.number().int()), reason: z.string() }),
  ),
  createdAt: z.string(),
});
export type QAReport = z.infer<typeof QAReportSchema>;
