import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  MetaLLMSchema,
  ProductBriefSchema,
  ScenePlanSchema,
  ScriptSchema,
  VisualRegenSchema,
  parseVideoInput,
  type ProductBrief,
  type ScenePlanItem,
} from "@strix/shared";
import { getConfig } from "../src/config";
import { Cache } from "../src/cache";
import { FixtureLLMProvider, fixtureSetFor } from "../src/providers/llm";
import { KineticVisualProvider } from "../src/providers/visuals";
import { sceneCountRange } from "../src/steps/scenes";
import { validateScript, wordBudget } from "../src/steps/script";
import {
  finishBrief,
  productBrief,
  ProductDraftSchema,
  researchFromBrief,
  validateDraft,
} from "../src/product/brief";
import { extractPage, looksEmpty } from "../src/product/extract";
import { sniffImage } from "../src/product/images";
import {
  allowLoopbackForTests,
  isBlockedAddress,
  ProductReadFailure,
  safeFetch,
  type Resolver,
} from "../src/product/net";
import {
  isProductFile,
  isProductKey,
  normalizeProductUrl,
  ProductReader,
  productKey,
  type PageRead,
} from "../src/product/reader";
import { parseRobots, robotsAllows, RobotsCache } from "../src/product/robots";
import {
  productScenePlanProblems,
  productScriptProblems,
  usableAccent,
  withPictureIds,
} from "../src/product/steps";
import { scenesNamingProduct } from "../src/product/render";
import { brightloopHtml, jpegHeader, redirect, send, serve, solidPng } from "./product-helpers";

const root = getConfig().root;

/** The reason a read failed ("ok" if it didn't). */
async function reasonOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return "ok";
  } catch (e) {
    if (e instanceof ProductReadFailure) return e.reason;
    throw e;
  }
}

const publicDns: Resolver = async () => [{ address: "93.184.215.14", family: 4 }];

/* ---------- SSRF guard ---------- */

