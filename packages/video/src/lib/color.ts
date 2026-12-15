/** Tiny colour helpers (hex in, CSS strings out). Pure. */

export type RGB = [number, number, number];

export function parseColor(input: string): RGB {
  const s = input.trim();
  const rgb = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (rgb?.[1]) {
    const parts = rgb[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    return [parts[0] ?? 255, parts[1] ?? 255, parts[2] ?? 255];
  }
  let h = s.replace(/^#/, "");
  if (h.length === 3 || h.length === 4)
    h = h
      .slice(0, 3)
      .split("")
      .map((c) => c + c)
      .join("");
  const n = parseInt(h.slice(0, 6), 16);
  if (!Number.isFinite(n) || h.length < 6) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** `rgba()` string of a colour with the given alpha. */
export function alpha(color: string, a: number): string {
  const [r, g, b] = parseColor(color);
  return `rgba(${r}, ${g}, ${b}, ${Math.round(clamp(a) * 1000) / 1000})`;
}

/** Linear mix of two colours (t=0 → a, t=1 → b). */
export function mix(a: string, b: string, t: number): string {
  const ca = parseColor(a);
  const cb = parseColor(b);
  const k = clamp(t);
  const c = ca.map((v, i) => Math.round(v + ((cb[i] ?? v) - v) * k));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

export const lighten = (c: string, t: number) => mix(c, "#ffffff", t);
export const darken = (c: string, t: number) => mix(c, "#000000", t);

/** WCAG relative luminance (0..1). */
export function luminance(color: string): number {
  const [r, g, b] = parseColor(color).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Text colour that reads on top of `background` (near-black on bright accents, white otherwise). */
export const onColor = (background: string, dark = "#0B0B0F", light = "#FFFFFF") =>
  luminance(background) > 0.38 ? dark : light;
