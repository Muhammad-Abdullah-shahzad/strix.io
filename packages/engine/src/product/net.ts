/**
 * The product reader's only way onto the network (docs/decisions/phase-5.md §8): a polite, guarded GET.
 *
 * - http(s) on ports 80/443 only, user agent StrixBot/0.1, 20 s per fetch, a byte cap, at most 5 redirects.
 * - SSRF guard: every hop's host is resolved here, and the request refuses loopback, private (RFC 1918),
 *   link-local (169.254/16, cloud metadata), CGNAT (100.64/10), multicast, reserved and the IPv6
 *   equivalents (::1, fc00::/7, fe80::/10, mapped and translated IPv4). The socket then connects to that
 *   vetted address (a pinned `lookup`), so the name can't be re-resolved to another IP between the check
 *   and the connection (DNS rebinding). TLS still checks the certificate against the host name (SNI).
 * - robots.txt is honoured for every hop when `robots` is passed (robots.ts).
 */
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";
import type { Readable } from "node:stream";
import type { ProductReadError } from "@strix/shared";

export const USER_AGENT = "StrixBot/0.1";
export const FETCH_TIMEOUT_MS = 20_000;
export const MAX_REDIRECTS = 5;
const ALLOWED_PORTS = new Set([80, 443]);

/** A page or picture that can't be used, with the reason the form shows. */
export class ProductReadFailure extends Error {
  constructor(
    readonly reason: ProductReadError,
    message: string,
  ) {
    super(message);
    this.name = "ProductReadFailure";
  }
}

/* ---------- Test-only allowance ---------- */

let loopbackAllowed = false;

/**
 * Tests serve fixture pages from 127.0.0.1. This lets loopback through (nothing else private), on any port
 * for loopback literals, and only works under vitest: a normal run can't turn it on.
 */
export function allowLoopbackForTests(on: boolean): void {
  if (on && !process.env.VITEST) throw new Error("allowLoopbackForTests is for tests only");
  loopbackAllowed = on;
}

/* ---------- Address checks ---------- */

function v4ToInt(ip: string): number {
  return ip.split(".").reduce((n, part) => (n << 8) + Number(part), 0) >>> 0;
}

/** [network, prefix length] → true when `n` is inside. */
const inV4 = (n: number, cidr: string): boolean => {
  const [base, bits] = cidr.split("/") as [string, string];
  const len = Number(bits);
  const mask = len === 0 ? 0 : (0xffffffff << (32 - len)) >>> 0;
  return (n & mask) >>> 0 === (v4ToInt(base) & mask) >>> 0;
};

const BLOCKED_V4 = [
  "0.0.0.0/8", // "this network"
  "10.0.0.0/8", // RFC 1918
  "100.64.0.0/10", // CGNAT
  "127.0.0.0/8", // loopback
  "169.254.0.0/16", // link-local, cloud metadata (169.254.169.254)
  "172.16.0.0/12", // RFC 1918
  "192.0.0.0/24", // IETF protocol assignments
  "192.0.2.0/24", // documentation
  "192.88.99.0/24", // 6to4 relay anycast
  "192.168.0.0/16", // RFC 1918
  "198.18.0.0/15", // benchmarking
  "198.51.100.0/24", // documentation
  "203.0.113.0/24", // documentation
  "224.0.0.0/4", // multicast
  "240.0.0.0/4", // reserved, broadcast
];

function blockedV4(ip: string): boolean {
  const n = v4ToInt(ip);
  if (loopbackAllowed && inV4(n, "127.0.0.0/8")) return false;
  return BLOCKED_V4.some((c) => inV4(n, c));
}