describe("SSRF guard", () => {
  afterEach(() => allowLoopbackForTests(false));

  it("refuses private, local and special addresses, v4 and v6", () => {
    const blocked = [
      "127.0.0.1",
      "127.8.9.10",
      "10.0.0.1",
      "10.255.255.255",
      "172.16.0.1",
      "172.31.255.254",
      "192.168.1.1",
      "169.254.169.254",
      "169.254.0.1",
      "100.64.0.1",
      "100.127.255.254",
      "0.0.0.0",
      "224.0.0.1",
      "255.255.255.255",
      "::1",
      "::",
      "fc00::1",
      "fd12:3456::1",
      "fe80::1",
      "fe80::1%en0",
      "::ffff:127.0.0.1",
      "::ffff:10.0.0.1",
      "::ffff:169.254.169.254",
      "64:ff9b::a00:1",
      "2002:a00:1::",
      "2001:db8::1",
      "ff02::1",
      "not-an-ip",
    ];
    for (const ip of blocked) expect(isBlockedAddress(ip), ip).toBe(true);
    for (const ip of [
      "93.184.215.14",
      "8.8.8.8",
      "172.32.0.1",
      "100.128.0.1",
      "2606:4700::6810:84e5",
      "::ffff:8.8.8.8",
      "64:ff9b::808:808",
    ]) {
      expect(isBlockedAddress(ip), ip).toBe(false);
    }
  });

  it("refuses other schemes, ports, user names and local names before any connection", async () => {
    for (const url of [
      "ftp://example.com/x",
      "file:///etc/passwd",
      "http://example.com:8080/",
      "https://example.com:22/",
      "http://user:pass@example.com/",
      "http://localhost/",
      "http://printer.local/",
      "http://intranet/",
      "http://metadata.google.internal/",
      "http://169.254.169.254/latest/meta-data/",
      "http://[::1]/",
      "http://[fd00::1]/",
      "http://2130706433/", // 127.0.0.1 as a number
    ]) {
      expect(await reasonOf(safeFetch(url, { maxBytes: 1000, resolve: publicDns })), url).toBe("blocked");
    }
  });

  it("refuses names that resolve to a private address, even among public ones", async () => {
    const answers: Record<string, Array<{ address: string; family: number }>> = {
      "inside.example.com": [{ address: "10.1.2.3", family: 4 }],
      "mixed.example.com": [
        { address: "93.184.215.14", family: 4 },
        { address: "192.168.0.10", family: 4 },
      ],
      "v6.example.com": [{ address: "fd00::5", family: 6 }],
      "meta.example.com": [{ address: "169.254.169.254", family: 4 }],
    };
    const resolve: Resolver = async (h) => {
      const a = answers[h];
      if (!a) throw new Error("ENOTFOUND");
      return a;
    };
    for (const host of Object.keys(answers)) {
      expect(await reasonOf(safeFetch(`https://${host}/`, { maxBytes: 1000, resolve })), host).toBe(
        "blocked",
      );
    }
    expect(await reasonOf(safeFetch("https://nowhere.example.com/", { maxBytes: 1000, resolve }))).toBe(
      "unreachable",
    );
  });

  describe("against a local server", () => {
    let site: Awaited<ReturnType<typeof serve>>;
    beforeAll(async () => {
      site = await serve({
        "/ok": send("text/html", "<p>hello</p>"),
        "/to-private": redirect("http://10.0.0.1/admin"),
        "/to-metadata": redirect("http://169.254.169.254/latest/meta-data/", 301),
        "/to-name": redirect("http://inside.example.com/"),
        "/to-v6": redirect("http://[::ffff:192.168.1.1]/"),
        "/to-port": redirect("http://example.com:8443/"),
        "/loop": redirect("/loop"),
        "/big": send("text/html", "x".repeat(200_000)),
        "/bomb": (_req, res) => {
          res.writeHead(200, { "content-type": "text/html", "content-encoding": "gzip" });
          res.end(zlib.gzipSync(Buffer.alloc(5_000_000)));
        },
        "/slow": (_req, res) => {
          setTimeout(() => {
            res.writeHead(200, { "content-type": "text/html" });
            res.end("late");
          }, 1500);
        },
      });
    });
    afterAll(() => site.close());

    it("stays refused without the test-only allowance (loopback is private)", async () => {
      expect(await reasonOf(safeFetch(`${site.origin}/ok`, { maxBytes: 1000 }))).toBe("blocked");
    });

    it("checks every redirect hop: private addresses, metadata, names, mapped v6, ports", async () => {
      allowLoopbackForTests(true);
      const resolve: Resolver = async (h) =>
        h === "inside.example.com" ? [{ address: "192.168.4.4", family: 4 }] : publicDns(h);
      expect(await reasonOf(safeFetch(`${site.origin}/ok`, { maxBytes: 1000, resolve }))).toBe("ok");
      for (const p of ["/to-private", "/to-metadata", "/to-name", "/to-v6", "/to-port"]) {
        expect(await reasonOf(safeFetch(`${site.origin}${p}`, { maxBytes: 1000, resolve })), p).toBe(
          "blocked",
        );
      }
      expect(await reasonOf(safeFetch(`${site.origin}/loop`, { maxBytes: 1000, resolve }))).toBe(
        "unreachable",
      );
    });

    it("caps the size (after decompression) and the time", async () => {
      allowLoopbackForTests(true);
      expect(await reasonOf(safeFetch(`${site.origin}/big`, { maxBytes: 100_000 }))).toBe("too-large");
      expect(await reasonOf(safeFetch(`${site.origin}/bomb`, { maxBytes: 1_000_000 }))).toBe("too-large");
      expect(await reasonOf(safeFetch(`${site.origin}/slow`, { maxBytes: 1000, timeoutMs: 300 }))).toBe(
        "timeout",
      );
      // Research reads keep the first part of a long page instead of failing.
      const cut = await safeFetch(`${site.origin}/big`, { maxBytes: 100_000, truncate: true });
      expect(cut.body.length).toBe(100_000);
    });

    it("can't be switched on outside vitest", () => {
      const saved = process.env.VITEST;
      delete process.env.VITEST;
      try {
        expect(() => allowLoopbackForTests(true)).toThrow(/tests only/);
      } finally {
        process.env.VITEST = saved;
      }
    });
  });
});

/* ---------- robots.txt ---------- */

