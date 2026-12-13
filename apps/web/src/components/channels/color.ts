const HEX = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: string | null | undefined): value is string {
  return !!value && HEX.test(value);
}

/** "ff5a1f" or "#FF5A1F " → "#FF5A1F"; anything else comes back trimmed and unchanged. */
export function normalizeHex(value: string): string {
  const v = value.trim();
  if (/^[0-9a-fA-F]{6}$/.test(v)) return `#${v.toUpperCase()}`;
  if (HEX.test(v)) return v.toUpperCase();
  return v;
}

/** The dark or the light text token, whichever reads better on the given background. */
export function readableOn(hex: string): string {
  if (!isHexColor(hex)) return "var(--foreground)";
  const n = parseInt(hex.slice(1), 16);
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const lum =
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
  // Black and white text have equal contrast at a luminance of about 0.18.
  return lum > 0.18 ? "var(--background)" : "var(--foreground)";
}