/** An IPv6 address as eight 16-bit groups (zone id dropped, embedded dotted IPv4 expanded). Null if malformed. */
export function parseV6(ip: string): number[] | null {
  let s = ip.toLowerCase().replace(/^\[|\]$/g, "");
  const zone = s.indexOf("%");
  if (zone >= 0) s = s.slice(0, zone);
  const dotted = /(\d+\.\d+\.\d+\.\d+)$/.exec(s);
  if (dotted) {
    if (net.isIPv4(dotted[1]!) === false) return null;
    const n = v4ToInt(dotted[1]!);
    s = s.slice(0, -dotted[1]!.length) + `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`;
  }
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? head.length !== 8 : missing < 1) return null;
  const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...tail].map((g) =>
    parseInt(g, 16),
  );
  return groups.length === 8 && groups.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff)
    ? groups
    : null;
}

const v4From = (hi: number, lo: number) => `${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`;

function blockedV6(ip: string): boolean {
  const g = parseV6(ip);
  if (!g) return true;
  const zeroUpTo = (n: number) => g.slice(0, n).every((x) => x === 0);
  // :: and ::1
  if (zeroUpTo(7) && (g[7] === 0 || g[7] === 1)) return !(loopbackAllowed && g[7] === 1);
  // ::ffff:a.b.c.d (mapped) and ::a.b.c.d (compatible): judge the IPv4 address
  if (zeroUpTo(5) && (g[5] === 0xffff || g[5] === 0)) return blockedV4(v4From(g[6]!, g[7]!));
  // 64:ff9b::/96 (NAT64): judge the embedded IPv4; 64:ff9b:1::/48 (local NAT64): refuse
  if (g[0] === 0x64 && g[1] === 0xff9b)
    return g[2] === 1 || !g.slice(2, 6).every((x) => x === 0) || blockedV4(v4From(g[6]!, g[7]!));
  // 2002::/16 (6to4): judge the embedded IPv4
  if (g[0] === 0x2002) return blockedV4(v4From(g[1]!, g[2]!));
  const first = g[0]!;
  if (first === 0x2001 && g[1] === 0) return true; // Teredo 2001::/32 tunnels to anywhere
  if (first === 0x2001 && g[1] === 0xdb8) return true; // documentation
  if (first === 0x100 && zeroUpTo(4)) return true; // discard 100::/64
  if ((first & 0xfe00) === 0xfc00) return true; // unique local fc00::/7
  if ((first & 0xffc0) === 0xfe80) return true; // link-local fe80::/10
  if ((first & 0xffc0) === 0xfec0) return true; // site-local fec0::/10 (deprecated)
  if ((first & 0xff00) === 0xff00) return true; // multicast
  return false;
}

/** True for any address the reader must never connect to (and for anything that isn't an IP). */
export function isBlockedAddress(ip: string): boolean {
  const kind = net.isIP(ip.replace(/^\[|\]$/g, "").split("%")[0]!);
  if (kind === 4) return blockedV4(ip);
  if (kind === 6) return blockedV6(ip);
  return true;
}

/* ---------- URLs and DNS ---------- */

export type Resolver = (hostname: string) => Promise<Array<{ address: string; family: number }>>;

const systemResolver: Resolver = (hostname) => dns.promises.lookup(hostname, { all: true, verbatim: true });

export function effectivePort(u: URL): number {
  return u.port ? Number(u.port) : u.protocol === "https:" ? 443 : 80;
}

/** Scheme and port rules; throws "blocked" otherwise. */
export function checkUrlShape(u: URL): void {
  if (u.protocol !== "http:" && u.protocol !== "https:")
    throw new ProductReadFailure("blocked", `Only http and https links can be read (got ${u.protocol})`);
  if (u.username || u.password)
    throw new ProductReadFailure("blocked", "Links with a user name or password can't be read");
  // (Tests' loopback servers listen on a random port; the allowance covers loopback literals only.)
  const testServer = loopbackAllowed && (/^127\.\d+\.\d+\.\d+$/.test(u.hostname) || u.hostname === "[::1]");
  if (!ALLOWED_PORTS.has(effectivePort(u)) && !testServer) {
    throw new ProductReadFailure(
      "blocked",
      `Only the standard web ports (80, 443) can be read (got ${effectivePort(u)})`,
    );
  }
}

/**
 * The address to connect to for `u`'s host. Refuses private and local names and addresses, and a name
 * with any private answer at all (mixed answers are a rebinding trick).
 */
