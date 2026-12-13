import { z } from "zod";
import { formatIssues } from "@strix/shared";
import { LLMError, type GenerateJSONOpts } from "./types";

/** Instructions appended to every JSON request: the exact JSON Schema the reply must satisfy. */
export function jsonInstructions(schema: z.ZodType): string {
  const jsonSchema = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  return [
    "## Output format",
    "Reply with a single JSON value that validates against this JSON Schema. No prose, no Markdown fences, no comments.",
    "```json",
    JSON.stringify(jsonSchema),
    "```",
  ].join("\n");
}

/** Pull the first JSON object/array out of a model reply (tolerates code fences and stray prose). */
export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1]!.trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.search(/[[{]/);
    if (start < 0) throw new Error("No JSON found in the reply");
    const open = candidate[start]!;
    const close = open === "{" ? "}" : "]";
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = start; i < candidate.length; i++) {
      const ch = candidate[i]!;
      if (inStr) {
        if (esc) esc = false;
        else if (ch === "\\") esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === open) depth++;
      else if (ch === close && --depth === 0) return JSON.parse(candidate.slice(start, i + 1));
    }
    throw new Error("Unterminated JSON in the reply");
  }
}

/**
 * Every top-level JSON object in `text`, in order. For CLI envelopes printed between other lines
 * (log prefixes like "[ERROR] {…}", a stray notice before pretty-printed JSON). Unparseable spans are skipped.
 */
export function findJsonObjects(text: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  let i = text.indexOf("{");
  while (i >= 0) {
    const end = balancedEnd(text, i);
    if (end > 0) {
      try {
        const value: unknown = JSON.parse(text.slice(i, end + 1));
        if (value && typeof value === "object" && !Array.isArray(value)) {
          out.push(value as Record<string, unknown>);
          i = text.indexOf("{", end + 1);
          continue;
        }
      } catch {
        // not JSON: try the next brace
      }
    }
    i = text.indexOf("{", i + 1);
  }
  return out;
}

/** Index of the brace closing the object that opens at `start` (string-aware), or -1. */
function balancedEnd(text: string, start: number): number {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i]!;
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return i;
  }
  return -1;
}

/**
 * Shared parse → validate → retry loop. `call` performs one model request and returns raw text.
 * On failure the next attempt includes the problems and the previous reply.
 */
export async function generateJSONWithRetries<T>(
  opts: GenerateJSONOpts<T>,
  call: (prompt: string, attempt: number) => Promise<string>,
): Promise<T> {
  const maxRetries = opts.maxRetries ?? 2;
  const base = `${opts.prompt}\n\n${jsonInstructions(opts.schema)}`;
  let prompt = base;
  let lastProblems: string[] = [];
  for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
    const reply = await call(prompt, attempt);
    let problems: string[];
    let value: T | undefined;
    try {
      const parsed = opts.schema.safeParse(extractJson(reply));
      if (parsed.success) {
        value = parsed.data;
        problems = opts.validate ? opts.validate(value) : [];
      } else {
        problems = formatIssues(parsed.error);
      }
    } catch (err) {
      problems = [`The reply was not valid JSON: ${(err as Error).message}`];
    }
    if (value !== undefined && problems.length === 0) return value;
    lastProblems = problems;
    prompt = [
      base,
      "## Your previous reply had problems",
      ...problems.slice(0, 30).map((p) => `- ${p}`),
      "",
      "Previous reply (fix it; keep everything that was fine):",
      reply.length > 12000 ? reply.slice(0, 12000) + "\n…(truncated)" : reply,
      "",
      "Return the corrected JSON only.",
    ].join("\n");
  }
  throw new LLMError(
    `${opts.step ?? "LLM"}: output still invalid after ${maxRetries + 1} attempts:\n${lastProblems
      .slice(0, 10)
      .map((p) => `    - ${p}`)
      .join("\n")}`,
  );
}
