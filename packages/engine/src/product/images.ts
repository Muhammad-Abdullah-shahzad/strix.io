/**
 * What a picture really is, from its first bytes (never the server's Content-Type), and its size from
 * the file's own header: JPEG (SOF marker), PNG (IHDR) and WebP (VP8, VP8L, VP8X). No image library.
 */
export type ImageKind = "jpeg" | "png" | "webp";

export interface ImageInfo {
  type: ImageKind;
  width: number;
  height: number;
}

export const IMAGE_EXT: Record<ImageKind, "jpg" | "png" | "webp"> = { jpeg: "jpg", png: "png", webp: "webp" };

export function sniffImage(buf: Buffer): ImageInfo | null {
  if (buf.length < 24) return null;
  // PNG: signature, then the IHDR chunk (width, height as big-endian uint32).
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    if (buf.toString("latin1", 12, 16) !== "IHDR") return null;
    return sized("png", buf.readUInt32BE(16), buf.readUInt32BE(20));
  }
  // JPEG: SOI, then segments until a start-of-frame marker.
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return jpegSize(buf);
  // WebP: RIFF....WEBP, then the first chunk.
  if (buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP")
    return webpSize(buf);
  return null;
}

function sized(type: ImageKind, width: number, height: number): ImageInfo | null {
  return width > 0 && height > 0 && width < 100_000 && height < 100_000 ? { type, width, height } : null;
}

/** Start-of-frame markers (baseline, progressive, lossless, arithmetic); not DHT (C4), JPG (C8) or DAC (CC). */
const SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function jpegSize(buf: Buffer): ImageInfo | null {
  let i = 2;
  while (i + 3 < buf.length) {
    if (buf[i] !== 0xff) return null;
    let marker = buf[i + 1]!;
    // Fill bytes.
    while (marker === 0xff && i + 2 < buf.length) {
      i++;
      marker = buf[i + 1]!;
    }
    // Standalone markers have no length.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      i += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return null; // EOI / start of scan before any frame header
    if (i + 4 > buf.length) return null;
    const len = buf.readUInt16BE(i + 2);
    if (len < 2) return null;
    if (SOF.has(marker)) {
      if (i + 9 > buf.length) return null;
      return sized("jpeg", buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5));
    }
    i += 2 + len;
  }
  return null;
}

function webpSize(buf: Buffer): ImageInfo | null {
  const chunk = buf.toString("latin1", 12, 16);
  if (chunk === "VP8 " && buf.length >= 30) {
    // Key frame start code, then 14-bit width and height.
    if (buf[23] !== 0x9d || buf[24] !== 0x01 || buf[25] !== 0x2a) return null;
    return sized("webp", buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff);
  }
  if (chunk === "VP8L" && buf.length >= 25) {
    if (buf[20] !== 0x2f) return null;
    const bits = buf.readUInt32LE(21);
    return sized("webp", (bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
  }
  if (chunk === "VP8X" && buf.length >= 30) {
    return sized("webp", buf.readUIntLE(24, 3) + 1, buf.readUIntLE(27, 3) + 1);
  }
  return null;
}
