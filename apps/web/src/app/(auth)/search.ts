/** One query value (the first when repeated), trimmed and capped. */
export function param(v: string | string[] | undefined, max = 300): string | null {
  const s = (Array.isArray(v) ? v[0] : v)?.trim();
  return s ? s.slice(0, max) : null;
}

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;