export async function vetHost(
  u: URL,
  resolve: Resolver = systemResolver,
): Promise<{ address: string; family: 4 | 6 }> {
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const literal = net.isIP(host);
  if (literal) {
    if (isBlockedAddress(host))
      throw new ProductReadFailure("blocked", `${host} is a private or local address`);
    return { address: host, family: literal as 4 | 6 };
  }
  const lower = host.toLowerCase().replace(/\.$/, "");
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    !lower.includes(".")
  ) {
    throw new ProductReadFailure("blocked", `${host} is a local name`);
  }
  let answers: Array<{ address: string; family: number }>;
  try {
    answers = await resolve(lower);
  } catch {
    throw new ProductReadFailure("unreachable", `Couldn't find ${host}`);
  }
  if (!answers.length) throw new ProductReadFailure("unreachable", `Couldn't find ${host}`);
  const bad = answers.find((a) => isBlockedAddress(a.address));
  if (bad) throw new ProductReadFailure("blocked", `${host} points to a private or local address`);
  const pick = answers.find((a) => a.family === 4) ?? answers[0]!;
  return { address: pick.address, family: pick.family === 6 ? 6 : 4 };
}

/* ---------- Fetching ---------- */

export interface SafeResponse {
  /** Where the body came from, after redirects. */
  url: string;
  status: number;
  contentType: string;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
}

export interface SafeFetchOptions {
  /** Accept header. */
  accept?: string;
  /** Cap on the (decoded) body in bytes; over it → "too-large". */
  maxBytes: number;
  timeoutMs?: number;
  /** Checked before every hop (robots.txt); return false → "blocked". */
  allow?: (u: URL) => Promise<boolean>;
  resolve?: Resolver;
  signal?: AbortSignal;
  /** User-Agent (default StrixBot/0.1). */
  userAgent?: string;
  /** Over maxBytes: keep the first maxBytes instead of failing with "too-large" (text that is cut anyway). */
  truncate?: boolean;
}

const REDIRECTS = new Set([301, 302, 303, 307, 308]);

/** GET `url` through the guard. Non-2xx answers are returned (callers decide); network trouble throws ProductReadFailure. */
export async function safeFetch(url: string, opts: SafeFetchOptions): Promise<SafeResponse> {
  const deadline = Date.now() + (opts.timeoutMs ?? FETCH_TIMEOUT_MS);
  let current: URL;
  try {
    current = new URL(url);
  } catch {
    throw new ProductReadFailure("blocked", "That isn't a web address");
  }
  for (let hop = 0; ; hop++) {
    current.hash = "";
    checkUrlShape(current);
    if (opts.allow && !(await opts.allow(current)))
      throw new ProductReadFailure(
        "blocked",
        `The site's robots.txt doesn't allow reading ${current.pathname}`,
      );
    const target = await vetHost(current, opts.resolve);
    const left = deadline - Date.now();
    if (left <= 0) throw new ProductReadFailure("timeout", "The site took too long to answer");
    const res = await requestOnce(current, target, { ...opts, timeoutMs: left });
    if (REDIRECTS.has(res.status) && res.location) {
      if (hop >= MAX_REDIRECTS)
        throw new ProductReadFailure("unreachable", "The link redirects too many times");
      try {
        current = new URL(res.location, current);
      } catch {
        throw new ProductReadFailure("unreachable", "The link redirects to an invalid address");
      }
      continue;
    }
    return {
      url: current.toString(),
      status: res.status,
      contentType: String(res.headers["content-type"] ?? "").toLowerCase(),
      headers: res.headers,
      body: res.body,
    };
  }
}