describe("robots.txt", () => {
  it("uses the StrixBot group over *, longest match, Allow on ties, * and $", () => {
    const text = `User-agent: *\nDisallow: /\n\nUser-agent: StrixBot\nUser-agent: OtherBot\nDisallow: /private\nAllow: /private/ok\nDisallow: /*.pdf$\nDisallow: /tmp*\n`;
    const rules = parseRobots(text);
    expect(robotsAllows(rules, "/")).toBe(true);
    expect(robotsAllows(rules, "/private/x")).toBe(false);
    expect(robotsAllows(rules, "/private/ok/page")).toBe(true);
    expect(robotsAllows(rules, "/files/a.pdf")).toBe(false);
    expect(robotsAllows(rules, "/files/a.pdf?x=1")).toBe(true);
    expect(robotsAllows(rules, "/tmpfile")).toBe(false);
    expect(robotsAllows(rules, "/robots.txt")).toBe(true);
  });

  it("falls back to the * group, and an empty Disallow allows everything", () => {
    expect(robotsAllows(parseRobots("User-agent: *\nDisallow: /admin\n"), "/admin/x")).toBe(false);
    expect(robotsAllows(parseRobots("User-agent: *\nDisallow:\n"), "/anything")).toBe(true);
    expect(robotsAllows(parseRobots("User-agent: Googlebot\nDisallow: /\n"), "/anything")).toBe(true);
    // A byte-order mark and CRLF lines; "café" and "caf%C3%A9" are the same path.
    expect(robotsAllows(parseRobots("\uFEFFUser-agent: *\r\nDisallow: /café\r\n"), "/caf%C3%A9/menu")).toBe(
      false,
    );
  });

  it("is fetched once per site: missing allows all, server errors stop the read", async () => {
    allowLoopbackForTests(true);
    const a = await serve({ "/robots.txt": send("text/plain", "User-agent: *\nDisallow: /secret\n") });
    const b = await serve({});
    const c = await serve({ "/robots.txt": send("text/plain", "oops", 503) });
    try {
      const robots = new RobotsCache();
      expect(await robots.allows(new URL(`${a.origin}/page`))).toBe(true);
      expect(await robots.allows(new URL(`${a.origin}/secret/x`))).toBe(false);
      expect(a.hits.filter((h) => h === "/robots.txt")).toHaveLength(1);
      expect(await robots.allows(new URL(`${b.origin}/anything`))).toBe(true);
      expect(await reasonOf(robots.allows(new URL(`${c.origin}/x`)))).toBe("unreachable");
    } finally {
      allowLoopbackForTests(false);
      await Promise.all([a.close(), b.close(), c.close()]);
    }
  });
});

/* ---------- Pictures ---------- */

