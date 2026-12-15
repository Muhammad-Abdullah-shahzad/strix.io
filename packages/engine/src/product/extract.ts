/**
 * What a product page says, pulled out of its HTML with node-html-parser: title, meta description,
 * og:* and twitter:* tags, theme-color, JSON-LD (Product, Offer, SoftwareApplication…), the main text,
 * the buttons, picture candidates and same-site links that look like features or pricing pages.
 *
 * There is no browser here: a page that only renders with JavaScript gives its meta tags and JSON-LD and
 * little text, and the reader decides from that whether there's a product at all.
 */
import { NodeType, parse, type HTMLElement, type Node } from "node-html-parser";

export interface ImageCandidate {
  url: string;
  alt: string | null;
  /** Where it came from, for ordering: og/twitter/JSON-LD pictures before content images. */
  source: "og" | "twitter" | "jsonld" | "link" | "content";
}

export interface PageFacts {
  url: string;
  lang: string | null;
  title: string | null;
  description: string | null;
  siteName: string | null;
  /** og:* and twitter:* (and product:*) tags as found. */
  meta: Record<string, string>;
  themeColor: string | null;
  /** Product-like JSON-LD objects, trimmed to the fields a brief can use (no ratings or reviews). */
  jsonLd: Array<Record<string, unknown>>;
  /** Readable main text: headings as "# …", list items as "- …". */
  text: string;
  /** Button and call-to-action link texts, in page order. */
  buttons: string[];
  images: ImageCandidate[];
  /** Same-site pages that look like features or pricing, best first. */
  links: string[];
}

const DROP = new Set([
  "script",
  "style",
  "noscript",
  "template",
  "svg",
  "iframe",
  "canvas",
  "nav",
  "footer",
  "form",
  "aside",
  "dialog",
  "select",
  "button",
]);
const BLOCK = new Set([
  "p",
  "div",
  "section",
  "article",
  "main",
  "header",
  "li",
  "ul",
  "ol",
  "dl",
  "dt",
  "dd",
  "table",
  "tr",
  "td",
  "th",
  "blockquote",
  "figure",
  "figcaption",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "br",
  "hr",
  "summary",
  "details",
]);
const NOISE = /(cookie|consent|gdpr|newsletter|modal|popup|banner-?ad|skip-?link|sr-only|visually-hidden)/i;
const PRODUCT_TYPES = new Set([
  "product",
  "productmodel",
  "productgroup",
  "softwareapplication",
  "webapplication",
  "mobileapplication",
  "videogame",
  "service",
  "offer",
  "aggregateoffer",
  "book",
  "course",
  "vehicle",
  "individualproduct",
]);
const KEEP_KEYS = [
  "@type",
  "name",
  "alternateName",
  "description",
  "slogan",
  "brand",
  "category",
  "applicationCategory",
  "operatingSystem",
  "offers",
  "price",
  "priceCurrency",
  "lowPrice",
  "highPrice",
  "priceSpecification",
  "image",
  "url",
  "sku",
  "featureList",
  "audience",
  "manufacturer",
  "model",
  "color",
  "material",
];
const CTA =
  /^(get started|start( (free|now|for free|your|a))?|try|sign up|download|buy|order|subscribe|book a demo|request a demo|install|get |add to (cart|bag|basket)|shop|join|create|claim|learn more|see plans|view pricing|contact sales|pre-?order)/i;
const LINK_HINT =
  /(^|[/_-])(features?|pricing|prices?|plans?|tour|how-it-works|why|benefits?|specs?|tech-specs|overview|product|compare)([/_.-]|$)/i;
const LINK_TEXT =
  /^(features?|pricing|prices|plans|plans (and|&) pricing|tour|how it works|why .{2,30}|specs|tech specs|overview|compare)$/i;
const SKIP_IMG =
  /(sprite|favicon|avatar|gravatar|badge|pixel|spacer|emoji|flag-|\/flags?\/|tracking|1x1|blank\.)/i;

export const MAX_MAIN_TEXT = 16_000;

const clean = (s: string | null | undefined): string => (s ?? "").replace(/\s+/g, " ").trim();
const orNull = (s: string | null | undefined): string | null => clean(s) || null;

