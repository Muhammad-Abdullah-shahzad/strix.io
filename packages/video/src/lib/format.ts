/** Number formatting without Intl/locale surprises (deterministic everywhere). */

export function formatNumber(value: number, decimals = 0): string {
  const neg = value < 0;
  const fixed = Math.abs(value).toFixed(Math.max(0, Math.min(4, decimals)));
  const [int = "0", frac] = fixed.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "−" : ""}${grouped}${frac ? `.${frac}` : ""}`;
}

/** Decimals to show for a bar/axis value: integers stay integers, small fractions keep one or two. */
export const autoDecimals = (value: number): number => {
  if (Number.isInteger(value)) return 0;
  return Math.abs(value) < 10 ? Math.min(2, (String(value).split(".")[1] ?? "").length) : 1;
};

/** Join a value with a unit: "%", "°", "x" stick to the number; words get a space. */
export function withUnit(text: string, unit?: string): string {
  if (!unit) return text;
  if (/^\s/.test(unit)) return `${text} ${unit.trim()}`.trimEnd();
  const u = unit.trim();
  if (!u) return text;
  if (/^(%|°[CF]?|x|×|\+|[KMBT]|bn|k)$/.test(u)) return `${text}${u}`;
  return `${text} ${u}`;
}