describe("picture sniffing", () => {
  it("reads type and size from the bytes, not the name or header", () => {
    expect(sniffImage(solidPng(640, 480, [10, 20, 30]))).toEqual({ type: "png", width: 640, height: 480 });
    expect(sniffImage(jpegHeader(1200, 800))).toEqual({ type: "jpeg", width: 1200, height: 800 });
    const vp8x = Buffer.alloc(40);
    vp8x.write("RIFF", 0, "ascii");
    vp8x.writeUInt32LE(32, 4);
    vp8x.write("WEBPVP8X", 8, "ascii");
    vp8x.writeUIntLE(1919, 24, 3);
    vp8x.writeUIntLE(1079, 27, 3);
    expect(sniffImage(vp8x)).toEqual({ type: "webp", width: 1920, height: 1080 });
    const vp8l = Buffer.alloc(30);
    vp8l.write("RIFF", 0, "ascii");
    vp8l.write("WEBPVP8L", 8, "ascii");
    vp8l[20] = 0x2f;
    const bits = (800 - 1) | ((600 - 1) << 14);
    vp8l.writeUInt32LE(bits >>> 0, 21);
    expect(sniffImage(vp8l)).toEqual({ type: "webp", width: 800, height: 600 });
    expect(sniffImage(Buffer.from("GIF89a\x01\x00\x01\x00", "binary"))).toBeNull();
    expect(sniffImage(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
    expect(sniffImage(Buffer.from("<html>not a picture</html>"))).toBeNull();
    expect(sniffImage(Buffer.alloc(0))).toBeNull();
  });
});

/* ---------- Page extraction ---------- */

describe("page extraction", () => {
  const url = "https://brightloop.example/";
  const facts = extractPage(
    brightloopHtml({
      image: "/img/og.png",
      extra: `<img src="/img/hero.jpg" width="1600" height="900" alt="The app on a phone"><img src="/img/icon.svg"><img src="/sprite.png"><img srcset="/a-400.jpg 400w, /a-1600.jpg 1600w" alt="Calendar"><a href="/features">Features</a>`,
    }),
    url,
  );

  it("reads title, description, site name, theme colour and Open Graph tags", () => {
    expect(facts.title).toBe("Brightloop – habits that stick");
    expect(facts.description).toMatch(/habit tracker/);
    expect(facts.siteName).toBe("Brightloop");
    expect(facts.themeColor).toBe("#2f6fe4");
    expect(facts.lang).toBe("en");
    expect(facts.meta["og:title"]).toBe("Brightloop");
  });

  it("keeps product JSON-LD without ratings or reviews", () => {
    expect(facts.jsonLd).toHaveLength(1);
    expect(facts.jsonLd[0]).toMatchObject({ "@type": "SoftwareApplication", name: "Brightloop" });
    expect(JSON.stringify(facts.jsonLd)).not.toMatch(/rating|review/i);
  });

  it("takes the main text, not the navigation or footer", () => {
    expect(facts.text).toMatch(/# One-tap check-ins/);
    expect(facts.text).toMatch(/\$4\/month/);
    expect(facts.text).not.toMatch(/Privacy|Partner/);
    expect(facts.buttons).toContain("Start free trial");
  });

  it("finds pictures (og:image first, absolute, no icons or sprites, largest srcset) and same-site feature/pricing links", () => {
    const srcs = facts.images.map((i) => i.url);
    expect(srcs[0]).toBe("https://brightloop.example/img/og.png");
    expect(srcs).toContain("https://brightloop.example/img/hero.jpg");
    expect(srcs).toContain("https://brightloop.example/a-1600.jpg");
    expect(srcs.some((s) => /svg|sprite/.test(s))).toBe(false);
    expect(facts.links).toEqual(
      expect.arrayContaining(["https://brightloop.example/pricing", "https://brightloop.example/features"]),
    );
    expect(facts.links.some((l) => l.includes("elsewhere.example"))).toBe(false);
  });

  it("calls a page that needs JavaScript empty (so the reader says no-product without asking the model)", () => {
    const shell = extractPage(
      `<html><head><title>App</title></head><body><div id="root"></div><script src="/app.js"></script></body></html>`,
      url,
    );
    expect(looksEmpty(shell)).toBe(true);
    expect(looksEmpty(facts)).toBe(false);
  });

  it("normalises links for the one-hour cache key", () => {
    expect(normalizeProductUrl("HTTPS://Shop.Example.com:443/p?utm_source=x&b=2&a=1#top")).toBe(
      "https://shop.example.com/p?a=1&b=2",
    );
    expect(productKey("https://shop.example.com/p?a=1&b=2")).toBe(
      productKey("https://SHOP.example.com/p?b=2&a=1&fbclid=z"),
    );
    expect(isProductKey(productKey("https://x.example/"))).toBe(true);
    for (const bad of ["p9.png", "p1.gif", "../p1.png", "p1.png/..", "P1.png"])
      expect(isProductFile(bad), bad).toBe(false);
  });
});

/* ---------- Brief ---------- */

describe("product brief", () => {
  const draft = ProductDraftSchema.parse(
    JSON.parse(fs.readFileSync(path.join(root, "examples/fixtures/product-demo/product.json"), "utf8")),
  );
  const page = (text: string): PageRead => ({
    key: "a".repeat(24),
    url: "https://brightloop.example/",
    finalUrl: "https://brightloop.example/",
    readAt: new Date().toISOString(),
    contentHash: "x",
    facts: {
      lang: "en",
      title: "Brightloop",
      description: null,
      siteName: "Brightloop",
      meta: {},
      themeColor: "#2f6fe4",
      jsonLd: [],
      buttons: ["Start free trial"],
    },
    text,
    extraPages: [],
    images: [
      {
        id: "p1",
        file: "p1.png",
        type: "png",
        width: 1200,
        height: 800,
        alt: null,
        sourceUrl: "https://brightloop.example/og.png",
        sha256: "z",
      },
    ],
  });

  it("keeps the price and call to action only when the page shows them as written", () => {
    const withPrice = finishBrief(draft, page("Plans: $4/month."), (f) => `/files/product/k/${f}`);
    expect(withPrice.price).toBe("$4/month");
    expect(withPrice.cta).toBe("Start free trial");
    expect(withPrice.images).toEqual([
      { id: "p1", src: "/files/product/k/p1.png", width: 1200, height: 800, alt: null },
    ]);
    expect(ProductBriefSchema.safeParse(withPrice).success).toBe(true);
    const without = finishBrief(draft, page("Plans for everyone."), (f) => f);
    expect(without.price).toBeNull();
  });

  it("sends back ratings, reviews, discounts and health or money claims", () => {
    expect(validateDraft(draft)).toEqual([]);
    const bad = {
      ...draft,
      summary: "Rated 4.9 stars by 1,200 reviews. 50% off this week!",
      features: [{ title: "Cures anxiety", detail: "Clinically proven." }],
    };
    const problems = validateDraft(bad).join(" ");
    expect(problems).toMatch(/ratings or reviews/);
    expect(problems).toMatch(/discounts/);
    expect(problems).toMatch(/medical/);
    expect(validateDraft({ ...draft, isProduct: false })).toEqual([]);
  });

  it("says no-product when the model finds none", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "strix-brief-"));
    fs.mkdirSync(path.join(dir, "set"));
    fs.writeFileSync(
      path.join(dir, "set", "product.json"),
      JSON.stringify({ ...draft, isProduct: false, features: [] }),
    );
    const llm = new FixtureLLMProvider(path.join(dir, "set"));
    expect(
      await reasonOf(
        productBrief(page("A blog post."), {
          llm,
          cache: new Cache(path.join(dir, "cache")),
          imageSrc: (f) => f,
        }),
      ),
    ).toBe("no-product");
  });

  it("becomes the run's facts (the page is the only source)", () => {
    const brief = finishBrief(draft, page("Plans: $4/month."), (f) => f);
    const research = researchFromBrief(brief);
    expect(research.facts.length).toBeGreaterThanOrEqual(6);
    expect(new Set(research.facts.map((f) => f.source))).toEqual(new Set(["https://brightloop.example/"]));
    expect(research.facts.some((f) => f.claim.includes("$4/month"))).toBe(true);
  });

  it("uses the page's colour as the accent only when it's a real colour", () => {
    expect(usableAccent("#2f6fe4")).toBe(true);
    expect(usableAccent("#ffffff")).toBe(false);
    expect(usableAccent("#111111")).toBe(false);
    expect(usableAccent("#808080")).toBe(false);
    expect(usableAccent(null)).toBe(false);
  });
});