function absolute(href: string | null | undefined, base: string): string | null {
  const h = clean(href);
  if (
    !h ||
    h.startsWith("data:") ||
    h.startsWith("javascript:") ||
    h.startsWith("mailto:") ||
    h.startsWith("tel:")
  )
    return null;
  try {
    const u = new URL(h, base);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    u.hash = "";
    return u.toString();
  } catch {
    return null;
  }
}

/** The largest candidate in a srcset ("a.jpg 400w, b.jpg 800w" → b.jpg). */
export function largestFromSrcset(srcset: string | null | undefined): string | null {
  if (!srcset) return null;
  let best: { url: string; score: number } | null = null;
  for (const part of srcset.split(/,\s+(?=\S)/)) {
    const [url, desc] = part.trim().split(/\s+/);
    if (!url) continue;
    const m = /^([\d.]+)([wx])$/.exec(desc ?? "1x");
    const score = m ? Number(m[1]) * (m[2] === "x" ? 1000 : 1) : 1000;
    if (!best || score > best.score) best = { url, score };
  }
  return best?.url ?? null;
}

/** #rgb, #rrggbb or rgb(r, g, b) → #rrggbb; anything else → null. */
export function normalizeColor(value: string | null | undefined): string | null {
  const v = clean(value).toLowerCase();
  let m = /^#([0-9a-f]{3})$/.exec(v);
  if (m) return `#${[...m[1]!].map((c) => c + c).join("")}`;
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(v);
  if (m) return `#${m[1]}`;
  const rgb = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/.exec(v);
  if (rgb)
    return `#${rgb
      .slice(1, 4)
      .map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0"))
      .join("")}`;
  return null;
}

function typesOf(o: Record<string, unknown>): string[] {
  const t = o["@type"];
  return (Array.isArray(t) ? t : [t])
    .filter((x): x is string => typeof x === "string")
    .map((x) => x.toLowerCase());
}

/** Product-like JSON-LD objects, flattened from @graph and arrays, trimmed (ratings and reviews dropped). */
export function productJsonLd(blocks: string[]): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [];
  const visit = (v: unknown, depth: number) => {
    if (depth > 6 || !v || typeof v !== "object") return;
    if (Array.isArray(v)) {
      v.forEach((x) => visit(x, depth + 1));
      return;
    }
    const o = v as Record<string, unknown>;
    if (Array.isArray(o["@graph"])) visit(o["@graph"], depth + 1);
    if (typesOf(o).some((t) => PRODUCT_TYPES.has(t))) out.push(trimLd(o, 0) as Record<string, unknown>);
    else if (o.mainEntity) visit(o.mainEntity, depth + 1);
  };
  for (const raw of blocks) {
    const text = raw
      .replace(/^\s*<!--/, "")
      .replace(/-->\s*$/, "")
      .replace(/^\s*\/\/<!\[CDATA\[/, "")
      .replace(/\/\/\]\]>\s*$/, "")
      .trim();
    try {
      visit(JSON.parse(text), 0);
    } catch {
      // Broken JSON-LD is common; skip it.
    }
  }
  return out.slice(0, 6);
}

function trimLd(v: unknown, depth: number): unknown {
  if (depth > 4) return undefined;
  if (typeof v === "string") return v.length > 600 ? `${v.slice(0, 600)}…` : v;
  if (typeof v !== "object" || v === null) return v;
  if (Array.isArray(v))
    return v
      .slice(0, 8)
      .map((x) => trimLd(x, depth + 1))
      .filter((x) => x !== undefined);
  const o = v as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of KEEP_KEYS) {
    if (o[k] === undefined) continue;
    const t = trimLd(o[k], depth + 1);
    if (t !== undefined) out[k] = t;
  }
  return out;
}

/** JSON-LD image fields → URLs (string, array, ImageObject{url|contentUrl}). */
function ldImages(items: Array<Record<string, unknown>>): string[] {
  const urls: string[] = [];
  const add = (v: unknown) => {
    if (typeof v === "string") urls.push(v);
    else if (Array.isArray(v)) v.forEach(add);
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      add(o.url ?? o.contentUrl);
    }
  };
  for (const it of items) add(it.image);
  return urls;
}

