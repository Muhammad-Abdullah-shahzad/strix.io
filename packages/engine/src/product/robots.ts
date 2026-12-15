/**
 * robots.txt (RFC 9309) for the product reader. One file per origin, cached for an hour.
 * The group for "StrixBot" wins, else "*"; the longest matching rule decides (allow wins a tie);
 * `*` and `$` work as in the RFC. A missing file (4xx) allows everything; a server error or no answer
 * means the site can't be read now.
 */
import { ProductReadFailure, safeFetch, type Resolver } from "./net";

const PRODUCT_TOKEN = "strixbot";
const TTL_MS = 60 * 60_000;
const MAX_ROBOTS_BYTES = 512 * 1024;

export interface RobotsRule {
  allow: boolean;
  pattern: string;
}

/** The rules that apply to StrixBot in one robots.txt (its own group, else "*"; several groups merge). */
export function parseRobots(text: string, token = PRODUCT_TOKEN): RobotsRule[] {
  const groups: Array<{ agents: string[]; rules: RobotsRule[] }> = [];
  let current: { agents: string[]; rules: RobotsRule[] } | null = null;
  let lastWasAgent = false;
  for (const raw of text.replace(/^\uFEFF/, "").split(/\r?\n|\r/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if (key === "allow" || key === "disallow") {
      lastWasAgent = false;
      if (!current) continue;
      // An empty Disallow allows everything: it simply adds no rule.
      if (key === "disallow" && value === "") continue;
      current.rules.push({ allow: key === "allow", pattern: value });
    } else {
      lastWasAgent = false;
    }
  }
  const mine = groups.filter((g) => g.agents.some((a) => a.split("/")[0]!.trim() === token));
  const chosen = mine.length ? mine : groups.filter((g) => g.agents.includes("*"));
  return chosen.flatMap((g) => g.rules);
}

/** Does `pattern` (with * and $) match the start of `path`? */
function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const re = new RegExp(
    "^" +
      body
        .split("*")
        .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
        .join(".*") +
      (anchored ? "$" : ""),
  );
  return re.test(path);
}

/**
 * One spelling for paths and rules (RFC 9309 §2.2.2): non-ASCII characters as UTF-8 percent-encoding, and
 * upper-case hex, so the rule "/café" matches "/caf%C3%A9" and "/a%2fb" matches "/a%2Fb".
 */
const norm = (s: string) =>
  s
    .replace(/[^ -~]/gu, (c) => (c.charCodeAt(0) < 0x80 ? c : encodeURIComponent(c)))
    .replace(/%[0-9a-f]{2}/gi, (m) => m.toUpperCase());

/** Whether the rules allow `pathAndQuery` ("/pricing?x=1"). */
export function robotsAllows(rules: readonly RobotsRule[], pathAndQuery: string): boolean {
  const path = norm(pathAndQuery || "/");
  if (path === "/robots.txt") return true;
  let best: RobotsRule | null = null;
  for (const r of rules) {
    if (!matches(norm(r.pattern), path)) continue;
    const len = r.pattern.length;
    if (!best || len > best.pattern.length || (len === best.pattern.length && r.allow && !best.allow))
      best = r;
  }
  return best ? best.allow : true;
}

type Entry = { at: number; rules: RobotsRule[] | "unreachable" };

/** Per-origin robots.txt, fetched through the same guard as pages. */
export class RobotsCache {
  private readonly entries = new Map<string, Entry>();
  private readonly inFlight = new Map<string, Promise<Entry>>();

  constructor(private readonly resolve?: Resolver) {}

  /** True when StrixBot may fetch `u`. Throws "unreachable" when the site's robots.txt can't be read. */
  async allows(u: URL): Promise<boolean> {
    const entry = await this.entryFor(u.origin);
    if (entry.rules === "unreachable") throw new ProductReadFailure("unreachable", `${u.host} didn't answer`);
    return robotsAllows(entry.rules, `${u.pathname}${u.search}`);
  }

  private async entryFor(origin: string): Promise<Entry> {
    const hit = this.entries.get(origin);
    if (hit && Date.now() - hit.at < TTL_MS) return hit;
    let p = this.inFlight.get(origin);
    if (!p) {
      p = this.load(origin).finally(() => this.inFlight.delete(origin));
      this.inFlight.set(origin, p);
    }
    const entry = await p;
    if (this.entries.size > 500) this.entries.delete(this.entries.keys().next().value!);
    this.entries.set(origin, entry);
    return entry;
  }

  private async load(origin: string): Promise<Entry> {
    const at = Date.now();
    try {
      const res = await safeFetch(`${origin}/robots.txt`, {
        accept: "text/plain, */*;q=0.5",
        maxBytes: MAX_ROBOTS_BYTES,
        resolve: this.resolve,
      });
      if (res.status >= 200 && res.status < 300) return { at, rules: parseRobots(res.body.toString("utf8")) };
      // RFC 9309: "unavailable" (4xx) → no restrictions; "unreachable" (5xx) → don't crawl.
      if (res.status >= 400 && res.status < 500) return { at, rules: [] };
      return { at, rules: "unreachable" };
    } catch (e) {
      // A robots.txt over the size cap: the RFC lets crawlers use what they read; we read nothing, so no rules.
      if (e instanceof ProductReadFailure && e.reason === "too-large") return { at, rules: [] };
      if (e instanceof ProductReadFailure && e.reason === "blocked") throw e;
      return { at, rules: "unreachable" };
    }
  }
}