/* ---------- Pictures by id ---------- */

describe("pictures by id", () => {
  const scene = (src: string | undefined): ScenePlanItem => ({
    id: "s3",
    narration: "x",
    durationHint: 4,
    visualType: "ImageFrame",
    visualPrompt: "x",
    onScreenText: "",
    emphasisWords: [],
    transition: "cut",
    sfx: "none",
    visual: {
      component: "ImageFrame",
      props: { caption: "A caption", ...(src === undefined ? {} : { src }) },
    },
  });

  it("keeps a src only when it names one of this run's pictures", async () => {
    const provider = new KineticVisualProvider();
    const srcOf = async (src: string, ids: string[]) => {
      const { visual } = await provider.prepare(scene(src), { imageProvider: "none", productImages: ids });
      return visual.component === "ImageFrame" ? (visual.props.src ?? null) : "?";
    };
    expect(await srcOf("p1", ["p1", "p2"])).toBe("p1");
    expect(await srcOf("p2", ["p1", "p2"])).toBe("p2");
    expect(await srcOf("p3", ["p1", "p2"])).toBeNull();
    expect(await srcOf("p1", [])).toBeNull();
    for (const bad of [
      "https://evil.example/x.png",
      "http://169.254.169.254/",
      "file:///etc/passwd",
      "../../runs/x/final.mp4",
      "/files/abc/product/p1.png",
      "data:image/png;base64,AAAA",
    ]) {
      expect(await srcOf(bad, ["p1"]), bad).toBeNull();
    }
    const { warnings } = await provider.prepare(scene("https://evil.example/x.png"), {
      imageProvider: "none",
      productImages: ["p1"],
    });
    expect(warnings.join(" ")).toMatch(/not a picture of this video/);
  });

  it("asks the model again for addresses, and drops well-formed ids the page didn't give", () => {
    const script = ScriptSchema.parse(
      JSON.parse(fs.readFileSync(path.join(root, "examples/fixtures/product-demo/script.json"), "utf8")),
    );
    const plan = ScenePlanSchema.parse(
      JSON.parse(fs.readFileSync(path.join(root, "examples/fixtures/product-demo/scenes.json"), "utf8")),
    );
    const input = parseVideoInput({
      scriptMode: "ai-product",
      productUrl: "https://brightloop.example/",
      format: "short",
      style: "kinetic-explainer",
      language: "en",
    });
    const range = sceneCountRange(input);
    expect(productScenePlanProblems(plan, script, input, range, new Set(["p1"]))).toEqual([]);
    const withUrl = structuredClone(plan);
    const frame = withUrl.scenes.find((s) => s.visual.component === "ImageFrame")!;
    if (frame.visual.component === "ImageFrame") frame.visual.props.src = "https://cdn.example/a.png";
    expect(productScenePlanProblems(withUrl, script, input, range, new Set(["p1"])).join(" ")).toMatch(
      /must be a picture id/,
    );
    const stripped = withPictureIds(plan, new Set());
    expect(
      stripped.scenes.every((s) => s.visual.component !== "ImageFrame" || s.visual.props.src === undefined),
    ).toBe(true);
    const quote = structuredClone(plan);
    quote.scenes[1]!.visual = { component: "QuoteCard", props: { quote: "Best app ever", author: "A user" } };
    expect(productScenePlanProblems(quote, script, input, range, new Set(["p1"])).join(" ")).toMatch(
      /QuoteCard/,
    );
  });
});

