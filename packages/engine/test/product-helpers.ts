/** Test helpers for the product reader: a tiny PNG encoder and a local HTTP server for fixture pages. */
import http from "node:http";
import type { AddressInfo } from "node:net";
import zlib from "node:zlib";

/** A solid-colour RGB PNG of w×h (real bytes, so the sniffer and the renderer both read it). */
export function solidPng(w: number, h: number, rgb: [number, number, number]): Buffer {
  return checkerPng(w, h, rgb, rgb, w);
}

/** A checkerboard of two colours in `block`-pixel squares (has edges, like a real picture). */
export function checkerPng(
  w: number,
  h: number,
  a: [number, number, number],
  b: [number, number, number],
  block: number,
): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const rows = Array.from({ length: h }, (_, y) => {
    const row = Buffer.alloc(1 + w * 3);
    for (let x = 0; x < w; x++)
      row.set((Math.floor(x / block) + Math.floor(y / block)) % 2 ? b : a, 1 + x * 3);
    return row;
  });
  const raw = Buffer.concat(rows);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** The start of a baseline JPEG: SOI, an APP0, then SOF0 with the size (enough for the sniffer). */
export function jpegHeader(w: number, h: number): Buffer {
  const app0 = Buffer.from([
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00,
    0x00,
  ]);
  const sof = Buffer.from([
    0xff,
    0xc0,
    0x00,
    0x11,
    0x08,
    h >> 8,
    h & 255,
    w >> 8,
    w & 255,
    0x03,
    1,
    0x22,
    0,
    2,
    0x11,
    1,
    3,
    0x11,
    1,
  ]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app0, sof, Buffer.alloc(64)]);
}

export type Route = (req: http.IncomingMessage, res: http.ServerResponse) => void;

/** A server on 127.0.0.1 (random port) answering from a path → handler table; 404 otherwise. */
export async function serve(
  routes: Record<string, Route>,
): Promise<{ origin: string; hits: string[]; close: () => Promise<void> }> {
  const hits: string[] = [];
  const server = http.createServer((req, res) => {
    const p = (req.url ?? "/").split("?")[0]!;
    hits.push(p);
    const route = routes[p];
    if (route) route(req, res);
    else {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("not found");
    }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${port}`,
    hits,
    close: () => new Promise((r) => server.close(() => r())),
  };
}

export const send =
  (type: string, body: string | Buffer, status = 200, headers: Record<string, string> = {}): Route =>
  (_req, res) => {
    res.writeHead(status, { "content-type": type, ...headers });
    res.end(body);
  };

export const redirect =
  (location: string, status = 302): Route =>
  (_req, res) => {
    res.writeHead(status, { location });
    res.end();
  };

/** A product page for the fictional "Brightloop" (what the product-demo fixture set describes). */
export function brightloopHtml(opts: { image?: string; extra?: string } = {}): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Brightloop – habits that stick</title>
  <meta name="description" content="Brightloop is a habit tracker: small daily loops, one-tap check-ins and a streak calendar.">
  <meta property="og:site_name" content="Brightloop">
  <meta property="og:title" content="Brightloop">
  ${opts.image ? `<meta property="og:image" content="${opts.image}">` : ""}
  <meta name="theme-color" content="#2f6fe4">
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"SoftwareApplication","name":"Brightloop","applicationCategory":"Productivity","offers":{"@type":"Offer","price":"4","priceCurrency":"USD"},"aggregateRating":{"@type":"AggregateRating","ratingValue":"4.9","reviewCount":"1200"}}</script>
</head>
<body>
  <nav><a href="/">Home</a> <a href="/pricing">Pricing</a> <a href="https://elsewhere.example/features">Partner</a></nav>
  <main>
    <h1>Build habits that stick, one small loop at a time</h1>
    <p>Brightloop is a habit tracker for your phone and desktop. You set small daily loops, check them off in one tap, and watch your streaks grow on a calendar.</p>
    <h2>One-tap check-ins</h2><p>Mark a habit done from your home screen widget without opening the app.</p>
    <h2>Streak calendar</h2><p>See every day you kept a habit on a colour-coded calendar.</p>
    <h2>Gentle reminders</h2><p>Pick a time for each habit and get one quiet nudge, never a flood.</p>
    <h2>Works offline</h2><p>Your loops save on your device and sync when you're back online.</p>
    <h2>Shared loops</h2><p>Invite a friend to the same habit and see each other's check-ins.</p>
    <p>Plans: $4/month.</p>
    <a class="button" href="/signup">Start free trial</a>
    ${opts.extra ?? ""}
  </main>
  <footer>© Brightloop. <a href="/privacy">Privacy</a></footer>
</body>
</html>`;
}