function isNoise(el: HTMLElement): boolean {
  const attrs = `${el.getAttribute("id") ?? ""} ${el.getAttribute("class") ?? ""} ${el.getAttribute("role") ?? ""}`;
  if (el.getAttribute("aria-hidden") === "true" || el.getAttribute("hidden") !== undefined) return true;
  return NOISE.test(attrs) || attrs.includes("navigation");
}

/** Readable text of an element: blocks on their own lines, headings marked, list items bulleted. */
export function readableText(root: HTMLElement): string {
  const lines: string[] = [];
  let line = "";
  const flush = () => {
    const t = line.replace(/\s+/g, " ").trim();
    if (t) lines.push(t);
    line = "";
  };
  const walk = (node: Node) => {
    if (node.nodeType === NodeType.TEXT_NODE) {
      line += node.text;
      return;
    }
    if (node.nodeType !== NodeType.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.rawTagName?.toLowerCase() ?? "";
    if (DROP.has(tag) || isNoise(el)) return;
    const block = BLOCK.has(tag);
    if (block) flush();
    const heading = /^h[1-6]$/.exec(tag);
    if (heading) line += `${"#".repeat(Math.min(3, Number(tag[1])))} `;
    else if (tag === "li") line += "- ";
    for (const c of el.childNodes) walk(c);
    if (tag === "img") {
      const alt = clean(el.getAttribute("alt"));
      if (alt && alt.length > 12) line += ` [picture: ${alt}] `;
    }
    if (block) flush();
  };
  walk(root);
  flush();
  // Drop runs of identical lines (repeated carousels, mobile + desktop copies).
  const out: string[] = [];
  const seen = new Set<string>();
  for (const l of lines) {
    const key = l.toLowerCase();
    if (seen.has(key) && l.length > 3) continue;
    seen.add(key);
    out.push(l);
  }
  return out.join("\n");
}

function sameSite(a: URL, b: URL): boolean {
  const strip = (h: string) => h.toLowerCase().replace(/^www\./, "");
  return strip(a.hostname) === strip(b.hostname);
}

export function extractPage(html: string, url: string): PageFacts {
  const root = parse(html, {
    comment: false,
    blockTextElements: { script: true, noscript: true, style: true, pre: true },
  });
  const base = absolute(root.querySelector("base")?.getAttribute("href"), url) ?? url;

  const meta: Record<string, string> = {};
  let description: string | null = null;
  let themeColor: string | null = null;
  for (const m of root.querySelectorAll("meta")) {
    const key = clean(
      m.getAttribute("property") ?? m.getAttribute("name") ?? m.getAttribute("itemprop"),
    ).toLowerCase();
    const content = clean(m.getAttribute("content"));
    if (!key || !content) continue;
    if (/^(og|twitter|product):/.test(key) && !(key in meta)) meta[key] = content.slice(0, 600);
    if (key === "description" && !description) description = content.slice(0, 600);
    if (key === "theme-color") {
      const media = m.getAttribute("media") ?? "";
      if (!themeColor || /light/.test(media)) themeColor = normalizeColor(content) ?? themeColor;
    }
    if (key === "msapplication-tilecolor" && !themeColor) themeColor = normalizeColor(content);
  }

  const ldBlocks = root.querySelectorAll('script[type="application/ld+json"]').map((s) => s.rawText);
  const jsonLd = productJsonLd(ldBlocks);

  // Main text: <main> (or role=main, or the one <article>) when it has enough, else the body.
  const body = root.querySelector("body") ?? root;
  const candidates = [
    root.querySelector("main"),
    root.querySelector('[role="main"]'),
    root.querySelectorAll("article").length === 1 ? root.querySelector("article") : null,
  ];
  let textRoot: HTMLElement = body;
  for (const c of candidates) {
    if (c && clean(c.text).length > 400) {
      textRoot = c;
      break;
    }
  }
  let text = readableText(textRoot);
  if (text.length > MAX_MAIN_TEXT) text = `${text.slice(0, MAX_MAIN_TEXT)}\n…`;

  const buttons: string[] = [];
  for (const el of body.querySelectorAll("a, button, input[type=submit]")) {
    const label = clean(el.rawTagName === "input" ? el.getAttribute("value") : el.text);
    if (label && label.length <= 40 && CTA.test(label) && !buttons.includes(label)) buttons.push(label);
    if (buttons.length >= 12) break;
  }

  const images: ImageCandidate[] = [];
  const addImage = (
    raw: string | null | undefined,
    source: ImageCandidate["source"],
    alt: string | null = null,
  ) => {
    const abs = absolute(raw, base);
    if (!abs || SKIP_IMG.test(abs) || /\.(svg|gif|ico|avif)(\?|$)/i.test(abs)) return;
    if (!images.some((i) => i.url === abs))
      images.push({ url: abs, alt: alt ? alt.slice(0, 200) : null, source });
  };
  addImage(
    meta["og:image:secure_url"] ?? meta["og:image"] ?? meta["og:image:url"],
    "og",
    meta["og:image:alt"] ?? null,
  );
  addImage(meta["twitter:image"] ?? meta["twitter:image:src"], "twitter", meta["twitter:image:alt"] ?? null);
  for (const u of ldImages(jsonLd)) addImage(u, "jsonld");
  addImage(root.querySelector('link[rel="image_src"]')?.getAttribute("href"), "link");
  for (const img of textRoot.querySelectorAll("img, picture source")) {
    if (img.closest("nav, footer, header nav, aside") || isNoise(img)) continue;
    const declaredW = Number(img.getAttribute("width") ?? NaN);
    const declaredH = Number(img.getAttribute("height") ?? NaN);
    if ((Number.isFinite(declaredW) && declaredW < 200) || (Number.isFinite(declaredH) && declaredH < 200))
      continue;
    const type = img.getAttribute("type") ?? "";
    if (type && !/(jpe?g|png|webp)/i.test(type)) continue;
    const src =
      largestFromSrcset(img.getAttribute("srcset") ?? img.getAttribute("data-srcset")) ??
      img.getAttribute("data-src") ??
      img.getAttribute("data-lazy-src") ??
      img.getAttribute("data-original") ??
      img.getAttribute("src");
    addImage(src, "content", orNull(img.getAttribute("alt")));
    if (images.length >= 40) break;
  }

  const pageUrl = new URL(url);
  const scored: Array<{ url: string; score: number }> = [];
  for (const a of body.querySelectorAll("a[href]")) {
    const abs = absolute(a.getAttribute("href"), base);
    if (!abs) continue;
    const u = new URL(abs);
    if (!sameSite(u, pageUrl) || (u.pathname === pageUrl.pathname && u.search === pageUrl.search)) continue;
    if (/\.(pdf|zip|dmg|exe|png|jpe?g|gif|svg|mp4)$/i.test(u.pathname)) continue;
    const label = clean(a.text);
    const pathHit = LINK_HINT.test(u.pathname);
    const textHit = LINK_TEXT.test(label);
    if (!pathHit && !textHit) continue;
    const score =
      (/(pricing|price|plans)/i.test(u.pathname + label) ? 3 : 0) +
      (/(feature|tour|how)/i.test(u.pathname + label) ? 2 : 0) +
      (textHit ? 1 : 0);
    if (!scored.some((s) => s.url === abs)) scored.push({ url: abs, score });
  }
  const links = scored.sort((a, b) => b.score - a.score).map((s) => s.url);

  const title = orNull(root.querySelector("title")?.text);
  return {
    url,
    lang: orNull(root.querySelector("html")?.getAttribute("lang")),
    title: title ? title.slice(0, 300) : null,
    description,
    siteName: orNull(meta["og:site_name"]) ?? null,
    meta,
    themeColor,
    jsonLd,
    text,
    buttons,
    images,
    links,
  };
}

/** Too little to tell what's for sale: no text to speak of, no description and no product JSON-LD (a JavaScript-only page). */
export function looksEmpty(p: PageFacts): boolean {
  const words = p.text.split(/\s+/).filter(Boolean).length;
  const described = Boolean(p.description || p.meta["og:description"] || p.meta["twitter:description"]);
  return words < 25 && !described && p.jsonLd.length === 0;
}