/* ---------- The product-demo fixture set ---------- */

describe("fixture set product-demo", () => {
  const dir = path.join(root, "examples/fixtures/product-demo");
  const read = (f: string) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as unknown;
  const draft = ProductDraftSchema.parse(read("product.json"));
  const brief: ProductBrief = {
    url: "https://brightloop.example/",
    finalUrl: "https://brightloop.example/",
    siteName: "Brightloop",
    name: draft.name,
    tagline: draft.tagline,
    summary: draft.summary,
    features: draft.features,
    price: null,
    audience: draft.audience,
    cta: null,
    brandColor: null,
    form: draft.form ?? null,
    images: [],
    readAt: new Date().toISOString(),
  };

  it("is the set product videos use in fixture mode", () => {
    expect(fixtureSetFor(getConfig(), undefined, "ai-product")).toBe("product-demo");
    expect(fixtureSetFor(getConfig(), "Something else", "ai-full")).toBe(getConfig().env.LLM_FIXTURE_SET);
    expect(new FixtureLLMProvider(dir).pinnedTemplate).toEqual({
      templateId: "product",
      hookType: "question",
    });
  });

  it("script passes the product checks, with or without a price on the page", () => {
    const script = ScriptSchema.parse(read("script.json"));
    const research = researchFromBrief(brief);
    expect(
      validateScript(script, {
        templateId: "product",
        hookType: "question",
        budget: wordBudget(45, 1, null),
        avoid: [],
        factCount: research.facts.length,
      }),
    ).toEqual([]);
    expect(productScriptProblems(script, brief)).toEqual([]);
    expect(
      productScriptProblems({ ...script, fullText: `${script.fullText} Only $9 a month.` }, brief).join(" "),
    ).toMatch(/no price/);
  });

  it("has a regenerated visual for every scene (Outro only on the last)", () => {
    const plan = ScenePlanSchema.parse(read("scenes.json"));
    const regen = read("visual-regen.json") as Record<string, unknown>;
    for (const [i, scene] of plan.scenes.entries()) {
      const r = VisualRegenSchema.parse(regen[scene.id]);
      expect(r.visual.component === "Outro", scene.id).toBe(i === plan.scenes.length - 1);
      expect(JSON.stringify(r.visual), scene.id).not.toBe(JSON.stringify(scene.visual));
    }
  });

  it("meta is valid and names the product", () => {
    const meta = MetaLLMSchema.parse(read("meta.json"));
    expect(meta.titles.some((t) => t.includes(brief.name))).toBe(true);
  });

  it("story styles show the card on scenes that name the product", () => {
    const words = [
      { text: "Brightloop", startMs: 0, endMs: 100, sceneIndex: 2 },
      { text: "habit", startMs: 100, endMs: 200, sceneIndex: 3 },
      { text: "brightloop's", startMs: 200, endMs: 300, sceneIndex: 5 },
    ];
    expect([...scenesNamingProduct("Brightloop", words)]).toEqual([2]);
  });
});