function requestOnce(
  u: URL,
  target: { address: string; family: 4 | 6 },
  opts: SafeFetchOptions & { timeoutMs: number },
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer; location: string | null }> {
  return new Promise((resolve, reject) => {
    const host = u.hostname.replace(/^\[|\]$/g, "");
    const isLiteral = net.isIP(host) !== 0;
    let settled = false;
    const fail = (e: ProductReadFailure) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
      req.destroy();
      reject(e);
    };
    const options: https.RequestOptions = {
      protocol: u.protocol,
      hostname: host,
      port: effectivePort(u),
      path: `${u.pathname}${u.search}`,
      method: "GET",
      agent: false,
      headers: {
        host: u.host,
        "user-agent": opts.userAgent ?? USER_AGENT,
        accept: opts.accept ?? "*/*",
        "accept-encoding": "gzip, deflate, br",
        "accept-language": "en;q=0.9, *;q=0.5",
      },
      // Pinned: the socket connects to the vetted address whatever the name resolves to now.
      lookup: ((_name: string, lookupOpts: { all?: boolean }, cb: (...args: unknown[]) => void) => {
        if (lookupOpts?.all) cb(null, [{ address: target.address, family: target.family }]);
        else cb(null, target.address, target.family);
      }) as unknown as net.LookupFunction,
      ...(u.protocol === "https:" && !isLiteral ? { servername: host } : {}),
    };
    const mod = u.protocol === "https:" ? https : http;
    const req = mod.request(options, (res) => {
      const status = res.statusCode ?? 0;
      const location = typeof res.headers.location === "string" ? res.headers.location : null;
      if (REDIRECTS.has(status) && location) {
        res.resume();
        settled = true;
        clearTimeout(timer);
        opts.signal?.removeEventListener("abort", onAbort);
        resolve({ status, headers: res.headers, body: Buffer.alloc(0), location });
        req.destroy();
        return;
      }
      const declared = Number(res.headers["content-length"] ?? NaN);
      if (Number.isFinite(declared) && declared > opts.maxBytes && !opts.truncate) {
        fail(new ProductReadFailure("too-large", "The file is too large"));
        return;
      }
      let stream: Readable = res;
      const enc = String(res.headers["content-encoding"] ?? "")
        .toLowerCase()
        .trim();
      if (enc === "gzip" || enc === "x-gzip") stream = res.pipe(zlib.createGunzip());
      else if (enc === "deflate") stream = res.pipe(zlib.createInflate());
      else if (enc === "br") stream = res.pipe(zlib.createBrotliDecompress());
      const chunks: Buffer[] = [];
      let size = 0;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        opts.signal?.removeEventListener("abort", onAbort);
        resolve({
          status,
          headers: res.headers,
          body: Buffer.concat(chunks).subarray(0, opts.maxBytes),
          location: null,
        });
        req.destroy();
      };
      stream.on("data", (c: Buffer) => {
        size += c.length;
        chunks.push(c);
        // Counted after decoding, so a small compressed bomb can't get past the cap.
        if (size > opts.maxBytes) {
          stream.destroy();
          if (opts.truncate) done();
          else fail(new ProductReadFailure("too-large", "The file is too large"));
        }
      });
      stream.on("end", done);
      stream.on("error", () => fail(new ProductReadFailure("unreachable", "The site's answer was cut off")));
      res.on("error", () => fail(new ProductReadFailure("unreachable", "The site's answer was cut off")));
    });
    const timer = setTimeout(
      () => fail(new ProductReadFailure("timeout", "The site took too long to answer")),
      opts.timeoutMs,
    );
    const onAbort = () => fail(new ProductReadFailure("timeout", "Stopped"));
    if (opts.signal?.aborted) {
      onAbort();
      return;
    }
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    req.on("error", (e: NodeJS.ErrnoException) => {
      fail(
        new ProductReadFailure(e.code === "ETIMEDOUT" ? "timeout" : "unreachable", `Couldn't reach ${host}`),
      );
    });
    req.end();
  });
}

/** Charset from a Content-Type header or the document's own <meta charset>. */
export function decodeText(body: Buffer, contentType: string): string {
  const fromHeader = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
  const head = body.subarray(0, 2048).toString("latin1");
  const fromMeta = /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1];
  const label = (fromHeader ?? fromMeta ?? "utf-8").toLowerCase();
  try {
    return new TextDecoder(label).decode(body);
  } catch {
    return new TextDecoder("utf-8").decode(body);
  }
}
