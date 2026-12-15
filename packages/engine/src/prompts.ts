import fs from "node:fs";
import path from "node:path";
import { getConfig } from "./config";

export interface PromptPair {
  name: string;
  version: string;
  system: string;
  user: string;
}

const cache = new Map<string, PromptPair>();

/**
 * Load `prompts/<name>.<version>.md`. The file holds a `<<<SYSTEM>>>` section and a `<<<USER>>>` section.
 * Prompts are versioned files, never inline strings (spec 4.3).
 */
export function loadPrompt(name: string, version = "v1"): PromptPair {
  const key = `${name}.${version}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const file = path.join(getConfig().promptsDir, `${key}.md`);
  const raw = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const sys = raw.indexOf("<<<SYSTEM>>>");
  const usr = raw.indexOf("<<<USER>>>");
  if (sys < 0 || usr < 0 || usr < sys) throw new Error(`${file} needs <<<SYSTEM>>> then <<<USER>>> sections`);
  const pair = {
    name,
    version,
    system: raw.slice(sys + "<<<SYSTEM>>>".length, usr).trim(),
    user: raw.slice(usr + "<<<USER>>>".length).trim(),
  };
  cache.set(key, pair);
  return pair;
}

export type PromptVars = Record<string, string | number | boolean | null | undefined | string[]>;

/** Minimal templating: `{{var}}`, and `{{#if var}}…{{/if}}` blocks (shown when var is truthy / non-empty). */
export function renderPrompt(template: string, vars: PromptVars): string {
  const truthy = (v: PromptVars[string]) => (Array.isArray(v) ? v.length > 0 : Boolean(v));
  let out = template.replace(/\{\{#if (\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (_, name: string, body: string) =>
    truthy(vars[name]) ? body : "",
  );
  out = out.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    if (!(name in vars)) throw new Error(`Prompt variable "${name}" was not provided`);
    const v = vars[name];
    if (Array.isArray(v)) return v.map((x) => `- ${x}`).join("\n");
    return v === null || v === undefined ? "" : String(v);
  });
  return out.replace(/\n{3,}/g, "\n\n").trim();
}

/** Hash input for caches: prompt text is part of every LLM step's cache key. */
export function promptFingerprint(...pairs: PromptPair[]): string {
  return pairs
    .map((p) => `${p.name}.${p.version}:${p.system.length}:${p.user.length}:${p.system}${p.user}`)
    .join("|");
}