/* ---------- The reader, end to end on a local site ---------- */

describe("product reader", () => {
  let site: Awaited<ReturnType<typeof serve>>;
  let reader: ProductReader;
  const png = solidPng(1200, 800, [40, 200, 120]);
  beforeAll(async () => {
    allowLoopbackForTests(true);
    site = await serve({
      "/robots.txt": send("text/plain", "User-agent: *\nDisallow: /private\n"),
      "/": (req, res) => {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(
          brightloopHtml({
            image: "/og.png",
            extra: `<img src="/small.png" alt="tiny"><img src="/fake.jpg" width="1200" height="800"><img src="/og.png">`,
          }),
        );
      },
      "/pricing": send(
        "text/html",
        "<main><h1>Pricing</h1><p>Brightloop costs $4/month for unlimited loops.</p></main>",
      ),
      "/og.png": send("image/png", png),
      "/small.png": send("image/png", solidPng(120, 90, [1, 2, 3])),
      "/fake.jpg": send("image/jpeg", "<html>this is not a jpeg</html>"),
      "/private": send("text/html", brightloopHtml()),
      "/blog": send(
        "text/html",
        "<html><body><div id='root'></div><script src='/app.js'></script></body></html>",
      ),
      "/file.pdf": send("application/pdf", "%PDF-1.4"),
      "/gone": send("text/html", "gone", 410),
    });
    reader = new ProductReader({ dir: fs.mkdtempSync(path.join(os.tmpdir(), "strix-reader-")) });
  });
  afterAll(async () => {
    allowLoopbackForTests(false);
    await site.close();
  });

  it("reads the page, a pricing page and the usable pictures (real bytes, big enough, no duplicates)", async () => {
    const page = await reader.read(`${site.origin}/`);
    expect(page.facts.title).toMatch(/Brightloop/);
    expect(page.extraPages).toEqual([`${site.origin}/pricing`]);
    expect(page.text).toMatch(/costs \$4\/month for unlimited loops/);
    expect(page.images).toHaveLength(1);
    expect(page.images[0]).toMatchObject({ id: "p1", file: "p1.png", type: "png", width: 1200, height: 800 });
    expect(fs.readFileSync(path.join(reader.pageDir(page.key), "p1.png")).equals(png)).toBe(true);
    // Cached for the hour: no second fetch of the page.
    const before = site.hits.filter((h) => h === "/").length;
    await reader.read(`${site.origin}/`);
    expect(site.hits.filter((h) => h === "/").length).toBe(before);
  });

  it("answers each failure with its reason", async () => {
    expect(await reasonOf(reader.read(`${site.origin}/private`))).toBe("blocked");
    expect(await reasonOf(reader.read(`${site.origin}/blog`))).toBe("no-product");
    expect(await reasonOf(reader.read(`${site.origin}/file.pdf`))).toBe("not-html");
    expect(await reasonOf(reader.read(`${site.origin}/gone`))).toBe("not-found");
    expect(await reasonOf(reader.read(`${site.origin}/missing`))).toBe("not-found");
  });

  it("lets only the users who read a page see its pictures", async () => {
    const page = await reader.read(`${site.origin}/`);
    reader.addReader(page.key, "user-a");
    expect(reader.canRead(page.key, "user-a")).toBe(true);
    expect(reader.canRead(page.key, "user-b")).toBe(false);
  });
});
